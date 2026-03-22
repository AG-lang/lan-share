const fs = require('fs');
const { storage } = require('../config');
const { getDirectorySize, getFileSize } = require('../utils/files');

function getMtimeMs(targetPath) {
  try {
    return fs.statSync(targetPath).mtimeMs || 0;
  } catch (_error) {
    return 0;
  }
}

function createStatsService(itemsService, devicesService) {
  let cachedUploads = {
    mtimeMs: -1,
    size: 0,
  };

  return {
    getStats() {
      const itemSummary = itemsService.getSummary();
      const deviceSummary = devicesService.getSummary();
      const uploadsMtimeMs = getMtimeMs(storage.uploadsDir);
      if (cachedUploads.mtimeMs !== uploadsMtimeMs) {
        cachedUploads = {
          mtimeMs: uploadsMtimeMs,
          size: getDirectorySize(storage.uploadsDir),
        };
      }

      const uploadsBytes = cachedUploads.size;
      const databaseBytes = getFileSize(storage.databasePath);

      return {
        items: itemSummary,
        devices: deviceSummary,
        storage: {
          uploadsBytes,
          databaseBytes,
          totalBytes: uploadsBytes + databaseBytes,
        },
      };
    },
  };
}

module.exports = {
  createStatsService,
};
