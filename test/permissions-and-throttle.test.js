const test = require('node:test');
const assert = require('node:assert/strict');
const { CookieJar, requestJson, startLanShareServer } = require('../test-support/serverHarness');

const JSON_HEADERS = {
  'Content-Type': 'application/json',
};

function createJsonBody(value) {
  return JSON.stringify(value);
}

async function registerSession(baseUrl, jar, { deviceId, deviceName }) {
  return await requestJson(baseUrl, jar, '/api/session', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({ deviceId, deviceName }),
  });
}

test('approved non-owner devices cannot access owner-only routes', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  const guestJar = new CookieJar();

  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-phase3',
    deviceName: '办公室电脑',
  });
  await registerSession(server.baseUrl, guestJar, {
    deviceId: 'guest-phase3',
    deviceName: '前台 iPad',
  });

  let result = await requestJson(server.baseUrl, ownerJar, '/api/devices/guest-phase3', {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({ status: 'approved' }),
  });
  assert.equal(result.response.status, 200);

  result = await requestJson(server.baseUrl, guestJar, '/api/messages', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      sender: '访客设备',
      text: '权限矩阵验证',
    }),
  });
  assert.equal(result.response.status, 201);

  const ownerOnlyPaths = [
    '/api/devices',
    '/api/access-logs',
    '/api/owner-tools',
    '/api/owner-tools/export-backup',
  ];

  for (const pathname of ownerOnlyPaths) {
    result = await requestJson(server.baseUrl, guestJar, pathname);
    assert.equal(result.response.status, 403, `${pathname} should be owner-only`);
  }
});

test('owner recovery is throttled after repeated failed attempts', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  const guestJar = new CookieJar();

  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-throttle',
    deviceName: '办公室电脑',
  });
  await registerSession(server.baseUrl, guestJar, {
    deviceId: 'guest-throttle',
    deviceName: '测试手机',
  });

  let lastResponse = null;
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const result = await requestJson(server.baseUrl, guestJar, '/api/owner/recover', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: createJsonBody({
        recoveryCode: 'WRONG-CODE-0000',
      }),
    });
    lastResponse = result.response;

    if (attempt < 6) {
      assert.equal(result.response.status, 403, `attempt ${attempt} should still validate recovery code`);
    }
  }

  assert.equal(lastResponse.status, 429);
  assert.match(String(lastResponse.headers.get('retry-after') || ''), /^\d+$/);
});
