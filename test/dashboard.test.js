const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createMockElement() {
  return {
    textContent: '',
    disabled: false,
    hidden: false,
    title: '',
    src: '',
    listeners: new Map(),
    addEventListener(type, handler) {
      this.listeners.set(type, handler);
    },
  };
}

test('dashboard renders visible build badge from config payload', () => {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'features', 'dashboard.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');

  const elements = new Map([
    ['#statsActiveCount', createMockElement()],
    ['#statsTrashCount', createMockElement()],
    ['#statsPinnedCount', createMockElement()],
    ['#statsFavoriteCount', createMockElement()],
    ['#statsApprovedDevices', createMockElement()],
    ['#statsStorageBytes', createMockElement()],
    ['#statsFootnote', createMockElement()],
    ['#primaryShareUrl', createMockElement()],
    ['#copyShareUrlBtn', createMockElement()],
    ['#shareQrImage', createMockElement()],
    ['#shareQrPlaceholder', createMockElement()],
    ['#appBuildBadge', createMockElement()],
  ]);

  const document = {
    querySelector(selector) {
      return elements.get(selector) || null;
    },
  };

  const window = {
    document,
    Intl,
    navigator: {
      clipboard: {
        writeText() {
          return Promise.resolve();
        },
      },
    },
    setTimeout,
    LanShareButtonIcons: {
      decorateButton() {},
      setButtonLabel(button, label) {
        button.textContent = label;
      },
    },
  };

  const context = vm.createContext({
    window,
    document,
    console,
    Intl,
    Date,
  });

  vm.runInContext(scriptSource, context, { filename: scriptPath });

  const dashboard = window.createLanShareDashboard({
    formatBytes(value) {
      return `${value} B`;
    },
    onError() {},
  });

  dashboard.renderConfig({
    primaryUrl: 'http://127.0.0.1:3000',
    urls: ['http://127.0.0.1:3000'],
    qrCodeDataUrl: null,
    buildInfo: {
      appVersion: '1.0.0',
      assetVersion: 'public-20260312130500',
      builtAt: '2026-03-12T13:05:00.000Z',
    },
  });

  const badge = elements.get('#appBuildBadge');
  assert.equal(badge.hidden, false);
  assert.match(badge.textContent, /1\.0\.0/);
  assert.match(badge.title, /public-20260312130500/);
  assert.equal(window.__lanShareBuildInfo.assetVersion, 'public-20260312130500');
});
