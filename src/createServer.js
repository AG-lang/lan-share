const express = require('express');
const http = require('http');
const { app: appConfig, storage } = require('./config');
const { getDatabase } = require('./db/database');
const { createItemsRepository } = require('./db/repositories/itemsRepository');
const { createDevicesRepository } = require('./db/repositories/devicesRepository');
const { createAccessLogsRepository } = require('./db/repositories/accessLogsRepository');
const { createSettingsRepository } = require('./db/repositories/settingsRepository');
const { createJournalRepository } = require('./db/repositories/journalRepository');
const { createItemsService } = require('./services/itemsService');
const { createDevicesService } = require('./services/devicesService');
const { createStatsService } = require('./services/statsService');
const { createSettingsService } = require('./services/settingsService');
const { createMaintenanceService } = require('./services/maintenanceService');
const { createDownloadsService } = require('./services/downloadsService');
const { createBackupService } = require('./services/backupService');
const { createRestoreService } = require('./services/restoreService');
const { createAutoBackupService } = require('./services/autoBackupService');
const { createGuestDropService } = require('./services/guestDropService');
const { createJournalService } = require('./services/journalService');
const { createRealtimeHub } = require('./realtime/createRealtimeHub');
const { createUploader } = require('./uploads/createUploader');
const { createBackupImportUploader } = require('./uploads/createBackupImportUploader');
const { createJournalUploader } = require('./uploads/createJournalUploader');
const { createDeviceContextMiddleware } = require('./http/middleware/deviceContext');
const { requireApprovedDevice } = require('./http/middleware/auth');
const { errorHandler } = require('./http/middleware/errorHandler');
const { createApiRouter } = require('./http/routes');

function createServer() {
  const database = getDatabase();
  const itemsRepository = createItemsRepository(database);
  const devicesRepository = createDevicesRepository(database);
  const accessLogsRepository = createAccessLogsRepository(database);
  const settingsRepository = createSettingsRepository(database);
  const journalRepository = createJournalRepository(database);

  const itemsService = createItemsService(itemsRepository);
  const settingsService = createSettingsService(settingsRepository);
  const devicesService = createDevicesService(devicesRepository, accessLogsRepository, settingsService);
  const statsService = createStatsService(itemsService, devicesService);
  const guestDropService = createGuestDropService({
    settingsService,
    itemsService,
  });
  const journalService = createJournalService({
    journalRepository,
    itemsService,
  });
  const maintenanceService = createMaintenanceService({
    settingsService,
    itemsRepository,
    itemsService,
    accessLogsRepository,
    journalRepository,
    journalService,
  });
  const downloadsService = createDownloadsService(itemsRepository);
  const backupService = createBackupService(database);
  const restoreService = createRestoreService({
    database,
    backupService,
  });
  const autoBackupService = createAutoBackupService({
    settingsService,
    backupService,
  });
  const uploader = createUploader();
  const backupImportUploader = createBackupImportUploader();
  const journalUploader = createJournalUploader();

  const app = express();
  const server = http.createServer(app);
  const realtimeHub = createRealtimeHub(server, devicesService);
  const attachDeviceContext = createDeviceContextMiddleware(devicesService);
  maintenanceService.setResultHandler?.((result) => {
    if (result.deletedTrashCount > 0) {
      realtimeHub.broadcast('items:changed', { reason: 'cleanup-trash' });
    }
    if (result.deletedJournalCount > 0) {
      realtimeHub.broadcast('journal:changed', { reason: 'cleanup-trash' });
    }
    if ((result.expiredAccessLogsRemoved + result.trimmedAccessLogsRemoved) > 0) {
      realtimeHub.broadcast('access:changed', { reason: 'cleanup-access-logs' });
    }
  });

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(attachDeviceContext);

  app.use('/uploads', requireApprovedDevice, express.static(storage.uploadsDir));
  app.use('/journal-assets', requireApprovedDevice, express.static(storage.journalAttachmentsDir));
  app.use('/api', createApiRouter({
    devicesService,
    itemsService,
    journalService,
    statsService,
    settingsService,
    guestDropService,
    autoBackupService,
    maintenanceService,
    downloadsService,
    backupService,
    restoreService,
    backupImportUploader,
    journalUploader,
    realtimeHub,
    uploader,
  }));
  app.use(express.static(appConfig.publicDir));
  app.use(errorHandler);

  return {
    app,
    autoBackupService,
    maintenanceService,
    server,
  };
}

module.exports = {
  createServer,
};
