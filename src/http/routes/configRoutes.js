const express = require('express');
const QRCode = require('qrcode');
const { app } = require('../../config');
const { getBuildInfo } = require('../../utils/buildInfo');
const { getLocalUrls } = require('../../utils/network');

function createConfigRoutes() {
  const router = express.Router();

  router.get('/config', async (_request, response, next) => {
    try {
      const urls = getLocalUrls(app.port);
      const primaryUrl = urls[0] || `http://localhost:${app.port}`;

      let qrCodeDataUrl = null;
      try {
        qrCodeDataUrl = await QRCode.toDataURL(primaryUrl, {
          errorCorrectionLevel: 'M',
          margin: 1,
          width: 220,
        });
      } catch (_error) {
        qrCodeDataUrl = null;
      }

      response.json({
        port: app.port,
        realtime: true,
        urls,
        primaryUrl,
        qrCodeDataUrl,
        buildInfo: getBuildInfo(),
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createConfigRoutes,
};
