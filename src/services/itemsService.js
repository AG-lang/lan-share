const path = require('path');
const { randomUUID } = require('crypto');
const { limits, storage } = require('../config');
const { computeFileSha256, createStoredFilename, normalizeRelativePath, safeUnlink } = require('../utils/files');
const { createHttpError } = require('../utils/httpError');

const TODO_STATUSES = ['none', 'todo', 'doing', 'done'];
const LIST_ITEM_TYPES = ['all', 'message', 'file', 'image', 'video', 'audio', 'pdf', 'text'];
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;

function sanitizeSender(sender) {
  return String(sender || '').trim().slice(0, limits.maxSenderLength) || '匿名';
}

function sanitizeText(text) {
  return String(text || '').trim().slice(0, limits.maxTextLength);
}

function sanitizeTodoStatus(todoStatus) {
  const normalized = String(todoStatus || 'none').trim().toLowerCase();
  if (!TODO_STATUSES.includes(normalized)) {
    throw createHttpError(400, '待办状态不合法。');
  }

  return normalized;
}

function normalizeTagsInput(tags) {
  if (Array.isArray(tags)) {
    return tags;
  }

  if (typeof tags === 'string') {
    return tags.split(/[\n,，]/);
  }

  return [];
}

function sanitizeTags(tags) {
  const uniqueTags = new Map();

  normalizeTagsInput(tags).forEach((tag) => {
    const cleaned = String(tag || '').trim().slice(0, limits.maxTagLength);
    if (!cleaned) {
      return;
    }

    const key = cleaned.toLowerCase();
    if (!uniqueTags.has(key) && uniqueTags.size < limits.maxTagsPerItem) {
      uniqueTags.set(key, cleaned);
    }
  });

  return [...uniqueTags.values()];
}

function parsePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(String(value || ''), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return parsed;
}

function sanitizeListType(type) {
  const normalized = String(type || 'all').trim().toLowerCase();
  return LIST_ITEM_TYPES.includes(normalized)
    ? normalized
    : 'all';
}

function sanitizeListTodoStatus(todoStatus) {
  const normalized = String(todoStatus || 'all').trim().toLowerCase();
  if (normalized === 'all') {
    return 'all';
  }

  return sanitizeTodoStatus(normalized);
}

function sanitizeListString(value, maxLength = 200) {
  return String(value || '').trim().slice(0, maxLength);
}

function sanitizeBooleanFlag(value) {
  return value === true
    || value === 'true'
    || value === '1'
    || value === 1;
}

function normalizeLocalDateBoundary(dateValue, suffix) {
  const normalized = String(dateValue || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return null;
  }

  const parsed = new Date(`${normalized}T${suffix}`);
  if (!Number.isFinite(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

function sanitizeListQuery(input = {}) {
  const query = typeof input === 'string'
    ? { view: input }
    : (input || {});

  return {
    view: query.view === 'trash' ? 'trash' : 'active',
    page: parsePositiveInteger(query.page, 1),
    pageSize: Math.min(parsePositiveInteger(query.pageSize, DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE),
    search: sanitizeListString(query.search),
    sender: sanitizeListString(query.sender, limits.maxSenderLength),
    type: sanitizeListType(query.type),
    todoStatus: sanitizeListTodoStatus(query.todoStatus),
    tag: sanitizeListString(query.tag, limits.maxTagLength),
    dateFromIso: normalizeLocalDateBoundary(query.dateFrom, '00:00:00'),
    dateToIso: normalizeLocalDateBoundary(query.dateTo, '23:59:59.999'),
    pinnedOnly: sanitizeBooleanFlag(query.pinnedOnly),
    favoriteOnly: sanitizeBooleanFlag(query.favoriteOnly),
  };
}

function mergeTags(currentTags, nextTags, mode = 'replace') {
  if (mode === 'clear') {
    return [];
  }

  const safeCurrent = sanitizeTags(currentTags);
  const safeNext = sanitizeTags(nextTags);

  if (mode === 'add') {
    return sanitizeTags([...safeCurrent, ...safeNext]);
  }

  if (mode === 'remove') {
    const toRemove = new Set(safeNext.map((tag) => tag.toLowerCase()));
    return safeCurrent.filter((tag) => !toRemove.has(tag.toLowerCase()));
  }

  return safeNext;
}

function buildUpdatePayload(currentItem, changes, options = {}) {
  const nextSender = Object.prototype.hasOwnProperty.call(changes, 'sender')
    ? sanitizeSender(changes.sender)
    : currentItem.sender;
  const nextText = Object.prototype.hasOwnProperty.call(changes, 'text')
    ? sanitizeText(changes.text)
    : currentItem.text;
  const nextPinned = Object.prototype.hasOwnProperty.call(changes, 'pinned')
    ? Boolean(changes.pinned)
    : currentItem.pinned;
  const nextFavorite = Object.prototype.hasOwnProperty.call(changes, 'favorite')
    ? Boolean(changes.favorite)
    : currentItem.favorite;
  const nextTodoStatus = Object.prototype.hasOwnProperty.call(changes, 'todoStatus')
    ? sanitizeTodoStatus(changes.todoStatus)
    : currentItem.todoStatus;
  const nextTags = Object.prototype.hasOwnProperty.call(changes, 'tags')
    ? mergeTags(currentItem.tags, changes.tags, options.tagsMode || 'replace')
    : currentItem.tags;

  if (currentItem.type === 'message' && !nextText) {
    throw createHttpError(400, '消息不能为空。');
  }

  return {
    sender: nextSender,
    text: nextText,
    pinned: nextPinned ? 1 : 0,
    favorite: nextFavorite ? 1 : 0,
    todo_status: nextTodoStatus,
    tags_json: JSON.stringify(nextTags),
    updated_at: new Date().toISOString(),
  };
}

function summarizeDuplicateMatch(item) {
  return {
    id: item.id,
    sender: item.sender,
    createdAt: item.createdAt,
    originalName: item.file?.originalName || '',
  };
}

function sanitizeDuplicateCandidate(file) {
  const sha256 = String(file?.sha256 || '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(sha256)) {
    return null;
  }

  return {
    name: String(file?.name || '').trim().slice(0, 120) || '未命名文件',
    size: Number.isFinite(Number(file?.size)) ? Number(file.size) : 0,
    sha256,
  };
}

function normalizeRelativePathsInput(relativePaths, files = []) {
  const list = Array.isArray(relativePaths)
    ? relativePaths
    : (relativePaths === undefined ? [] : [relativePaths]);

  return files.map((file, index) => {
    const fallbackRelativePath = file?.relativePath || file?.webkitRelativePath || file?.originalname || '';
    const candidate = list[index] ?? fallbackRelativePath;
    const normalized = normalizeRelativePath(candidate);
    const originalName = String(file?.originalname || '').trim();

    if (!normalized) {
      return null;
    }

    if (!normalized.includes('/')) {
      return null;
    }

    if (originalName && normalized.endsWith(`/${originalName}`)) {
      return normalized;
    }

    return normalized;
  });
}

function createItemsService(itemsRepository) {
  return {
    list(query) {
      const sanitizedQuery = sanitizeListQuery(query);
      const result = itemsRepository.list(sanitizedQuery);

      return {
        items: result.items,
        pagination: result.pagination,
        filters: {
          availableSenders: result.availableSenders,
        },
      };
    },

    createMessage({ sender, text, todoStatus, tags }) {
      const safeText = sanitizeText(text);
      if (!safeText) {
        throw createHttpError(400, '消息不能为空。');
      }

      return itemsRepository.insert({
        id: randomUUID(),
        type: 'message',
        sender: sanitizeSender(sender),
        text: safeText,
        createdAt: new Date().toISOString(),
        updatedAt: null,
        deletedAt: null,
        pinned: false,
        favorite: false,
        todoStatus: sanitizeTodoStatus(todoStatus || 'none'),
        tags: sanitizeTags(tags),
        file: null,
      });
    },

    async createUploads({ sender, note, files, todoStatus, tags, relativePaths }) {
      if (!Array.isArray(files) || !files.length) {
        throw createHttpError(400, '请先选择文件。');
      }

      const createdAt = new Date().toISOString();
      const safeTodoStatus = sanitizeTodoStatus(todoStatus || 'none');
      const safeTags = sanitizeTags(tags);
      const safeSender = sanitizeSender(sender);
      const safeText = sanitizeText(note);
      const normalizedRelativePaths = normalizeRelativePathsInput(relativePaths, files);

      const items = [];

      for (const [index, file] of files.entries()) {
        const storedName = file.filename || createStoredFilename(file.originalname);
        const sha256 = await computeFileSha256(path.join(storage.uploadsDir, storedName));

        items.push({
          id: randomUUID(),
          type: 'file',
          sender: safeSender,
          text: safeText,
          createdAt,
          updatedAt: null,
          deletedAt: null,
          pinned: false,
          favorite: false,
          todoStatus: safeTodoStatus,
          tags: safeTags,
          file: {
            originalName: file.originalname,
            relativePath: normalizedRelativePaths[index],
            storedName,
            mimeType: file.mimetype,
            size: file.size,
            sha256,
          },
        });
      }

      const duplicatesByHash = new Map();
      itemsRepository.findActiveFileDuplicatesByHashes(items.map((item) => item.file?.sha256))
        .forEach((duplicateItem) => {
          const hash = duplicateItem.file?.sha256;
          if (!hash) {
            return;
          }

          const list = duplicatesByHash.get(hash) || [];
          list.push(duplicateItem);
          duplicatesByHash.set(hash, list);
        });

      const insertedItems = itemsRepository.insertMany(items);
      return insertedItems.map((item) => {
        const duplicateMatches = (duplicatesByHash.get(item.file?.sha256) || [])
          .filter((duplicateItem) => duplicateItem.id !== item.id)
          .map(summarizeDuplicateMatch)
          .slice(0, 5);

        return {
          ...item,
          duplicateMatches,
          file: item.file
            ? {
                ...item.file,
                duplicateCount: Math.max(item.file.duplicateCount || 0, duplicateMatches.length),
              }
            : null,
        };
      });
    },

    checkUploadDuplicates(files) {
      const candidates = (Array.isArray(files) ? files : [])
        .map(sanitizeDuplicateCandidate)
        .filter(Boolean);
      const uniqueCandidates = [];
      const seenHashes = new Set();

      candidates.forEach((candidate) => {
        if (seenHashes.has(candidate.sha256)) {
          return;
        }

        seenHashes.add(candidate.sha256);
        uniqueCandidates.push(candidate);
      });

      if (!uniqueCandidates.length) {
        return [];
      }

      const duplicatesByHash = new Map();
      itemsRepository.findActiveFileDuplicatesByHashes(uniqueCandidates.map((candidate) => candidate.sha256))
        .forEach((duplicateItem) => {
          const hash = duplicateItem.file?.sha256;
          if (!hash) {
            return;
          }

          const list = duplicatesByHash.get(hash) || [];
          list.push(duplicateItem);
          duplicatesByHash.set(hash, list);
        });

      return uniqueCandidates
        .filter((candidate) => duplicatesByHash.has(candidate.sha256))
        .map((candidate) => {
          const allDuplicateMatches = duplicatesByHash.get(candidate.sha256) || [];
          const duplicateMatches = allDuplicateMatches
            .map(summarizeDuplicateMatch)
            .slice(0, 5);

          return {
            ...candidate,
            duplicateCount: allDuplicateMatches.length,
            matches: duplicateMatches,
          };
        });
    },

    update(id, changes, options = {}) {
      const currentItem = itemsRepository.getById(id);
      if (!currentItem) {
        throw createHttpError(404, '记录不存在。');
      }

      return itemsRepository.update(id, buildUpdatePayload(currentItem, changes, options));
    },

    updateMany(ids, changes, options = {}) {
      const validIds = [...new Set(ids)].filter(Boolean);
      if (!validIds.length) {
        throw createHttpError(400, '请先选择要更新的记录。');
      }

      return validIds.map((id) => this.update(id, changes, options)).filter(Boolean);
    },

    moveToTrash(ids) {
      const validIds = [...new Set(ids)].filter(Boolean);
      if (!validIds.length) {
        throw createHttpError(400, '请先选择要删除的记录。');
      }

      return itemsRepository.updateMany(validIds, {
        deleted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    },

    restore(ids) {
      const validIds = [...new Set(ids)].filter(Boolean);
      if (!validIds.length) {
        throw createHttpError(400, '请先选择要恢复的记录。');
      }

      return itemsRepository.updateMany(validIds, {
        deleted_at: null,
        updated_at: new Date().toISOString(),
      });
    },

    deleteForever(ids) {
      const validIds = [...new Set(ids)].filter(Boolean);
      if (!validIds.length) {
        throw createHttpError(400, '请先选择要彻底删除的记录。');
      }

      const removedItems = itemsRepository.deleteMany(validIds);
      removedItems.forEach((item) => {
        if (item.file?.storedName) {
          safeUnlink(path.join(storage.uploadsDir, item.file.storedName));
        }
      });

      return removedItems;
    },

    clearTrash() {
      const trashIds = itemsRepository.getTrashIds();
      if (!trashIds.length) {
        return [];
      }

      return this.deleteForever(trashIds);
    },

    getById(id) {
      return itemsRepository.getById(id);
    },

    getSummary() {
      return itemsRepository.getSummary();
    },
  };
}

module.exports = {
  TODO_STATUSES,
  createItemsService,
};
