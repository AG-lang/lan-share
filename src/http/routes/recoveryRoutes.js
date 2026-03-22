const express = require('express');
const { createHttpError } = require('../../utils/httpError');
const { getRequestIp } = require('../../utils/network');
const { createRateLimit } = require('../middleware/rateLimit');

function createRecoveryRoutes(devicesService, realtimeHub) {
  const router = express.Router();
  const recoverLimiter = createRateLimit({
    windowMs: 10 * 60 * 1000,
    maxRequests: 5,
    message: '恢复码尝试过于频繁，请稍后再试。',
    keySelector: (request) => `owner-recover:${request.device?.id || request.deviceId || getRequestIp(request)}`,
  });

  router.post('/owner/recover', recoverLimiter, (request, response, next) => {
    if (!request.device) {
      next(createHttpError(401, '请先登记当前设备。'));
      return;
    }

    try {
      const session = devicesService.recoverOwner(
        request.device.id,
        request.body.recoveryCode,
        {
          ip: getRequestIp(request),
          userAgent: request.get('user-agent') || '',
        },
      );

      realtimeHub.broadcast('devices:changed', { id: session.device.id });
      realtimeHub.broadcast('access:changed', { id: session.device.id });
      response.json(session);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createRecoveryRoutes,
};
