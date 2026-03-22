const test = require('node:test');
const assert = require('node:assert/strict');
const { getDeviceCredentialsFromRequest, getDeviceIdFromRequest } = require('../src/http/middleware/deviceContext');

test('device context reads device id from cookie', () => {
  const request = {
    headers: {
      cookie: 'foo=bar; lan_share_device_id=trusted-device; theme=dark',
    },
    get() {
      return null;
    },
  };

  assert.equal(getDeviceIdFromRequest(request), 'trusted-device');
});

test('device context ignores forged x-device-id header without cookie', () => {
  const request = {
    headers: {
      cookie: '',
    },
    get(name) {
      return name === 'x-device-id' ? 'forged-device' : null;
    },
  };

  assert.equal(getDeviceIdFromRequest(request), null);
});

test('device context reads both device id and token cookies', () => {
  const request = {
    headers: {
      cookie: 'lan_share_device_id=trusted-device; lan_share_device_token=secret-token',
    },
  };

  assert.deepEqual(getDeviceCredentialsFromRequest(request), {
    deviceId: 'trusted-device',
    deviceToken: 'secret-token',
  });
});

test('malformed cookie values do not crash device context parsing', () => {
  const request = {
    headers: {
      cookie: 'broken=%E0%A4%A; lan_share_device_id=trusted-device',
    },
  };

  assert.equal(getDeviceIdFromRequest(request), 'trusted-device');
});
