const fs = require('fs');
const { randomUUID } = require('crypto');

function migrateLegacyJson(database, legacyItemsPath) {
  const countRow = database.prepare('SELECT COUNT(*) AS count FROM items').get();
  if (countRow.count > 0 || !fs.existsSync(legacyItemsPath)) {
    return;
  }

  let parsed = { items: [] };
  try {
    parsed = JSON.parse(fs.readFileSync(legacyItemsPath, 'utf8'));
  } catch (_error) {
    parsed = { items: [] };
  }

  if (!Array.isArray(parsed.items) || !parsed.items.length) {
    return;
  }

  const insertStatement = database.prepare(`
    INSERT INTO items (
      id, type, sender, text, created_at, updated_at, deleted_at, pinned, favorite,
      file_original_name, file_stored_name, file_mime_type, file_size
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  database.exec('BEGIN');

  try {
    parsed.items.forEach((item) => {
      insertStatement.run(
        item.id || randomUUID(),
        item.type || 'message',
        item.sender || '匿名',
        item.text || '',
        item.createdAt || new Date().toISOString(),
        item.updatedAt || null,
        null,
        0,
        0,
        item.file?.originalName || null,
        item.file?.storedName || null,
        item.file?.mimeType || null,
        Number.isFinite(item.file?.size) ? item.file.size : null,
      );
    });

    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

module.exports = {
  migrateLegacyJson,
};
