const ITEM_SELECT_COLUMNS = `
  items.*,
  CASE
    WHEN items.file_sha256 IS NULL THEN 0
    ELSE (
      SELECT COUNT(*)
      FROM items AS duplicate_items
      WHERE duplicate_items.file_sha256 = items.file_sha256
        AND duplicate_items.id != items.id
        AND duplicate_items.deleted_at IS NULL
    )
  END AS duplicate_count
`;

const PREVIEWABLE_TEXT_MIME_TYPES = [
  'application/json',
  'application/ld+json',
  'application/xml',
  'application/javascript',
];

const UPDATABLE_ITEM_COLUMNS = new Set([
  'type',
  'sender',
  'text',
  'created_at',
  'updated_at',
  'deleted_at',
  'pinned',
  'favorite',
  'todo_status',
  'tags_json',
  'file_original_name',
  'file_relative_path',
  'file_stored_name',
  'file_mime_type',
  'file_size',
  'file_sha256',
]);

function buildUpdateFields(changes) {
  const fields = [];
  const values = [];

  Object.entries(changes).forEach(([key, value]) => {
    if (!UPDATABLE_ITEM_COLUMNS.has(key)) {
      throw Object.assign(new Error(`Unsupported item update field: ${key}`), { status: 400 });
    }

    fields.push(`${key} = ?`);
    values.push(value);
  });

  return {
    fields,
    values,
  };
}

function parseTags(rawTags) {
  if (!rawTags) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawTags);
    return Array.isArray(parsed)
      ? parsed.filter((tag) => typeof tag === 'string' && tag.trim())
      : [];
  } catch (_error) {
    return [];
  }
}

function mapItem(row) {
  const duplicateCount = Number(row.duplicate_count) || 0;

  return {
    id: row.id,
    type: row.type,
    sender: row.sender,
    text: row.text || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    pinned: Boolean(row.pinned),
    favorite: Boolean(row.favorite),
    todoStatus: row.todo_status || 'none',
    tags: parseTags(row.tags_json),
    file: row.file_stored_name
      ? {
          originalName: row.file_original_name,
          relativePath: row.file_relative_path || null,
          storedName: row.file_stored_name,
          mimeType: row.file_mime_type,
          size: row.file_size,
          sha256: row.file_sha256 || null,
          duplicateCount,
          url: `/uploads/${encodeURIComponent(row.file_stored_name)}`,
        }
      : null,
  };
}

function escapeLikePattern(value) {
  return String(value || '').replace(/[\\%_]/g, '\\$&');
}

function createContainsPattern(value) {
  return `%${escapeLikePattern(String(value || '').trim().toLowerCase())}%`;
}

function buildTypeFilterClause(type) {
  if (type === 'message') {
    return {
      sql: `items.type = 'message'`,
      values: [],
    };
  }

  if (type === 'file') {
    return {
      sql: `items.type = 'file'`,
      values: [],
    };
  }

  if (type === 'image' || type === 'video' || type === 'audio') {
    return {
      sql: `items.type = 'file' AND COALESCE(items.file_mime_type, '') LIKE ?`,
      values: [`${type}/%`],
    };
  }

  if (type === 'pdf') {
    return {
      sql: `items.type = 'file' AND items.file_mime_type = ?`,
      values: ['application/pdf'],
    };
  }

  if (type === 'text') {
    const placeholders = PREVIEWABLE_TEXT_MIME_TYPES.map(() => '?').join(', ');
    return {
      sql: `
        items.type = 'file'
        AND (
          COALESCE(items.file_mime_type, '') LIKE ?
          OR COALESCE(items.file_mime_type, '') IN (${placeholders})
          OR COALESCE(items.file_mime_type, '') LIKE ?
        )
      `,
      values: [
        'text/%',
        ...PREVIEWABLE_TEXT_MIME_TYPES,
        'application/%+json',
      ],
    };
  }

  return null;
}

function buildItemsWhereClause(query = {}, options = {}) {
  const conditions = [
    `items.deleted_at IS ${query.view === 'trash' ? 'NOT NULL' : 'NULL'}`,
  ];
  const values = [];

  if (!options.excludeSender && query.sender) {
    conditions.push('items.sender = ?');
    values.push(query.sender);
  }

  if (query.todoStatus && query.todoStatus !== 'all') {
    conditions.push('items.todo_status = ?');
    values.push(query.todoStatus);
  }

  if (query.pinnedOnly) {
    conditions.push('items.pinned = 1');
  }

  if (query.favoriteOnly) {
    conditions.push('items.favorite = 1');
  }

  if (query.type && query.type !== 'all') {
    const typeClause = buildTypeFilterClause(query.type);
    if (typeClause) {
      conditions.push(typeClause.sql);
      values.push(...typeClause.values);
    }
  }

  if (query.search) {
    const pattern = createContainsPattern(query.search);
    conditions.push(`
      (
        LOWER(COALESCE(items.sender, '')) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(items.text, '')) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(items.file_original_name, '')) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(items.file_relative_path, '')) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(items.file_mime_type, '')) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(items.tags_json, '')) LIKE ? ESCAPE '\\'
      )
    `);
    values.push(pattern, pattern, pattern, pattern, pattern, pattern);
  }

  if (query.tag) {
    conditions.push(`LOWER(COALESCE(items.tags_json, '')) LIKE ? ESCAPE '\\'`);
    values.push(createContainsPattern(query.tag));
  }

  if (query.dateFromIso) {
    conditions.push('items.created_at >= ?');
    values.push(query.dateFromIso);
  }

  if (query.dateToIso) {
    conditions.push('items.created_at <= ?');
    values.push(query.dateToIso);
  }

  return {
    whereSql: conditions.join('\n        AND '),
    values,
  };
}

function createItemsRepository(database) {
  return {
    list(query = {}) {
      const normalizedQuery = typeof query === 'string'
        ? { view: query }
        : (query || {});
      const pageSize = Math.max(1, Number(normalizedQuery.pageSize) || 50);
      const requestedPage = Math.max(1, Number(normalizedQuery.page) || 1);
      const { whereSql, values } = buildItemsWhereClause(normalizedQuery);

      const totalRow = database.prepare(`
        SELECT COUNT(*) AS total_count
        FROM items
        WHERE ${whereSql}
      `).get(...values);
      const totalItems = Number(totalRow?.total_count) || 0;
      const totalPages = totalItems > 0 ? Math.ceil(totalItems / pageSize) : 1;
      const page = Math.min(requestedPage, totalPages);
      const offset = (page - 1) * pageSize;

      const rows = database.prepare(`
        SELECT ${ITEM_SELECT_COLUMNS}
        FROM items
        WHERE ${whereSql}
        ORDER BY pinned DESC, created_at DESC
        LIMIT ? OFFSET ?
      `).all(...values, pageSize, offset);

      const senderQuery = buildItemsWhereClause(normalizedQuery, { excludeSender: true });
      const availableSenders = database.prepare(`
        SELECT DISTINCT items.sender
        FROM items
        WHERE ${senderQuery.whereSql}
          AND COALESCE(items.sender, '') != ''
        ORDER BY items.sender COLLATE NOCASE ASC
      `).all(...senderQuery.values)
        .map((row) => row.sender)
        .filter(Boolean);

      return {
        items: rows.map(mapItem),
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages,
          hasPreviousPage: page > 1,
          hasNextPage: page < totalPages,
        },
        availableSenders,
      };
    },

    getById(id) {
      const row = database.prepare(`
        SELECT ${ITEM_SELECT_COLUMNS}
        FROM items
        WHERE id = ?
      `).get(id);
      return row ? mapItem(row) : null;
    },

    getByIds(ids) {
      if (!ids.length) {
        return [];
      }

      const placeholders = ids.map(() => '?').join(', ');
      const rows = database.prepare(`
        SELECT ${ITEM_SELECT_COLUMNS}
        FROM items
        WHERE id IN (${placeholders})
      `).all(...ids);

      return rows.map(mapItem);
    },

    insert(item) {
      database.prepare(`
        INSERT INTO items (
          id, type, sender, text, created_at, updated_at, deleted_at, pinned, favorite,
          todo_status, tags_json, file_original_name, file_relative_path, file_stored_name, file_mime_type, file_size, file_sha256
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        item.id,
        item.type,
        item.sender,
        item.text,
        item.createdAt,
        item.updatedAt,
        item.deletedAt,
        item.pinned ? 1 : 0,
        item.favorite ? 1 : 0,
        item.todoStatus || 'none',
        JSON.stringify(item.tags || []),
        item.file?.originalName || null,
        item.file?.relativePath || null,
        item.file?.storedName || null,
        item.file?.mimeType || null,
        item.file?.size || null,
        item.file?.sha256 || null,
      );

      return this.getById(item.id);
    },

    insertMany(items) {
      const insertStatement = database.prepare(`
        INSERT INTO items (
          id, type, sender, text, created_at, updated_at, deleted_at, pinned, favorite,
          todo_status, tags_json, file_original_name, file_relative_path, file_stored_name, file_mime_type, file_size, file_sha256
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      database.exec('BEGIN');

      try {
        items.forEach((item) => {
          insertStatement.run(
            item.id,
            item.type,
            item.sender,
            item.text,
            item.createdAt,
            item.updatedAt,
            item.deletedAt,
            item.pinned ? 1 : 0,
            item.favorite ? 1 : 0,
            item.todoStatus || 'none',
            JSON.stringify(item.tags || []),
            item.file?.originalName || null,
            item.file?.relativePath || null,
            item.file?.storedName || null,
            item.file?.mimeType || null,
            item.file?.size || null,
            item.file?.sha256 || null,
          );
        });

        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }

      return items.map((item) => this.getById(item.id)).filter(Boolean);
    },

    update(id, changes) {
      const { fields, values } = buildUpdateFields(changes);

      if (!fields.length) {
        return this.getById(id);
      }

      values.push(id);
      database.prepare(`UPDATE items SET ${fields.join(', ')} WHERE id = ?`).run(...values);
      return this.getById(id);
    },

    updateMany(ids, changes) {
      if (!ids.length) {
        return [];
      }

      const placeholders = ids.map(() => '?').join(', ');
      const { fields, values } = buildUpdateFields(changes);

      database.prepare(`
        UPDATE items
        SET ${fields.join(', ')}
        WHERE id IN (${placeholders})
      `).run(...values, ...ids);

      return this.getByIds(ids);
    },

    deleteMany(ids) {
      if (!ids.length) {
        return [];
      }

      const placeholders = ids.map(() => '?').join(', ');
      const rows = database.prepare(`
        SELECT *
        FROM items
        WHERE id IN (${placeholders})
      `).all(...ids);

      database.prepare(`
        DELETE FROM items
        WHERE id IN (${placeholders})
      `).run(...ids);

      return rows.map(mapItem);
    },

    getTrashIds() {
      return database.prepare(`
        SELECT id
        FROM items
        WHERE deleted_at IS NOT NULL
      `).all().map((row) => row.id);
    },

    getDeletedIdsBefore(cutoffIso) {
      return database.prepare(`
        SELECT id
        FROM items
        WHERE deleted_at IS NOT NULL
          AND deleted_at < ?
      `).all(cutoffIso).map((row) => row.id);
    },

    findActiveFileDuplicatesByHashes(hashes) {
      const validHashes = [...new Set(hashes)].filter(Boolean);
      if (!validHashes.length) {
        return [];
      }

      const placeholders = validHashes.map(() => '?').join(', ');
      const rows = database.prepare(`
        SELECT ${ITEM_SELECT_COLUMNS}
        FROM items
        WHERE file_sha256 IN (${placeholders})
          AND deleted_at IS NULL
        ORDER BY created_at DESC
      `).all(...validHashes);

      return rows.map(mapItem);
    },

    getSummary() {
      const row = database.prepare(`
        SELECT
          COUNT(*) AS total_count,
          SUM(CASE WHEN deleted_at IS NULL THEN 1 ELSE 0 END) AS active_count,
          SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END) AS trash_count,
          SUM(CASE WHEN pinned = 1 AND deleted_at IS NULL THEN 1 ELSE 0 END) AS pinned_count,
          SUM(CASE WHEN favorite = 1 AND deleted_at IS NULL THEN 1 ELSE 0 END) AS favorite_count,
          SUM(CASE WHEN todo_status = 'todo' AND deleted_at IS NULL THEN 1 ELSE 0 END) AS todo_count,
          SUM(CASE WHEN todo_status = 'doing' AND deleted_at IS NULL THEN 1 ELSE 0 END) AS doing_count,
          SUM(CASE WHEN todo_status = 'done' AND deleted_at IS NULL THEN 1 ELSE 0 END) AS done_count,
          SUM(CASE WHEN deleted_at IS NULL THEN COALESCE(file_size, 0) ELSE 0 END) AS active_file_bytes
        FROM items
      `).get();

      return {
        totalCount: row.total_count || 0,
        activeCount: row.active_count || 0,
        trashCount: row.trash_count || 0,
        pinnedCount: row.pinned_count || 0,
        favoriteCount: row.favorite_count || 0,
        todoCount: row.todo_count || 0,
        doingCount: row.doing_count || 0,
        doneCount: row.done_count || 0,
        activeFileBytes: row.active_file_bytes || 0,
      };
    },
  };
}

module.exports = {
  createItemsRepository,
};
