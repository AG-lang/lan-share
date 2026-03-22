const express = require('express');
const { cleanupUploadedFiles } = require('../utils/cleanupUploadedFiles');

function createItemsRoutes(itemsService, realtimeHub, uploader) {
  const router = express.Router();

  router.get('/items', (request, response) => {
    response.json(itemsService.list(request.query));
  });

  router.post('/messages', (request, response, next) => {
    try {
      const item = itemsService.createMessage({
        sender: request.body.sender,
        text: request.body.text,
        todoStatus: request.body.todoStatus,
        tags: request.body.tags,
      });

      realtimeHub.broadcast('items:changed', { reason: 'message' });
      response.status(201).json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.post('/upload', uploader.array('files'), async (request, response, next) => {
    try {
      const items = await itemsService.createUploads({
        sender: request.body.sender,
        note: request.body.note,
        files: request.files || [],
        todoStatus: request.body.todoStatus,
        tags: request.body.tags,
        relativePaths: request.body.relativePath,
      });

      realtimeHub.broadcast('items:changed', { reason: 'upload' });
      response.status(201).json({ items });
    } catch (error) {
      cleanupUploadedFiles(request.files);
      next(error);
    }
  });

  router.post('/upload/check-duplicates', (request, response, next) => {
    try {
      const duplicates = itemsService.checkUploadDuplicates(request.body.files);
      response.json({ duplicates });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/items/bulk', (request, response, next) => {
    try {
      const ids = Array.isArray(request.body.ids) ? request.body.ids : [];
      const changes = {};

      ['pinned', 'favorite', 'todoStatus', 'tags'].forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(request.body, field)) {
          changes[field] = request.body[field];
        }
      });

      if (!Object.keys(changes).length) {
        throw Object.assign(new Error('批量更新缺少变更字段。'), { status: 400 });
      }

      const items = itemsService.updateMany(ids, changes, {
        tagsMode: request.body.tagsMode,
      });

      realtimeHub.broadcast('items:changed', { reason: 'bulk-update', ids });
      response.json({ items });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/items/:id', (request, response, next) => {
    try {
      const changes = {};

      ['sender', 'text', 'pinned', 'favorite', 'todoStatus', 'tags'].forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(request.body, field)) {
          changes[field] = request.body[field];
        }
      });

      const item = itemsService.update(request.params.id, changes, {
        tagsMode: request.body.tagsMode,
      });

      realtimeHub.broadcast('items:changed', { reason: 'update', id: item.id });
      response.json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.post('/items/bulk', (request, response, next) => {
    try {
      const ids = Array.isArray(request.body.ids) ? request.body.ids : [];
      const action = String(request.body.action || '');
      let items = [];

      if (action === 'trash') {
        items = itemsService.moveToTrash(ids);
      } else if (action === 'restore') {
        items = itemsService.restore(ids);
      } else if (action === 'delete') {
        items = itemsService.deleteForever(ids);
      } else {
        throw Object.assign(new Error('批量操作不支持。'), { status: 400 });
      }

      realtimeHub.broadcast('items:changed', { reason: `bulk-${action}`, ids });
      response.json({ items });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/items/trash', (_request, response, next) => {
    try {
      const items = itemsService.clearTrash();
      realtimeHub.broadcast('items:changed', { reason: 'clear-trash' });
      response.json({ items });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createItemsRoutes,
};
