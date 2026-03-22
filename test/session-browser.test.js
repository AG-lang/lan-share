const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
  };
}

function loadLanShareSession({
  deviceId = 'device-123456',
  userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  storedValues = {},
  generatedDeviceIds = null,
  fetchResponses = [{
    status: 200,
    ok: true,
    body: {
      device: {
        id: 'device-123456',
        status: 'approved',
      },
      allowed: true,
    },
  }],
} = {}) {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'session.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');
  const localStorage = createStorage(storedValues);
  const fetchCalls = [];
  const generatedIds = Array.isArray(generatedDeviceIds) && generatedDeviceIds.length
    ? generatedDeviceIds.slice()
    : [deviceId];

  const window = {
    localStorage,
    navigator: {
      userAgent,
    },
    crypto: {
      randomUUID() {
        return generatedIds[Math.min(fetchCalls.length, generatedIds.length - 1)];
      },
    },
    fetch: async (url, options) => {
      fetchCalls.push({ url, options });
      const nextResponse = fetchResponses[Math.min(fetchCalls.length - 1, fetchResponses.length - 1)];

      return {
        ok: nextResponse.ok,
        status: nextResponse.status,
        async text() {
          return JSON.stringify(nextResponse.body);
        },
      };
    },
  };

  const context = vm.createContext({
    window,
    console,
    JSON,
    Math,
    Date,
    setTimeout,
    clearTimeout,
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });

  return {
    sessionApi: window.LanShareSession,
    fetchCalls,
  };
}

test('sender name no longer becomes device name', async () => {
  const { sessionApi, fetchCalls } = loadLanShareSession({
    deviceId: 'device-654321',
  });

  await sessionApi.ensureSession({
    senderValue: '谢建',
  });

  assert.equal(fetchCalls.length, 1);
  const requestBody = JSON.parse(fetchCalls[0].options.body);

  assert.equal(requestBody.deviceId, 'device-654321');
  assert.equal(requestBody.deviceName, '设备-device');
  assert.notEqual(requestBody.deviceName, '谢建');
});

test('explicit device name is stored separately and reused for session registration', async () => {
  const { sessionApi, fetchCalls } = loadLanShareSession({
    deviceId: 'iphone-abcdef',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
  });

  assert.equal(sessionApi.getDeviceName(), '手机-iphone');
  assert.equal(sessionApi.setDeviceName('前台 iPad'), '前台 iPad');

  await sessionApi.ensureSession({
    senderValue: '小张',
    deviceNameValue: '前台 iPad',
  });

  const requestBody = JSON.parse(fetchCalls[0].options.body);
  assert.equal(requestBody.deviceName, '前台 iPad');
  assert.equal(sessionApi.getDeviceName(), '前台 iPad');
});

test('clearing custom device name falls back to generated default', () => {
  const { sessionApi } = loadLanShareSession({
    deviceId: 'desktop-123456',
    storedValues: {
      'lan-share-device-name': '会议室电脑',
    },
  });

  assert.equal(sessionApi.getDeviceName(), '会议室电脑');
  assert.equal(sessionApi.setDeviceName(''), '设备-deskto');
  assert.equal(sessionApi.getDeviceName(), '设备-deskto');
});

test('access state exposes consistent pending copy', () => {
  const { sessionApi } = loadLanShareSession();

  const state = sessionApi.getAccessState({
    allowed: false,
    device: {
      status: 'pending',
    },
  });

  assert.equal(state.status, 'pending');
  assert.equal(state.shortLabel, '待批准');
  assert.match(state.message, /等待主设备批准/);
  assert.equal(state.socketLabel, '等待设备批准');
});

test('access state exposes approved status summary', () => {
  const { sessionApi } = loadLanShareSession();

  const state = sessionApi.getAccessState({
    allowed: true,
    device: {
      status: 'approved',
    },
  });

  assert.equal(state.status, 'approved');
  assert.equal(state.shortLabel, '已批准');
  assert.match(state.message, /已连接/);
});

test('credential conflicts rotate the device id and retry registration once', async () => {
  const { sessionApi, fetchCalls } = loadLanShareSession({
    deviceId: 'device-conflict',
    generatedDeviceIds: ['device-conflict', 'device-reissued'],
    fetchResponses: [
      {
        status: 409,
        ok: false,
        body: {
          error: '设备凭证已失效，请刷新后重新登记当前设备。',
        },
      },
      {
        status: 200,
        ok: true,
        body: {
          device: {
            id: 'device-reissued',
            status: 'pending',
          },
          allowed: false,
        },
      },
    ],
  });

  await sessionApi.ensureSession({
    deviceNameValue: '会议室平板',
  });

  assert.equal(fetchCalls.length, 2);
  const firstBody = JSON.parse(fetchCalls[0].options.body);
  const secondBody = JSON.parse(fetchCalls[1].options.body);
  assert.equal(firstBody.deviceId, 'device-conflict');
  assert.notEqual(secondBody.deviceId, 'device-conflict');
  assert.equal(secondBody.deviceName, '会议室平板');
});
