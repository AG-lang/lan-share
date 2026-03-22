const express = require('express');
const { createRateLimit } = require('../middleware/rateLimit');

function createOwnerToolsRoutes(settingsService, maintenanceService, autoBackupService, realtimeHub) {
  const router = express.Router();
  const rotateRecoveryCodeLimiter = createRateLimit({
    windowMs: 10 * 60 * 1000,
    maxRequests: 6,
    message: '恢复码轮换过于频繁，请稍后再试。',
    keySelector: (request) => `rotate-recovery-code:${request.device?.id || request.deviceId || 'owner'}`,
  });
  const runCleanupLimiter = createRateLimit({
    windowMs: 5 * 60 * 1000,
    maxRequests: 8,
    message: '手动清理执行过于频繁，请稍后再试。',
    keySelector: (request) => `run-cleanup:${request.device?.id || request.deviceId || 'owner'}`,
  });
  const rotateGuestDropLimiter = createRateLimit({
    windowMs: 10 * 60 * 1000,
    maxRequests: 6,
    message: '访客投递链接轮换过于频繁，请稍后再试。',
    keySelector: (request) => `rotate-guest-drop:${request.device?.id || request.deviceId || 'owner'}`,
  });
  const runAutoBackupLimiter = createRateLimit({
    windowMs: 10 * 60 * 1000,
    maxRequests: 4,
    message: '手动自动备份执行过于频繁，请稍后再试。',
    keySelector: (request) => `run-auto-backup:${request.device?.id || request.deviceId || 'owner'}`,
  });
  const openAutoBackupFolderLimiter = createRateLimit({
    windowMs: 5 * 60 * 1000,
    maxRequests: 12,
    message: '打开备份目录操作过于频繁，请稍后再试。',
    keySelector: (request) => `open-auto-backup-folder:${request.device?.id || request.deviceId || 'owner'}`,
  });

  router.get('/owner-tools', (_request, response) => {
    response.json(settingsService.getOwnerToolsState());
  });

  router.patch('/owner-tools/cleanup', (request, response, next) => {
    try {
      const cleanupSettings = settingsService.updateCleanupSettings({
        trashRetentionDays: request.body.trashRetentionDays,
        accessLogRetentionDays: request.body.accessLogRetentionDays,
        maxStoredAccessLogs: request.body.maxStoredAccessLogs,
      });

      response.json({ cleanupSettings });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/owner-tools/guest-drop', (request, response, next) => {
    try {
      const guestDrop = settingsService.updateGuestDropSettings({
        enabled: request.body.enabled,
      });

      response.json({ guestDrop });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/owner-tools/auto-backup', (request, response, next) => {
    try {
      const autoBackup = settingsService.updateAutoBackupSettings({
        enabled: request.body.enabled,
        intervalDays: request.body.intervalDays,
      });

      response.json({ autoBackup });
    } catch (error) {
      next(error);
    }
  });

  router.get('/owner-tools/auto-backup/files', (_request, response, next) => {
    try {
      response.json({
        files: autoBackupService.listBackups(),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/owner-tools/auto-backup/files/:name/download', (request, response, next) => {
    try {
      const backupFile = autoBackupService.getBackupFile(request.params.name);
      response.download(backupFile.fullPath, backupFile.name);
    } catch (error) {
      next(error);
    }
  });

  router.post('/owner-tools/recovery-code/rotate', rotateRecoveryCodeLimiter, (_request, response) => {
    const recoveryCode = settingsService.rotateOwnerRecoveryCode();
    response.json({ recoveryCode });
  });

  router.post('/owner-tools/guest-drop/rotate', rotateGuestDropLimiter, (_request, response) => {
    const guestDrop = settingsService.rotateGuestDropToken();
    response.json({ guestDrop });
  });

  router.post('/owner-tools/auto-backup/run', runAutoBackupLimiter, async (_request, response, next) => {
    try {
      const result = await autoBackupService.runNow();
      response.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/owner-tools/auto-backup/open-folder', openAutoBackupFolderLimiter, (_request, response, next) => {
    try {
      const result = autoBackupService.openBackupDirectory();
      response.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/owner-tools/run-cleanup', runCleanupLimiter, (_request, response, next) => {
    try {
      const result = maintenanceService.runCleanup();
      response.json({ result });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createOwnerToolsRoutes,
};
