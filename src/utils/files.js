const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');

function ensureDirectory(directoryPath) {
  fs.mkdirSync(directoryPath, { recursive: true });
}

function getDirectorySize(directoryPath) {
  if (!fs.existsSync(directoryPath)) {
    return 0;
  }

  let totalSize = 0;
  const entries = fs.readdirSync(directoryPath, { withFileTypes: true });

  entries.forEach((entry) => {
    const entryPath = path.join(directoryPath, entry.name);

    if (entry.isDirectory()) {
      totalSize += getDirectorySize(entryPath);
      return;
    }

    totalSize += fs.statSync(entryPath).size;
  });

  return totalSize;
}

function getFileSize(filePath) {
  if (!fs.existsSync(filePath)) {
    return 0;
  }

  return fs.statSync(filePath).size;
}

function safeUnlink(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  try {
    fs.unlinkSync(filePath);
  } catch (_error) {
    //
  }
}

function sanitizeFilename(filename) {
  const extension = path.extname(filename);
  const base = path.basename(filename, extension);
  const safeBase = base.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').slice(0, 80) || 'file';
  const safeExtension = extension.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '');
  return `${safeBase}${safeExtension}`;
}

function normalizeRelativePath(relativePath) {
  const raw = String(relativePath || '').trim();
  if (!raw) {
    return null;
  }

  const normalized = raw
    .replace(/\\/g, '/')
    .split('/')
    .map((segment) => String(segment || '').trim())
    .filter(Boolean)
    .filter((segment) => segment !== '.' && segment !== '..')
    .map((segment) => sanitizeFilename(segment))
    .filter(Boolean)
    .join('/');

  return normalized || null;
}

function createStoredFilename(originalName) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${timestamp}-${suffix}-${sanitizeFilename(originalName)}`;
}

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('error', reject);
    stream.on('data', (chunk) => {
      hash.update(chunk);
    });
    stream.on('end', () => {
      resolve(hash.digest('hex'));
    });
  });
}

module.exports = {
  computeFileSha256,
  createStoredFilename,
  ensureDirectory,
  getDirectorySize,
  getFileSize,
  normalizeRelativePath,
  safeUnlink,
  sanitizeFilename,
};
