const { createHttpError } = require('../../utils/httpError');

function requireApprovedDevice(request, _response, next) {
  if (!request.device) {
    return next(createHttpError(401, '请先登记当前设备。'));
  }

  if (request.device.status !== 'approved') {
    return next(createHttpError(403, request.device.status === 'blocked' ? '当前设备已被禁止访问。' : '当前设备正在等待主设备批准。'));
  }

  return next();
}

function requireOwnerDevice(request, _response, next) {
  if (!request.device || request.device.status !== 'approved') {
    return next(createHttpError(403, '只有主设备可以执行此操作。'));
  }

  if (!request.device.isOwner) {
    return next(createHttpError(403, '只有主设备可以执行此操作。'));
  }

  return next();
}

module.exports = {
  requireApprovedDevice,
  requireOwnerDevice,
};
