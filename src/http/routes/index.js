const express = require('express');
const { requireApprovedDevice, requireOwnerDevice } = require('../middleware/auth');
const { createConfigRoutes } = require('./configRoutes');
const { createSessionRoutes } = require('./sessionRoutes');
const { createRecoveryRoutes } = require('./recoveryRoutes');
const { createGuestDropRoutes } = require('./guestDropRoutes');
const { createItemsRoutes } = require('./itemsRoutes');
const { createDownloadRoutes } = require('./downloadRoutes');
const { createBackupRoutes } = require('./backupRoutes');
const { createDevicesRoutes } = require('./devicesRoutes');
const { createStatsRoutes } = require('./statsRoutes');
const { createOwnerToolsRoutes } = require('./ownerToolsRoutes');
const { createBookmarkletRoutes } = require('./bookmarkletRoutes');
const { createJournalRoutes } = require('./journalRoutes');

function createApiRouter({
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
}) {
  const router = express.Router();

  router.use(createConfigRoutes());
  router.use(createSessionRoutes(devicesService, realtimeHub));
  router.use(createRecoveryRoutes(devicesService, realtimeHub));
  router.use(createGuestDropRoutes({
    guestDropService,
    realtimeHub,
    uploader,
  }));
  router.use(createBookmarkletRoutes(itemsService, devicesService, realtimeHub));

  router.use(requireApprovedDevice);
  router.use(createItemsRoutes(itemsService, realtimeHub, uploader));
  router.use(createJournalRoutes({
    journalService,
    journalUploader,
    realtimeHub,
  }));
  router.use(createDownloadRoutes(downloadsService));
  router.use(createStatsRoutes(statsService));

  router.use(requireOwnerDevice);
  router.use(createDevicesRoutes(devicesService, realtimeHub));
  router.use(createOwnerToolsRoutes(settingsService, maintenanceService, autoBackupService, realtimeHub));
  router.use(createBackupRoutes({
    backupService,
    restoreService,
    backupImportUploader,
    devicesService,
    realtimeHub,
  }));

  return router;
}

module.exports = {
  createApiRouter,
};
