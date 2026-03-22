const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { CookieJar, requestJson, startLanShareServer } = require('../test-support/serverHarness');

const JSON_HEADERS = {
  'Content-Type': 'application/json',
};

function createJsonBody(value) {
  return JSON.stringify(value);
}

async function registerSession(baseUrl, jar, { deviceId, deviceName }) {
  return requestJson(baseUrl, jar, '/api/session', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({ deviceId, deviceName }),
  });
}

async function uploadTextFile(baseUrl, jar, pathname, filename, contents) {
  const form = new FormData();
  form.append('files', new Blob([contents], { type: 'text/plain' }), filename);
  const response = await fetch(`${baseUrl}${pathname}`, {
    method: 'POST',
    headers: jar.apply(),
    body: form,
  });
  jar.store(response);
  const data = JSON.parse(await response.text());
  return { response, data };
}

test('journal APIs cover create, templates, revisions, trash and archive flow', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-journal-1',
    deviceName: '我的电脑',
  });

  let result = await requestJson(server.baseUrl, ownerJar, '/api/journal/entries', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      title: '第一篇笔记',
      content: '今天写了日记模块。',
      entryDate: '2026-03-12',
      folderPath: '生活/开发',
      tags: ['开发', '复盘'],
    }),
  });
  assert.equal(result.response.status, 201);
  const entryId = result.data.entry.id;
  assert.equal(result.data.entry.folderPath, '生活/开发');

  result = await requestJson(server.baseUrl, ownerJar, `/api/journal/entries/${entryId}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({
      content: '今天写了日记模块，并补了 Markdown 预览。',
      favorite: true,
    }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.entry.favorite, true);

  result = await requestJson(server.baseUrl, ownerJar, `/api/journal/entries/${entryId}/revisions`);
  assert.equal(result.response.status, 200);
  assert.ok(result.data.revisions.length >= 2);

  const oldestRevision = result.data.revisions[result.data.revisions.length - 1];
  result = await requestJson(server.baseUrl, ownerJar, `/api/journal/entries/${entryId}/revisions/${oldestRevision.id}/restore`, {
    method: 'POST',
  });
  assert.equal(result.response.status, 200);
  assert.match(result.data.entry.content, /今天写了日记模块/);

  const attachmentResult = await uploadTextFile(
    server.baseUrl,
    ownerJar,
    `/api/journal/entries/${entryId}/attachments`,
    'note.txt',
    'journal attachment',
  );
  assert.equal(attachmentResult.response.status, 201);
  assert.equal(attachmentResult.data.entry.attachments.length, 1);

  result = await requestJson(server.baseUrl, ownerJar, '/api/journal/templates', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      name: '日总结',
      titleTemplate: '{date} 总结',
      content: '### 今天完成了什么',
    }),
  });
  assert.equal(result.response.status, 201);

  result = await requestJson(server.baseUrl, ownerJar, '/api/journal/templates');
  assert.equal(result.response.status, 200);
  assert.ok(result.data.templates.some((template) => template.name === '日总结'));

  result = await requestJson(server.baseUrl, ownerJar, '/api/journal/folders/rename', {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({
      oldPath: '生活/开发',
      newPath: '生活/开发日志',
    }),
  });
  assert.equal(result.response.status, 200);

  result = await requestJson(server.baseUrl, ownerJar, '/api/journal/entries?view=active');
  assert.equal(result.response.status, 200);
  assert.ok(result.data.entries.some((entry) => entry.folderPath === '生活/开发日志'));

  result = await requestJson(server.baseUrl, ownerJar, `/api/journal/entries/${entryId}`, {
    method: 'DELETE',
  });
  assert.equal(result.response.status, 200);
  assert.ok(result.data.entry.deletedAt);

  result = await requestJson(server.baseUrl, ownerJar, '/api/journal/entries?view=trash');
  assert.equal(result.response.status, 200);
  assert.ok(result.data.entries.some((entry) => entry.id === entryId));

  result = await requestJson(server.baseUrl, ownerJar, `/api/journal/entries/${entryId}/restore`, {
    method: 'POST',
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.entry.deletedAt, null);

  const messageResult = await requestJson(server.baseUrl, ownerJar, '/api/messages', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      sender: '桌面端',
      text: '这是一条准备归档的共享消息',
      todoStatus: 'none',
      tags: ['待归档'],
    }),
  });
  assert.equal(messageResult.response.status, 201);

  result = await requestJson(server.baseUrl, ownerJar, '/api/journal/archive-item', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      itemId: messageResult.data.item.id,
      folderPath: '归档/共享消息',
      tags: ['手动归档'],
    }),
  });
  assert.equal(result.response.status, 201);
  assert.equal(result.data.entry.folderPath, '归档/共享消息');
  assert.ok(result.data.entry.tags.includes('共享归档'));

  const mdResponse = await fetch(`${server.baseUrl}/api/journal/entries/${entryId}/export.md`, {
    headers: ownerJar.apply(),
  });
  ownerJar.store(mdResponse);
  assert.equal(mdResponse.status, 200);
  assert.match(mdResponse.headers.get('content-type') || '', /text\/markdown/);
});

test('journal attachment upload cleans up files when the target entry is missing', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-journal-cleanup',
    deviceName: '桌面端',
  });

  const attachmentDir = path.join(server.storageDir, 'journal', 'attachments');
  const result = await uploadTextFile(
    server.baseUrl,
    ownerJar,
    '/api/journal/entries/missing-entry/attachments',
    'orphan.txt',
    'temporary attachment',
  );

  assert.equal(result.response.status, 404);

  const storedFiles = fs.existsSync(attachmentDir)
    ? fs.readdirSync(attachmentDir)
    : [];
  assert.deepEqual(storedFiles, []);
});
