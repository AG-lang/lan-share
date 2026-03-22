const senderInput = document.querySelector('#sender');
const deviceNameInput = document.querySelector('#deviceName');
const messageText = document.querySelector('#messageText');
const sendMessageBtn = document.querySelector('#sendMessageBtn');
const fileInput = document.querySelector('#fileInput');
const folderInput = document.querySelector('#folderInput');
const fileNote = document.querySelector('#fileNote');
const uploadBtn = document.querySelector('#uploadBtn');
const pickFolderBtn = document.querySelector('#pickFolderBtn');
const clearQueueBtn = document.querySelector('#clearQueueBtn');
const refreshBtn = document.querySelector('#refreshBtn');
const readClipboardTextBtn = document.querySelector('#readClipboardTextBtn');
const readClipboardImageBtn = document.querySelector('#readClipboardImageBtn');
const feed = document.querySelector('#feed');
const urlsEl = document.querySelector('#urls');
const socketStatusEl = document.querySelector('#socketStatus');
const accessStateBanner = document.querySelector('#accessStateBanner');
const accessStateBadge = document.querySelector('#accessStateBadge');
const accessStateTitle = document.querySelector('#accessStateTitle');
const accessStateMessage = document.querySelector('#accessStateMessage');
const accessStateHint = document.querySelector('#accessStateHint');
const accessStateList = document.querySelector('#accessStateList');
const accessStateIllustration = document.querySelector('#accessStateIllustration');
const accessStateRefreshBtn = document.querySelector('#accessStateRefreshBtn');
const dropZone = document.querySelector('#dropZone');
const pasteZone = document.querySelector('#pasteZone');
const uploadQueue = document.querySelector('#uploadQueue');
const itemTemplate = document.querySelector('#itemTemplate');
const uploadJobTemplate = document.querySelector('#uploadJobTemplate');
const activeViewBtn = document.querySelector('#activeViewBtn');
const trashViewBtn = document.querySelector('#trashViewBtn');
const searchInput = document.querySelector('#searchInput');
const senderFilter = document.querySelector('#senderFilter');
const typeFilter = document.querySelector('#typeFilter');
const groupBySelect = document.querySelector('#groupBySelect');
const todoFilter = document.querySelector('#todoFilter');
const tagFilterInput = document.querySelector('#tagFilterInput');
const dateFromInput = document.querySelector('#dateFromInput');
const dateToInput = document.querySelector('#dateToInput');
const pinnedOnlyToggle = document.querySelector('#pinnedOnlyToggle');
const favoriteOnlyToggle = document.querySelector('#favoriteOnlyToggle');
const recordBatchDetails = document.querySelector('#recordBatchDetails');
const recordBatchTitle = document.querySelector('#recordBatchTitle');
const recordBatchHint = document.querySelector('#recordBatchHint');
const recordDangerPanel = document.querySelector('#recordDangerPanel');
const clearTrashBtn = document.querySelector('#clearTrashBtn');
const selectionSummary = document.querySelector('#selectionSummary');
const selectVisibleBtn = document.querySelector('#selectVisibleBtn');
const clearSelectionBtn = document.querySelector('#clearSelectionBtn');
const batchTodoStatusSelect = document.querySelector('#batchTodoStatusSelect');
const applyBatchTodoBtn = document.querySelector('#applyBatchTodoBtn');
const batchTagsInput = document.querySelector('#batchTagsInput');
const addBatchTagsBtn = document.querySelector('#addBatchTagsBtn');
const replaceBatchTagsBtn = document.querySelector('#replaceBatchTagsBtn');
const clearBatchTagsBtn = document.querySelector('#clearBatchTagsBtn');
const batchDownloadZipBtn = document.querySelector('#batchDownloadZipBtn');
const batchTrashBtn = document.querySelector('#batchTrashBtn');
const batchRestoreBtn = document.querySelector('#batchRestoreBtn');
const batchDeleteBtn = document.querySelector('#batchDeleteBtn');
const feedMeta = document.querySelector('#feedMeta');
const pageSizeSelect = document.querySelector('#pageSizeSelect');
const prevPageBtn = document.querySelector('#prevPageBtn');
const pageIndicator = document.querySelector('#pageIndicator');
const nextPageBtn = document.querySelector('#nextPageBtn');
const defaultTodoStatus = document.querySelector('#defaultTodoStatus');
const defaultTagsInput = document.querySelector('#defaultTagsInput');
const editDialog = document.querySelector('#editDialog');
const editForm = document.querySelector('#editForm');
const editTitle = document.querySelector('#editTitle');
const editSenderInput = document.querySelector('#editSender');
const editTextLabel = document.querySelector('#editTextLabel');
const editTextInput = document.querySelector('#editText');
const editTodoStatus = document.querySelector('#editTodoStatus');
const editTagsInput = document.querySelector('#editTagsInput');
const closeEditBtn = document.querySelector('#closeEditBtn');
const cancelEditBtn = document.querySelector('#cancelEditBtn');
const saveEditBtn = document.querySelector('#saveEditBtn');

const snippetsList = document.querySelector('#snippetsList');
const snippetTitleInput = document.querySelector('#snippetTitleInput');
const snippetContentInput = document.querySelector('#snippetContentInput');
const addSnippetBtn = document.querySelector('#addSnippetBtn');
const voiceRecorderPanel = document.querySelector('#voiceRecorderPanel');
const voiceRecordBtn = document.querySelector('#voiceRecordBtn');
const voiceRecordStatus = document.querySelector('#voiceRecordStatus');
const voiceRecordTimer = document.querySelector('#voiceRecordTimer');
const voiceRecordPreview = document.querySelector('#voiceRecordPreview');
const voiceRecordAudio = document.querySelector('#voiceRecordAudio');
const voiceRecordSendBtn = document.querySelector('#voiceRecordSendBtn');
const voiceRecordDiscardBtn = document.querySelector('#voiceRecordDiscardBtn');
const voiceRecordNativeInput = document.querySelector('#voiceRecordNativeInput');
const bookmarkletLink = document.querySelector('#bookmarkletLink');
const bookmarkletCode = document.querySelector('#bookmarkletCode');
const copyBookmarkletBtn = document.querySelector('#copyBookmarkletBtn');
const refreshBookmarkletBtn = document.querySelector('#refreshBookmarkletBtn');
const journalSection = document.querySelector('#journalSection');
const journalNewEntryBtn = document.querySelector('#journalNewEntryBtn');
const journalContinueTodayBtn = document.querySelector('#journalContinueTodayBtn');
const journalEmptyCreateBtn = document.querySelector('#journalEmptyCreateBtn');
const journalFabBtn = document.querySelector('#journalFabBtn');
const journalQuickNoteInput = document.querySelector('#journalQuickNoteInput');
const journalQuickNoteBtn = document.querySelector('#journalQuickNoteBtn');
const journalViewTodayBtn = document.querySelector('#journalViewTodayBtn');
const journalViewRecentBtn = document.querySelector('#journalViewRecentBtn');
const journalViewTimelineBtn = document.querySelector('#journalViewTimelineBtn');
const journalViewFoldersBtn = document.querySelector('#journalViewFoldersBtn');
const journalViewFavoritesBtn = document.querySelector('#journalViewFavoritesBtn');
const journalViewCalendarBtn = document.querySelector('#journalViewCalendarBtn');
const journalViewTrashBtn = document.querySelector('#journalViewTrashBtn');
const journalSearchInput = document.querySelector('#journalSearchInput');
const journalFolderFilterSelect = document.querySelector('#journalFolderFilterSelect');
const journalTagFilterInput = document.querySelector('#journalTagFilterInput');
const journalTagPanelHint = document.querySelector('#journalTagPanelHint');
const journalTagList = document.querySelector('#journalTagList');
const journalFolderToolbar = document.querySelector('#journalFolderToolbar');
const journalCreateFolderBtn = document.querySelector('#journalCreateFolderBtn');
const journalMonthToolbar = document.querySelector('#journalMonthToolbar');
const journalMonthPrevBtn = document.querySelector('#journalMonthPrevBtn');
const journalMonthNextBtn = document.querySelector('#journalMonthNextBtn');
const journalMonthLabel = document.querySelector('#journalMonthLabel');
const journalCalendarGrid = document.querySelector('#journalCalendarGrid');
const journalFolderList = document.querySelector('#journalFolderList');
const journalEntryList = document.querySelector('#journalEntryList');
const journalEmptyState = document.querySelector('#journalEmptyState');
const journalEditorForm = document.querySelector('#journalEditorForm');
const journalAutosaveStatus = document.querySelector('#journalAutosaveStatus');
const journalWordCount = document.querySelector('#journalWordCount');
const journalExportCurrentBtn = document.querySelector('#journalExportCurrentBtn');
const journalExportZipBtn = document.querySelector('#journalExportZipBtn');
const journalTitleInput = document.querySelector('#journalTitleInput');
const journalDateInput = document.querySelector('#journalDateInput');
const journalFolderInput = document.querySelector('#journalFolderInput');
const journalFolderSuggestions = document.querySelector('#journalFolderSuggestions');
const journalTagsInput = document.querySelector('#journalTagsInput');
const journalTemplateSelect = document.querySelector('#journalTemplateSelect');
const journalApplyTemplateBtn = document.querySelector('#journalApplyTemplateBtn');
const journalSaveTemplateBtn = document.querySelector('#journalSaveTemplateBtn');
const journalModeEditBtn = document.querySelector('#journalModeEditBtn');
const journalModePreviewBtn = document.querySelector('#journalModePreviewBtn');
const journalModeSplitBtn = document.querySelector('#journalModeSplitBtn');
const journalMdHeadingBtn = document.querySelector('#journalMdHeadingBtn');
const journalMdBoldBtn = document.querySelector('#journalMdBoldBtn');
const journalMdItalicBtn = document.querySelector('#journalMdItalicBtn');
const journalMdListBtn = document.querySelector('#journalMdListBtn');
const journalMdTaskBtn = document.querySelector('#journalMdTaskBtn');
const journalMdQuoteBtn = document.querySelector('#journalMdQuoteBtn');
const journalMdCodeBtn = document.querySelector('#journalMdCodeBtn');
const journalMdLinkBtn = document.querySelector('#journalMdLinkBtn');
const journalMdDividerBtn = document.querySelector('#journalMdDividerBtn');
const journalContentInput = document.querySelector('#journalContentInput');
const journalMarkdownStage = document.querySelector('#journalMarkdownStage');
const journalMarkdownPreviewPane = document.querySelector('#journalMarkdownPreviewPane');
const journalMarkdownToc = document.querySelector('#journalMarkdownToc');
const journalMarkdownPreview = document.querySelector('#journalMarkdownPreview');
const journalArchiveHintBtn = document.querySelector('#journalArchiveHintBtn');
const journalAddAttachmentBtn = document.querySelector('#journalAddAttachmentBtn');
const journalAttachmentInput = document.querySelector('#journalAttachmentInput');
const journalFavoriteToggle = document.querySelector('#journalFavoriteToggle');
const journalPinnedToggle = document.querySelector('#journalPinnedToggle');
const journalDeleteEntryBtn = document.querySelector('#journalDeleteEntryBtn');
const journalRestoreEntryBtn = document.querySelector('#journalRestoreEntryBtn');
const journalDeleteForeverBtn = document.querySelector('#journalDeleteForeverBtn');
const journalAttachmentsList = document.querySelector('#journalAttachmentsList');
const journalRevisionsDetails = document.querySelector('#journalRevisionsDetails');
const journalRevisionsList = document.querySelector('#journalRevisionsList');
const journalArchiveDialog = document.querySelector('#journalArchiveDialog');
const journalArchiveForm = document.querySelector('#journalArchiveForm');
const closeJournalArchiveBtn = document.querySelector('#closeJournalArchiveBtn');
const cancelJournalArchiveBtn = document.querySelector('#cancelJournalArchiveBtn');
const journalArchiveFolderInput = document.querySelector('#journalArchiveFolderInput');
const journalArchiveTagsInput = document.querySelector('#journalArchiveTagsInput');

const PAGE_SIZE_STORAGE_KEY = 'lan-share-page-size';

function normalizePageSize(value) {
  const parsed = Number.parseInt(String(value || ''), 10);
  if (!Number.isFinite(parsed)) {
    return 50;
  }

  return Math.min(200, Math.max(1, parsed));
}

function readStoredPageSize() {
  try {
    return normalizePageSize(localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
  } catch (_error) {
    return 50;
  }
}

const state = {
  items: [],
  loadItemsPromise: null,
  itemsRequestToken: 0,
  loadStatsPromise: null,
  socket: null,
  reconnectTimer: null,
  pollTimer: null,
  deviceSyncTimer: null,
  deviceSyncPromise: null,
  deviceSyncPending: false,
  editingId: null,
  session: null,
  sessionPromise: null,
  sessionRetryTimer: null,
  realtimeEnabled: false,
  stats: null,
  currentView: 'active',
  searchQuery: '',
  senderFilter: 'all',
  typeFilter: 'all',
  groupBy: 'day',
  pinnedOnly: false,
  favoriteOnly: false,
  todoFilter: 'all',
  tagFilter: '',
  dateFrom: '',
  dateTo: '',
  availableSenders: [],
  pagination: {
    page: 1,
    pageSize: readStoredPageSize(),
    totalItems: 0,
    totalPages: 1,
    hasPreviousPage: false,
    hasNextPage: false,
  },
  selectedItemIds: new Set(),
};

let selectionManager = null;
let feedViewManager = null;
let dataManager = null;
let itemsViewManager = null;
let uploadsManager = null;
let sessionRuntimeManager = null;
let appBindingsManager = null;
let appChrome = null;
let pwaManager = null;
let pwaInstallHint = null;
let journalManager = null;
let bookmarkletManager = null;

const storedSender = localStorage.getItem('lan-share-sender');
if (storedSender) {
  senderInput.value = storedSender;
}

if (deviceNameInput && window.LanShareSession?.getDeviceName) {
  deviceNameInput.value = window.LanShareSession.getDeviceName();
}

function getSenderName() {
  return senderInput.value.trim() || '匿名';
}

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const units = ['KB', 'MB', 'GB'];
  let size = bytes / 1024;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  return `${size.toFixed(size >= 100 ? 0 : 1)} ${units[unitIndex]}`;
}

function setSocketStatus(kind, text) {
  socketStatusEl.textContent = text;
  socketStatusEl.className = `status-pill status-${kind}`;
}

function getSessionAccessState(session) {
  return window.LanShareSession?.getAccessState?.(session) || {
    status: 'unknown',
    tone: 'neutral',
    title: '当前设备暂未获得访问权限',
    shortLabel: '未授权',
    message: '当前设备暂时无法访问共享内容。',
    hint: '请稍后刷新状态再试。',
    socketLabel: '未获得访问权限',
  };
}

let accessStatePrimaryAction = {
  useLoading: true,
  loadingLabel: '刷新中…',
  loadingIconName: 'refresh',
  run: () => refreshApp(true),
};

function setAccessStatePrimaryAction(nextAction = {}) {
  accessStatePrimaryAction = {
    useLoading: true,
    loadingLabel: '刷新中…',
    loadingIconName: 'refresh',
    run: () => refreshApp(true),
    ...nextAction,
  };
}

function getAccessStatePrimaryAction() {
  return accessStatePrimaryAction;
}

function openDeviceApprovalSection() {
  const mainButton = document.querySelector('.section-nav-btn[data-target="deviceManagementSection"]');
  const subButton = document.querySelector('.section-subnav-btn[data-target="deviceApprovalSection"]');
  const section = document.getElementById('deviceApprovalSection');

  if (mainButton && !mainButton.disabled && !mainButton.hidden) {
    mainButton.click();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (subButton && !subButton.disabled && !subButton.hidden) {
          subButton.click();
          return;
        }

        section?.scrollIntoView?.({
          behavior: 'smooth',
          block: 'start',
        });
      });
    });
    return;
  }

  section?.scrollIntoView?.({
    behavior: 'smooth',
    block: 'start',
  });
}

const accessStateBannerManager = window.createLanShareAccessStateBanner
  ? window.createLanShareAccessStateBanner({
      root: accessStateBanner,
      badge: accessStateBadge,
      title: accessStateTitle,
      message: accessStateMessage,
      hint: accessStateHint,
      illustration: accessStateIllustration,
      refreshButton: accessStateRefreshBtn,
      list: accessStateList,
    })
  : null;

function hideAccessStateBanner() {
  setAccessStatePrimaryAction();

  if (accessStateBannerManager?.hide) {
    accessStateBannerManager.hide();
    return;
  }

  if (!accessStateBanner) {
    return;
  }

  accessStateBanner.hidden = true;
  accessStateBanner.className = 'card access-state-banner';
  if (accessStateIllustration) {
    accessStateIllustration.innerHTML = '';
  }
}

function renderAccessStateBanner(session) {
  const accessState = getSessionAccessState(session);
  setAccessStatePrimaryAction({
    useLoading: true,
    loadingLabel: '刷新中…',
    loadingIconName: 'refresh',
    run: () => refreshApp(true),
  });
  if (accessStateBannerManager?.renderSessionState) {
    accessStateBannerManager.renderSessionState({ session, accessState });
    return;
  }

  if (!accessStateBanner) {
    return;
  }

  accessStateTitle.textContent = accessState.title;
  accessStateMessage.textContent = accessState.message;
  accessStateHint.textContent = accessState.hint;
  if (accessStateBadge) {
    accessStateBadge.textContent = accessState.shortLabel;
    accessStateBadge.className = `device-badge access-state-badge tone-${accessState.tone}`;
  }
  if (accessStateIllustration) {
    accessStateIllustration.innerHTML = '';
  }
  accessStateBanner.className = `card access-state-banner tone-${accessState.tone}`;
  accessStateBanner.hidden = false;
}

function renderOwnerAccessStateBanner(session, summary) {
  if (!session?.device?.isOwner) {
    hideAccessStateBanner();
    return;
  }

  setAccessStatePrimaryAction({
    useLoading: false,
    run: () => {
      openDeviceApprovalSection();
      return Promise.resolve();
    },
  });

  if (accessStateBannerManager?.renderOwnerSummary) {
    accessStateBannerManager.renderOwnerSummary(summary);
  }
}

function showError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (window.LanShareToasts?.error) {
    window.LanShareToasts.error(message);
    return;
  }

  alert(message);
}

const dashboard = window.createLanShareDashboard
  ? window.createLanShareDashboard({
      formatBytes,
      onError: showError,
    })
  : null;

const grouping = window.LanShareGrouping || null;

const deviceAdmin = window.createLanShareDeviceAdmin
  ? window.createLanShareDeviceAdmin({
      fetchJson,
      onError: showError,
      onOwnershipChanged: () => refreshApp(true),
    })
  : null;

const ownerTools = window.createLanShareOwnerTools
  ? window.createLanShareOwnerTools({
      fetchJson,
      onError: showError,
      getShareBaseUrl: () => dashboard?.getCurrentShareUrl?.() || window.location.origin,
      onImported: async () => {
        window.location.reload();
      },
    })
  : null;

const ownerRecovery = window.createLanShareOwnerRecovery
  ? window.createLanShareOwnerRecovery({
      fetchJson,
      onError: showError,
      onRecovered: () => refreshApp(true),
    })
  : null;

const uploadCoordinator = window.createLanShareUploadCoordinator
  ? window.createLanShareUploadCoordinator({
      concurrency: 3,
    })
  : null;

const uiPanels = window.createLanShareUiPanels
  ? window.createLanShareUiPanels()
  : null;

const sectionNav = window.createLanShareSectionNav
  ? window.createLanShareSectionNav()
  : null;

appChrome = window.createLanShareAppChrome
  ? window.createLanShareAppChrome()
  : null;

pwaManager = window.createLanSharePwaManager
  ? window.createLanSharePwaManager()
  : null;

pwaInstallHint = window.createLanSharePwaInstallHint
  ? window.createLanSharePwaInstallHint({
      pwaManager,
      toasts: window.LanShareToasts,
    })
  : null;

function renderFeedNotice(message) {
  feed.innerHTML = '';
  feedMeta.textContent = message;

  if (window.LanShareEmptyStates?.createEmptyState) {
    feed.appendChild(window.LanShareEmptyStates.createEmptyState({
      iconName: 'info',
      title: '当前还不能显示记录',
      message,
      tone: 'neutral',
    }));
    return;
  }

  const notice = document.createElement('p');
  notice.className = 'empty';
  notice.textContent = message;
  feed.appendChild(notice);
}

function renderFeedLoading() {
  feedMeta.textContent = '正在加载记录…';
  if (window.LanShareLoadingStates?.renderSkeletonList) {
    window.LanShareLoadingStates.renderSkeletonList(feed, {
      count: 3,
      kind: 'record',
    });
    return;
  }

  renderFeedNotice('正在加载记录…');
}

function initializeButtonIcons() {
  window.LanShareButtonIcons?.decorateStaticButtons?.([
    { selector: '.section-nav-btn[data-target="sendSection"]', iconName: 'send' },
    { selector: '.section-nav-btn[data-target="recordsSection"]', iconName: 'search' },
    { selector: '.section-nav-btn[data-target="journalSection"]', iconName: 'bookmark' },
    { selector: '.section-nav-btn[data-target="deviceManagementSection"]', iconName: 'owner' },
    { selector: '#pwaInstallHintActionBtn', iconName: 'homePlus' },
    { selector: '#pwaInstallHintDismissBtn', iconName: 'close' },
    { selector: '#messageComposeTab', iconName: 'send' },
    { selector: '#fileComposeTab', iconName: 'upload' },
    { selector: '#voiceComposeTab', iconName: 'mic' },
    { selector: '#activeViewBtn', iconName: 'success' },
    { selector: '#trashViewBtn', iconName: 'trash' },
    { selector: '.section-subnav-btn[data-target="deviceApprovalSection"]', iconName: 'device' },
    { selector: '.section-subnav-btn[data-target="ownerToolsDetails"]', iconName: 'owner' },
    { selector: '.section-subnav-btn[data-target="accessLogsSection"]', iconName: 'log' },
    { selector: '#sendMessageBtn', iconName: 'send' },
    { selector: '#uploadBtn', iconName: 'upload' },
    { selector: '#pickFolderBtn', iconName: 'folder' },
    { selector: '#clearQueueBtn', iconName: 'trash' },
    { selector: '#readClipboardTextBtn', iconName: 'clipboard' },
    { selector: '#readClipboardImageBtn', iconName: 'clipboard' },
    { selector: '#accessStateRefreshBtn', iconName: 'refresh' },
    { selector: '#refreshBtn', iconName: 'refresh' },
    { selector: '#prevPageBtn', iconName: 'chevronLeft' },
    { selector: '#nextPageBtn', iconName: 'chevronRight', position: 'end' },
    { selector: '#selectVisibleBtn', iconName: 'success' },
    { selector: '#clearSelectionBtn', iconName: 'trash' },
    { selector: '#applyBatchTodoBtn', iconName: 'pending' },
    { selector: '#addBatchTagsBtn', iconName: 'info' },
    { selector: '#replaceBatchTagsBtn', iconName: 'edit' },
    { selector: '#clearBatchTagsBtn', iconName: 'trash' },
    { selector: '#batchDownloadZipBtn', iconName: 'download' },
    { selector: '#batchTrashBtn', iconName: 'trash' },
    { selector: '#batchRestoreBtn', iconName: 'success' },
    { selector: '#batchDeleteBtn', iconName: 'blocked' },
    { selector: '#clearTrashBtn', iconName: 'trash' },
    { selector: '#ownerRecoveryBtn', iconName: 'owner' },
    { selector: '#refreshDevicesBtn', iconName: 'refresh' },
    { selector: '#copyGuestDropLinkBtn', iconName: 'copy' },
    { selector: '#rotateGuestDropLinkBtn', iconName: 'refresh' },
    { selector: '#openAutoBackupFolderBtn', iconName: 'folder' },
    { selector: '#saveAutoBackupSettingsBtn', iconName: 'backup' },
    { selector: '#runAutoBackupBtn', iconName: 'refresh' },
    { selector: '#rotateRecoveryCodeBtn', iconName: 'refresh' },
    { selector: '#saveCleanupSettingsBtn', iconName: 'success' },
    { selector: '#runCleanupBtn', iconName: 'refresh' },
    { selector: '#exportBackupBtn', iconName: 'backup' },
    { selector: '#importBackupBtn', iconName: 'import' },
    { selector: '#addSnippetBtn', iconName: 'bookmark' },
    { selector: '#voiceRecordBtn', iconName: 'mic' },
    { selector: '#voiceRecordSendBtn', iconName: 'send' },
    { selector: '#voiceRecordDiscardBtn', iconName: 'trash' },
    { selector: '#copyBookmarkletBtn', iconName: 'copy' },
    { selector: '#refreshBookmarkletBtn', iconName: 'refresh' },
    { selector: '#journalNewEntryBtn', iconName: 'edit' },
    { selector: '#journalContinueTodayBtn', iconName: 'bookmark' },
    { selector: '#journalEmptyCreateBtn', iconName: 'edit' },
    { selector: '#journalFabBtn', iconName: 'edit' },
    { selector: '#journalQuickNoteBtn', iconName: 'save' },
    { selector: '#journalViewTodayBtn', iconName: 'success' },
    { selector: '#journalViewRecentBtn', iconName: 'log' },
    { selector: '#journalViewTimelineBtn', iconName: 'log' },
    { selector: '#journalViewFoldersBtn', iconName: 'folder' },
    { selector: '#journalViewFavoritesBtn', iconName: 'star' },
    { selector: '#journalViewCalendarBtn', iconName: 'chart' },
    { selector: '#journalViewTrashBtn', iconName: 'trash' },
    { selector: '#journalCreateFolderBtn', iconName: 'folder' },
    { selector: '#journalMonthPrevBtn', iconName: 'chevronLeft' },
    { selector: '#journalMonthNextBtn', iconName: 'chevronRight', position: 'end' },
    { selector: '#journalExportCurrentBtn', iconName: 'download' },
    { selector: '#journalExportZipBtn', iconName: 'backup' },
    { selector: '#journalModeEditBtn', iconName: 'edit' },
    { selector: '#journalModePreviewBtn', iconName: 'search' },
    { selector: '#journalModeSplitBtn', iconName: 'device' },
    { selector: '#journalMdHeadingBtn', iconName: 'edit' },
    { selector: '#journalMdBoldBtn', iconName: 'bookmark' },
    { selector: '#journalMdItalicBtn', iconName: 'bookmark' },
    { selector: '#journalMdListBtn', iconName: 'log' },
    { selector: '#journalMdTaskBtn', iconName: 'success' },
    { selector: '#journalMdQuoteBtn', iconName: 'copy' },
    { selector: '#journalMdCodeBtn', iconName: 'clipboard' },
    { selector: '#journalMdLinkBtn', iconName: 'share' },
    { selector: '#journalMdDividerBtn', iconName: 'info' },
    { selector: '#journalApplyTemplateBtn', iconName: 'bookmark' },
    { selector: '#journalSaveTemplateBtn', iconName: 'save' },
    { selector: '#journalAddAttachmentBtn', iconName: 'upload' },
    { selector: '#journalArchiveHintBtn', iconName: 'bookmark' },
    { selector: '#journalDeleteEntryBtn', iconName: 'trash' },
    { selector: '#journalRestoreEntryBtn', iconName: 'success' },
    { selector: '#journalDeleteForeverBtn', iconName: 'blocked' },
  ]);
}

sessionRuntimeManager = window.createLanShareSessionRuntimeManager({
  state,
  deviceNameInput,
  dashboard,
  deviceAdmin,
  ownerTools,
  ownerRecovery,
  sectionNav,
  setActionAvailability,
  setSocketStatus,
  getSessionAccessState,
  getSessionAccessMessage,
  hideAccessStateBanner,
  renderAccessStateBanner,
  renderOwnerAccessStateBanner,
  renderFeedNotice,
  loadItems: () => loadItems(),
  loadStats: () => loadStats(),
  onSessionChanged: () => bookmarkletManager?.render?.(),
});

function parseTags(tags) {
  return feedViewManager.parseTags(tags);
}

function toggleSelectedItem(itemId, selected) {
  selectionManager.toggleSelectedItem(itemId, selected);
}

function clearSelection() {
  selectionManager.clearSelection();
}

function getSelectedIds() {
  return selectionManager.getSelectedIds();
}

function getSelectedItems() {
  return selectionManager.getSelectedItems();
}

function getVisibleFilteredItems() {
  return selectionManager.getVisibleFilteredItems();
}

function pruneSelection() {
  selectionManager.pruneSelection();
}

function updateSelectionUI(filteredItems = getVisibleFilteredItems()) {
  selectionManager.updateSelectionUI(filteredItems);
}

function createItemTags(item) {
  return feedViewManager.createItemTags(item);
}

function getFilteredItems() {
  return feedViewManager.getFilteredItems();
}

function getGroupedItems(items) {
  return feedViewManager.getGroupedItems(items);
}

function createCurrentPeriodSummary(groups) {
  return feedViewManager.createCurrentPeriodSummary(groups);
}

function updateViewControls() {
  feedViewManager.updateViewControls();
}

function renderVisibleItems() {
  feedViewManager.renderVisibleItems();
}

feedViewManager = window.createLanShareFeedViewManager({
  state,
  grouping,
  dashboard,
  searchInput,
  senderFilter,
  typeFilter,
  activeViewBtn,
  trashViewBtn,
  clearTrashBtn,
  recordDangerPanel,
  groupBySelect,
  todoFilter,
  tagFilterInput,
  dateFromInput,
  dateToInput,
  pinnedOnlyToggle,
  favoriteOnlyToggle,
  pageSizeSelect,
  prevPageBtn,
  pageIndicator,
  nextPageBtn,
  feedMeta,
  renderItems,
  updateSelectionUI,
});

selectionManager = window.createLanShareSelectionManager({
  state,
  getFilteredItems,
  renderVisibleItems,
  selectionSummary,
  selectVisibleBtn,
  clearSelectionBtn,
  recordBatchDetails,
  recordBatchTitle,
  recordBatchHint,
  applyBatchTodoBtn,
  batchTagsInput,
  addBatchTagsBtn,
  replaceBatchTagsBtn,
  clearBatchTagsBtn,
  batchDownloadZipBtn,
  batchTrashBtn,
  batchRestoreBtn,
  batchDeleteBtn,
});

function setActionAvailability(enabled) {
  [
    messageText,
    sendMessageBtn,
    fileInput,
    folderInput,
    fileNote,
    uploadBtn,
    pickFolderBtn,
    readClipboardTextBtn,
    readClipboardImageBtn,
    activeViewBtn,
    trashViewBtn,
    searchInput,
    senderFilter,
    typeFilter,
    groupBySelect,
    todoFilter,
    tagFilterInput,
    dateFromInput,
    dateToInput,
    pinnedOnlyToggle,
    favoriteOnlyToggle,
    clearTrashBtn,
    pageSizeSelect,
    prevPageBtn,
    nextPageBtn,
    selectVisibleBtn,
    clearSelectionBtn,
    batchTodoStatusSelect,
    applyBatchTodoBtn,
    batchTagsInput,
    addBatchTagsBtn,
    replaceBatchTagsBtn,
    clearBatchTagsBtn,
    batchDownloadZipBtn,
    batchTrashBtn,
    batchRestoreBtn,
    batchDeleteBtn,
    defaultTodoStatus,
    defaultTagsInput,
    voiceRecordBtn,
    voiceRecordSendBtn,
    voiceRecordDiscardBtn,
    addSnippetBtn,
    editSenderInput,
    editTextInput,
    editTodoStatus,
    editTagsInput,
    saveEditBtn,
  ].forEach((element) => {
    element.disabled = !enabled;
  });

  dropZone.setAttribute('aria-disabled', String(!enabled));
  pasteZone.setAttribute('aria-disabled', String(!enabled));
}

function getSessionAccessMessage(session) {
  return window.LanShareSession?.getAccessMessage(session) || '当前设备暂时无法访问共享内容。';
}

function ensureDeviceSession(forceRefresh = false) {
  return sessionRuntimeManager.ensureDeviceSession(forceRefresh);
}

async function ensureApprovedSession(forceRefresh = false) {
  return sessionRuntimeManager.ensureApprovedSession(forceRefresh);
}

async function refreshApp(forceSessionRefresh = false) {
  return sessionRuntimeManager.refreshApp(forceSessionRefresh);
}

function resetQueueEmptyState() {
  const empty = uploadQueue.querySelector('.queue-empty');
  const hasJobs = uploadQueue.querySelector('.upload-job');

  if (hasJobs && empty) {
    empty.remove();
  } else if (!hasJobs && !empty) {
    const hint = document.createElement('p');
    hint.className = 'empty queue-empty';
    hint.textContent = '还没有上传任务。';
    uploadQueue.appendChild(hint);
  }
}

function createUploadJob(file, sourceLabel) {
  const displayName = window.LanShareUploadFileHelpers?.getUploadDisplayName?.(file) || file.name;
  const job = uploadJobTemplate.content.firstElementChild.cloneNode(true);
  job.querySelector('.upload-job-name').textContent = displayName;
  job.querySelector('.upload-job-state').textContent = '等待中';
  job.querySelector('.upload-job-meta').textContent = `${sourceLabel} · ${formatBytes(file.size)}`;
  uploadQueue.prepend(job);
  resetQueueEmptyState();

  return {
    root: job,
    state: job.querySelector('.upload-job-state'),
    meta: job.querySelector('.upload-job-meta'),
    bar: job.querySelector('.upload-progress-bar'),
  };
}

function updateUploadJob(job, status, percent, meta) {
  job.root.dataset.status = status;
  job.state.textContent = status;
  job.bar.style.width = `${Math.max(0, Math.min(percent, 100))}%`;
  job.meta.textContent = meta;
}

function closeEditDialog() {
  itemsViewManager.closeEditDialog();
}

async function refreshItemsAndStats() {
  await dataManager.refreshItemsAndStats();
}

async function patchItem(itemId, changes) {
  await dataManager.patchItem(itemId, changes);
}

async function runBulkMetadataUpdate(ids, changes) {
  await dataManager.runBulkMetadataUpdate(ids, changes);
}

async function runBulkItemAction(ids, action) {
  await dataManager.runBulkItemAction(ids, action);
}

async function applySelectedTodoStatus() {
  await runBulkMetadataUpdate(getSelectedIds(), {
    todoStatus: batchTodoStatusSelect.value,
  });
}

async function applySelectedTags(tagsMode) {
  const tags = parseTags(batchTagsInput.value);
  if (tagsMode !== 'clear' && !tags.length) {
    throw new Error('请先输入标签。');
  }

  await runBulkMetadataUpdate(getSelectedIds(), {
    tags,
    tagsMode,
  });

  if (tagsMode !== 'add') {
    batchTagsInput.value = '';
  }
}

async function clearTrash() {
  await itemsViewManager.clearTrash();
}

async function downloadSelectedFilesZip() {
  await dataManager.downloadSelectedFilesZip();
}

const imageSaver = window.createLanShareImageSaver
  ? window.createLanShareImageSaver()
  : null;

itemsViewManager = window.createLanShareItemsViewManager({
  state,
  itemTemplate,
  feed,
  formatBytes,
  parseTags,
  createItemTags,
  toggleSelectedItem,
  updateSelectionUI,
  showError,
  patchItem,
  runBulkItemAction,
  clearTrashItems: () => dataManager.clearTrash(),
  editDialog,
  editTitle,
  editTextLabel,
  editSenderInput,
  editTextInput,
  editTodoStatus,
  editTagsInput,
  saveEditBtn,
  imageSaver,
  archiveItemToJournal: async (item) => {
    await journalManager?.archiveFromItem?.(item);
  },
});

function renderItems(groups) {
  itemsViewManager.renderItems(groups);
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const rawText = await response.text();
  let data = {};

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch (_error) {
      data = {
        error: rawText.replace(/<[^>]+>/g, ' ').trim(),
      };
    }
  }

  if (!response.ok) {
    throw new Error(data.error || `请求失败（${response.status}）。`);
  }

  return data;
}

dataManager = window.createLanShareDataManager({
  state,
  urlsEl,
  dashboard,
  ensureApprovedSession,
  fetchJson,
  getCurrentView: () => state.currentView,
  getFilteredItems,
  getGroupedItems,
  createCurrentPeriodSummary,
  pruneSelection,
  renderVisibleItems,
  getSelectedIds,
  getSelectedItems,
  batchDownloadZipBtn,
  updateSelectionUI,
  renderItemsLoading: renderFeedLoading,
});

async function loadConfig() {
  await dataManager.loadConfig();
}

function loadItems(options) {
  return dataManager.loadItems(options);
}

function loadStats() {
  return dataManager.loadStats();
}

async function switchView(nextView) {
  if (nextView === state.currentView) {
    return;
  }

  state.currentView = nextView;
  state.pagination.page = 1;
  state.selectedItemIds.clear();
  updateViewControls();
  await loadItems({ force: true });
}

async function changeItemsPage(nextPage) {
  state.pagination.page = Math.max(1, nextPage);
  state.selectedItemIds.clear();
  updateViewControls();
  await loadItems({ force: true });
}

async function changeItemsPageSize(nextPageSize) {
  state.pagination.pageSize = normalizePageSize(nextPageSize);
  try {
    localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(state.pagination.pageSize));
  } catch (_error) {
    //
  }
  state.pagination.page = 1;
  state.selectedItemIds.clear();
  updateViewControls();
  await loadItems({ force: true });
}

async function sendMessage(textOverride) {
  uiPanels?.showMessageCompose?.();
  const text = typeof textOverride === 'string' ? textOverride.trim() : messageText.value.trim();
  if (!text) {
    window.LanShareToasts?.warning?.('请先输入要发送的文字。');
    return;
  }

  const stopLoading = window.LanShareButtonLoading?.start?.(sendMessageBtn, {
    label: '发送中…',
    iconName: 'refresh',
  }) || (() => {
    sendMessageBtn.disabled = true;
  });

  try {
    await ensureApprovedSession();
    await fetchJson('/api/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: getSenderName(),
        text,
        todoStatus: defaultTodoStatus.value,
        tags: parseTags(defaultTagsInput.value),
      }),
    });

    if (typeof textOverride !== 'string') {
      messageText.value = '';
    }

    await refreshItemsAndStats();
    window.LanShareToasts?.success?.('文字已发送。', {
      title: '发送成功',
      iconName: 'send',
    });
  } catch (error) {
    showError(error);
  } finally {
    stopLoading();
  }
}

uploadsManager = window.createLanShareUploadsManager({
  uiPanels,
  fileInput,
  folderInput,
  fileNote,
  uploadBtn,
  pickFolderBtn,
  pasteZone,
  dropZone,
  uploadCoordinator,
  getSenderName,
  defaultTodoStatus,
  defaultTagsInput,
  parseTags,
  formatBytes,
  createUploadJob,
  updateUploadJob,
  ensureApprovedSession,
  refreshItemsAndStats,
  resetQueueEmptyState,
  fetchJson,
  sendMessage,
});

async function uploadFiles(files, options = {}) {
  await uploadsManager.uploadFiles(files, options);
}

const textSnippets = window.createLanShareTextSnippets
  ? window.createLanShareTextSnippets({
      snippetsList,
      snippetTitleInput,
      snippetContentInput,
      addSnippetBtn,
      messageText,
      sendMessage,
    })
  : null;
textSnippets?.bind?.();

const voiceRecorder = window.createLanShareVoiceRecorder
  ? window.createLanShareVoiceRecorder({
      voiceRecordBtn,
      voiceRecordStatus,
      voiceRecordTimer,
      voiceRecordPreview,
      voiceRecordAudio,
      voiceRecordSendBtn,
      voiceRecordDiscardBtn,
      voiceRecorderPanel,
      voiceRecordNativeInput,
      uploadFiles,
      getSenderName,
      showError,
    })
  : null;
voiceRecorder?.bind?.();

bookmarkletManager = window.createLanShareBookmarklet
  ? window.createLanShareBookmarklet({
      bookmarkletLink,
      bookmarkletCode,
      copyBookmarkletBtn,
      refreshBookmarkletBtn,
      getShareBaseUrl: () => dashboard?.getCurrentShareUrl?.() || window.location.origin,
      getBookmarkletCredentials: () => (
        state.session?.allowed && state.session?.bookmarkletToken
          ? {
              deviceId: state.session.device?.id,
              token: state.session.bookmarkletToken,
            }
          : null
      ),
      showError,
    })
  : null;
bookmarkletManager?.bind?.();

journalManager = window.createLanShareJournalManager
  ? window.createLanShareJournalManager({
      ensureApprovedSession,
      fetchJson,
      showError,
      elements: {
        section: journalSection,
        newEntryBtn: journalNewEntryBtn,
        continueTodayBtn: journalContinueTodayBtn,
        emptyCreateBtn: journalEmptyCreateBtn,
        fabBtn: journalFabBtn,
        quickNoteInput: journalQuickNoteInput,
        quickNoteBtn: journalQuickNoteBtn,
        viewTodayBtn: journalViewTodayBtn,
        viewRecentBtn: journalViewRecentBtn,
        viewTimelineBtn: journalViewTimelineBtn,
        viewFoldersBtn: journalViewFoldersBtn,
        viewFavoritesBtn: journalViewFavoritesBtn,
        viewCalendarBtn: journalViewCalendarBtn,
        viewTrashBtn: journalViewTrashBtn,
        searchInput: journalSearchInput,
        folderFilterSelect: journalFolderFilterSelect,
        tagFilterInput: journalTagFilterInput,
        tagPanelHint: journalTagPanelHint,
        tagList: journalTagList,
        folderToolbar: journalFolderToolbar,
        createFolderBtn: journalCreateFolderBtn,
        monthToolbar: journalMonthToolbar,
        monthPrevBtn: journalMonthPrevBtn,
        monthNextBtn: journalMonthNextBtn,
        monthLabel: journalMonthLabel,
        calendarGrid: journalCalendarGrid,
        folderList: journalFolderList,
        entryList: journalEntryList,
        emptyState: journalEmptyState,
        editorForm: journalEditorForm,
        autosaveStatus: journalAutosaveStatus,
        wordCount: journalWordCount,
        exportCurrentBtn: journalExportCurrentBtn,
        exportZipBtn: journalExportZipBtn,
        titleInput: journalTitleInput,
        dateInput: journalDateInput,
        folderInput: journalFolderInput,
        folderSuggestions: journalFolderSuggestions,
        tagsInput: journalTagsInput,
        templateSelect: journalTemplateSelect,
        applyTemplateBtn: journalApplyTemplateBtn,
        saveTemplateBtn: journalSaveTemplateBtn,
        modeEditBtn: journalModeEditBtn,
        modePreviewBtn: journalModePreviewBtn,
        modeSplitBtn: journalModeSplitBtn,
        mdHeadingBtn: journalMdHeadingBtn,
        mdBoldBtn: journalMdBoldBtn,
        mdItalicBtn: journalMdItalicBtn,
        mdListBtn: journalMdListBtn,
        mdTaskBtn: journalMdTaskBtn,
        mdQuoteBtn: journalMdQuoteBtn,
        mdCodeBtn: journalMdCodeBtn,
        mdLinkBtn: journalMdLinkBtn,
        mdDividerBtn: journalMdDividerBtn,
        contentInput: journalContentInput,
        markdownStage: journalMarkdownStage,
        markdownPreviewPane: journalMarkdownPreviewPane,
        markdownToc: journalMarkdownToc,
        markdownPreview: journalMarkdownPreview,
        archiveHintBtn: journalArchiveHintBtn,
        addAttachmentBtn: journalAddAttachmentBtn,
        attachmentInput: journalAttachmentInput,
        favoriteToggle: journalFavoriteToggle,
        pinnedToggle: journalPinnedToggle,
        deleteEntryBtn: journalDeleteEntryBtn,
        restoreEntryBtn: journalRestoreEntryBtn,
        deleteForeverBtn: journalDeleteForeverBtn,
        attachmentsList: journalAttachmentsList,
        revisionsDetails: journalRevisionsDetails,
        revisionsList: journalRevisionsList,
        archiveDialog: journalArchiveDialog,
        archiveForm: journalArchiveForm,
        closeArchiveBtn: closeJournalArchiveBtn,
        cancelArchiveBtn: cancelJournalArchiveBtn,
        archiveFolderInput: journalArchiveFolderInput,
        archiveTagsInput: journalArchiveTagsInput,
      },
    })
  : null;
journalManager?.bind?.();

async function handleClipboardPaste(event) {
  await uploadsManager.handleClipboardPaste(event);
}

async function readClipboardText() {
  await uploadsManager.readClipboardText();
}

async function readClipboardImages() {
  await uploadsManager.readClipboardImages();
}

function toggleDropZone(active) {
  uploadsManager.toggleDropZone(active);
}

async function saveEdit(event) {
  await itemsViewManager.saveEdit(event);
}

appBindingsManager = window.createLanShareAppBindingsManager({
  state,
  senderInput,
  deviceNameInput,
  sendMessageBtn,
  uploadBtn,
  fileInput,
  folderInput,
  pickFolderBtn,
  fileNote,
  clearQueueBtn,
  uploadQueue,
  refreshBtn,
  readClipboardTextBtn,
  readClipboardImageBtn,
  accessStateRefreshBtn,
  getAccessStatePrimaryAction,
  dropZone,
  pasteZone,
  activeViewBtn,
  trashViewBtn,
  searchInput,
  senderFilter,
  typeFilter,
  groupBySelect,
  todoFilter,
  tagFilterInput,
  dateFromInput,
  dateToInput,
  pinnedOnlyToggle,
  favoriteOnlyToggle,
  clearTrashBtn,
  pageSizeSelect,
  prevPageBtn,
  nextPageBtn,
  selectVisibleBtn,
  clearSelectionBtn,
  batchTodoStatusSelect,
  applyBatchTodoBtn,
  addBatchTagsBtn,
  replaceBatchTagsBtn,
  clearBatchTagsBtn,
  batchDownloadZipBtn,
  batchTrashBtn,
  batchRestoreBtn,
  batchDeleteBtn,
  closeEditBtn,
  cancelEditBtn,
  editForm,
  editDialog,
  messageText,
  urlsEl,
  dashboard,
  setActionAvailability,
  updateViewControls,
  renderFeedNotice,
  loadConfig,
  loadItems,
  refreshApp,
  switchView,
  changeItemsPage,
  changeItemsPageSize,
  renderVisibleItems,
  getVisibleFilteredItems,
  clearSelection,
  clearTrash,
  applySelectedTodoStatus,
  applySelectedTags,
  downloadSelectedFilesZip,
  getSelectedIds,
  runBulkItemAction,
  uploadFiles,
  readClipboardText,
  readClipboardImages,
  handleClipboardPaste,
  toggleDropZone,
  resetQueueEmptyState,
  closeEditDialog,
  saveEdit,
  sendMessage,
  showError,
});

appBindingsManager.bindEvents();
appChrome?.bind?.();
initializeButtonIcons();
pwaManager?.register?.();
pwaInstallHint?.initialize?.();

document.querySelectorAll('textarea').forEach((ta) => {
  function autoGrow() {
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, window.innerHeight * 0.8) + 'px';
  }
  ta.addEventListener('input', autoGrow);
  autoGrow();
});

appBindingsManager.initializeApp();
journalManager?.initialize?.().catch(showError);
