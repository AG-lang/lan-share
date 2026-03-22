const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const archiver = require('archiver');
const { storage, limits } = require('../config');
const { createHttpError } = require('../utils/httpError');
const {
  createStoredFilename,
  ensureDirectory,
  normalizeRelativePath,
  safeUnlink,
  sanitizeFilename,
} = require('../utils/files');

const DEFAULT_FOLDER = 'Inbox';
const DEFAULT_TEMPLATE_NAME_LIMIT = 40;
const MAX_REVISIONS_PER_ENTRY = 20;

function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function sanitizeTitle(value) {
  return String(value || '').trim().slice(0, 120);
}

function sanitizeContent(value) {
  return String(value || '').replace(/\r\n/g, '\n').slice(0, limits.maxTextLength);
}

function sanitizeTemplateName(value) {
  const safe = String(value || '').trim().slice(0, DEFAULT_TEMPLATE_NAME_LIMIT);
  if (!safe) {
    throw createHttpError(400, '模板名称不能为空。');
  }
  return safe;
}

function sanitizeFolderPath(value) {
  const normalized = normalizeRelativePath(String(value || '').trim().replace(/^\/+|\/+$/g, ''));
  return normalized || DEFAULT_FOLDER;
}

function sanitizeTags(tags) {
  if (!Array.isArray(tags)) {
    return [];
  }

  const unique = new Map();
  tags.forEach((tag) => {
    const safe = String(tag || '').trim().slice(0, limits.maxTagLength);
    if (!safe) {
      return;
    }
    const key = safe.toLowerCase();
    if (!unique.has(key) && unique.size < limits.maxTagsPerItem) {
      unique.set(key, safe);
    }
  });
  return [...unique.values()];
}

function sanitizeEntryDate(value) {
  const raw = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return getTodayLocalDate();
  }
  return raw;
}

function createExcerpt(content) {
  return sanitizeContent(content)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

function countWords(content) {
  const safe = sanitizeContent(content).trim();
  if (!safe) {
    return 0;
  }

  return safe.split(/\s+/).filter(Boolean).length;
}

function compareEntriesByDate(a, b) {
  const pinDelta = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
  if (pinDelta !== 0) {
    return pinDelta;
  }

  return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
}

function compareEntriesByUpdatedAt(a, b) {
  return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
}

function summarizeFolders(entries) {
  const counts = new Map();
  entries.forEach((entry) => {
    const folderPath = entry.folderPath || DEFAULT_FOLDER;
    counts.set(folderPath, (counts.get(folderPath) || 0) + 1);
  });

  return [...counts.entries()]
    .map(([pathValue, count]) => ({
      path: pathValue,
      name: pathValue.split('/').pop() || pathValue,
      count,
    }))
    .sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'));
}

function summarizeTags(entries) {
  const counts = new Map();
  entries.forEach((entry) => {
    (entry.tags || []).forEach((tag) => {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    });
  });

  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((left, right) => right.count - left.count || left.tag.localeCompare(right.tag, 'zh-CN'))
    .slice(0, 30);
}

function summarizeCalendar(entries) {
  const counts = new Map();
  entries.forEach((entry) => {
    counts.set(entry.entryDate, (counts.get(entry.entryDate) || 0) + 1);
  });

  return [...counts.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((left, right) => left.date.localeCompare(right.date));
}

function summarizeViewCounts(activeEntries, trashEntries) {
  return {
    activeCount: activeEntries.length,
    trashCount: trashEntries.length,
    favoriteCount: activeEntries.filter((entry) => entry.favorite).length,
    folderCount: summarizeFolders(activeEntries).length,
  };
}

function createMarkdownFromEntry(entry, attachments = []) {
  const title = entry.title || entry.entryDate;
  const headerLines = [
    `# ${title}`,
    '',
    `- 日期：${entry.entryDate}`,
    `- 文件夹：${entry.folderPath || DEFAULT_FOLDER}`,
    `- 收藏：${entry.favorite ? '是' : '否'}`,
    `- 置顶：${entry.pinned ? '是' : '否'}`,
    `- 字数：${countWords(entry.content)}`,
  ];

  if (entry.tags?.length) {
    headerLines.push(`- 标签：${entry.tags.join(' / ')}`);
  }

  if (attachments.length) {
    headerLines.push('', '## 附件', '');
    attachments.forEach((attachment) => {
      headerLines.push(`- ${attachment.originalName}`);
    });
  }

  return [
    ...headerLines,
    '',
    '## 正文',
    '',
    entry.content || '',
    '',
  ].join('\n');
}

function createSafeExportDir(entry) {
  const folderSegments = sanitizeFolderPath(entry.folderPath)
    .split('/')
    .map((segment) => sanitizeFilename(segment))
    .filter(Boolean);
  const titlePart = sanitizeFilename(entry.title || entry.entryDate || '日记');
  return path.posix.join(...folderSegments, `${entry.entryDate}-${titlePart}-${entry.id.slice(0, 6)}`);
}

function createRevisionPayload(entry, createdAt = new Date().toISOString()) {
  return {
    id: randomUUID(),
    entryId: entry.id,
    title: entry.title || '',
    content: entry.content || '',
    excerpt: entry.excerpt || '',
    entryDate: entry.entryDate,
    folderPath: entry.folderPath || DEFAULT_FOLDER,
    tagsJson: JSON.stringify(entry.tags || []),
    favorite: entry.favorite ? 1 : 0,
    pinned: entry.pinned ? 1 : 0,
    createdAt,
  };
}

function createJournalService({ journalRepository, itemsService }) {
  ensureDirectory(storage.journalAttachmentsDir);
  ensureDirectory(storage.journalExportsDir);

  function listActiveEntries(query = {}) {
    return journalRepository.listEntries({
      view: 'active',
      search: query.search,
      folderPath: query.folderPath,
      tag: query.tag,
      favoritesOnly: query.favoritesOnly,
      limit: 500,
    }).sort(compareEntriesByDate);
  }

  function listTrashEntries(query = {}) {
    return journalRepository.listEntries({
      view: 'trash',
      search: query.search,
      folderPath: query.folderPath,
      tag: query.tag,
      favoritesOnly: false,
      limit: 500,
    }).sort(compareEntriesByUpdatedAt);
  }

  function getEntryWithAttachments(id) {
    const entry = journalRepository.getById(id);
    if (!entry) {
      throw createHttpError(404, '日记不存在。');
    }

    return {
      ...entry,
      attachments: journalRepository.listAttachments(id),
      revisions: journalRepository.listRevisions(id),
    };
  }

  function recordRevision(entry) {
    const revision = journalRepository.insertRevision(createRevisionPayload(entry));
    journalRepository.trimRevisions(entry.id, MAX_REVISIONS_PER_ENTRY);
    return revision;
  }

  function storeUploadedFiles(entryId, files = [], sourceItemId = null) {
    if (!files.length) {
      return [];
    }

    return journalRepository.insertAttachments(files.map((file) => ({
      id: randomUUID(),
      entryId,
      originalName: file.originalname,
      storedName: file.filename,
      mimeType: file.mimetype || 'application/octet-stream',
      size: Number(file.size) || 0,
      sourceItemId,
      createdAt: new Date().toISOString(),
    })));
  }

  function cleanupUploadedFiles(files = []) {
    files.forEach((file) => {
      const targetPath = file?.path
        || (file?.filename ? path.join(storage.journalAttachmentsDir, file.filename) : null);

      if (targetPath) {
        safeUnlink(targetPath);
      }
    });
  }

  function copySharedFileToJournal(entryId, item) {
    if (!item?.file?.storedName) {
      return [];
    }

    const sourcePath = path.join(storage.uploadsDir, item.file.storedName);
    if (!fs.existsSync(sourcePath)) {
      return [];
    }

    const storedName = createStoredFilename(item.file.originalName || item.file.storedName);
    const targetPath = path.join(storage.journalAttachmentsDir, storedName);
    fs.copyFileSync(sourcePath, targetPath);

    return journalRepository.insertAttachments([{
      id: randomUUID(),
      entryId,
      originalName: item.file.originalName || item.file.storedName,
      storedName,
      mimeType: item.file.mimeType || 'application/octet-stream',
      size: Number(item.file.size) || 0,
      sourceItemId: item.id,
      createdAt: new Date().toISOString(),
    }]);
  }

  function getFolderStats() {
    return summarizeFolders(listActiveEntries());
  }

  return {
    listEntries(query = {}) {
      const isTrashView = query.view === 'trash';
      const entries = isTrashView
        ? listTrashEntries(query)
        : listActiveEntries(query);
      const activeQuery = {
        search: query.search,
        folderPath: query.folderPath,
        tag: query.tag,
        favoritesOnly: query.favoritesOnly,
        view: 'active',
      };
      const trashQuery = {
        search: query.search,
        folderPath: query.folderPath,
        tag: query.tag,
        favoritesOnly: false,
        view: 'trash',
      };
      const activeSummaryCount = isTrashView
        ? journalRepository.countEntries(activeQuery)
        : entries.length;
      const trashSummaryCount = isTrashView
        ? entries.length
        : journalRepository.countEntries(trashQuery);
      const favoriteSummaryCount = isTrashView
        ? journalRepository.countEntries({ ...activeQuery, favoritesOnly: true })
        : entries.filter((entry) => entry.favorite).length;
      const folderSummaryCount = isTrashView
        ? journalRepository.countDistinctFolders(activeQuery)
        : summarizeFolders(entries).length;

      return {
        entries,
        folders: isTrashView ? [] : summarizeFolders(entries),
        tags: isTrashView ? [] : summarizeTags(entries),
        calendar: isTrashView ? [] : summarizeCalendar(entries),
        recentEntries: isTrashView ? [] : [...entries].sort(compareEntriesByUpdatedAt).slice(0, 12),
        summary: {
          activeCount: activeSummaryCount,
          trashCount: trashSummaryCount,
          favoriteCount: favoriteSummaryCount,
          folderCount: folderSummaryCount,
        },
        todayDate: getTodayLocalDate(),
      };
    },

    getEntry(id) {
      return getEntryWithAttachments(id);
    },

    createEntry(input = {}) {
      const now = new Date().toISOString();
      const entry = journalRepository.insertEntry({
        id: randomUUID(),
        title: sanitizeTitle(input.title),
        content: sanitizeContent(input.content),
        excerpt: createExcerpt(input.content),
        entryDate: sanitizeEntryDate(input.entryDate),
        folderPath: sanitizeFolderPath(input.folderPath),
        tagsJson: JSON.stringify(sanitizeTags(input.tags)),
        favorite: input.favorite ? 1 : 0,
        pinned: input.pinned ? 1 : 0,
        sourceItemId: input.sourceItemId || null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });

      recordRevision(entry);
      return this.getEntry(entry.id);
    },

    updateEntry(id, changes = {}) {
      const current = journalRepository.getById(id);
      if (!current) {
        throw createHttpError(404, '日记不存在。');
      }

      const nextTitle = Object.prototype.hasOwnProperty.call(changes, 'title')
        ? sanitizeTitle(changes.title)
        : current.title;
      const nextContent = Object.prototype.hasOwnProperty.call(changes, 'content')
        ? sanitizeContent(changes.content)
        : current.content;
      const nextTags = Object.prototype.hasOwnProperty.call(changes, 'tags')
        ? sanitizeTags(changes.tags)
        : current.tags;

      const nextEntry = journalRepository.updateEntry(id, {
        title: nextTitle,
        content: nextContent,
        excerpt: createExcerpt(nextContent),
        entry_date: Object.prototype.hasOwnProperty.call(changes, 'entryDate')
          ? sanitizeEntryDate(changes.entryDate)
          : current.entryDate,
        folder_path: Object.prototype.hasOwnProperty.call(changes, 'folderPath')
          ? sanitizeFolderPath(changes.folderPath)
          : current.folderPath,
        tags_json: JSON.stringify(nextTags),
        favorite: Object.prototype.hasOwnProperty.call(changes, 'favorite')
          ? (changes.favorite ? 1 : 0)
          : (current.favorite ? 1 : 0),
        pinned: Object.prototype.hasOwnProperty.call(changes, 'pinned')
          ? (changes.pinned ? 1 : 0)
          : (current.pinned ? 1 : 0),
        updated_at: new Date().toISOString(),
      });

      const changed = (
        nextEntry.title !== current.title
        || nextEntry.content !== current.content
        || nextEntry.entryDate !== current.entryDate
        || nextEntry.folderPath !== current.folderPath
        || JSON.stringify(nextEntry.tags) !== JSON.stringify(current.tags)
        || nextEntry.favorite !== current.favorite
        || nextEntry.pinned !== current.pinned
      );

      if (changed) {
        recordRevision(nextEntry);
      }

      return this.getEntry(nextEntry.id);
    },

    moveToTrash(id) {
      const current = journalRepository.getById(id);
      if (!current) {
        throw createHttpError(404, '日记不存在。');
      }

      return journalRepository.moveToTrash(id, new Date().toISOString());
    },

    restoreEntry(id) {
      const current = journalRepository.getById(id);
      if (!current) {
        throw createHttpError(404, '日记不存在。');
      }

      return journalRepository.restoreEntry(id, new Date().toISOString());
    },

    deleteEntryForever(id) {
      const current = getEntryWithAttachments(id);
      current.attachments.forEach((attachment) => {
        safeUnlink(path.join(storage.journalAttachmentsDir, attachment.storedName));
      });

      journalRepository.deleteEntryForever(id);
      return current;
    },

    deleteEntriesForever(ids = []) {
      const validIds = [...new Set(Array.isArray(ids) ? ids : [])].filter(Boolean);
      if (!validIds.length) {
        return [];
      }

      return validIds
        .map((id) => {
          try {
            return this.deleteEntryForever(id);
          } catch (_error) {
            return null;
          }
        })
        .filter(Boolean);
    },

    addAttachments(entryId, files = []) {
      const entry = journalRepository.getById(entryId);
      if (!entry) {
        cleanupUploadedFiles(files);
        throw createHttpError(404, '日记不存在。');
      }

      const attachments = storeUploadedFiles(entryId, files);

      try {
        const nextEntry = this.getEntry(entryId);
        recordRevision(nextEntry);
        return nextEntry;
      } catch (error) {
        attachments.forEach((attachment) => {
          journalRepository.deleteAttachment(attachment.id);
          safeUnlink(path.join(storage.journalAttachmentsDir, attachment.storedName));
        });
        throw error;
      }
    },

    deleteAttachment(entryId, attachmentId) {
      const entry = journalRepository.getById(entryId);
      if (!entry) {
        throw createHttpError(404, '日记不存在。');
      }

      const attachment = journalRepository.getAttachmentById(attachmentId);
      if (!attachment || attachment.entryId !== entryId) {
        throw createHttpError(404, '附件不存在。');
      }

      journalRepository.deleteAttachment(attachmentId);
      safeUnlink(path.join(storage.journalAttachmentsDir, attachment.storedName));
      const nextEntry = this.getEntry(entryId);
      recordRevision(nextEntry);
      return nextEntry;
    },

    listTemplates() {
      return {
        templates: journalRepository.listTemplates(),
      };
    },

    saveTemplate(input = {}) {
      const now = new Date().toISOString();
      return journalRepository.insertTemplate({
        id: randomUUID(),
        name: sanitizeTemplateName(input.name),
        titleTemplate: sanitizeTitle(input.titleTemplate),
        content: sanitizeContent(input.content),
        createdAt: now,
        updatedAt: now,
      });
    },

    deleteTemplate(id) {
      const removed = journalRepository.deleteTemplate(id);
      if (!removed) {
        throw createHttpError(404, '模板不存在。');
      }
      return removed;
    },

    listRevisions(entryId) {
      const entry = journalRepository.getById(entryId);
      if (!entry) {
        throw createHttpError(404, '日记不存在。');
      }

      return {
        revisions: journalRepository.listRevisions(entryId),
      };
    },

    restoreRevision(entryId, revisionId) {
      const entry = journalRepository.getById(entryId);
      if (!entry) {
        throw createHttpError(404, '日记不存在。');
      }

      const revision = journalRepository.getRevisionById(revisionId);
      if (!revision || revision.entryId !== entryId) {
        throw createHttpError(404, '历史版本不存在。');
      }

      const restored = journalRepository.updateEntry(entryId, {
        title: revision.title,
        content: revision.content,
        excerpt: revision.excerpt,
        entry_date: revision.entryDate,
        folder_path: revision.folderPath,
        tags_json: JSON.stringify(revision.tags),
        favorite: revision.favorite ? 1 : 0,
        pinned: revision.pinned ? 1 : 0,
        updated_at: new Date().toISOString(),
      });

      recordRevision(restored);
      return this.getEntry(restored.id);
    },

    renameFolder(oldFolderPath, nextFolderPath) {
      const safeOld = sanitizeFolderPath(oldFolderPath);
      const safeNext = sanitizeFolderPath(nextFolderPath);
      if (safeOld === DEFAULT_FOLDER) {
        throw createHttpError(400, '默认文件夹不能重命名。');
      }
      if (safeOld === safeNext) {
        return {
          folders: getFolderStats(),
        };
      }

      journalRepository.renameFolder(safeOld, safeNext, new Date().toISOString());
      return {
        folders: getFolderStats(),
      };
    },

    moveFolderToInbox(folderPath) {
      const safePath = sanitizeFolderPath(folderPath);
      if (safePath === DEFAULT_FOLDER) {
        throw createHttpError(400, '默认文件夹不能删除。');
      }

      journalRepository.moveFolderToFolder(safePath, DEFAULT_FOLDER, new Date().toISOString());
      return {
        folders: getFolderStats(),
      };
    },

    archiveItem(itemId, input = {}) {
      const item = itemsService.getById(itemId);
      if (!item) {
        throw createHttpError(404, '共享记录不存在。');
      }

      const archiveTags = sanitizeTags([
        ...(item.tags || []),
        ...(Array.isArray(input.tags) ? input.tags : []),
        '共享归档',
      ]);

      const entry = this.createEntry({
        title: sanitizeTitle(input.title) || (
          item.type === 'message'
            ? `${getTodayLocalDate()} 归档`
            : (item.file?.originalName || `${getTodayLocalDate()} 附件归档`)
        ),
        content: item.type === 'message'
          ? (item.text || '')
          : [item.text || '', item.file?.originalName ? `附件：${item.file.originalName}` : ''].filter(Boolean).join('\n\n'),
        entryDate: input.entryDate || getTodayLocalDate(),
        folderPath: input.folderPath || '归档/共享记录',
        tags: archiveTags,
        sourceItemId: item.id,
      });

      if (item.file?.storedName) {
        copySharedFileToJournal(entry.id, item);
      }

      return this.getEntry(entry.id);
    },

    getEntryMarkdownExport(id) {
      const entry = getEntryWithAttachments(id);
      const markdown = createMarkdownFromEntry(entry, entry.attachments);
      const titlePart = sanitizeFilename(entry.title || entry.entryDate || '日记');
      return {
        filename: `${entry.entryDate}-${titlePart}.md`,
        content: markdown,
      };
    },

    createExportArchive({ entryId = null, view = 'active' } = {}) {
      const entries = entryId
        ? [getEntryWithAttachments(entryId)]
        : (view === 'trash' ? listTrashEntries() : listActiveEntries())
          .map((entry) => getEntryWithAttachments(entry.id));

      const archive = archiver('zip', {
        zlib: { level: 9 },
      });
      const exportedAt = new Date().toISOString();
      const filename = entryId
        ? `lan-share-journal-entry-${entryId.slice(0, 8)}-${exportedAt.replace(/[:.]/g, '-')}.zip`
        : `lan-share-journal-${view}-${exportedAt.replace(/[:.]/g, '-')}.zip`;

      archive.append(JSON.stringify({
        exportedAt,
        entryCount: entries.length,
        view,
      }, null, 2), { name: 'journal-export-meta.json' });

      entries.forEach((entry) => {
        const exportDir = createSafeExportDir(entry);
        archive.append(createMarkdownFromEntry(entry, entry.attachments), {
          name: path.posix.join(exportDir, 'entry.md'),
        });

        entry.attachments.forEach((attachment) => {
          const sourcePath = path.join(storage.journalAttachmentsDir, attachment.storedName);
          if (!fs.existsSync(sourcePath)) {
            return;
          }
          archive.file(sourcePath, {
            name: path.posix.join(exportDir, 'assets', sanitizeFilename(attachment.originalName)),
          });
        });
      });

      return {
        archive,
        filename,
      };
    },
  };
}

module.exports = {
  createJournalService,
};
