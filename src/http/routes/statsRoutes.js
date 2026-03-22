const express = require('express');

function createStatsRoutes(statsService) {
  const router = express.Router();

  router.get('/stats', (_request, response) => {
    response.json({ stats: statsService.getStats() });
  });

  return router;
}

module.exports = {
  createStatsRoutes,
};
