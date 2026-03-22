const { createHash, randomBytes, randomUUID } = require('crypto');
const { limits } = require('../config');
const { createHttpError } = require('../utils/httpError');

const BOOKMARKLET_TOKEN_NAMESPACE = 'lan-share-bookmarklet-v1';

function sanitizeDeviceName(name, fallbackId) {
  const trimmed = String(name || '').trim().slice(0, 60);
  return trimmed || `设备-${String(fallbackId).slice(0, 6)}`;
}

function createDeviceAuthToken() {
  return randomBytes(24).toString('hex');
}

function createBookmarkletToken(authToken) {
  if (!authToken) {
    return null;
  }

  return createHash('sha256')
    .update(`${BOOKMARKLET_TOKEN_NAMESPACE}:${authToken}`)
    .digest('hex');
}

function stripDeviceAuthToken(device) {
  if (!device) {
    return null;
  }

  const { authToken: _authToken, ...publicDevice } = device;
  return publicDevice;
}

function createDevicesService(devicesRepository, accessLogsRepository, settingsService) {
  return {
    getById(id) {
      return id ? devicesRepository.getById(id) : null;
    },

    getAuthenticatedDevice(deviceId, authToken) {
      if (!deviceId || !authToken) {
        return null;
      }

      const device = devicesRepository.getById(deviceId, { includeAuthToken: true });
      if (!device?.authToken || device.authToken !== String(authToken)) {
        return null;
      }

      return stripDeviceAuthToken(device);
    },

    getBookmarkletDevice(deviceId, bookmarkletToken) {
      if (!deviceId || !bookmarkletToken) {
        return null;
      }

      const device = devicesRepository.getById(deviceId, { includeAuthToken: true });
      if (!device?.authToken || device.status !== 'approved') {
        return null;
      }

      if (createBookmarkletToken(device.authToken) !== String(bookmarkletToken)) {
        return null;
      }

      return stripDeviceAuthToken(device);
    },

    registerSession({ deviceId, deviceName, ip, userAgent, currentDeviceId = null, currentDeviceToken = null }) {
      if (!deviceId) {
        throw createHttpError(400, '缺少设备标识。');
      }

      const now = new Date().toISOString();
      const existing = devicesRepository.getById(deviceId, { includeAuthToken: true });

      if (existing) {
        let authToken = existing.authToken;
        const hasMatchingDeviceId = currentDeviceId && currentDeviceId === deviceId;

        if (authToken) {
          if (!hasMatchingDeviceId || currentDeviceToken !== authToken) {
            throw createHttpError(409, '设备凭证已失效，请刷新后重新登记当前设备。');
          }
        } else {
          if (!hasMatchingDeviceId) {
            throw createHttpError(409, '设备凭证已失效，请刷新后重新登记当前设备。');
          }

          authToken = createDeviceAuthToken();
        }

        const nextName = sanitizeDeviceName(deviceName || existing.name, deviceId);
        const nameChanged = nextName !== existing.name;
        const updated = devicesRepository.update(deviceId, {
          last_seen_at: now,
          last_ip: ip,
          user_agent: userAgent,
          ...(!existing.authToken
            ? {
                auth_token: authToken,
                updated_at: now,
              }
            : {}),
          ...(nameChanged
            ? {
                name: nextName,
                updated_at: now,
              }
            : {}),
        });

        return {
          device: updated,
          allowed: updated.status === 'approved',
          authToken,
          bookmarkletToken: createBookmarkletToken(authToken),
          meta: {
            isNewDevice: false,
            deviceChanged: nameChanged || updated.status !== 'approved',
            accessLogAdded: false,
          },
        };
      }

      const approvedCount = devicesRepository.getApprovedCount();
      const status = approvedCount === 0 ? 'approved' : 'pending';
      const isOwner = approvedCount === 0;
      const authToken = createDeviceAuthToken();

      const created = devicesRepository.insert({
        id: deviceId,
        name: sanitizeDeviceName(deviceName, deviceId),
        status,
        isOwner,
        authToken,
        createdAt: now,
        updatedAt: now,
        lastSeenAt: now,
        lastIp: ip,
        userAgent,
      });

      accessLogsRepository.insert({
        id: randomUUID(),
        deviceId,
        event: status === 'approved' ? 'auto-approved' : 'pending',
        ip,
        userAgent,
        detail: created.name,
        createdAt: now,
      });

      return {
        device: created,
        allowed: created.status === 'approved',
        authToken,
        bookmarkletToken: createBookmarkletToken(authToken),
        meta: {
          isNewDevice: true,
          deviceChanged: true,
          accessLogAdded: true,
        },
      };
    },

    listDevices() {
      return devicesRepository.list();
    },

    updateDevice(deviceId, changes, actorDevice) {
      if (!actorDevice?.isOwner) {
        throw createHttpError(403, '只有主设备可以管理白名单。');
      }

      const target = devicesRepository.getById(deviceId, { includeAuthToken: true });
      if (!target) {
        throw createHttpError(404, '设备不存在。');
      }

      const nextStatus = typeof changes.status === 'string' ? changes.status : target.status;
      if (!['approved', 'pending', 'blocked'].includes(nextStatus)) {
        throw createHttpError(400, '设备状态不合法。');
      }

      if (target.isOwner && nextStatus !== 'approved') {
        throw createHttpError(400, '主设备不能被移出白名单。');
      }

      const updated = devicesRepository.update(deviceId, {
        name: sanitizeDeviceName(changes.name || target.name, deviceId),
        status: nextStatus,
        updated_at: new Date().toISOString(),
      });

      accessLogsRepository.insert({
        id: randomUUID(),
        deviceId,
        event: `device-${nextStatus}`,
        ip: actorDevice.lastIp || 'unknown',
        userAgent: actorDevice.userAgent || '',
        detail: `由 ${actorDevice.name} 修改`,
        createdAt: new Date().toISOString(),
      });

      return updated;
    },

    transferOwner(deviceId, actorDevice) {
      if (!actorDevice?.isOwner) {
        throw createHttpError(403, '只有主设备可以转移主设备身份。');
      }

      const target = devicesRepository.getById(deviceId, { includeAuthToken: true });
      if (!target) {
        throw createHttpError(404, '设备不存在。');
      }

      if (target.status !== 'approved') {
        throw createHttpError(400, '只能把主设备身份转移给已批准设备。');
      }

      if (target.id === actorDevice.id) {
        return target;
      }

      const now = new Date().toISOString();
      const updated = devicesRepository.assignOwner(deviceId, now);

      accessLogsRepository.insert({
        id: randomUUID(),
        deviceId,
        event: 'owner-transferred',
        ip: actorDevice.lastIp || 'unknown',
        userAgent: actorDevice.userAgent || '',
        detail: `由 ${actorDevice.name} 转移为主设备`,
        createdAt: now,
      });

      return updated;
    },

    recoverOwner(deviceId, recoveryCode, requestMeta = {}) {
      if (!deviceId) {
        throw createHttpError(401, '请先登记当前设备。');
      }

      if (!settingsService?.verifyOwnerRecoveryCode(recoveryCode)) {
        throw createHttpError(403, '恢复码不正确。');
      }

      const target = devicesRepository.getById(deviceId, { includeAuthToken: true });
      if (!target) {
        throw createHttpError(404, '当前设备不存在，请刷新后重试。');
      }

      const now = new Date().toISOString();
      devicesRepository.assignOwner(deviceId, now);
      const updated = devicesRepository.update(deviceId, {
        status: 'approved',
        last_seen_at: now,
        last_ip: requestMeta.ip || target.lastIp,
        user_agent: requestMeta.userAgent || target.userAgent,
      });

      accessLogsRepository.insert({
        id: randomUUID(),
        deviceId,
        event: 'owner-recovered',
        ip: requestMeta.ip || target.lastIp || 'unknown',
        userAgent: requestMeta.userAgent || target.userAgent || '',
        detail: `${updated.name} 通过恢复码成为主设备`,
        createdAt: now,
      });

      return {
        device: updated,
        allowed: true,
        bookmarkletToken: createBookmarkletToken(target.authToken || null),
      };
    },

    ensureOwnerDevice({ deviceId, deviceName, ip, userAgent, authToken = null, detail = '当前设备保持为主设备' }) {
      if (!deviceId) {
        throw createHttpError(400, '缺少当前设备标识。');
      }

      const now = new Date().toISOString();
      const existing = devicesRepository.getById(deviceId, { includeAuthToken: true });
      const nextAuthToken = authToken || existing?.authToken || createDeviceAuthToken();

      devicesRepository.upsert({
        id: deviceId,
        name: sanitizeDeviceName(deviceName || existing?.name, deviceId),
        status: 'approved',
        isOwner: true,
        authToken: nextAuthToken,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        lastSeenAt: now,
        lastIp: ip || existing?.lastIp || 'unknown',
        userAgent: userAgent || existing?.userAgent || '',
      });

      const updated = devicesRepository.assignOwner(deviceId, now);
      accessLogsRepository.insert({
        id: randomUUID(),
        deviceId,
        event: 'owner-retained-after-restore',
        ip: ip || updated.lastIp || 'unknown',
        userAgent: userAgent || updated.userAgent || '',
        detail,
        createdAt: now,
      });

      return {
        device: updated,
        allowed: true,
        bookmarkletToken: createBookmarkletToken(nextAuthToken),
      };
    },

    deleteDevice(deviceId, actorDevice) {
      if (!actorDevice?.isOwner) {
        throw createHttpError(403, '只有主设备可以删除设备。');
      }

      const target = devicesRepository.getById(deviceId);
      if (!target) {
        throw createHttpError(404, '设备不存在。');
      }

      if (target.isOwner) {
        throw createHttpError(400, '不能删除主设备。');
      }

      accessLogsRepository.insert({
        id: randomUUID(),
        deviceId,
        event: 'device-deleted',
        ip: actorDevice.lastIp || 'unknown',
        userAgent: actorDevice.userAgent || '',
        detail: `由 ${actorDevice.name} 删除设备「${target.name}」`,
        createdAt: new Date().toISOString(),
      });

      devicesRepository.deleteById(deviceId);
    },

    listAccessLogs() {
      return accessLogsRepository.list(limits.maxAccessLogs);
    },

    getSummary() {
      return devicesRepository.getSummary();
    },
  };
}

module.exports = {
  createBookmarkletToken,
  createDevicesService,
};
