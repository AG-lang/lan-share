const test = require('node:test');
const assert = require('node:assert/strict');
const { createJournalService } = require('../src/services/journalService');

function createRepositoryStub() {
  const calls = [];

  const activeEntries = [
    {
      id: 'a1',
      title: 'Active',
      content: 'content',
      excerpt: 'content',
      entryDate: '2026-03-13',
      folderPath: 'Inbox',
      tags: ['work'],
      favorite: true,
      pinned: false,
      createdAt: '2026-03-13T00:00:00.000Z',
      updatedAt: '2026-03-13T00:00:00.000Z',
      deletedAt: null,
      attachmentCount: 0,
    },
  ];
  const trashEntries = [
    {
      id: 't1',
      title: 'Trash',
      content: 'trash',
      excerpt: 'trash',
      entryDate: '2026-03-12',
      folderPath: 'Inbox',
      tags: [],
      favorite: false,
      pinned: false,
      createdAt: '2026-03-12T00:00:00.000Z',
      updatedAt: '2026-03-12T00:00:00.000Z',
      deletedAt: '2026-03-13T00:00:00.000Z',
      attachmentCount: 0,
    },
  ];

  return {
    calls,
    repository: {
      listEntries(query = {}) {
        calls.push({ fn: 'listEntries', query });
        return query.view === 'trash' ? trashEntries.slice() : activeEntries.slice();
      },
      countEntries(query = {}) {
        calls.push({ fn: 'countEntries', query });
        return query.view === 'trash' ? trashEntries.length : activeEntries.length;
      },
      countDistinctFolders() {
        calls.push({ fn: 'countDistinctFolders' });
        return 1;
      },
      getById() {
        return null;
      },
      listAttachments() {
        return [];
      },
      listRevisions() {
        return [];
      },
      insertEntry() {
        throw new Error('not used');
      },
      updateEntry() {
        throw new Error('not used');
      },
      moveToTrash() {
        throw new Error('not used');
      },
      restoreEntry() {
        throw new Error('not used');
      },
      deleteEntryForever() {
        throw new Error('not used');
      },
      insertAttachments() {
        throw new Error('not used');
      },
      getAttachmentById() {
        return null;
      },
      deleteAttachment() {
        return null;
      },
      listTemplates() {
        return [];
      },
      insertTemplate() {
        throw new Error('not used');
      },
      deleteTemplate() {
        return null;
      },
      insertRevision() {
        throw new Error('not used');
      },
      trimRevisions() {},
      getRevisionById() {
        return null;
      },
      renameFolder() {
        return [];
      },
      moveFolderToFolder() {
        return [];
      },
    },
  };
}

test('journal listEntries only fetches the requested view entries', () => {
  const { repository, calls } = createRepositoryStub();
  const service = createJournalService({
    journalRepository: repository,
    itemsService: {},
  });

  const activeResult = service.listEntries({ view: 'active' });
  assert.equal(activeResult.entries.length, 1);
  assert.equal(activeResult.folders.length, 1);

  const activeListCalls = calls.filter((call) => call.fn === 'listEntries');
  assert.equal(activeListCalls.length, 1);
  assert.equal(activeListCalls[0].query.view, 'active');

  calls.length = 0;

  const trashResult = service.listEntries({ view: 'trash' });
  assert.equal(trashResult.entries.length, 1);
  assert.deepEqual(trashResult.folders, []);
  assert.deepEqual(trashResult.tags, []);
  assert.deepEqual(trashResult.calendar, []);

  const trashListCalls = calls.filter((call) => call.fn === 'listEntries');
  assert.equal(trashListCalls.length, 1);
  assert.equal(trashListCalls[0].query.view, 'trash');
});
