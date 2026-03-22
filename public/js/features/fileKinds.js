(function attachLanShareFileKinds(global) {
  const PREVIEWABLE_TEXT_MIME_TYPES = new Set([
    'application/json',
    'application/ld+json',
    'application/xml',
    'application/javascript',
  ]);

  function getFileKindFromMime(mimeType) {
    const normalized = String(mimeType || '').trim().toLowerCase();

    if (normalized.startsWith('image/')) {
      return 'image';
    }

    if (normalized.startsWith('video/')) {
      return 'video';
    }

    if (normalized.startsWith('audio/')) {
      return 'audio';
    }

    if (normalized === 'application/pdf') {
      return 'pdf';
    }

    if (
      normalized.startsWith('text/')
      || PREVIEWABLE_TEXT_MIME_TYPES.has(normalized)
      || normalized.endsWith('+json')
    ) {
      return 'text';
    }

    return 'file';
  }

  function getItemKind(item) {
    if (item?.type === 'message') {
      return 'message';
    }

    return getFileKindFromMime(item?.file?.mimeType);
  }

  function getItemKindLabel(kind) {
    if (kind === 'message') {
      return '文字';
    }

    if (kind === 'image') {
      return '图片';
    }

    if (kind === 'video') {
      return '视频';
    }

    if (kind === 'audio') {
      return '音频';
    }

    if (kind === 'pdf') {
      return 'PDF';
    }

    if (kind === 'text') {
      return '文本';
    }

    return '文件';
  }

  function isPreviewableKind(kind) {
    return ['image', 'video', 'audio', 'pdf', 'text'].includes(kind);
  }

  global.LanShareFileKinds = {
    getFileKindFromMime,
    getItemKind,
    getItemKindLabel,
    isPreviewableKind,
  };
}(window));
