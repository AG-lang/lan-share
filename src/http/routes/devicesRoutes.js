const express = require('express');
const { createRateLimit } = require('../middleware/rateLimit');

function createDevicesRoutes(devicesService, realtimeHub) {
  const router = express.Router();
  const transferOwnerLimiter = createRateLimit({
    windowMs: 10 * 60 * 1000,
    maxRequests: 6,
    message: '主设备转移操作过于频繁，请稍后再试。',
    keySelector: (request) => `transfer-owner:${request.device?.id || request.deviceId || 'owner'}`,
  });

  router.get('/devices', (_request, response) => {
    response.json({ devices: devicesService.listDevices() });
  });

  router.patch('/devices/:id', (request, response, next) => {
    try {
      const device = devicesService.updateDevice(
        request.params.id,
        {
          name: request.body.name,
          status: request.body.status,
        },
        request.device,
      );

      realtimeHub.broadcast('devices:changed', { id: device.id });
      realtimeHub.broadcast('access:changed', { id: device.id });
      response.json({ device });
    } catch (error) {
      next(error);
    }
  });

  router.post('/devices/:id/transfer-owner', transferOwnerLimiter, (request, response, next) => {
    try {
      const device = devicesService.transferOwner(request.params.id, request.device);

      realtimeHub.broadcast('devices:changed', { id: device.id });
      realtimeHub.broadcast('access:changed', { id: device.id });
      response.json({ device });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/devices/:id', (request, response, next) => {
    try {
      devicesService.deleteDevice(request.params.id, request.device);

      realtimeHub.broadcast('devices:changed', { id: request.params.id });
      realtimeHub.broadcast('access:changed', { id: request.params.id });
      response.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });

  router.get('/access-logs', (_request, response) => {
    response.json({ logs: devicesService.listAccessLogs() });
  });

  return router;
}

module.exports = {
  createDevicesRoutes,
};
