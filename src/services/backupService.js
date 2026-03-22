const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const { storage } = require('../config');
const { ensureDirectory, safeUnlink } = require('../utils/files');

function buildBackupArchive(database) {
  database.exec('PRAGMA wal_checkpoint(FULL);');

  const archive = archiver('zip', {
    zlib: { level: 9 },
  });
  const exportedAt = new Date().toISOString();
  const timestamp = exportedAt.replace(/[:.]/g, '-');

  archive.append(JSON.stringify({
    exportedAt,
    storageRoot: storage.rootDir,
    databasePath: storage.databasePath,
  }, null, 2), {
    name: 'backup-meta.json',
  });

  if (fs.existsSync(storage.rootDir)) {
    archive.directory(storage.rootDir, path.basename(storage.rootDir));
  }

  return {
    archive,
    filename: `lan-share-backup-${timestamp}.zip`,
  };
}

function createBackupService(database) {
  return {
    createBackupArchive() {
      return buildBackupArchive(database);
    },

    writeBackupArchiveToFile(outputPath) {
      ensureDirectory(path.dirname(outputPath));

      return new Promise((resolve, reject) => {
        const { archive, filename } = buildBackupArchive(database);
        const output = fs.createWriteStream(outputPath);
        let settled = false;

        const handleError = (error) => {
          if (settled) {
            return;
          }

          settled = true;
          if (typeof archive.abort === 'function') {
            try {
              archive.abort();
            } catch (_abortError) {
              //
            }
          }
          safeUnlink(outputPath);
          reject(error);
        };

        output.on('error', handleError);
        archive.on('error', handleError);
        output.on('close', () => {
          if (settled) {
            return;
          }

          settled = true;
          resolve({
            filename,
            outputPath,
            size: fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0,
          });
        });

        archive.pipe(output);
        archive.finalize();
      });
    },
  };
}

module.exports = {
  createBackupService,
};
