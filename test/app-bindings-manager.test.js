const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createControl(extra = {}) {
  const listeners = new Map();

  return {
    value: '',
    checked: false,
    disabled: false,
    hidden: false,
    innerHTML: '',
    files: [],
    listeners,
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
    dispatch(type, event = {}) {
      const handler = listeners.get(type);
      if (handler) {
        handler({
          preventDefault() {},
          defaultPrevented: false,
          key: '',
          target: this,
          dataTransfer: { files: [], types: [] },
          ...event,
        });
      }
    },
    click() {
      this.dispatch('click');
    },
    focus() {},
  };
}

test('access state button can run custom owner navigation action', async () => {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'features', 'appBindingsManager.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');

  const documentControl = createControl();
  const window = {
    document: documentControl,
    clearTimeout,
    setTimeout,
    Promise,
    LanShareButtonLoading: {
      start() {
        throw new Error('loading indicator should not run for navigate action');
      },
    },
  };

  const context = vm.createContext({
    window,
    document: documentControl,
    console,
    Promise,
    Set,
    clearTimeout,
    setTimeout,
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });

  let customActionCount = 0;
  let refreshCallCount = 0;

  const accessStateRefreshBtn = createControl();
  const manager = window.createLanShareAppBindingsManager({
    state: {
      pagination: {
        page: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      },
      selectedItemIds: new Set(),
    },
    senderInput: createControl(),
    deviceNameInput: createControl(),
    sendMessageBtn: createControl(),
    uploadBtn: createControl(),
    fileInput: createControl(),
    fileNote: createControl(),
    clearQueueBtn: createControl(),
    uploadQueue: createControl(),
    refreshBtn: createControl(),
    readClipboardTextBtn: createControl(),
    readClipboardImageBtn: createControl(),
    accessStateRefreshBtn,
    getAccessStatePrimaryAction() {
      return {
        useLoading: false,
        run() {
          customActionCount += 1;
          return Promise.resolve();
        },
      };
    },
    dropZone: createControl(),
    pasteZone: createControl(),
    activeViewBtn: createControl(),
    trashViewBtn: createControl(),
    searchInput: createControl(),
    senderFilter: createControl(),
    typeFilter: createControl(),
    groupBySelect: createControl(),
    todoFilter: createControl(),
    tagFilterInput: createControl(),
    dateFromInput: createControl(),
    dateToInput: createControl(),
    pinnedOnlyToggle: createControl(),
    favoriteOnlyToggle: createControl(),
    clearTrashBtn: createControl(),
    pageSizeSelect: createControl({ value: '50' }),
    prevPageBtn: createControl(),
    nextPageBtn: createControl(),
    selectVisibleBtn: createControl(),
    clearSelectionBtn: createControl(),
    batchTodoStatusSelect: createControl(),
    applyBatchTodoBtn: createControl(),
    addBatchTagsBtn: createControl(),
    replaceBatchTagsBtn: createControl(),
    clearBatchTagsBtn: createControl(),
    batchDownloadZipBtn: createControl(),
    batchTrashBtn: createControl(),
    batchRestoreBtn: createControl(),
    batchDeleteBtn: createControl(),
    closeEditBtn: createControl(),
    cancelEditBtn: createControl(),
    editForm: createControl(),
    editDialog: createControl(),
    messageText: createControl(),
    urlsEl: createControl(),
    dashboard: {
      clearStats() {},
    },
    setActionAvailability() {},
    updateViewControls() {},
    renderFeedNotice() {},
    loadConfig() {
      return Promise.resolve();
    },
    loadItems() {
      return Promise.resolve();
    },
    refreshApp() {
      refreshCallCount += 1;
      return Promise.resolve();
    },
    switchView() {
      return Promise.resolve();
    },
    changeItemsPage() {
      return Promise.resolve();
    },
    changeItemsPageSize() {
      return Promise.resolve();
    },
    renderVisibleItems() {},
    getVisibleFilteredItems() {
      return [];
    },
    clearSelection() {},
    clearTrash() {
      return Promise.resolve();
    },
    applySelectedTodoStatus() {
      return Promise.resolve();
    },
    applySelectedTags() {
      return Promise.resolve();
    },
    downloadSelectedFilesZip() {
      return Promise.resolve();
    },
    getSelectedIds() {
      return [];
    },
    runBulkItemAction() {
      return Promise.resolve();
    },
    uploadFiles() {},
    readClipboardText() {
      return Promise.resolve();
    },
    readClipboardImages() {
      return Promise.resolve();
    },
    handleClipboardPaste() {
      return Promise.resolve();
    },
    toggleDropZone() {},
    resetQueueEmptyState() {},
    closeEditDialog() {},
    saveEdit() {},
    sendMessage() {},
    showError(error) {
      throw error;
    },
  });

  manager.bindEvents();
  accessStateRefreshBtn.click();
  await Promise.resolve();

  assert.equal(customActionCount, 1);
  assert.equal(refreshCallCount, 0);
});
