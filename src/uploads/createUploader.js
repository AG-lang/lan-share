const multer = require('multer');
const { limits, storage } = require('../config');
const { createStoredFilename, ensureDirectory } = require('../utils/files');

function createUploader() {
  ensureDirectory(storage.uploadsDir);

  return multer({
    storage: multer.diskStorage({
      destination: (_request, _file, callback) => {
        callback(null, storage.uploadsDir);
      },
      filename: (_request, file, callback) => {
        callback(null, createStoredFilename(file.originalname));
      },
    }),
    limits: {
      fileSize: limits.maxFileSize,
      files: limits.maxFilesPerUpload,
    },
  });
}

module.exports = {
  createUploader,
};
