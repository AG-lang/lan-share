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

async function main() {
  const server = await startLanShareServer();
  const ownerJar = new CookieJar();
  const guestJar = new CookieJar();

  try {
    console.log(`Smoke E2E: starting against ${server.baseUrl}`);

    let result = await registerSession(server.baseUrl, ownerJar, {
      deviceId: 'owner-smoke',
      deviceName: '主设备-冒烟测试',
    });
    if (!result.data.allowed || !result.data.device.isOwner) {
      throw new Error('Owner session did not become the approved owner device.');
    }
    console.log('Smoke E2E: owner registered');

    result = await registerSession(server.baseUrl, guestJar, {
      deviceId: 'guest-smoke',
      deviceName: '访客设备-冒烟测试',
    });
    if (result.data.allowed || result.data.device.status !== 'pending') {
      throw new Error('Guest session was expected to stay pending before approval.');
    }
    console.log('Smoke E2E: guest registered as pending');

    result = await requestJson(server.baseUrl, ownerJar, '/api/devices/guest-smoke', {
      method: 'PATCH',
      headers: JSON_HEADERS,
      body: createJsonBody({ status: 'approved' }),
    });
    if (result.response.status !== 200 || result.data.device.status !== 'approved') {
      throw new Error('Owner approval step failed.');
    }
    console.log('Smoke E2E: guest approved');

    result = await requestJson(server.baseUrl, guestJar, '/api/items?view=active');
    if (result.response.status !== 200) {
      throw new Error('Approved guest could not access active items.');
    }

    result = await requestJson(server.baseUrl, guestJar, '/api/messages', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: createJsonBody({
        sender: '访客设备',
        text: 'Phase1SmokeMessage',
      }),
    });
    const messageId = result.data.item?.id;
    if (result.response.status !== 201 || !messageId) {
      throw new Error('Guest message send step failed.');
    }
    console.log('Smoke E2E: guest sent message');

    result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active');
    if (!result.data.items.some((item) => item.id === messageId && item.text === 'Phase1SmokeMessage')) {
      throw new Error('Owner could not see the smoke-test message.');
    }

    result = await requestJson(server.baseUrl, ownerJar, '/api/items/bulk', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: createJsonBody({
        ids: [messageId],
        action: 'trash',
      }),
    });
    if (result.response.status !== 200) {
      throw new Error('Trash step failed.');
    }
    console.log('Smoke E2E: moved message to trash');

    result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=trash');
    if (!result.data.items.some((item) => item.id === messageId)) {
      throw new Error('Trashed message was not visible in trash view.');
    }

    result = await requestJson(server.baseUrl, ownerJar, '/api/items/bulk', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: createJsonBody({
        ids: [messageId],
        action: 'restore',
      }),
    });
    if (result.response.status !== 200) {
      throw new Error('Restore step failed.');
    }
    console.log('Smoke E2E: restored message');

    result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active');
    if (!result.data.items.some((item) => item.id === messageId)) {
      throw new Error('Restored message did not reappear in active view.');
    }

    console.log('Smoke E2E passed.');
  } finally {
    await server.stop();
  }
}

main().catch((error) => {
  console.error(error.message || String(error));
  process.exitCode = 1;
});
