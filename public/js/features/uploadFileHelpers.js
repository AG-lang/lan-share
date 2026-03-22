(function attachLanShareUploadFileHelpers(global) {
  function createClipboardFilename(file, index) {
    if (file.name) {
      return file.name;
    }

    const mime = file.type || 'application/octet-stream';
    const extensionMap = {
      'image/png': '.png',
      'image/jpeg': '.jpg',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'text/plain': '.txt',
    };

    const extension = extensionMap[mime] || '';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return `clipboard-${timestamp}-${index + 1}${extension}`;
  }

  function normalizeRelativePath(relativePath, fallbackName = '') {
    const raw = String(relativePath || '').trim();
    if (!raw) {
      return '';
    }

    const normalized = raw
      .replace(/\\/g, '/')
      .split('/')
      .map((segment) => String(segment || '').trim())
      .filter(Boolean)
      .filter((segment) => segment !== '.' && segment !== '..')
      .join('/');

    if (!normalized || normalized === fallbackName) {
      return '';
    }

    return normalized;
  }

  function attachRelativePath(file, relativePath) {
    const normalized = normalizeRelativePath(relativePath, file.name);
    try {
      Object.defineProperty(file, 'lanShareRelativePath', {
        configurable: true,
        enumerable: false,
        value: normalized,
        writable: true,
      });
    } catch (_error) {
      file.lanShareRelativePath = normalized;
    }

    return file;
  }

  function normalizeUploadFile(originalFile, index) {
    const relativePath = originalFile.webkitRelativePath || originalFile.lanShareRelativePath || '';
    const normalizedFile = originalFile.name
      ? originalFile
      : new global.File([originalFile], createClipboardFilename(originalFile, index), {
          type: originalFile.type || 'application/octet-stream',
        });

    return attachRelativePath(normalizedFile, relativePath);
  }

  function getUploadRelativePath(file) {
    return normalizeRelativePath(file?.lanShareRelativePath || file?.webkitRelativePath, file?.name || '');
  }

  function getUploadDisplayName(file) {
    return getUploadRelativePath(file) || file?.name || '未命名文件';
  }

  global.LanShareUploadFileHelpers = {
    attachRelativePath,
    createClipboardFilename,
    getUploadDisplayName,
    getUploadRelativePath,
    normalizeRelativePath,
    normalizeUploadFile,
  };
}(window));
