const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function createMockElement(tagName = 'div') {
  return {
    tagName,
    textContent: '',
    className: '',
    hidden: false,
    innerHTML: '',
    children: [],
    appendChild(child) {
      this.children.push(child);
      return child;
    },
  };
}

test('owner sidebar shows pending devices summary instead of current-device copy', () => {
  const scriptPath = path.join(__dirname, '..', 'public', 'js', 'features', 'accessStateBanner.js');
  const scriptSource = fs.readFileSync(scriptPath, 'utf8');

  const root = createMockElement('section');
  const badge = createMockElement('span');
  const title = createMockElement('h2');
  const message = createMockElement('p');
  const hint = createMockElement('p');
  const illustration = createMockElement('div');
  const refreshButton = createMockElement('button');
  const list = createMockElement('div');

  const document = {
    createElement(tagName) {
      return createMockElement(tagName);
    },
  };

  const window = {
    document,
    Intl,
    LanShareButtonIcons: {
      setButtonLabel(button, text) {
        button.textContent = text;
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

  const banner = window.createLanShareAccessStateBanner({
    root,
    badge,
    title,
    message,
    hint,
    illustration,
    refreshButton,
    list,
  });

  banner.renderOwnerSummary({
    devices: [
      {
        id: 'guest-1',
        name: '会议室平板',
        status: 'pending',
        lastSeenAt: '2026-03-12T13:10:00.000Z',
        lastIp: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/134.0.0.0 Safari/537.36',
      },
      {
        id: 'owner-1',
        name: '办公室电脑',
        status: 'approved',
        lastSeenAt: '2026-03-12T13:08:00.000Z',
        lastIp: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/134.0.0.0 Safari/537.36',
      },
    ],
  });

  assert.equal(root.hidden, false);
  assert.match(badge.textContent, /待审批/);
  assert.match(title.textContent, /1 台设备待审批/);
  assert.match(message.textContent, /最近登记但尚未批准/);
  assert.equal(refreshButton.textContent, '前往审批');
  assert.equal(list.hidden, false);
  assert.equal(list.children.length, 1);
  assert.match(list.children[0].children[0].children[0].textContent, /会议室平板/);
});
