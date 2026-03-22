const express = require('express');
const { getRequestIp } = require('../../utils/network');

function createSessionRoutes(devicesService, realtimeHub) {
  const router = express.Router();

  router.post('/session', (request, response, next) => {
    try {
      const session = devicesService.registerSession({
        deviceId: String(request.body.deviceId || '').trim(),
        deviceName: String(request.body.deviceName || '').trim(),
        ip: getRequestIp(request),
        userAgent: request.get('user-agent') || '',
        currentDeviceId: request.deviceId,
        currentDeviceToken: request.deviceToken,
      });

      response.cookie('lan_share_device_id', session.device.id, {
        httpOnly: true,
        sameSite: 'strict',
        path: '/',
      });
      response.cookie('lan_share_device_token', session.authToken, {
        httpOnly: true,
        sameSite: 'strict',
        path: '/',
      });

      if (session.meta?.deviceChanged) {
        realtimeHub.broadcast('devices:changed', { id: session.device.id });
      }

      if (session.meta?.accessLogAdded) {
        realtimeHub.broadcast('access:changed', { id: session.device.id });
      }

      const { meta: _meta, authToken: _authToken, ...sessionResponse } = session;
      response.json(sessionResponse);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createSessionRoutes,
};
