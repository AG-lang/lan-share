const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { storage } = require('../config');
const { ensureDirectory } = require('../utils/files');
const { createHttpError } = require('../utils/httpError');

const AUTO_BACKUP_INTERVAL_MS = 60 * 60 * 1000;
const AUTO_BACKUP_RETRY_HOURS = 1;
const MAX_STORED_AUTO_BACKUPS = 12;
const AUTO_BACKUP_PREFIX = 'lan-share-auto-backup-';

function createAutoBackupFilename(dateValue = new Date()) {
  return `${AUTO_BACKUP_PREFIX}${dateValue.toISOString().replace(/[:.]/g, '-')}.zip`;
}

function listAutoBackupFiles(directoryPath) {
  if (!fs.existsSync(directoryPath)) {
    return [];
  }

  return fs.readdirSync(directoryPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.startsWith(AUTO_BACKUP_PREFIX) && entry.name.endsWith('.zip'))
    .map((entry) => {
      const fullPath = path.join(directoryPath, entry.name);
      try {
        const stats = fs.statSync(fullPath);
        return {
          name: entry.name,
          fullPath,
          mtimeMs: stats.mtimeMs,
          size: stats.size,
        };
      } catch (_error) {
        return null;
      }
    })
    .filter(Boolean)
    .sort((left, right) => right.mtimeMs - left.mtimeMs);
}

function openDirectoryOnHost(directoryPath) {
  let command = '';
  let args = [];

  if (process.platform === 'win32') {
    command = 'explorer.exe';
    args = [directoryPath];
  } else if (process.platform === 'darwin') {
    command = 'open';
    args = [directoryPath];
  } else {
    command = 'xdg-open';
    args = [directoryPath];
  }

  const child = spawn(command, args, {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}

function trimAutoBackupFiles(directoryPath, maxStoredBackups = MAX_STORED_AUTO_BACKUPS) {
  const autoBackupFiles = listAutoBackupFiles(directoryPath);
  if (autoBackupFiles.length <= maxStoredBackups) {
    return [];
  }

  const removedPaths = [];
  autoBackupFiles.slice(maxStoredBackups).forEach((file) => {
    fs.rmSync(file.fullPath, { force: true });
    removedPaths.push(file.fullPath);
  });

  return removedPaths;
}

function createAutoBackupService({
  settingsService,
  backupService,
}) {
  let timer = null;

  async function runAutoBackup({ force = false, trigger = 'scheduled' } = {}) {
    const autoBackup = settingsService.getAutoBackupConfig();
    const now = new Date();

    if (!autoBackup.enabled && !force) {
      return {
        skipped: true,
        reason: 'disabled',
        autoBackup,
      };
    }

    if (!force && autoBackup.nextBackupAt) {
      const nextBackupTime = new Date(autoBackup.nextBackupAt).getTime();
      if (Number.isFinite(nextBackupTime) && nextBackupTime > now.getTime()) {
        return {
          skipped: true,
          reason: 'not-due',
          autoBackup,
        };
      }
    }

    ensureDirectory(storage.autoBackupsDir);
    const outputPath = path.join(storage.autoBackupsDir, createAutoBackupFilename(now));

    try {
      const backupFile = await backupService.writeBackupArchiveToFile(outputPath);
      const removedPaths = trimAutoBackupFiles(storage.autoBackupsDir);
      const nextAutoBackup = settingsService.recordAutoBackupSuccess({
        executedAt: now,
        outputPath: backupFile.outputPath,
        size: backupFile.size,
      });

      return {
        skipped: false,
        trigger,
        backupFile,
        removedPaths,
        autoBackup: nextAutoBackup,
      };
    } catch (error) {
      try {
        settingsService.recordAutoBackupFailure({
        attemptedAt: now,
        errorMessage: error?.message || '自动备份失败。',
        retryDelayHours: AUTO_BACKUP_RETRY_HOURS,
        });
      } catch (recordError) {
        console.error('[auto-backup] failed to record scheduled backup failure', recordError);
      }

      throw error;
    }
  }

  return {
    async runDueBackup() {
      return await runAutoBackup({ force: false, trigger: 'scheduled' });
    },

    async runNow() {
      return await runAutoBackup({ force: true, trigger: 'manual' });
    },

    listBackups() {
      ensureDirectory(storage.autoBackupsDir);
      return listAutoBackupFiles(storage.autoBackupsDir)
        .map((file) => ({
          name: file.name,
          path: file.fullPath,
          size: file.size,
          createdAt: new Date(file.mtimeMs).toISOString(),
        }));
    },

    getBackupFile(name) {
      const safeName = path.basename(String(name || '').trim());
      if (!safeName) {
        throw createHttpError(400, '缺少备份文件名。');
      }

      const target = listAutoBackupFiles(storage.autoBackupsDir)
        .find((file) => file.name === safeName);

      if (!target || !fs.existsSync(target.fullPath)) {
        throw createHttpError(404, '自动备份文件不存在。');
      }

      return {
        name: target.name,
        fullPath: target.fullPath,
        size: target.size,
        createdAt: new Date(target.mtimeMs).toISOString(),
      };
    },

    openBackupDirectory() {
      ensureDirectory(storage.autoBackupsDir);
      openDirectoryOnHost(storage.autoBackupsDir);
      return {
        directory: storage.autoBackupsDir,
        openedAt: new Date().toISOString(),
      };
    },

    start() {
      if (timer) {
        return;
      }

      timer = setInterval(() => {
        this.runDueBackup().catch((error) => {
          console.error('[auto-backup] scheduled backup failed', error);
        });
      }, AUTO_BACKUP_INTERVAL_MS);

      if (typeof timer.unref === 'function') {
        timer.unref();
      }
    },

    stop() {
      if (!timer) {
        return;
      }

      clearInterval(timer);
      timer = null;
    },
  };
}

module.exports = {
  AUTO_BACKUP_INTERVAL_MS,
  AUTO_BACKUP_PREFIX,
  MAX_STORED_AUTO_BACKUPS,
  createAutoBackupFilename,
  createAutoBackupService,
};
