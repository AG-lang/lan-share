const { createHttpError } = require('../../utils/httpError');

function getDefaultKey(request) {
  return request.device?.id
    || request.deviceId
    || request.ip
    || request.socket?.remoteAddress
    || 'anonymous';
}

function createRateLimit({
  windowMs,
  maxRequests,
  message,
  keySelector = getDefaultKey,
}) {
  if (!Number.isInteger(windowMs) || windowMs <= 0) {
    throw new Error('rate limit windowMs must be a positive integer.');
  }

  if (!Number.isInteger(maxRequests) || maxRequests <= 0) {
    throw new Error('rate limit maxRequests must be a positive integer.');
  }

  const buckets = new Map();

  return (request, response, next) => {
    const now = Date.now();

    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }

    const key = String(keySelector(request) || 'anonymous');
    const entry = buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      buckets.set(key, {
        count: 1,
        resetAt: now + windowMs,
      });
      next();
      return;
    }

    if (entry.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      response.setHeader('Retry-After', String(retryAfterSeconds));
      next(createHttpError(429, message));
      return;
    }

    entry.count += 1;
    next();
  };
}

module.exports = {
  createRateLimit,
};
