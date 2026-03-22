const fs = require('fs');
const path = require('path');
const packageJson = require('../../package.json');

const repoRoot = path.resolve(__dirname, '..', '..');
const publicRoot = path.join(repoRoot, 'public');

function collectFiles(targetPath, files = []) {
  if (!fs.existsSync(targetPath)) {
    return files;
  }

  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    files.push(targetPath);
    return files;
  }

  fs.readdirSync(targetPath, { withFileTypes: true }).forEach((entry) => {
    collectFiles(path.join(targetPath, entry.name), files);
  });

  return files;
}

function formatAssetVersion(isoString) {
  if (!isoString) {
    return 'public-unknown';
  }

  return `public-${isoString.replace(/\D/g, '').slice(0, 14)}`;
}

function getBuildInfo() {
  const files = collectFiles(publicRoot);
  const latestMtimeMs = files.reduce((latestValue, filePath) => {
    try {
      return Math.max(latestValue, fs.statSync(filePath).mtimeMs || 0);
    } catch (_error) {
      return latestValue;
    }
  }, 0);

  const builtAt = latestMtimeMs ? new Date(latestMtimeMs).toISOString() : null;

  return {
    appVersion: String(packageJson.version || '0.0.0'),
    assetVersion: formatAssetVersion(builtAt),
    builtAt,
  };
}

module.exports = {
  getBuildInfo,
};
