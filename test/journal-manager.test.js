const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createElementStub() {
  const listeners = new Map();

  return {
    value: '',
    textContent: '',
    innerHTML: '',
    hidden: false,
    checked: false,
    disabled: false,
    dataset: {},
    className: '',
    style: {},
    appendChild(child) {
      return child;
    },
    addEventListener(type, handler) {
      const list = listeners.get(type) || [];
      list.push(handler);
      listeners.set(type, list);
    },
    async trigger(type, event = {}) {
      const list = listeners.get(type) || [];
      for (const handler of list) {
        await handler({
          preventDefault() {},
          stopPropagation() {},
          target: this,
          currentTarget: this,
          ...event,
        });
      }
    },
    classList: {
      add() {},
      remove() {},
      toggle() {},
    },
    setAttribute() {},
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    showModal() {},
    close() {},
    remove() {},
    click() {},
  };
}

function createElements() {
  const keys = [
    'section', 'newEntryBtn', 'continueTodayBtn', 'emptyCreateBtn', 'fabBtn', 'quickNoteInput', 'quickNoteBtn',
    'viewTodayBtn', 'viewRecentBtn', 'viewTimelineBtn', 'viewFoldersBtn', 'viewFavoritesBtn', 'viewCalendarBtn', 'viewTrashBtn',
    'searchInput', 'folderFilterSelect', 'tagFilterInput', 'tagPanelHint', 'tagList', 'folderToolbar', 'createFolderBtn',
    'monthToolbar', 'monthPrevBtn', 'monthNextBtn', 'monthLabel', 'calendarGrid', 'folderList', 'entryList', 'emptyState',
    'editorForm', 'autosaveStatus', 'wordCount', 'exportCurrentBtn', 'exportZipBtn', 'titleInput', 'dateInput', 'folderInput',
    'folderSuggestions', 'tagsInput', 'templateSelect', 'applyTemplateBtn', 'saveTemplateBtn', 'modeEditBtn', 'modePreviewBtn',
    'modeSplitBtn', 'mdHeadingBtn', 'mdBoldBtn', 'mdItalicBtn', 'mdListBtn', 'mdTaskBtn', 'mdQuoteBtn', 'mdCodeBtn',
    'mdLinkBtn', 'mdDividerBtn', 'contentInput', 'markdownStage', 'markdownPreviewPane', 'markdownToc', 'markdownPreview',
    'archiveHintBtn', 'addAttachmentBtn', 'attachmentInput', 'favoriteToggle', 'pinnedToggle', 'deleteEntryBtn', 'restoreEntryBtn',
    'deleteForeverBtn', 'attachmentsList', 'revisionsDetails', 'revisionsList', 'archiveDialog', 'archiveForm', 'closeArchiveBtn',
    'cancelArchiveBtn', 'archiveFolderInput', 'archiveTagsInput',
  ];

  return Object.fromEntries(keys.map((key) => [key, createElementStub()]));
}

function createStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
  };
}

function loadJournalManager({ storedValues = {} } = {}) {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'features', 'journalManager.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');
  const elements = createElements();
  const fetchCalls = [];
  const window = {
    localStorage: createStorage(storedValues),
    document: {
      createElement() {
        return createElementStub();
      },
      querySelector() {
        return createElementStub();
      },
    },
    LanShareToasts: {
      warning() {},
      info() {},
    },
    confirm() {
      return true;
    },
    prompt() {
      return '';
    },
    setTimeout(fn) {
      return fn();
    },
    clearTimeout() {},
  };

  const context = vm.createContext({
    window,
    console,
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });

  const manager = window.createLanShareJournalManager({
    ensureApprovedSession: async () => ({ allowed: true }),
    fetchJson: async (url) => {
      fetchCalls.push(url);
      if (url === '/api/journal/entries?view=active') {
        return {
          entries: [],
          folders: [],
          tags: [],
          calendar: [],
        };
      }
      if (url === '/api/journal/entries?view=trash') {
        return {
          entries: [],
        };
      }
      throw new Error(`Unexpected fetch: ${url}`);
    },
    showError(error) {
      throw error;
    },
    elements,
  });

  return {
    elements,
    fetchCalls,
    manager,
  };
}

test('journal manager loads trash entries on demand', async () => {
  const { manager, elements, fetchCalls } = loadJournalManager();
  manager.bind();
  await manager.initialize();

  assert.deepEqual(fetchCalls, ['/api/journal/entries?view=active']);

  await elements.viewTrashBtn.trigger('click');
  assert.deepEqual(fetchCalls, [
    '/api/journal/entries?view=active',
    '/api/journal/entries?view=trash',
  ]);
});

test('journal manager can initialize directly into trash view without loading active entries', async () => {
  const { manager, fetchCalls } = loadJournalManager({
    storedValues: {
      'lan-share-journal-view-v3': 'trash',
    },
  });
  manager.bind();
  await manager.initialize();

  assert.deepEqual(fetchCalls, ['/api/journal/entries?view=trash']);
});
