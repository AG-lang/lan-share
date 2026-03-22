const express = require('express');
const fs = require('fs');
const { getRequestIp } = require('../../utils/network');
const { createHttpError } = require('../../utils/httpError');
const { createRateLimit } = require('../middleware/rateLimit');
const { pipeArchiveResponse } = require('../utils/pipeArchiveResponse');

function createBackupRoutes({ backupService, restoreService, backupImportUploader, devicesService, realtimeHub }) {
  const router = express.Router();
  const importBackupLimiter = createRateLimit({
    windowMs: 10 * 60 * 1000,
    maxRequests: 3,
    message: '备份导入操作过于频繁，请稍后再试。',
    keySelector: (request) => `import-backup:${request.device?.id || request.deviceId || getRequestIp(request)}`,
  });

  router.get('/owner-tools/export-backup', (_request, response, next) => {
    try {
      const { archive, filename } = backupService.createBackupArchive();

      response.setHeader('Content-Type', 'application/zip');
      response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      pipeArchiveResponse(archive, response, next);
    } catch (error) {
      next(error);
    }
  });

  router.post('/owner-tools/import-backup', importBackupLimiter, backupImportUploader.single('backup'), async (request, response, next) => {
    const uploadedFilePath = request.file?.path;

    try {
      if (!request.file) {
        throw createHttpError(400, '请先选择备份 ZIP 文件。');
      }

      const keepCurrentDeviceOwner = request.body.keepCurrentDeviceOwner !== 'false';
      const result = await restoreService.restoreBackup({
        backupZipPath: request.file.path,
      });

      let session = null;
      if (keepCurrentDeviceOwner) {
        session = devicesService.ensureOwnerDevice({
          deviceId: request.device?.id,
          deviceName: request.device?.name,
          ip: getRequestIp(request),
          userAgent: request.get('user-agent') || '',
          authToken: request.deviceToken,
          detail: '导入备份后保持当前设备为主设备',
        });
      }

      realtimeHub.broadcast('items:changed', { reason: 'backup-imported' });
      realtimeHub.broadcast('devices:changed', { reason: 'backup-imported' });
      realtimeHub.broadcast('access:changed', { reason: 'backup-imported' });

      response.json({
        result,
        keepCurrentDeviceOwner,
        session,
      });
    } catch (error) {
      next(error);
    } finally {
      if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
        fs.rmSync(uploadedFilePath, { force: true });
      }
    }
  });

  return router;
}

module.exports = {
  createBackupRoutes,
};
