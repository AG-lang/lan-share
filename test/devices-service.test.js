const test = require('node:test');
const assert = require('node:assert/strict');
const { createDevicesService } = require('../src/services/devicesService');

function createDevicesRepository() {
  const devices = new Map();

  function mapDevice(device, options = {}) {
    const mapped = {
      id: device.id,
      name: device.name,
      status: device.status,
      isOwner: Boolean(device.isOwner),
      createdAt: device.createdAt,
      updatedAt: device.updatedAt,
      lastSeenAt: device.lastSeenAt,
      lastIp: device.lastIp,
      userAgent: device.userAgent,
    };

    if (options.includeAuthToken) {
      mapped.authToken = device.authToken || null;
    }

    return mapped;
  }

  return {
    getById(id, options = {}) {
      const device = devices.get(id);
      return device ? mapDevice(device, options) : null;
    },
    getApprovedCount() {
      return [...devices.values()].filter((device) => device.status === 'approved').length;
    },
    insert(device) {
      devices.set(device.id, { ...device });
      return this.getById(device.id);
    },
    update(id, changes) {
      const current = devices.get(id);
      devices.set(id, {
        ...current,
        ...changes,
        isOwner: changes.is_owner === undefined ? current.isOwner : Boolean(changes.is_owner),
        authToken: changes.auth_token === undefined ? current.authToken : changes.auth_token,
        createdAt: changes.created_at || current.createdAt,
        updatedAt: changes.updated_at || current.updatedAt,
        lastSeenAt: changes.last_seen_at || current.lastSeenAt,
        lastIp: changes.last_ip || current.lastIp,
        userAgent: changes.user_agent || current.userAgent,
      });

      return this.getById(id);
    },
  };
}

function createAccessLogsRepository() {
  const logs = [];

  return {
    insert(log) {
      logs.push(log);
    },
    getLogs() {
      return logs.slice();
    },
  };
}

test('registerSession only logs once for an existing device heartbeat', () => {
  const devicesRepository = createDevicesRepository();
  const accessLogsRepository = createAccessLogsRepository();
  const service = createDevicesService(devicesRepository, accessLogsRepository, {});

  const firstSession = service.registerSession({
    deviceId: 'owner-1',
    deviceName: '主设备',
    ip: '127.0.0.1',
    userAgent: 'test-agent',
  });

  const heartbeatSession = service.registerSession({
    deviceId: 'owner-1',
    deviceName: '主设备',
    ip: '127.0.0.2',
    userAgent: 'test-agent-2',
    currentDeviceId: 'owner-1',
    currentDeviceToken: firstSession.authToken,
  });

  assert.equal(firstSession.meta.isNewDevice, true);
  assert.equal(firstSession.meta.accessLogAdded, true);
  assert.equal(heartbeatSession.meta.isNewDevice, false);
  assert.equal(heartbeatSession.meta.accessLogAdded, false);
  assert.equal(heartbeatSession.device.lastIp, '127.0.0.2');
  assert.equal(accessLogsRepository.getLogs().length, 1);
});

test('renaming an existing device updates the record without adding extra access logs', () => {
  const devicesRepository = createDevicesRepository();
  const accessLogsRepository = createAccessLogsRepository();
  const service = createDevicesService(devicesRepository, accessLogsRepository, {});

  const ownerSession = service.registerSession({
    deviceId: 'owner-1',
    deviceName: '主设备',
    ip: '127.0.0.1',
    userAgent: 'test-agent',
  });

  const pendingSession = service.registerSession({
    deviceId: 'guest-1',
    deviceName: '访客手机',
    ip: '127.0.0.3',
    userAgent: 'guest-agent',
  });

  const renamedSession = service.registerSession({
    deviceId: 'guest-1',
    deviceName: '会议室平板',
    ip: '127.0.0.4',
    userAgent: 'guest-agent-2',
    currentDeviceId: 'guest-1',
    currentDeviceToken: pendingSession.authToken,
  });

  assert.equal(ownerSession.device.status, 'approved');
  assert.equal(pendingSession.device.status, 'pending');
  assert.equal(renamedSession.meta.deviceChanged, true);
  assert.equal(renamedSession.meta.accessLogAdded, false);
  assert.equal(renamedSession.device.name, '会议室平板');
  assert.equal(accessLogsRepository.getLogs().length, 2);
});
