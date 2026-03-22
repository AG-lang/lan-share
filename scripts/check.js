const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const projectRoot = path.join(__dirname, '..');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const nodeCommand = process.execPath;

function quoteForPowerShell(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function run(command, args, label) {
  const result = process.platform === 'win32'
    ? spawnSync('powershell.exe', [
        '-NoProfile',
        '-Command',
        `& ${quoteForPowerShell(command)} ${args.map(quoteForPowerShell).join(' ')}`,
      ], {
        cwd: projectRoot,
        stdio: 'inherit',
        encoding: 'utf8',
      })
    : spawnSync(command, args, {
        cwd: projectRoot,
        stdio: 'inherit',
        encoding: 'utf8',
      });

  if (result.error) {
    throw new Error(`${label} failed: ${result.error.message}`);
  }

  if (result.status !== 0) {
    throw new Error(`${label} failed with exit code ${result.status ?? 'unknown'}`);
  }
}

function collectJavaScriptFiles(targetPath) {
  const stats = fs.statSync(targetPath);
  if (stats.isFile()) {
    return targetPath.endsWith('.js') ? [targetPath] : [];
  }

  return fs.readdirSync(targetPath, { withFileTypes: true })
    .flatMap((entry) => {
      if (entry.name === 'node_modules' || entry.name === '.playwright-cli' || entry.name === 'output') {
        return [];
      }

      return collectJavaScriptFiles(path.join(targetPath, entry.name));
    });
}

function main() {
  const readmePath = path.join(projectRoot, 'README.md');
  if (!fs.existsSync(readmePath)) {
    throw new Error('README.md is missing.');
  }

  const filesToCheck = [
    path.join(projectRoot, 'server.js'),
    ...collectJavaScriptFiles(path.join(projectRoot, 'src')),
    ...collectJavaScriptFiles(path.join(projectRoot, 'public')),
    ...collectJavaScriptFiles(path.join(projectRoot, 'scripts')),
    ...collectJavaScriptFiles(path.join(projectRoot, 'test')),
    ...collectJavaScriptFiles(path.join(projectRoot, 'test-support')),
  ];

  const uniqueFiles = [...new Set(filesToCheck)].sort();
  console.log(`Checking ${uniqueFiles.length} JavaScript files...`);
  uniqueFiles.forEach((filePath) => {
    run(nodeCommand, ['--check', filePath], `syntax check for ${path.relative(projectRoot, filePath)}`);
  });

  console.log('Running test suite...');
  run(npmCommand, ['test'], 'npm test');

  console.log('Check complete.');
}

try {
  main();
} catch (error) {
  console.error(error.message || String(error));
  process.exitCode = 1;
}
