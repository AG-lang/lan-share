(function attachLanSharePwaManager(global) {
  const installPromptListeners = new Set();
  let deferredInstallPromptEvent = null;
  let listenersBound = false;

  function canRegisterServiceWorker() {
    if (!('serviceWorker' in global.navigator)) {
      return false;
    }

    const { protocol, hostname } = global.location;
    if (global.isSecureContext) {
      return true;
    }

    return protocol === 'http:' && ['localhost', '127.0.0.1'].includes(hostname);
  }

  function isStandalone() {
    try {
      return Boolean(
        global.matchMedia?.('(display-mode: standalone)').matches
        || global.navigator?.standalone === true
      );
    } catch (_error) {
      return false;
    }
  }

  function isIosSafari() {
    const userAgent = String(global.navigator?.userAgent || '');
    const lower = userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(lower);
    const isSafari = /safari/.test(lower) && !/crios|fxios|edgios|opr\//.test(lower);
    return isIos && isSafari;
  }

  function bindInstallListeners() {
    if (listenersBound) {
      return;
    }

    listenersBound = true;

    global.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPromptEvent = event;
      installPromptListeners.forEach((listener) => {
        try {
          listener();
        } catch (_error) {
          //
        }
      });
    });

    global.addEventListener('appinstalled', () => {
      deferredInstallPromptEvent = null;
    });
  }

  function createLanSharePwaManager() {
    let registrationPromise = null;

    function register() {
      if (!canRegisterServiceWorker()) {
        return Promise.resolve(null);
      }

      if (registrationPromise) {
        return registrationPromise;
      }

      registrationPromise = global.navigator.serviceWorker
        .register('/service-worker.js')
        .catch(() => null);

      return registrationPromise;
    }

    return {
      canRegisterServiceWorker,
      isStandalone,
      isIosSafari,
      canPromptInstall() {
        return Boolean(deferredInstallPromptEvent);
      },
      onInstallPromptAvailable(callback) {
        if (typeof callback !== 'function') {
          return () => {};
        }

        bindInstallListeners();
        installPromptListeners.add(callback);
        if (deferredInstallPromptEvent) {
          callback();
        }

        return () => {
          installPromptListeners.delete(callback);
        };
      },
      async promptInstall() {
        bindInstallListeners();
        if (!deferredInstallPromptEvent) {
          return null;
        }

        const promptEvent = deferredInstallPromptEvent;
        promptEvent.prompt();
        const choice = await promptEvent.userChoice.catch(() => null);
        if (choice?.outcome === 'accepted') {
          deferredInstallPromptEvent = null;
        }

        return choice;
      },
      register,
    };
  }

  global.createLanSharePwaManager = createLanSharePwaManager;
}(window));
