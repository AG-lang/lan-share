function hasColumn(database, tableName, columnName) {
  return database.prepare(`PRAGMA table_info(${tableName})`).all()
    .some((column) => column.name === columnName);
}

function ensureColumn(database, tableName, definition, columnName) {
  if (hasColumn(database, tableName, columnName)) {
    return;
  }

  database.exec(`ALTER TABLE ${tableName} ADD COLUMN ${definition}`);
}

function applySchema(database) {
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      sender TEXT NOT NULL,
      text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT,
      deleted_at TEXT,
      pinned INTEGER NOT NULL DEFAULT 0,
      favorite INTEGER NOT NULL DEFAULT 0,
      todo_status TEXT NOT NULL DEFAULT 'none',
      tags_json TEXT NOT NULL DEFAULT '[]',
      file_original_name TEXT,
      file_relative_path TEXT,
      file_stored_name TEXT,
      file_mime_type TEXT,
      file_size INTEGER,
      file_sha256 TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_items_deleted_at ON items (deleted_at);
    CREATE INDEX IF NOT EXISTS idx_items_created_at ON items (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_items_pinned ON items (pinned DESC, created_at DESC);

    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      status TEXT NOT NULL,
      is_owner INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_seen_at TEXT,
      last_ip TEXT,
      user_agent TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_devices_status ON devices (status);

    CREATE TABLE IF NOT EXISTS access_logs (
      id TEXT PRIMARY KEY,
      device_id TEXT,
      event TEXT NOT NULL,
      ip TEXT,
      user_agent TEXT,
      detail TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (device_id) REFERENCES devices (id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_access_logs_created_at ON access_logs (created_at DESC);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      excerpt TEXT NOT NULL DEFAULT '',
      entry_date TEXT NOT NULL,
      folder_path TEXT NOT NULL DEFAULT 'Inbox',
      tags_json TEXT NOT NULL DEFAULT '[]',
      favorite INTEGER NOT NULL DEFAULT 0,
      pinned INTEGER NOT NULL DEFAULT 0,
      source_item_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_journal_entries_entry_date
      ON journal_entries (entry_date DESC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_journal_entries_folder
      ON journal_entries (folder_path, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_journal_entries_favorite
      ON journal_entries (favorite DESC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_journal_entries_deleted_at
      ON journal_entries (deleted_at);

    CREATE TABLE IF NOT EXISTS journal_attachments (
      id TEXT PRIMARY KEY,
      entry_id TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT,
      size INTEGER NOT NULL DEFAULT 0,
      source_item_id TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (entry_id) REFERENCES journal_entries (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_journal_attachments_entry
      ON journal_attachments (entry_id, created_at ASC);

    CREATE TABLE IF NOT EXISTS journal_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title_template TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_journal_templates_updated_at
      ON journal_templates (updated_at DESC);

    CREATE TABLE IF NOT EXISTS journal_entry_revisions (
      id TEXT PRIMARY KEY,
      entry_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      excerpt TEXT NOT NULL DEFAULT '',
      entry_date TEXT NOT NULL,
      folder_path TEXT NOT NULL DEFAULT 'Inbox',
      tags_json TEXT NOT NULL DEFAULT '[]',
      favorite INTEGER NOT NULL DEFAULT 0,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (entry_id) REFERENCES journal_entries (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_journal_entry_revisions_entry
      ON journal_entry_revisions (entry_id, created_at DESC);
  `);

  ensureColumn(database, 'items', "todo_status TEXT NOT NULL DEFAULT 'none'", 'todo_status');
  ensureColumn(database, 'items', "tags_json TEXT NOT NULL DEFAULT '[]'", 'tags_json');
  ensureColumn(database, 'items', 'file_relative_path TEXT', 'file_relative_path');
  ensureColumn(database, 'items', 'file_sha256 TEXT', 'file_sha256');
  ensureColumn(database, 'devices', 'auth_token TEXT', 'auth_token');
  ensureColumn(database, 'journal_entries', "excerpt TEXT NOT NULL DEFAULT ''", 'excerpt');
  ensureColumn(database, 'journal_entries', "folder_path TEXT NOT NULL DEFAULT 'Inbox'", 'folder_path');
  ensureColumn(database, 'journal_entries', "tags_json TEXT NOT NULL DEFAULT '[]'", 'tags_json');
  ensureColumn(database, 'journal_entries', 'favorite INTEGER NOT NULL DEFAULT 0', 'favorite');
  ensureColumn(database, 'journal_entries', 'pinned INTEGER NOT NULL DEFAULT 0', 'pinned');
  ensureColumn(database, 'journal_entries', 'source_item_id TEXT', 'source_item_id');
  ensureColumn(database, 'journal_entries', 'deleted_at TEXT', 'deleted_at');
  ensureColumn(database, 'journal_attachments', 'source_item_id TEXT', 'source_item_id');
  ensureColumn(database, 'journal_entry_revisions', "excerpt TEXT NOT NULL DEFAULT ''", 'excerpt');
  ensureColumn(database, 'journal_entry_revisions', "folder_path TEXT NOT NULL DEFAULT 'Inbox'", 'folder_path');
  ensureColumn(database, 'journal_entry_revisions', "tags_json TEXT NOT NULL DEFAULT '[]'", 'tags_json');
  ensureColumn(database, 'journal_entry_revisions', 'favorite INTEGER NOT NULL DEFAULT 0', 'favorite');
  ensureColumn(database, 'journal_entry_revisions', 'pinned INTEGER NOT NULL DEFAULT 0', 'pinned');

  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_items_todo_status ON items (todo_status, deleted_at, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_items_file_sha256 ON items (file_sha256, deleted_at);
  `);
}

module.exports = {
  applySchema,
};
