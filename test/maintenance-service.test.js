const test = require('node:test');
const assert = require('node:assert/strict');
const { createMaintenanceService } = require('../src/services/maintenanceService');

test('maintenance service reports cleanup results through the registered handler', () => {
  const deletedIds = ['a', 'b'];
  const deletedJournalIds = ['j1'];
  const removedItems = deletedIds.map((id) => ({ id }));
  const removedEntries = deletedJournalIds.map((id) => ({ id }));
  const results = [];

  const service = createMaintenanceService({
    settingsService: {
      getCleanupSettings() {
        return {
          trashRetentionDays: 7,
          accessLogRetentionDays: 30,
          maxStoredAccessLogs: 50,
        };
      },
    },
    itemsRepository: {
      getDeletedIdsBefore() {
        return deletedIds;
      },
    },
    itemsService: {
      deleteForever(ids) {
        assert.deepEqual(ids, deletedIds);
        return removedItems;
      },
    },
    journalRepository: {
      getDeletedIdsBefore() {
        return deletedJournalIds;
      },
    },
    journalService: {
      deleteEntriesForever(ids) {
        assert.deepEqual(ids, deletedJournalIds);
        return removedEntries;
      },
    },
    accessLogsRepository: {
      deleteOlderThan() {
        return 3;
      },
      trimToLimit(limit) {
        assert.equal(limit, 50);
        return 2;
      },
    },
  });

  service.setResultHandler((result) => {
    results.push(result);
  });

  const result = service.runCleanup();

  assert.equal(result.deletedTrashCount, 2);
  assert.equal(result.deletedJournalCount, 1);
  assert.equal(result.expiredAccessLogsRemoved, 3);
  assert.equal(result.trimmedAccessLogsRemoved, 2);
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], result);
});
