(function attachLanShareUiPanels(global) {
  const COMPOSE_MODE_KEY = 'lan-share-compose-mode';
  const LEGACY_RECORD_TOOLS_OPEN_KEY = 'lan-share-record-tools-open';
  const RECORD_FILTERS_OPEN_KEY = 'lan-share-record-filters-open-v2';
  const RECORD_BATCH_OPEN_KEY = 'lan-share-record-batch-open';
  const OWNER_TOOLS_OPEN_KEY = 'lan-share-owner-tools-open';
  const OVERVIEW_OPEN_KEY = 'lan-share-overview-open-v2';
  const ACCESS_LOGS_OPEN_KEY = 'lan-share-access-logs-open';
  const SHARE_SIDEBAR_OPEN_KEY = 'lan-share-share-sidebar-open-v2';
  const TEXT_SNIPPETS_OPEN_KEY = 'lan-share-text-snippets-open';
  const BOOKMARKLET_OPEN_KEY = 'lan-share-bookmarklet-open';

  function readStorage(key, fallback) {
    try {
      const value = global.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (_error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      global.localStorage.setItem(key, String(value));
    } catch (_error) {
      //
    }
  }

  function createLanShareUiPanels() {
    const messageComposeTab = document.querySelector('#messageComposeTab');
    const fileComposeTab = document.querySelector('#fileComposeTab');
    const voiceComposeTab = document.querySelector('#voiceComposeTab');
    const messageComposePanel = document.querySelector('#messageComposePanel');
    const fileComposePanel = document.querySelector('#fileComposePanel');
    const voiceComposePanel = document.querySelector('#voiceComposePanel');
    const recordFiltersDetails = document.querySelector('#recordFiltersDetails');
    const recordBatchDetails = document.querySelector('#recordBatchDetails');
    const ownerToolsDetails = document.querySelector('#ownerToolsDetails');
    const overviewDetails = document.querySelector('#overviewDetails');
    const accessLogDetails = document.querySelector('#accessLogDetails');
    const shareSidebarDetails = document.querySelector('#shareSidebarDetails');
    const textSnippetsDetails = document.querySelector('#textSnippetsDetails');
    const bookmarkletDetails = document.querySelector('#bookmarkletDetails');

    const COMPOSE_MODES = ['message', 'file', 'voice'];
    const composeTabs = { message: messageComposeTab, file: fileComposeTab, voice: voiceComposeTab };
    const composePanels = { message: messageComposePanel, file: fileComposePanel, voice: voiceComposePanel };

    function applyComposeMode(mode, persist = true) {
      const nextMode = COMPOSE_MODES.includes(mode) ? mode : 'message';

      COMPOSE_MODES.forEach((m) => {
        if (composeTabs[m]) {
          composeTabs[m].classList.toggle('is-active', m === nextMode);
        }
        if (composePanels[m]) {
          composePanels[m].hidden = m !== nextMode;
        }
      });

      if (persist) {
        writeStorage(COMPOSE_MODE_KEY, nextMode);
      }
    }

    function readDetailsState(storageKey, fallback, legacyKey = null) {
      const storedValue = readStorage(storageKey, null);
      if (storedValue !== null) {
        return storedValue;
      }

      if (legacyKey) {
        const legacyValue = readStorage(legacyKey, null);
        if (legacyValue !== null) {
          return legacyValue;
        }
      }

      return fallback;
    }

    function restoreDetailsState(detailsElement, storageKey, {
      desktopDefaultOpen = false,
      mobileDefaultOpen = desktopDefaultOpen,
      desktopAlwaysOpen = false,
      legacyKey = null,
    } = {}) {
      if (!detailsElement) {
        return;
      }

      const isMobile = global.matchMedia?.('(max-width: 840px)').matches;
      const fallback = isMobile
        ? (mobileDefaultOpen ? 'true' : 'false')
        : (desktopDefaultOpen ? 'true' : 'false');
      if (!isMobile && desktopAlwaysOpen) {
        detailsElement.open = true;
      } else {
        detailsElement.open = readDetailsState(storageKey, fallback, legacyKey) === 'true';
      }
      detailsElement.addEventListener('toggle', () => {
        writeStorage(storageKey, detailsElement.open ? 'true' : 'false');
      });
    }

    if (messageComposeTab) {
      messageComposeTab.addEventListener('click', () => {
        applyComposeMode('message');
      });
    }

    if (fileComposeTab) {
      fileComposeTab.addEventListener('click', () => {
        applyComposeMode('file');
      });
    }

    if (voiceComposeTab) {
      voiceComposeTab.addEventListener('click', () => {
        applyComposeMode('voice');
      });
    }

    applyComposeMode(readStorage(COMPOSE_MODE_KEY, 'message'), false);
    restoreDetailsState(recordFiltersDetails, RECORD_FILTERS_OPEN_KEY, {
      desktopDefaultOpen: false,
      mobileDefaultOpen: false,
    });
    restoreDetailsState(recordBatchDetails, RECORD_BATCH_OPEN_KEY, {
      desktopDefaultOpen: false,
      mobileDefaultOpen: false,
    });
    restoreDetailsState(ownerToolsDetails, OWNER_TOOLS_OPEN_KEY);
    restoreDetailsState(overviewDetails, OVERVIEW_OPEN_KEY, {
      desktopDefaultOpen: false,
      mobileDefaultOpen: false,
    });
    restoreDetailsState(accessLogDetails, ACCESS_LOGS_OPEN_KEY, {
      desktopDefaultOpen: false,
      mobileDefaultOpen: false,
    });
    restoreDetailsState(shareSidebarDetails, SHARE_SIDEBAR_OPEN_KEY, {
      desktopDefaultOpen: false,
      mobileDefaultOpen: false,
    });
    restoreDetailsState(textSnippetsDetails, TEXT_SNIPPETS_OPEN_KEY, {
      desktopDefaultOpen: false,
      mobileDefaultOpen: false,
    });
    restoreDetailsState(bookmarkletDetails, BOOKMARKLET_OPEN_KEY, {
      desktopDefaultOpen: false,
      mobileDefaultOpen: false,
    });

    return {
      showMessageCompose() {
        applyComposeMode('message');
      },
      showFileCompose() {
        applyComposeMode('file');
      },
      showVoiceCompose() {
        applyComposeMode('voice');
      },
    };
  }

  global.createLanShareUiPanels = createLanShareUiPanels;
}(window));
