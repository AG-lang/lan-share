const express = require('express');
const { pipeArchiveResponse } = require('../utils/pipeArchiveResponse');

function createDownloadRoutes(downloadsService) {
  const router = express.Router();

  router.post('/downloads/zip', (request, response, next) => {
    try {
      const ids = Array.isArray(request.body.ids) ? request.body.ids : [];
      const { archive, filename, fileCount } = downloadsService.createItemsZip(ids);

      response.setHeader('Content-Type', 'application/zip');
      response.setHeader('X-Lan-Share-File-Count', String(fileCount));
      response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      pipeArchiveResponse(archive, response, next);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createDownloadRoutes,
};
