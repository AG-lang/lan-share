const { safeUnlink } = require('../../utils/files');

function cleanupUploadedFiles(files) {
  (Array.isArray(files) ? files : []).forEach((file) => {
    if (file?.path) {
      safeUnlink(file.path);
    }
  });
}

module.exports = {
  cleanupUploadedFiles,
};
