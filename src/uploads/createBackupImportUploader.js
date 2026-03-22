const os = require('os');
const path = require('path');
const multer = require('multer');
const { limits } = require('../config');
const { createStoredFilename, ensureDirectory } = require('../utils/files');

function createBackupImportUploader() {
  const tempDir = path.join(os.tmpdir(), 'lan-share-backup-imports');
  ensureDirectory(tempDir);

  return multer({
    storage: multer.diskStorage({
      destination: (_request, _file, callback) => {
        callback(null, tempDir);
      },
      filename: (_request, file, callback) => {
        callback(null, createStoredFilename(file.originalname || 'backup.zip'));
      },
    }),
    limits: {
      files: 1,
      fileSize: limits.maxBackupImportSize,
    },
  });
}

module.exports = {
  createBackupImportUploader,
};
