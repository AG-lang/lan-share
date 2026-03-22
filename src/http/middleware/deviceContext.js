const { parseCookies } = require('../../utils/cookies');

function getDeviceCredentialsFromRequest(request) {
  const cookies = parseCookies(request.headers.cookie || '');
  return {
    deviceId: cookies.lan_share_device_id || null,
    deviceToken: cookies.lan_share_device_token || null,
  };
}

function getDeviceIdFromRequest(request) {
  return getDeviceCredentialsFromRequest(request).deviceId;
}

function getDeviceTokenFromRequest(request) {
  return getDeviceCredentialsFromRequest(request).deviceToken;
}

function createDeviceContextMiddleware(devicesService) {
  return (request, _response, next) => {
    const { deviceId, deviceToken } = getDeviceCredentialsFromRequest(request);
    request.deviceId = deviceId;
    request.deviceToken = deviceToken;
    request.device = devicesService.getAuthenticatedDevice(deviceId, deviceToken);
    next();
  };
}

module.exports = {
  createDeviceContextMiddleware,
  getDeviceCredentialsFromRequest,
  getDeviceIdFromRequest,
  getDeviceTokenFromRequest,
};
