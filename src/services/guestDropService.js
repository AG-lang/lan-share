const { createHttpError } = require('../utils/httpError');

const GUEST_DROP_DEFAULT_SENDER = '访客';
const GUEST_DROP_TAG = '访客投递';

function createGuestDropService({ settingsService, itemsService }) {
  function ensureEnabledWithToken(token) {
    const settings = settingsService.getGuestDropSettings();
    if (!settings.enabled) {
      throw createHttpError(403, '访客投递箱未启用。');
    }

    if (!settingsService.verifyGuestDropToken(token)) {
      throw createHttpError(403, '访客投递链接无效或已失效。');
    }

    return settings;
  }

  function buildGuestTags(tags = []) {
    const list = Array.isArray(tags) ? tags : [tags];
    const normalized = list
      .map((tag) => String(tag || '').trim())
      .filter(Boolean);

    if (!normalized.includes(GUEST_DROP_TAG)) {
      normalized.unshift(GUEST_DROP_TAG);
    }

    return normalized;
  }

  return {
    getPublicState(token) {
      ensureEnabledWithToken(token);
      return {
        enabled: true,
      };
    },

    async submit({ token, sender, note, files, relativePaths }) {
      ensureEnabledWithToken(token);

      const safeSender = String(sender || '').trim() || GUEST_DROP_DEFAULT_SENDER;
      const safeNote = String(note || '').trim();
      const safeFiles = Array.isArray(files) ? files.filter(Boolean) : [];

      if (safeFiles.length > 0) {
        const items = await itemsService.createUploads({
          sender: safeSender,
          note: safeNote,
          files: safeFiles,
          todoStatus: 'none',
          tags: buildGuestTags(),
          relativePaths,
        });

        return {
          mode: 'files',
          items,
        };
      }

      if (!safeNote) {
        throw createHttpError(400, '请至少填写文字或选择文件。');
      }

      return {
        mode: 'message',
        item: itemsService.createMessage({
          sender: safeSender,
          text: safeNote,
          todoStatus: 'none',
          tags: buildGuestTags(),
        }),
      };
    },
  };
}

module.exports = {
  GUEST_DROP_DEFAULT_SENDER,
  GUEST_DROP_TAG,
  createGuestDropService,
};
