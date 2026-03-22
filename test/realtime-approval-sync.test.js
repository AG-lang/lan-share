const test = require('node:test');
const assert = require('node:assert/strict');
const { WebSocket } = require('ws');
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

function waitForSocketOpen(socket) {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      socket.off('open', handleOpen);
      socket.off('error', handleError);
    };

    const handleOpen = () => {
      cleanup();
      resolve();
    };

    const handleError = (error) => {
      cleanup();
      reject(error);
    };

    socket.on('open', handleOpen);
    socket.on('error', handleError);
  });
}

function waitForSocketEvent(socket, eventName, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for websocket event: ${eventName}`));
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      socket.off('message', handleMessage);
      socket.off('error', handleError);
      socket.off('close', handleClose);
    };

    const handleMessage = (rawMessage) => {
      const message = JSON.parse(String(rawMessage));
      if (message.event !== eventName) {
        return;
      }

      cleanup();
      resolve(message);
    };

    const handleError = (error) => {
      cleanup();
      reject(error);
    };

    const handleClose = () => {
      cleanup();
      reject(new Error(`Websocket closed before receiving event: ${eventName}`));
    };

    socket.on('message', handleMessage);
    socket.on('error', handleError);
    socket.on('close', handleClose);
  });
}

function waitForSocketClose(socket, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for websocket close.'));
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      socket.off('close', handleClose);
      socket.off('error', handleError);
    };

    const handleClose = (code, reason) => {
      cleanup();
      resolve({
        code,
        reason: Buffer.isBuffer(reason) ? reason.toString('utf8') : String(reason || ''),
      });
    };

    const handleError = (error) => {
      cleanup();
      reject(error);
    };

    socket.on('close', handleClose);
    socket.on('error', handleError);
  });
}

test('pending device refresh re-broadcasts device changes for owner panels', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  const guestJar = new CookieJar();

  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-realtime-1',
    deviceName: '办公室电脑',
  });

  let result = await registerSession(server.baseUrl, guestJar, {
    deviceId: 'guest-realtime-1',
    deviceName: '访客手机',
  });
  assert.equal(result.data.device.status, 'pending');

  const ownerHeaders = ownerJar.apply();
  const socket = new WebSocket(server.baseUrl.replace('http://', 'ws://'), {
    headers: ownerHeaders.cookie
      ? {
          Cookie: ownerHeaders.cookie,
        }
      : {},
  });

  t.after(() => {
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      socket.close();
    }
  });

  await waitForSocketOpen(socket);
  await waitForSocketEvent(socket, 'connected');

  const devicesChangedEvent = waitForSocketEvent(socket, 'devices:changed');

  result = await registerSession(server.baseUrl, guestJar, {
    deviceId: 'guest-realtime-1',
    deviceName: '访客手机',
  });
  assert.equal(result.data.device.status, 'pending');

  const event = await devicesChangedEvent;
  assert.equal(event.payload.id, 'guest-realtime-1');
});

test('blocked devices are disconnected before receiving further realtime broadcasts', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  const guestJar = new CookieJar();

  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-realtime-block',
    deviceName: '办公电脑',
  });

  let result = await registerSession(server.baseUrl, guestJar, {
    deviceId: 'guest-realtime-block',
    deviceName: '访客手机',
  });
  assert.equal(result.data.device.status, 'pending');

  result = await requestJson(server.baseUrl, ownerJar, '/api/devices/guest-realtime-block', {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({
      name: '访客手机',
      status: 'approved',
    }),
  });
  assert.equal(result.response.status, 200);

  const guestHeaders = guestJar.apply();
  const socket = new WebSocket(server.baseUrl.replace('http://', 'ws://'), {
    headers: guestHeaders.cookie
      ? {
          Cookie: guestHeaders.cookie,
        }
      : {},
  });

  t.after(() => {
    if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
      socket.close();
    }
  });

  await waitForSocketOpen(socket);
  await waitForSocketEvent(socket, 'connected');

  const closePromise = waitForSocketClose(socket);

  result = await requestJson(server.baseUrl, ownerJar, '/api/devices/guest-realtime-block', {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({
      name: '访客手机',
      status: 'blocked',
    }),
  });
  assert.equal(result.response.status, 200);

  const closeEvent = await closePromise;
  assert.equal(closeEvent.code, 1008);
});
