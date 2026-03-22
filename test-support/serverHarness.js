const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { spawn, spawnSync } = require('child_process');

async function getFreePort() {
  return await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(address.port));
    });
    server.on('error', reject);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer(baseUrl, child) {
  const startedAt = Date.now();
  let lastError = null;

  while ((Date.now() - startedAt) < 15000) {
    if (child.exitCode !== null) {
      throw new Error(`server exited early with code ${child.exitCode}`);
    }

    try {
      const response = await fetch(baseUrl);
      if (response.ok) {
        return;
      }

      lastError = new Error(`unexpected status ${response.status}`);
    } catch (error) {
      lastError = error;
    }

    await sleep(200);
  }

  throw lastError || new Error('server did not start in time');
}

async function startLanShareServer() {
  const port = await getFreePort();
  const storageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lan-share-test-'));
  const autoBackupsDir = `${storageDir}-auto-backups`;
  const restorePointsDir = `${storageDir}-restore-points`;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      PORT: String(port),
      STORAGE_DIR: storageDir,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const logs = [];

  child.stdout.on('data', (chunk) => {
    logs.push(chunk.toString());
  });

  child.stderr.on('data', (chunk) => {
    logs.push(chunk.toString());
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForServer(baseUrl, child);

  async function stop() {
    if (child.exitCode === null) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
      } else {
        child.kill('SIGTERM');
      }

      const waitStartedAt = Date.now();
      while (child.exitCode === null && (Date.now() - waitStartedAt) < 5000) {
        await sleep(100);
      }
    }

    for (const targetPath of [storageDir, autoBackupsDir, restorePointsDir]) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          fs.rmSync(targetPath, { recursive: true, force: true });
          break;
        } catch (error) {
          if (error?.code !== 'EBUSY' || attempt === 4) {
            throw error;
          }

          await sleep(120);
        }
      }
    }
  }

  return {
    baseUrl,
    child,
    port,
    storageDir,
    autoBackupsDir,
    restorePointsDir,
    getLogs() {
      return logs.join('');
    },
    stop,
  };
}

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  apply(headers = {}) {
    const nextHeaders = { ...headers };
    if (this.cookies.size > 0) {
      nextHeaders.cookie = [...this.cookies.entries()]
        .map(([name, value]) => `${name}=${value}`)
        .join('; ');
    }

    return nextHeaders;
  }

  store(response) {
    const setCookies = typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [];

    setCookies.forEach((cookieLine) => {
      const [cookiePair] = String(cookieLine).split(';');
      const separatorIndex = cookiePair.indexOf('=');
      if (separatorIndex === -1) {
        return;
      }

      const name = cookiePair.slice(0, separatorIndex).trim();
      const value = cookiePair.slice(separatorIndex + 1).trim();
      if (name) {
        this.cookies.set(name, value);
      }
    });
  }
}

async function requestJson(baseUrl, jar, pathname, {
  method = 'GET',
  headers = {},
  body,
} = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: jar ? jar.apply(headers) : headers,
    body,
  });

  if (jar) {
    jar.store(response);
  }

  const text = await response.text();
  let data = {};
  if (text) {
    data = JSON.parse(text);
  }

  return {
    response,
    data,
  };
}

module.exports = {
  CookieJar,
  requestJson,
  startLanShareServer,
};
