const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const AdmZip = require('adm-zip');
const { storage } = require('../config');
const { ensureDirectory } = require('../utils/files');
const { createHttpError } = require('../utils/httpError');

const TABLE_NAMES = [
  'items',
  'devices',
  'access_logs',
  'settings',
  'journal_entries',
  'journal_attachments',
  'journal_templates',
  'journal_entry_revisions',
];

function restoreStorageDirectory(sourceDir, targetDir) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  ensureDirectory(targetDir);

  if (fs.existsSync(sourceDir)) {
    fs.cpSync(sourceDir, targetDir, { recursive: true });
  }
}

function createSiblingTempPath(targetDir, label) {
  return path.join(
    path.dirname(targetDir),
    `${path.basename(targetDir)}-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );
}

function stageStorageDirectory(sourceDir, targetDir) {
  const stagedDir = createSiblingTempPath(targetDir, 'restore-stage');

  if (fs.existsSync(sourceDir)) {
    fs.cpSync(sourceDir, stagedDir, { recursive: true });
  } else {
    ensureDirectory(stagedDir);
  }

  return stagedDir;
}

function swapStagedDirectory(targetDir, stagedDir) {
  const backupDir = fs.existsSync(targetDir)
    ? createSiblingTempPath(targetDir, 'restore-backup')
    : null;

  if (backupDir) {
    fs.renameSync(targetDir, backupDir);
  }

  try {
    fs.renameSync(stagedDir, targetDir);
    return backupDir;
  } catch (error) {
    if (backupDir && !fs.existsSync(targetDir)) {
      fs.renameSync(backupDir, targetDir);
    }
    throw error;
  }
}

function restoreSwappedDirectory(targetDir, backupDir) {
  fs.rmSync(targetDir, { recursive: true, force: true });

  if (backupDir && fs.existsSync(backupDir)) {
    fs.renameSync(backupDir, targetDir);
    return;
  }

  ensureDirectory(targetDir);
}

function cleanupTempDirectory(directoryPath) {
  if (!directoryPath) {
    return;
  }

  fs.rmSync(directoryPath, { recursive: true, force: true });
}

function getTableColumns(database, tableName) {
  return database.prepare(`PRAGMA table_info(${tableName})`).all().map((row) => row.name);
}

function getSharedColumns(database, backupDatabase, tableName) {
  const currentColumns = getTableColumns(database, tableName);
  const backupColumns = new Set(getTableColumns(backupDatabase, tableName));
  return currentColumns.filter((column) => backupColumns.has(column));
}

function findExtractedStorageRoot(extractDir, meta) {
  const candidates = [
    meta?.storageRoot ? path.basename(meta.storageRoot) : null,
    path.basename(storage.rootDir),
  ].filter(Boolean);

  for (const candidate of candidates) {
    const candidatePath = path.join(extractDir, candidate);
    if (fs.existsSync(candidatePath) && fs.statSync(candidatePath).isDirectory()) {
      return candidatePath;
    }
  }

  return null;
}

function readBackupMeta(extractDir) {
  const metaPath = path.join(extractDir, 'backup-meta.json');
  if (!fs.existsSync(metaPath)) {
    return {};
  }

  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch (_error) {
    return {};
  }
}

function createRestoreService({ database, backupService }) {
  return {
    async restoreBackup({ backupZipPath }) {
      if (!backupZipPath || !fs.existsSync(backupZipPath)) {
        throw createHttpError(400, '未找到可恢复的备份文件。');
      }

      const extractDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lan-share-restore-'));
      let backupDatabase = null;
      let transactionActive = false;
      const stagedDirectories = [];
      const swappedDirectories = [];

      try {
        const restorePointPath = path.join(
          storage.restorePointsDir,
          `restore-point-before-import-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`,
        );
        const restorePoint = await backupService.writeBackupArchiveToFile(restorePointPath);

        const zip = new AdmZip(backupZipPath);
        zip.extractAllTo(extractDir, true);

        const meta = readBackupMeta(extractDir);
        const extractedStorageRoot = findExtractedStorageRoot(extractDir, meta);
        if (!extractedStorageRoot) {
          throw createHttpError(400, '备份 ZIP 结构不正确，未找到存储目录。');
        }

        const backupDatabasePath = path.join(
          extractedStorageRoot,
          path.basename(meta.databasePath || storage.databasePath),
        );
        if (!fs.existsSync(backupDatabasePath)) {
          throw createHttpError(400, '备份 ZIP 中缺少数据库文件。');
        }

        backupDatabase = new DatabaseSync(backupDatabasePath);
        const restoredUploadsDir = path.join(extractedStorageRoot, path.basename(storage.uploadsDir));
        const restoredJournalDir = path.join(extractedStorageRoot, path.basename(storage.journalDir));
        stagedDirectories.push({
          targetDir: storage.uploadsDir,
          stagedDir: stageStorageDirectory(restoredUploadsDir, storage.uploadsDir),
        });
        stagedDirectories.push({
          targetDir: storage.journalDir,
          stagedDir: stageStorageDirectory(restoredJournalDir, storage.journalDir),
        });
        const sharedColumnsByTable = Object.fromEntries(
          TABLE_NAMES.map((tableName) => [tableName, getSharedColumns(database, backupDatabase, tableName)]),
        );

        database.exec('PRAGMA wal_checkpoint(FULL);');
        database.exec('PRAGMA foreign_keys = OFF;');
        database.exec('BEGIN IMMEDIATE;');
        transactionActive = true;

        try {
          TABLE_NAMES.forEach((tableName) => {
            database.prepare(`DELETE FROM ${tableName}`).run();
          });

          TABLE_NAMES.forEach((tableName) => {
            const sharedColumns = sharedColumnsByTable[tableName] || [];
            if (!sharedColumns.length) {
              return;
            }

            const columnsSql = sharedColumns.join(', ');
            const placeholdersSql = sharedColumns.map(() => '?').join(', ');
            const rows = backupDatabase.prepare(`
              SELECT ${columnsSql}
              FROM ${tableName}
            `).all();

            if (!rows.length) {
              return;
            }

            const insertStatement = database.prepare(`
              INSERT INTO ${tableName} (${columnsSql})
              VALUES (${placeholdersSql})
            `);

            rows.forEach((row) => {
              insertStatement.run(...sharedColumns.map((column) => row[column]));
            });
          });
          stagedDirectories.forEach((plan) => {
            const backupDir = swapStagedDirectory(plan.targetDir, plan.stagedDir);
            swappedDirectories.push({
              targetDir: plan.targetDir,
              backupDir,
            });
          });
          database.exec('COMMIT;');
          transactionActive = false;
        } catch (error) {
          if (transactionActive) {
            try {
              database.exec('ROLLBACK;');
            } catch (_rollbackError) {
              //
            }
            transactionActive = false;
          }

          swappedDirectories.slice().reverse().forEach((plan) => {
            try {
              restoreSwappedDirectory(plan.targetDir, plan.backupDir);
            } catch (_restoreError) {
              //
            }
          });
          throw error;
        } finally {
          database.exec('PRAGMA foreign_keys = ON;');
        }
        swappedDirectories.forEach((plan) => {
          cleanupTempDirectory(plan.backupDir);
        });

        return {
          restorePoint,
          importedAt: new Date().toISOString(),
        };
      } finally {
        if (backupDatabase) {
          try {
            backupDatabase.close();
          } catch (_error) {
            //
          }
        }

        fs.rmSync(extractDir, { recursive: true, force: true });
        stagedDirectories.forEach((plan) => {
          cleanupTempDirectory(plan.stagedDir);
        });
        swappedDirectories.forEach((plan) => {
          cleanupTempDirectory(plan.backupDir);
        });
      }
    },
  };
}

module.exports = {
  createRestoreService,
};
