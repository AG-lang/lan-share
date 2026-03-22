function parseValue(row) {
  if (!row) {
    return null;
  }

  try {
    return JSON.parse(row.value_json);
  } catch (_error) {
    return null;
  }
}

function createSettingsRepository(database) {
  return {
    get(key) {
      const row = database.prepare(`
        SELECT value_json, updated_at
        FROM settings
        WHERE key = ?
      `).get(key);

      return row
        ? {
            key,
            value: parseValue(row),
            updatedAt: row.updated_at,
          }
        : null;
    },

    set(key, value) {
      const updatedAt = new Date().toISOString();
      database.prepare(`
        INSERT INTO settings (key, value_json, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at
      `).run(
        key,
        JSON.stringify(value),
        updatedAt,
      );

      return {
        key,
        value,
        updatedAt,
      };
    },
  };
}

module.exports = {
  createSettingsRepository,
};
