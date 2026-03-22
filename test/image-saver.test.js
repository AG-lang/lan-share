const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadImageSaver(fetchFactory) {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'features', 'imageSaver.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');
  const actions = [];

  const window = {
    navigator: {
      userAgent: 'Mozilla/5.0',
      maxTouchPoints: 0,
    },
    document: {
      body: {
        appendChild() {},
      },
      createElement() {
        return {
          style: {},
          click() {
            actions.push('clicked');
          },
          remove() {},
        };
      },
    },
    URL: {
      createObjectURL() {
        actions.push('object-url');
        return 'blob:test';
      },
      revokeObjectURL() {},
    },
    setTimeout(fn) {
      fn();
    },
    fetch: fetchFactory(actions),
  };

  const context = vm.createContext({
    window,
    fetch: window.fetch,
    File: class File {
      constructor(parts, name, options = {}) {
        this.parts = parts;
        this.name = name;
        this.type = options.type || '';
      }
    },
    console,
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });

  return {
    saver: window.createLanShareImageSaver(),
    actions,
  };
}

test('image saver throws instead of downloading non-ok responses', async () => {
  const { saver, actions } = loadImageSaver((recordedActions) => async () => ({
    ok: false,
    status: 403,
    async blob() {
      recordedActions.push('blob-read');
      return { type: 'application/json' };
    },
  }));

  await assert.rejects(() => saver.saveImage('/forbidden', 'blocked.png'), /保存图片失败/);
  assert.deepEqual(actions, []);
});
