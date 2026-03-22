const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const { storage } = require('../config');
const { normalizeRelativePath, sanitizeFilename } = require('../utils/files');
const { createHttpError } = require('../utils/httpError');

function createUniqueZipName(name, usedNames) {
  const normalized = normalizeRelativePath(name) || sanitizeFilename(name);
  const extension = path.posix.extname(normalized);
  const dirname = path.posix.dirname(normalized);
  const basename = path.posix.basename(normalized, extension);
  const prefix = dirname && dirname !== '.' ? `${dirname}/` : '';
  let nextName = `${prefix}${basename}${extension}`;
  let index = 2;

  while (usedNames.has(nextName.toLowerCase())) {
    nextName = `${prefix}${basename} (${index})${extension}`;
    index += 1;
  }

  usedNames.add(nextName.toLowerCase());
  return nextName;
}

function createDownloadsService(itemsRepository) {
  return {
    createItemsZip(ids) {
      const validIds = [...new Set(ids)].filter(Boolean);
      if (!validIds.length) {
        throw createHttpError(400, '请先选择要打包的文件。');
      }

      const items = itemsRepository.getByIds(validIds);
      const fileItems = items.filter((item) => item.file?.storedName);
      if (!fileItems.length) {
        throw createHttpError(400, '选中的记录里没有可下载的文件。');
      }

      const archive = archiver('zip', {
        zlib: { level: 9 },
      });
      const usedNames = new Set();
      let fileCount = 0;

      fileItems.forEach((item) => {
        const filePath = path.join(storage.uploadsDir, item.file.storedName);
        if (!fs.existsSync(filePath)) {
          return;
        }

        const zipName = createUniqueZipName(
          item.file.relativePath || item.file.originalName || item.file.storedName,
          usedNames,
        );
        archive.file(filePath, { name: zipName });
        fileCount += 1;
      });

      if (!fileCount) {
        throw createHttpError(404, '选中的文件已不存在，无法打包。');
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      return {
        archive,
        fileCount,
        filename: `lan-share-${timestamp}.zip`,
      };
    },
  };
}

module.exports = {
  createDownloadsService,
};
