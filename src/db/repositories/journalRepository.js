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

function mapEntry(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title || '',
    content: row.content || '',
    excerpt: row.excerpt || '',
    entryDate: row.entry_date,
    folderPath: row.folder_path || 'Inbox',
    tags: parseTags(row.tags_json),
    favorite: Boolean(row.favorite),
    pinned: Boolean(row.pinned),
    sourceItemId: row.source_item_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at || null,
    attachmentCount: Number(row.attachment_count) || 0,
  };
}

function mapAttachment(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    entryId: row.entry_id,
    originalName: row.original_name,
    storedName: row.stored_name,
    mimeType: row.mime_type || 'application/octet-stream',
    size: Number(row.size) || 0,
    sourceItemId: row.source_item_id || null,
    createdAt: row.created_at,
    url: `/journal-assets/${encodeURIComponent(row.stored_name)}`,
  };
}

function mapTemplate(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    titleTemplate: row.title_template || '',
    content: row.content || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRevision(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    entryId: row.entry_id,
    title: row.title || '',
    content: row.content || '',
    excerpt: row.excerpt || '',
    entryDate: row.entry_date,
    folderPath: row.folder_path || 'Inbox',
    tags: parseTags(row.tags_json),
    favorite: Boolean(row.favorite),
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
  };
}

function escapeLikePattern(value) {
  return String(value || '').replace(/[\\%_]/g, '\\$&');
}

function buildEntriesWhereClause({
  view = 'active',
  search = '',
  folderPath = '',
  tag = '',
  favoritesOnly = false,
} = {}) {
  const conditions = [
    `journal_entries.deleted_at IS ${view === 'trash' ? 'NOT NULL' : 'NULL'}`,
  ];
  const values = [];

  if (search) {
    const pattern = `%${escapeLikePattern(search.toLowerCase())}%`;
    conditions.push(`
      (
        LOWER(COALESCE(journal_entries.title, '')) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(journal_entries.content, '')) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(journal_entries.folder_path, '')) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(journal_entries.tags_json, '')) LIKE ? ESCAPE '\\'
      )
    `);
    values.push(pattern, pattern, pattern, pattern);
  }

  if (folderPath && folderPath !== 'all') {
    const normalized = String(folderPath).trim();
    conditions.push('(journal_entries.folder_path = ? OR journal_entries.folder_path LIKE ? ESCAPE \'\\\')');
    values.push(normalized, `${escapeLikePattern(normalized)}/%`);
  }

  if (tag) {
    const pattern = `%${escapeLikePattern(String(tag).toLowerCase())}%`;
    conditions.push('LOWER(COALESCE(journal_entries.tags_json, \'[]\')) LIKE ? ESCAPE \'\\\'');
    values.push(pattern);
  }

  if (favoritesOnly) {
    conditions.push('journal_entries.favorite = 1');
  }

  return {
    whereSql: conditions.join('\n        AND '),
    values,
  };
}

function createJournalRepository(database) {
  const getEntryBaseSql = `
    SELECT
      journal_entries.*,
      (
        SELECT COUNT(*)
        FROM journal_attachments
        WHERE journal_attachments.entry_id = journal_entries.id
      ) AS attachment_count
    FROM journal_entries
  `;

  const getEntryByIdStatement = database.prepare(`
    ${getEntryBaseSql}
    WHERE journal_entries.id = ?
    LIMIT 1
  `);
  const insertEntryStatement = database.prepare(`
    INSERT INTO journal_entries (
      id,
      title,
      content,
      excerpt,
      entry_date,
      folder_path,
      tags_json,
      favorite,
      pinned,
      source_item_id,
      created_at,
      updated_at,
      deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const listAttachmentsStatement = database.prepare(`
    SELECT *
    FROM journal_attachments
    WHERE entry_id = ?
    ORDER BY created_at ASC
  `);
  const insertAttachmentStatement = database.prepare(`
    INSERT INTO journal_attachments (
      id,
      entry_id,
      original_name,
      stored_name,
      mime_type,
      size,
      source_item_id,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const getAttachmentByIdStatement = database.prepare(`
    SELECT *
    FROM journal_attachments
    WHERE id = ?
    LIMIT 1
  `);
  const deleteAttachmentStatement = database.prepare(`
    DELETE FROM journal_attachments
    WHERE id = ?
  `);
  const listTemplatesStatement = database.prepare(`
    SELECT *
    FROM journal_templates
    ORDER BY updated_at DESC
  `);
  const getTemplateByIdStatement = database.prepare(`
    SELECT *
    FROM journal_templates
    WHERE id = ?
    LIMIT 1
  `);
  const insertTemplateStatement = database.prepare(`
    INSERT INTO journal_templates (
      id,
      name,
      title_template,
      content,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);
  const deleteTemplateStatement = database.prepare(`
    DELETE FROM journal_templates
    WHERE id = ?
  `);
  const insertRevisionStatement = database.prepare(`
    INSERT INTO journal_entry_revisions (
      id,
      entry_id,
      title,
      content,
      excerpt,
      entry_date,
      folder_path,
      tags_json,
      favorite,
      pinned,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const listRevisionsStatement = database.prepare(`
    SELECT *
    FROM journal_entry_revisions
    WHERE entry_id = ?
    ORDER BY created_at DESC
  `);
  const getRevisionByIdStatement = database.prepare(`
    SELECT *
    FROM journal_entry_revisions
    WHERE id = ?
    LIMIT 1
  `);
  const deleteRevisionsOverLimitStatement = database.prepare(`
    DELETE FROM journal_entry_revisions
    WHERE entry_id = ?
      AND id NOT IN (
        SELECT id
        FROM journal_entry_revisions
        WHERE entry_id = ?
        ORDER BY created_at DESC
        LIMIT ?
      )
  `);

  function getById(id) {
    return mapEntry(getEntryByIdStatement.get(id));
  }

  function listEntries({
    view = 'active',
    search = '',
    folderPath = '',
    tag = '',
    favoritesOnly = false,
    limit = 300,
  } = {}) {
    const { whereSql, values } = buildEntriesWhereClause({
      view,
      search,
      folderPath,
      tag,
      favoritesOnly,
    });

    const sql = `
      ${getEntryBaseSql}
      WHERE ${whereSql}
      ORDER BY journal_entries.pinned DESC, journal_entries.entry_date DESC, journal_entries.updated_at DESC
      LIMIT ?
    `;

    return database.prepare(sql).all(...values, limit).map(mapEntry);
  }

  function updateEntry(id, changes) {
    const entries = Object.entries(changes)
      .filter(([, value]) => value !== undefined);

    if (!entries.length) {
      return getById(id);
    }

    const columns = entries.map(([key]) => `${key} = ?`).join(', ');
    const values = entries.map(([, value]) => value);
    values.push(id);
    database.prepare(`UPDATE journal_entries SET ${columns} WHERE id = ?`).run(...values);
    return getById(id);
  }

  return {
    listEntries,

    countEntries(query = {}) {
      const { whereSql, values } = buildEntriesWhereClause(query);
      const row = database.prepare(`
        SELECT COUNT(*) AS total_count
        FROM journal_entries
        WHERE ${whereSql}
      `).get(...values);

      return Number(row?.total_count) || 0;
    },

    countDistinctFolders(query = {}) {
      const { whereSql, values } = buildEntriesWhereClause({
        ...query,
        view: 'active',
      });
      const row = database.prepare(`
        SELECT COUNT(DISTINCT folder_path) AS folder_count
        FROM journal_entries
        WHERE ${whereSql}
      `).get(...values);

      return Number(row?.folder_count) || 0;
    },

    getById,

    insertEntry(entry) {
      insertEntryStatement.run(
        entry.id,
        entry.title,
        entry.content,
        entry.excerpt,
        entry.entryDate,
        entry.folderPath,
        entry.tagsJson,
        entry.favorite,
        entry.pinned,
        entry.sourceItemId,
        entry.createdAt,
        entry.updatedAt,
        entry.deletedAt || null,
      );
      return getById(entry.id);
    },

    updateEntry,

    moveToTrash(id, deletedAt) {
      return updateEntry(id, {
        deleted_at: deletedAt,
        updated_at: deletedAt,
      });
    },

    restoreEntry(id, restoredAt) {
      return updateEntry(id, {
        deleted_at: null,
        updated_at: restoredAt,
      });
    },

    deleteEntryForever(id) {
      const current = getById(id);
      if (!current) {
        return null;
      }

      database.prepare('DELETE FROM journal_entries WHERE id = ?').run(id);
      return current;
    },

    getDeletedIdsBefore(cutoffIso) {
      return database.prepare(`
        SELECT id
        FROM journal_entries
        WHERE deleted_at IS NOT NULL
          AND deleted_at < ?
      `).all(cutoffIso).map((row) => row.id);
    },

    listAttachments(entryId) {
      return listAttachmentsStatement.all(entryId).map(mapAttachment);
    },

    insertAttachments(attachments = []) {
      if (!attachments.length) {
        return [];
      }

      database.exec('BEGIN');
      try {
        attachments.forEach((attachment) => {
          insertAttachmentStatement.run(
            attachment.id,
            attachment.entryId,
            attachment.originalName,
            attachment.storedName,
            attachment.mimeType,
            attachment.size,
            attachment.sourceItemId,
            attachment.createdAt,
          );
        });
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }

      return attachments.map((attachment) => this.getAttachmentById(attachment.id)).filter(Boolean);
    },

    getAttachmentById(id) {
      return mapAttachment(getAttachmentByIdStatement.get(id));
    },

    deleteAttachment(id) {
      const current = this.getAttachmentById(id);
      if (!current) {
        return null;
      }

      deleteAttachmentStatement.run(id);
      return current;
    },

    listTemplates() {
      return listTemplatesStatement.all().map(mapTemplate);
    },

    insertTemplate(template) {
      insertTemplateStatement.run(
        template.id,
        template.name,
        template.titleTemplate,
        template.content,
        template.createdAt,
        template.updatedAt,
      );
      return mapTemplate(getTemplateByIdStatement.get(template.id));
    },

    deleteTemplate(id) {
      const current = mapTemplate(getTemplateByIdStatement.get(id));
      if (!current) {
        return null;
      }

      deleteTemplateStatement.run(id);
      return current;
    },

    insertRevision(revision) {
      insertRevisionStatement.run(
        revision.id,
        revision.entryId,
        revision.title,
        revision.content,
        revision.excerpt,
        revision.entryDate,
        revision.folderPath,
        revision.tagsJson,
        revision.favorite,
        revision.pinned,
        revision.createdAt,
      );
      return mapRevision(getRevisionByIdStatement.get(revision.id));
    },

    listRevisions(entryId) {
      return listRevisionsStatement.all(entryId).map(mapRevision);
    },

    getRevisionById(id) {
      return mapRevision(getRevisionByIdStatement.get(id));
    },

    trimRevisions(entryId, maxRevisions) {
      deleteRevisionsOverLimitStatement.run(entryId, entryId, maxRevisions);
    },

    renameFolder(oldFolderPath, nextFolderPath, updatedAt) {
      database.prepare(`
        UPDATE journal_entries
        SET
          folder_path = CASE
            WHEN folder_path = ?
              THEN ?
            WHEN folder_path LIKE ? ESCAPE '\\'
              THEN ? || SUBSTR(folder_path, LENGTH(?) + 1)
            ELSE folder_path
          END,
          updated_at = ?
        WHERE deleted_at IS NULL
          AND (folder_path = ? OR folder_path LIKE ? ESCAPE '\\')
      `).run(
        oldFolderPath,
        nextFolderPath,
        `${escapeLikePattern(oldFolderPath)}/%`,
        nextFolderPath,
        oldFolderPath,
        updatedAt,
        oldFolderPath,
        `${escapeLikePattern(oldFolderPath)}/%`,
      );

      return this.listEntries();
    },

    moveFolderToFolder(oldFolderPath, nextFolderPath, updatedAt) {
      database.prepare(`
        UPDATE journal_entries
        SET
          folder_path = CASE
            WHEN folder_path = ?
              THEN ?
            WHEN folder_path LIKE ? ESCAPE '\\'
              THEN ? || SUBSTR(folder_path, LENGTH(?) + 1)
            ELSE folder_path
          END,
          updated_at = ?
        WHERE deleted_at IS NULL
          AND (folder_path = ? OR folder_path LIKE ? ESCAPE '\\')
      `).run(
        oldFolderPath,
        nextFolderPath,
        `${escapeLikePattern(oldFolderPath)}/%`,
        nextFolderPath,
        oldFolderPath,
        updatedAt,
        oldFolderPath,
        `${escapeLikePattern(oldFolderPath)}/%`,
      );

      return this.listEntries();
    },
  };
}

module.exports = {
  createJournalRepository,
};
