const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const STORAGE_ROOT = process.env.STORAGE_DIR || path.join('D:\\', 'lan-share-data');
const STORAGE_PARENT = path.dirname(STORAGE_ROOT);
const STORAGE_NAME = path.basename(STORAGE_ROOT);

module.exports = {
  app: {
    port: Number(process.env.PORT) || 3000,
    rootDir: ROOT_DIR,
    publicDir: path.join(ROOT_DIR, 'public'),
  },
  storage: {
    rootDir: STORAGE_ROOT,
    uploadsDir: path.join(STORAGE_ROOT, 'uploads'),
    journalDir: path.join(STORAGE_ROOT, 'journal'),
    journalAttachmentsDir: path.join(STORAGE_ROOT, 'journal', 'attachments'),
    journalExportsDir: path.join(STORAGE_PARENT, `${STORAGE_NAME}-journal-exports`),
    databasePath: path.join(STORAGE_ROOT, 'lan-share.db'),
    legacyItemsPath: path.join(STORAGE_ROOT, 'items.json'),
    autoBackupsDir: path.join(STORAGE_PARENT, `${STORAGE_NAME}-auto-backups`),
    restorePointsDir: path.join(STORAGE_PARENT, `${STORAGE_NAME}-restore-points`),
  },
  limits: {
    maxSenderLength: 30,
    maxTextLength: 100000,
    maxTagLength: 20,
    maxTagsPerItem: 8,
    maxFilesPerUpload: 500,
    maxFileSize: 1024 * 1024 * 1024,
    maxBackupImportSize: 2 * 1024 * 1024 * 1024,
    maxAccessLogs: 120,
  },
};
