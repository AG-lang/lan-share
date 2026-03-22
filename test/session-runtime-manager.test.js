const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

class ClosedWebSocket {
  constructor() {
    this.readyState = ClosedWebSocket.CLOSED;
  }

  addEventListener() {}

  close() {}
}

ClosedWebSocket.CONNECTING = 0;
ClosedWebSocket.OPEN = 1;
ClosedWebSocket.CLOSED = 3;

function flushMicrotasks() {
  return new Promise((resolve) => setImmediate(resolve));
}

function loadSessionRuntimeManager(windowOverrides = {}) {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'features', 'sessionRuntimeManager.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');

  const intervals = [];
  const timeouts = [];
  const clearedIntervals = new Set();
  const clearedTimeouts = new Set();

  const window = {
    WebSocket: ClosedWebSocket,
    location: {
      protocol: 'http:',
      host: '127.0.0.1:3000',
    },
    setInterval(callback, delay) {
      const token = { callback, delay };
      intervals.push(token);
      return token;
    },
    clearInterval(token) {
      clearedIntervals.add(token);
    },
    setTimeout(callback, delay) {
      const token = { callback, delay };
      timeouts.push(token);
      return token;
    },
    clearTimeout(token) {
      clearedTimeouts.add(token);
    },
    ...windowOverrides,
  };

  const context = vm.createContext({
    window,
    console,
    JSON,
    Promise,
    Date,
    Set,
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });

  return {
    createSessionRuntimeManager: window.createLanShareSessionRuntimeManager,
    intervals,
    timeouts,
    clearedIntervals,
    clearedTimeouts,
  };
}

test('owner polling refreshes device admin when realtime is unavailable', async () => {
  const ensureSessionCalls = [];
  let deviceAdminRefreshCount = 0;
  let ownerToolsRefreshCount = 0;
  let loadItemsCount = 0;
  let loadStatsCount = 0;
  const ownerSummaryPayloads = [];

  const { createSessionRuntimeManager, intervals } = loadSessionRuntimeManager({
    LanShareSession: {
      ensureSession: async () => {
        ensureSessionCalls.push('session');
        return {
          allowed: true,
          device: {
            id: 'owner-device',
            isOwner: true,
            status: 'approved',
          },
        };
      },
    },
  });

  const state = {
    session: null,
    sessionPromise: null,
    realtimeEnabled: false,
    socket: null,
    pollTimer: null,
    reconnectTimer: null,
    deviceSyncTimer: null,
    deviceSyncPromise: null,
    deviceSyncPending: false,
    sessionRetryTimer: null,
    selectedItemIds: new Set(['stale']),
    stats: null,
  };

  const manager = createSessionRuntimeManager({
    state,
    deviceNameInput: { value: '办公室电脑' },
    dashboard: {
      clearStats() {},
    },
    deviceAdmin: {
      isOwnerSession(session) {
        return Boolean(session?.allowed && session.device?.isOwner);
      },
      setSession() {},
      hide() {},
      refresh() {
        deviceAdminRefreshCount += 1;
        return Promise.resolve({
          devices: [
            {
              id: 'guest-pending-1',
              name: '访客手机',
              status: 'pending',
            },
          ],
        });
      },
    },
    ownerTools: {
      setSession() {},
      hide() {},
      refresh() {
        ownerToolsRefreshCount += 1;
        return Promise.resolve();
      },
    },
    ownerRecovery: {
      setSession() {},
      hide() {},
    },
    sectionNav: {
      refresh() {},
    },
    setActionAvailability() {},
    setSocketStatus() {},
    getSessionAccessState() {
      return {
        message: 'waiting',
        socketLabel: 'waiting',
      };
    },
    getSessionAccessMessage() {
      return 'waiting';
    },
    hideAccessStateBanner() {},
    renderAccessStateBanner() {},
    renderOwnerAccessStateBanner(_session, payload) {
      ownerSummaryPayloads.push(payload);
    },
    renderFeedNotice() {},
    loadItems() {
      loadItemsCount += 1;
      return Promise.resolve();
    },
    loadStats() {
      loadStatsCount += 1;
      return Promise.resolve();
    },
  });

  await manager.refreshApp(true);
  await flushMicrotasks();

  assert.equal(ensureSessionCalls.length, 1);
  assert.equal(loadItemsCount, 1);
  assert.equal(loadStatsCount, 1);
  assert.equal(deviceAdminRefreshCount, 1);
  assert.equal(ownerToolsRefreshCount, 1);
  assert.equal(ownerSummaryPayloads.length, 1);
  assert.equal(ownerSummaryPayloads[0].devices[0].name, '访客手机');
  assert.equal(intervals.length, 1);

  intervals[0].callback();
  await flushMicrotasks();

  assert.equal(loadItemsCount, 2);
  assert.equal(loadStatsCount, 2);
  assert.equal(deviceAdminRefreshCount, 2);
  assert.equal(ownerToolsRefreshCount, 2);
  assert.equal(ownerSummaryPayloads.length, 2);
});
