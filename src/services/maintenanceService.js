function createCutoffIso(retentionDays) {
  if (!Number.isInteger(retentionDays) || retentionDays <= 0) {
    return null;
  }

  return new Date(Date.now() - (retentionDays * 24 * 60 * 60 * 1000)).toISOString();
}

function createMaintenanceService({
  settingsService,
  itemsRepository,
  itemsService,
  accessLogsRepository,
  journalRepository,
  journalService,
}) {
  let timer = null;
  let resultHandler = null;

  return {
    runCleanup() {
      const cleanupSettings = settingsService.getCleanupSettings();
      const trashCutoffIso = createCutoffIso(cleanupSettings.trashRetentionDays);
      const accessLogsCutoffIso = createCutoffIso(cleanupSettings.accessLogRetentionDays);

      const trashIds = trashCutoffIso
        ? itemsRepository.getDeletedIdsBefore(trashCutoffIso)
        : [];
      const deletedTrashItems = trashIds.length
        ? itemsService.deleteForever(trashIds)
        : [];
      const journalTrashIds = trashCutoffIso && journalRepository?.getDeletedIdsBefore
        ? journalRepository.getDeletedIdsBefore(trashCutoffIso)
        : [];
      const deletedJournalEntries = journalTrashIds.length
        ? journalService.deleteEntriesForever(journalTrashIds)
        : [];

      const expiredAccessLogsRemoved = accessLogsCutoffIso
        ? accessLogsRepository.deleteOlderThan(accessLogsCutoffIso)
        : 0;
      const trimmedAccessLogsRemoved = accessLogsRepository.trimToLimit(cleanupSettings.maxStoredAccessLogs);

      const result = {
        deletedTrashCount: deletedTrashItems.length,
        deletedJournalCount: deletedJournalEntries.length,
        expiredAccessLogsRemoved,
        trimmedAccessLogsRemoved,
        cleanupSettings,
        executedAt: new Date().toISOString(),
      };

      if (typeof resultHandler === 'function') {
        try {
          resultHandler(result);
        } catch (error) {
          console.error('[maintenance] cleanup result handler failed', error);
        }
      }

      return result;
    },

    start() {
      if (timer) {
        return;
      }

      timer = setInterval(() => {
        try {
          this.runCleanup();
        } catch (error) {
          console.error('[maintenance] scheduled cleanup failed', error);
        }
      }, 60 * 60 * 1000);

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

    setResultHandler(handler) {
      resultHandler = typeof handler === 'function' ? handler : null;
    },
  };
}

module.exports = {
  createMaintenanceService,
};
