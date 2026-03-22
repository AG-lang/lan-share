(function attachLanShareSession(global) {
  const DEVICE_ID_KEY = 'lan-share-device-id';
  const DEVICE_NAME_KEY = 'lan-share-device-name';

  function readFromStorage(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (_error) {
      return null;
    }
  }

  function writeToStorage(key, value) {
    try {
      global.localStorage.setItem(key, value);
    } catch (_error) {
      //
    }
  }

  function removeFromStorage(key) {
    try {
      global.localStorage.removeItem(key);
    } catch (_error) {
      //
    }
  }

  function normalizeDeviceName(value) {
    return String(value || '').trim().slice(0, 60);
  }

  function createFallbackDeviceId() {
    return `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function getOrCreateDeviceId() {
    const existingId = readFromStorage(DEVICE_ID_KEY);
    if (existingId) {
      return existingId;
    }

    const nextId = global.crypto?.randomUUID?.() || createFallbackDeviceId();
    writeToStorage(DEVICE_ID_KEY, nextId);
    return nextId;
  }

  function resetDeviceId() {
    removeFromStorage(DEVICE_ID_KEY);
    return getOrCreateDeviceId();
  }

  function createDefaultDeviceName(deviceId) {
    const userAgent = global.navigator?.userAgent || '';
    const prefix = /android|iphone|ipad|mobile/i.test(userAgent) ? '手机' : '设备';
    return `${prefix}-${String(deviceId).slice(0, 6)}`;
  }

  function resolveDeviceName(deviceNameValue) {
    const explicitName = normalizeDeviceName(deviceNameValue);
    if (explicitName) {
      return explicitName;
    }

    const storedName = normalizeDeviceName(readFromStorage(DEVICE_NAME_KEY));
    if (storedName) {
      return storedName;
    }

    return createDefaultDeviceName(getOrCreateDeviceId());
  }

  function setDeviceName(deviceNameValue) {
    const normalized = normalizeDeviceName(deviceNameValue);
    if (normalized) {
      writeToStorage(DEVICE_NAME_KEY, normalized);
      return normalized;
    }

    removeFromStorage(DEVICE_NAME_KEY);
    return createDefaultDeviceName(getOrCreateDeviceId());
  }

  function getDeviceName() {
    return resolveDeviceName();
  }

  function getAccessState(session) {
    const status = session?.device?.status;

    if (session?.allowed) {
      return {
        status: 'approved',
        tone: 'approved',
        title: '当前设备已获得访问权限',
        shortLabel: '已批准',
        message: '当前设备已连接，可以发送、查看并管理共享内容。',
        hint: '记录和设备状态会自动同步；如需接管管理权限，可使用下方恢复码入口。',
        socketLabel: '已连接',
      };
    }

    if (status === 'pending') {
      return {
        status: 'pending',
        tone: 'pending',
        title: '当前设备待主设备批准',
        shortLabel: '待批准',
        message: '当前设备已登记，正在等待主设备批准。批准后页面会自动恢复，也可手动刷新状态。',
        hint: '请在已登录的主设备中打开“设备管理 → 设备审批”完成批准；若这是你自己的服务，也可使用下方恢复码恢复主设备权限。',
        socketLabel: '等待设备批准',
      };
    }

    if (status === 'blocked') {
      return {
        status: 'blocked',
        tone: 'blocked',
        title: '当前设备已被阻止',
        shortLabel: '已阻止',
        message: '当前设备已被主设备阻止访问。请先在主设备中解除限制后再试。',
        hint: '如需恢复访问，请在主设备中将这台设备改回“待批准”或“已批准”，然后再刷新状态。',
        socketLabel: '设备已被阻止',
      };
    }

    return {
      status: 'unknown',
      tone: 'neutral',
      title: '当前设备暂未获得访问权限',
      shortLabel: '未授权',
      message: '当前设备尚未获得访问权限。',
      hint: '请先完成设备登记，或稍后刷新状态再试。',
      socketLabel: '未获得访问权限',
    };
  }

  function getAccessMessage(session) {
    return getAccessState(session).message;
  }

  async function requestSession(deviceId, deviceName) {
    const response = await global.fetch('/api/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        deviceId,
        deviceName,
      }),
    });

    const rawText = await response.text();
    let data = {};

    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch (_error) {
        data = {
          error: rawText.replace(/<[^>]+>/g, ' ').trim(),
        };
      }
    }

    return {
      response,
      data,
    };
  }

  async function ensureSession(options = {}) {
    let deviceId = getOrCreateDeviceId();
    const deviceName = setDeviceName(options.deviceNameValue);
    writeToStorage(DEVICE_NAME_KEY, deviceName);

    let { response, data } = await requestSession(deviceId, deviceName);

    if (response.status === 409) {
      deviceId = resetDeviceId();
      ({ response, data } = await requestSession(deviceId, deviceName));
    }

    if (!response.ok) {
      throw new Error(data.error || '登记设备失败。');
    }

    return data;
  }

  global.LanShareSession = {
    ensureSession,
    getAccessState,
    getAccessMessage,
    getDeviceName,
    setDeviceName,
  };
}(window));
