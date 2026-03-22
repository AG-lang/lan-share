const express = require('express');
const { cleanupUploadedFiles } = require('../utils/cleanupUploadedFiles');
const { pipeArchiveResponse } = require('../utils/pipeArchiveResponse');

function createJournalRoutes({ journalService, journalUploader, realtimeHub }) {
  const router = express.Router();

  router.get('/journal/entries/export.zip', (request, response, next) => {
    try {
      const { archive, filename } = journalService.createExportArchive({
        entryId: request.query.entryId ? String(request.query.entryId) : null,
        view: request.query.view === 'trash' ? 'trash' : 'active',
      });

      response.attachment(filename);
      pipeArchiveResponse(archive, response, next);
    } catch (error) {
      next(error);
    }
  });

  router.get('/journal/entries/:id/export.md', (request, response, next) => {
    try {
      const exported = journalService.getEntryMarkdownExport(request.params.id);
      response.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      response.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(exported.filename)}"`);
      response.send(exported.content);
    } catch (error) {
      next(error);
    }
  });

  router.get('/journal/entries', (_request, response, next) => {
    try {
      response.json(journalService.listEntries({
        view: _request.query.view === 'trash' ? 'trash' : 'active',
        search: String(_request.query.search || ''),
        folderPath: String(_request.query.folderPath || ''),
        tag: String(_request.query.tag || ''),
        favoritesOnly: String(_request.query.favoritesOnly || '') === 'true',
      }));
    } catch (error) {
      next(error);
    }
  });

  router.post('/journal/entries', (request, response, next) => {
    try {
      const entry = journalService.createEntry(request.body || {});
      realtimeHub?.broadcast?.('journal:changed', { reason: 'create', id: entry.id });
      response.status(201).json({ entry });
    } catch (error) {
      next(error);
    }
  });

  router.post('/journal/archive-item', (request, response, next) => {
    try {
      const entry = journalService.archiveItem(request.body.itemId, {
        folderPath: request.body.folderPath,
        entryDate: request.body.entryDate,
      });
      realtimeHub?.broadcast?.('journal:changed', { reason: 'archive', id: entry.id });
      response.status(201).json({ entry });
    } catch (error) {
      next(error);
    }
  });

  router.get('/journal/entries/:id', (request, response, next) => {
    try {
      response.json({ entry: journalService.getEntry(request.params.id) });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/journal/entries/:id', (request, response, next) => {
    try {
      const entry = journalService.updateEntry(request.params.id, request.body || {});
      realtimeHub?.broadcast?.('journal:changed', { reason: 'update', id: entry.id });
      response.json({ entry });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/journal/entries/:id', (request, response, next) => {
    try {
      const entry = journalService.moveToTrash(request.params.id);
      realtimeHub?.broadcast?.('journal:changed', { reason: 'trash', id: request.params.id });
      response.json({ entry });
    } catch (error) {
      next(error);
    }
  });

  router.post('/journal/entries/:id/restore', (request, response, next) => {
    try {
      const entry = journalService.restoreEntry(request.params.id);
      realtimeHub?.broadcast?.('journal:changed', { reason: 'restore', id: request.params.id });
      response.json({ entry });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/journal/entries/:id/forever', (request, response, next) => {
    try {
      const entry = journalService.deleteEntryForever(request.params.id);
      realtimeHub?.broadcast?.('journal:changed', { reason: 'delete-forever', id: request.params.id });
      response.json({ entry });
    } catch (error) {
      next(error);
    }
  });

  router.post('/journal/entries/:id/attachments', journalUploader.array('files'), (request, response, next) => {
    try {
      const entry = journalService.addAttachments(request.params.id, request.files || []);
      realtimeHub?.broadcast?.('journal:changed', { reason: 'attachments', id: entry.id });
      response.status(201).json({ entry });
    } catch (error) {
      cleanupUploadedFiles(request.files);
      next(error);
    }
  });

  router.delete('/journal/entries/:id/attachments/:attachmentId', (request, response, next) => {
    try {
      const entry = journalService.deleteAttachment(request.params.id, request.params.attachmentId);
      realtimeHub?.broadcast?.('journal:changed', { reason: 'attachment-delete', id: entry.id });
      response.json({ entry });
    } catch (error) {
      next(error);
    }
  });

  router.get('/journal/templates', (_request, response, next) => {
    try {
      response.json(journalService.listTemplates());
    } catch (error) {
      next(error);
    }
  });

  router.post('/journal/templates', (request, response, next) => {
    try {
      const template = journalService.saveTemplate(request.body || {});
      response.status(201).json({ template });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/journal/templates/:id', (request, response, next) => {
    try {
      const template = journalService.deleteTemplate(request.params.id);
      response.json({ template });
    } catch (error) {
      next(error);
    }
  });

  router.get('/journal/entries/:id/revisions', (request, response, next) => {
    try {
      response.json(journalService.listRevisions(request.params.id));
    } catch (error) {
      next(error);
    }
  });

  router.post('/journal/entries/:id/revisions/:revisionId/restore', (request, response, next) => {
    try {
      const entry = journalService.restoreRevision(request.params.id, request.params.revisionId);
      realtimeHub?.broadcast?.('journal:changed', { reason: 'revision-restore', id: request.params.id });
      response.json({ entry });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/journal/folders/rename', (request, response, next) => {
    try {
      response.json(journalService.renameFolder(request.body.oldPath, request.body.newPath));
    } catch (error) {
      next(error);
    }
  });

  router.post('/journal/folders/move-to-inbox', (request, response, next) => {
    try {
      response.json(journalService.moveFolderToInbox(request.body.path));
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createJournalRoutes,
};
