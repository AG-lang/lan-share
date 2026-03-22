const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

test('manifest exposes standalone web app metadata', () => {
  const manifestPath = path.join(__dirname, '..', 'public', 'manifest.webmanifest');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.theme_color, '#356dff');
  assert.ok(Array.isArray(manifest.icons));
  assert.ok(manifest.icons.some((icon) => icon.src === '/apple-touch-icon.png'));
});

test('pwa manager only registers service worker in supported contexts', async () => {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'features', 'pwaManager.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');

  const calls = [];
  const window = {
    isSecureContext: false,
    location: {
      protocol: 'http:',
      hostname: '192.168.1.12',
    },
    addEventListener() {},
    matchMedia() {
      return { matches: false };
    },
    navigator: {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Safari/537.36',
      serviceWorker: {
        register(url) {
          calls.push(url);
          return Promise.resolve({ scope: '/' });
        },
      },
    },
  };

  const context = vm.createContext({
    window,
    console,
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });

  const manager = window.createLanSharePwaManager();
  const insecureResult = await manager.register();
  assert.equal(insecureResult, null);
  assert.equal(calls.length, 0);

  window.isSecureContext = true;
  const secureManager = window.createLanSharePwaManager();
  await secureManager.register();
  assert.deepEqual(calls, ['/service-worker.js']);
});

test('pwa manager detects iOS Safari and standalone mode', () => {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'features', 'pwaManager.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');

  const window = {
    isSecureContext: true,
    location: {
      protocol: 'https:',
      hostname: 'example.com',
    },
    addEventListener() {},
    matchMedia(query) {
      return { matches: query === '(display-mode: standalone)' };
    },
    navigator: {
      standalone: false,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
      serviceWorker: {
        register() {
          return Promise.resolve({ scope: '/' });
        },
      },
    },
  };

  const context = vm.createContext({
    window,
    console,
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });
  const manager = window.createLanSharePwaManager();

  assert.equal(manager.isIosSafari(), true);
  assert.equal(manager.isStandalone(), true);
});

function loadServiceWorker({ fetchImpl, cacheStore = new Map() } = {}) {
  const scriptPath = path.join(__dirname, '..', 'public', 'service-worker.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');

  const listeners = new Map();

  function createResponse(label, options = {}) {
    return {
      label,
      ok: options.ok !== undefined ? options.ok : true,
      clone() {
        return createResponse(label, options);
      },
    };
  }

  const cachesApi = {
    async open() {
      return {
        addAll() {
          return Promise.resolve();
        },
        put(request, response) {
          cacheStore.set(request.url || String(request), response);
          return Promise.resolve();
        },
        match(request) {
          return Promise.resolve(cacheStore.get(request.url || String(request)) || null);
        },
      };
    },
    keys() {
      return Promise.resolve([]);
    },
    delete() {
      return Promise.resolve(true);
    },
  };

  const self = {
    location: {
      origin: 'https://example.com',
    },
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
    skipWaiting() {
      return Promise.resolve();
    },
    clients: {
      claim() {
        return Promise.resolve();
      },
    },
  };

  const context = vm.createContext({
    self,
    caches: cachesApi,
    URL,
    fetch: fetchImpl || ((request) => Promise.resolve(createResponse(`fresh:${request.url}`))),
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });

  return {
    cacheStore,
    createResponse,
    listeners,
  };
}

test('service worker uses network-first for app scripts and styles', async () => {
  const { cacheStore, createResponse, listeners } = loadServiceWorker();

  cacheStore.set('https://example.com/js/features/sessionRuntimeManager.js', createResponse('cached:js'));

  let responsePromise = null;
  listeners.get('fetch')({
    request: {
      method: 'GET',
      mode: 'same-origin',
      url: 'https://example.com/js/features/sessionRuntimeManager.js',
    },
    respondWith(promise) {
      responsePromise = promise;
    },
  });

  const response = await responsePromise;
  assert.equal(response.label, 'fresh:https://example.com/js/features/sessionRuntimeManager.js');
});

test('service worker does not cache non-ok network-first responses', async () => {
  const { cacheStore, createResponse, listeners } = loadServiceWorker({
    fetchImpl(request) {
      return Promise.resolve(createResponse(`error:${request.url}`, { ok: false }));
    },
  });

  let responsePromise = null;
  listeners.get('fetch')({
    request: {
      method: 'GET',
      mode: 'same-origin',
      url: 'https://example.com/app.js',
    },
    respondWith(promise) {
      responsePromise = promise;
    },
  });

  const response = await responsePromise;
  assert.equal(response.label, 'error:https://example.com/app.js');
  assert.equal(cacheStore.has('https://example.com/app.js'), false);
});

test('service worker falls back to offline page when stale revalidate misses cache and network', async () => {
  const cacheStore = new Map([
    ['/offline.html', { label: 'offline-page' }],
  ]);
  const { listeners } = loadServiceWorker({
    cacheStore,
    fetchImpl() {
      return Promise.reject(new Error('offline'));
    },
  });

  let responsePromise = null;
  listeners.get('fetch')({
    request: {
      method: 'GET',
      mode: 'same-origin',
      url: 'https://example.com/favicon.ico',
    },
    respondWith(promise) {
      responsePromise = promise;
    },
  });

  const response = await responsePromise;
  assert.equal(response.label, 'offline-page');
});
