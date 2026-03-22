const express = require('express');
const { createRateLimit } = require('../middleware/rateLimit');
const { cleanupUploadedFiles } = require('../utils/cleanupUploadedFiles');

function getGuestDropToken(request) {
  return request.get('x-lan-share-guest-drop-token')
    || request.body?.token
    || request.query?.token
    || '';
}

function createGuestDropRoutes({ guestDropService, realtimeHub, uploader }) {
  const router = express.Router();
  const guestDropSubmitLimiter = createRateLimit({
    windowMs: 60 * 1000,
    maxRequests: 20,
    message: '投递过于频繁，请稍后再试。',
    keySelector: (request) => `guest-drop:${request.ip}:${getGuestDropToken(request).slice(0, 12)}`,
  });

  router.get('/guest-drop', (request, response, next) => {
    try {
      response.json(guestDropService.getPublicState(getGuestDropToken(request)));
    } catch (error) {
      next(error);
    }
  });

  router.post('/guest-drop/submit', guestDropSubmitLimiter, uploader.array('files'), async (request, response, next) => {
    try {
      const result = await guestDropService.submit({
        token: getGuestDropToken(request),
        sender: request.body.sender,
        note: request.body.note,
        files: request.files || [],
        relativePaths: request.body.relativePath,
      });

      realtimeHub.broadcast('items:changed', { reason: 'guest-drop-submit' });
      response.status(201).json(result);
    } catch (error) {
      cleanupUploadedFiles(request.files);
      next(error);
    }
  });

  return router;
}

module.exports = {
  createGuestDropRoutes,
};
