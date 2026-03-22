const { DatabaseSync } = require('node:sqlite');
const { storage } = require('../config');
const { ensureDirectory } = require('../utils/files');
const { applySchema } = require('./schema');
const { migrateLegacyJson } = require('./migrateLegacyJson');

let databaseInstance = null;

function getDatabase() {
  if (databaseInstance) {
    return databaseInstance;
  }

  ensureDirectory(storage.rootDir);
  ensureDirectory(storage.uploadsDir);
  ensureDirectory(storage.journalDir);
  ensureDirectory(storage.journalAttachmentsDir);

  const database = new DatabaseSync(storage.databasePath);
  applySchema(database);
  migrateLegacyJson(database, storage.legacyItemsPath);

  databaseInstance = database;
  return databaseInstance;
}

module.exports = {
  getDatabase,
};
