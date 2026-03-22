(function attachLanSharePwaInstallHint(global) {
  const DISMISS_KEY = 'lan-share-pwa-install-hint-dismissed-v1';

  function createLanSharePwaInstallHint({ pwaManager, toasts }) {
    const root = global.document.querySelector('#pwaInstallHint');
    const title = global.document.querySelector('#pwaInstallHintTitle');
    const message = global.document.querySelector('#pwaInstallHintMessage');
    const actionBtn = global.document.querySelector('#pwaInstallHintActionBtn');
    const dismissBtn = global.document.querySelector('#pwaInstallHintDismissBtn');

    if (!root || !pwaManager) {
      return {
        initialize() {},
      };
    }

    function isDismissed() {
      try {
        return global.localStorage.getItem(DISMISS_KEY) === 'true';
      } catch (_error) {
        return false;
      }
    }

    function setDismissed(value) {
      try {
        if (value) {
          global.localStorage.setItem(DISMISS_KEY, 'true');
        } else {
          global.localStorage.removeItem(DISMISS_KEY);
        }
      } catch (_error) {
        //
      }
    }

    function hide() {
      root.hidden = true;
    }

    function show() {
      root.hidden = false;
    }

    function renderIosHint() {
      title.textContent = '可添加到主屏幕';
      message.textContent = '在 Safari 里点“分享”，再点“添加到主屏幕”，以后就能像 App 一样从桌面打开。';
      actionBtn.hidden = true;
      dismissBtn.hidden = false;
      show();
    }

    function renderPromptHint() {
      title.textContent = '可安装到桌面';
      message.textContent = '把 LAN Share 安装到桌面后，打开会更像独立应用，也更方便再次进入。';
      actionBtn.hidden = false;
      dismissBtn.hidden = false;
      show();
    }

    async function installNow() {
      const choice = await pwaManager.promptInstall();
      if (choice?.outcome === 'accepted') {
        hide();
        setDismissed(false);
        toasts?.success?.('已接受安装请求，可从桌面更快打开 LAN Share。', {
          title: '开始安装',
          iconName: 'homePlus',
        });
        return;
      }

      if (choice?.outcome === 'dismissed') {
        toasts?.info?.('已取消本次安装提示，稍后仍可再次安装。', {
          title: '未安装',
          iconName: 'info',
        });
      }
    }

    function initialize() {
      if (pwaManager.isStandalone() || isDismissed()) {
        hide();
        return;
      }

      if (pwaManager.isIosSafari()) {
        renderIosHint();
      } else if (pwaManager.canPromptInstall()) {
        renderPromptHint();
      } else {
        hide();
      }

      pwaManager.onInstallPromptAvailable(() => {
        if (pwaManager.isStandalone() || isDismissed()) {
          hide();
          return;
        }

        renderPromptHint();
      });
    }

    actionBtn.addEventListener('click', () => {
      installNow().catch(() => {});
    });

    dismissBtn.addEventListener('click', () => {
      setDismissed(true);
      hide();
    });

    return {
      initialize,
    };
  }

  global.createLanSharePwaInstallHint = createLanSharePwaInstallHint;
}(window));
