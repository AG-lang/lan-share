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

test('bookmarklet send requires a valid bookmarklet token', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  const ownerSession = await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-bookmarklet',
    deviceName: '桌面端',
  });

  let result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 0);

  const deniedResponse = await fetch(`${server.baseUrl}/api/bookmarklet/send?text=blocked-write`);
  const deniedBody = await deniedResponse.text();
  assert.equal(deniedResponse.status, 405);
  assert.match(deniedBody, /更新书签工具/);

  const invalidForm = new URLSearchParams({
    deviceId: ownerSession.data.device.id,
    text: 'blocked-write',
  });
  const invalidPostResponse = await fetch(`${server.baseUrl}/api/bookmarklet/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: invalidForm,
  });
  const invalidPostBody = await invalidPostResponse.text();
  assert.equal(invalidPostResponse.status, 403);
  assert.match(invalidPostBody, /书签凭证无效/);

  const allowedForm = new URLSearchParams({
    deviceId: ownerSession.data.device.id,
    token: ownerSession.data.bookmarkletToken,
    text: 'approved-write',
    sender: '书签工具',
  });
  const allowedResponse = await fetch(`${server.baseUrl}/api/bookmarklet/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: allowedForm,
  });
  const allowedBody = await allowedResponse.text();
  assert.equal(allowedResponse.status, 200);
  assert.match(allowedBody, /approved-write/);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].text, 'approved-write');
});

test('session registration rejects reusing another approved device id', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  const attackerJar = new CookieJar();

  let result = await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-credential-1',
    deviceName: 'owner-device',
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.allowed, true);

  result = await requestJson(server.baseUrl, attackerJar, '/api/session', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      deviceId: 'owner-credential-1',
      deviceName: 'attacker-clone',
    }),
  });
  assert.equal(result.response.status, 409);
  assert.equal(result.data.error, '设备凭证已失效，请刷新后重新登记当前设备。');

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active');
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.items, []);
});
