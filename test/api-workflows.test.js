const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { CookieJar, requestJson, startLanShareServer } = require('../test-support/serverHarness');

const JSON_HEADERS = {
  'Content-Type': 'application/json',
};

function createJsonBody(value) {
  return JSON.stringify(value);
}

async function registerSession(baseUrl, jar, { deviceId, deviceName }) {
  return await requestJson(baseUrl, jar, '/api/session', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({ deviceId, deviceName }),
  });
}

async function uploadTextFile(baseUrl, jar, {
  pathname = '/api/upload',
  sender,
  note,
  filename,
  contents,
  relativePath,
  token,
  fields = {},
}) {
  const form = new FormData();
  if (sender !== undefined) {
    form.append('sender', sender);
  }
  if (note !== undefined) {
    form.append('note', note);
  }
  if (token !== undefined) {
    form.append('token', token);
  }
  form.append('files', new Blob([contents], { type: 'text/plain' }), filename);
  if (relativePath !== undefined) {
    form.append('relativePath', relativePath);
  }
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined) {
      form.append(key, value);
    }
  });

  const response = await fetch(`${baseUrl}${pathname}`, {
    method: 'POST',
    headers: jar ? jar.apply() : {},
    body: form,
  });
  jar?.store(response);

  const data = JSON.parse(await response.text());
  return { response, data };
}


test('session, devices and recovery APIs cover owner approval flow', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  const guestJar = new CookieJar();

  let result = await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-1',
    deviceName: '办公室电脑',
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.allowed, true);
  assert.equal(result.data.device.isOwner, true);

  result = await registerSession(server.baseUrl, guestJar, {
    deviceId: 'guest-1',
    deviceName: '访客手机',
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.allowed, false);
  assert.equal(result.data.device.status, 'pending');

  result = await requestJson(server.baseUrl, guestJar, '/api/items?view=active');
  assert.equal(result.response.status, 403);
  assert.match(result.data.error, /等待主设备批准/);

  result = await requestJson(server.baseUrl, ownerJar, '/api/devices');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.devices.length, 2);
  assert.equal(result.data.devices.find((device) => device.id === 'guest-1')?.status, 'pending');

  result = await requestJson(server.baseUrl, ownerJar, '/api/devices/guest-1', {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({ status: 'approved' }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.device.status, 'approved');

  result = await requestJson(server.baseUrl, guestJar, '/api/items?view=active');
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.items, []);

  const ownerTools = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools');
  assert.equal(ownerTools.response.status, 200);
  assert.match(ownerTools.data.recoveryCode, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  result = await requestJson(server.baseUrl, guestJar, '/api/owner/recover', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({ recoveryCode: ownerTools.data.recoveryCode }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.allowed, true);
  assert.equal(result.data.device.isOwner, true);

  result = await requestJson(server.baseUrl, guestJar, '/api/devices');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.devices.find((device) => device.id === 'guest-1')?.isOwner, true);

  result = await requestJson(server.baseUrl, guestJar, '/api/access-logs');
  assert.equal(result.response.status, 200);
  assert.ok(result.data.logs.some((log) => log.event === 'owner-recovered'));
});

test('items APIs cover uploads, duplicate checks, batch updates and ZIP download', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-1',
    deviceName: '办公室电脑',
  });

  let result = await requestJson(server.baseUrl, ownerJar, '/api/messages', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      sender: '桌面端',
      text: '第一条消息',
      todoStatus: 'todo',
      tags: ['阶段一'],
    }),
  });
  assert.equal(result.response.status, 201);
  const messageId = result.data.item.id;

  const uploadResult = await uploadTextFile(server.baseUrl, ownerJar, {
    sender: '桌面端',
    note: '附件说明',
    filename: 'notes.txt',
    contents: 'hello phase one',
  });
  assert.equal(uploadResult.response.status, 201);
  assert.equal(uploadResult.data.items.length, 1);
  const uploadedItem = uploadResult.data.items[0];

  const sha256 = crypto.createHash('sha256').update('hello phase one').digest('hex');
  result = await requestJson(server.baseUrl, ownerJar, '/api/upload/check-duplicates', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      files: [
        {
          name: 'notes.txt',
          size: 'hello phase one'.length,
          sha256,
        },
      ],
    }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.duplicates.length, 1);
  assert.equal(result.data.duplicates[0].duplicateCount, 1);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items/bulk', {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({
      ids: [messageId, uploadedItem.id],
      todoStatus: 'doing',
      tags: ['已校验', '批量'],
      tagsMode: 'replace',
      favorite: true,
    }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 2);
  assert.ok(result.data.items.every((item) => item.todoStatus === 'doing'));
  assert.ok(result.data.items.every((item) => item.favorite === true));

  const zipResponse = await fetch(`${server.baseUrl}/api/downloads/zip`, {
    method: 'POST',
    headers: ownerJar.apply(JSON_HEADERS),
    body: createJsonBody({
      ids: [uploadedItem.id],
    }),
  });
  ownerJar.store(zipResponse);
  const zipBuffer = Buffer.from(await zipResponse.arrayBuffer());
  assert.equal(zipResponse.status, 200);
  assert.equal(zipResponse.headers.get('x-lan-share-file-count'), '1');
  const zip = new AdmZip(zipBuffer);
  assert.ok(zip.getEntries().some((entry) => entry.entryName === 'notes.txt'));

  result = await requestJson(server.baseUrl, ownerJar, '/api/items/bulk', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      ids: [messageId, uploadedItem.id],
      action: 'trash',
    }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 2);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=trash');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 2);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items/bulk', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      ids: [messageId, uploadedItem.id],
      action: 'restore',
    }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 2);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items/bulk', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      ids: [messageId],
      action: 'trash',
    }),
  });
  assert.equal(result.response.status, 200);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items/trash', {
    method: 'DELETE',
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items/trash', {
    method: 'DELETE',
  });
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.items, []);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].id, uploadedItem.id);
});

test('items listing supports server-side pagination and filters', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-1',
    deviceName: '办公室电脑',
  });

  const createdMessageIds = [];

  let result = await requestJson(server.baseUrl, ownerJar, '/api/messages', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      sender: 'Alice',
      text: 'Alpha launch plan',
      todoStatus: 'todo',
      tags: ['alpha', 'planning'],
    }),
  });
  assert.equal(result.response.status, 201);
  createdMessageIds.push(result.data.item.id);

  result = await requestJson(server.baseUrl, ownerJar, '/api/messages', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      sender: 'Bob',
      text: 'Budget ready',
      tags: ['finance'],
    }),
  });
  assert.equal(result.response.status, 201);
  createdMessageIds.push(result.data.item.id);

  result = await requestJson(server.baseUrl, ownerJar, `/api/items/${encodeURIComponent(createdMessageIds[1])}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({
      favorite: true,
      pinned: true,
    }),
  });
  assert.equal(result.response.status, 200);

  result = await requestJson(server.baseUrl, ownerJar, '/api/messages', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      sender: 'Alice',
      text: 'Gamma review notes',
      tags: ['alpha'],
    }),
  });
  assert.equal(result.response.status, 201);
  createdMessageIds.push(result.data.item.id);

  const uploadResult = await uploadTextFile(server.baseUrl, ownerJar, {
    sender: 'Carol',
    note: 'Roadmap draft',
    filename: 'roadmap.txt',
    contents: 'roadmap file body',
  });
  assert.equal(uploadResult.response.status, 201);
  const uploadedItem = uploadResult.data.items[0];

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&page=1&pageSize=2');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 2);
  assert.equal(result.data.pagination.totalItems, 4);
  assert.equal(result.data.pagination.totalPages, 2);
  assert.deepEqual(result.data.filters.availableSenders, ['Alice', 'Bob', 'Carol']);
  const pageOneIds = result.data.items.map((item) => item.id);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&page=2&pageSize=2');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 2);
  assert.equal(result.data.pagination.page, 2);
  assert.equal(new Set([...pageOneIds, ...result.data.items.map((item) => item.id)]).size, 4);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&sender=Alice');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 2);
  assert.ok(result.data.items.every((item) => item.sender === 'Alice'));

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&type=file');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].id, uploadedItem.id);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&type=text');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].id, uploadedItem.id);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&search=roadmap');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].id, uploadedItem.id);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&tag=alpha');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 2);
  assert.ok(result.data.items.every((item) => item.tags.includes('alpha')));

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&todoStatus=todo');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].id, createdMessageIds[0]);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&favoriteOnly=true');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].id, createdMessageIds[1]);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&page=99&pageSize=2');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.pagination.page, 2);
});

test('folder uploads preserve relative paths and ZIP structure', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-1',
    deviceName: '办公室电脑',
  });

  const uploadResult = await uploadTextFile(server.baseUrl, ownerJar, {
    sender: '桌面端',
    note: '文件夹里的说明',
    filename: 'notes.txt',
    relativePath: 'reports/2026/notes.txt',
    contents: 'folder upload body',
  });
  assert.equal(uploadResult.response.status, 201);
  assert.equal(uploadResult.data.items.length, 1);
  assert.equal(uploadResult.data.items[0].file.relativePath, 'reports/2026/notes.txt');

  const zipResponse = await fetch(`${server.baseUrl}/api/downloads/zip`, {
    method: 'POST',
    headers: ownerJar.apply(JSON_HEADERS),
    body: createJsonBody({
      ids: [uploadResult.data.items[0].id],
    }),
  });
  ownerJar.store(zipResponse);
  assert.equal(zipResponse.status, 200);
  const zip = new AdmZip(Buffer.from(await zipResponse.arrayBuffer()));
  assert.ok(zip.getEntries().some((entry) => entry.entryName === 'reports/2026/notes.txt'));
});

test('failed uploads do not leave orphaned files on disk', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-upload-cleanup',
    deviceName: '桌面端',
  });

  const failedUpload = await uploadTextFile(server.baseUrl, ownerJar, {
    sender: '桌面端',
    note: 'invalid status upload',
    filename: 'orphan.txt',
    contents: 'orphan payload',
    fields: {
      todoStatus: 'invalid-status',
    },
  });
  assert.equal(failedUpload.response.status, 400);
  assert.equal(failedUpload.data.error, '待办状态不合法。');

  const uploadsDir = path.join(server.storageDir, 'uploads');
  const storedFiles = fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir) : [];
  assert.deepEqual(storedFiles, []);
});

test('guest drop box requires owner enablement and accepts visitor submissions', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-1',
    deviceName: '办公室电脑',
  });

  let result = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.guestDrop.enabled, false);
  const originalToken = result.data.guestDrop.token;
  assert.match(originalToken, /^[a-f0-9]{24}$/);

  let guestUpload = await uploadTextFile(server.baseUrl, null, {
    pathname: '/api/guest-drop/submit',
    token: originalToken,
    sender: '访客A',
    note: '访客投递',
    filename: 'visitor.txt',
    contents: 'guest payload',
  });
  assert.equal(guestUpload.response.status, 403);
  assert.deepEqual(fs.existsSync(path.join(server.storageDir, 'uploads')) ? fs.readdirSync(path.join(server.storageDir, 'uploads')) : [], []);

  result = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools/guest-drop', {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({ enabled: true }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.guestDrop.enabled, true);

  result = await requestJson(server.baseUrl, ownerJar, `/api/owner-tools`);
  const enabledToken = result.data.guestDrop.token;

  const guestConfig = await fetch(`${server.baseUrl}/api/guest-drop?token=${encodeURIComponent(enabledToken)}`);
  assert.equal(guestConfig.status, 200);

  guestUpload = await uploadTextFile(server.baseUrl, null, {
    pathname: '/api/guest-drop/submit',
    token: enabledToken,
    sender: '访客A',
    note: '访客投递',
    filename: 'visitor.txt',
    relativePath: 'shared/visitor.txt',
    contents: 'guest payload',
  });
  assert.equal(guestUpload.response.status, 201);
  assert.equal(guestUpload.data.mode, 'files');
  assert.equal(guestUpload.data.items[0].sender, '访客A');
  assert.equal(guestUpload.data.items[0].file.relativePath, 'shared/visitor.txt');
  assert.ok(guestUpload.data.items[0].tags.includes('访客投递'));

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active&search=访客A');
  assert.equal(result.response.status, 200);
  assert.ok(result.data.items.some((item) => item.tags.includes('访客投递')));

  result = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools/guest-drop/rotate', {
    method: 'POST',
  });
  assert.equal(result.response.status, 200);
  const rotatedToken = result.data.guestDrop.token;
  assert.notEqual(rotatedToken, enabledToken);

  const staleConfig = await fetch(`${server.baseUrl}/api/guest-drop?token=${encodeURIComponent(enabledToken)}`);
  assert.equal(staleConfig.status, 403);
});

test('owner tools expose auto backup settings and can run scheduled backups on demand', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-1',
    deviceName: '办公室电脑',
  });

  let result = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.autoBackup.enabled, true);
  assert.equal(result.data.autoBackup.intervalDays, 7);
  assert.match(result.data.autoBackup.directory, /auto-backups$/);
  assert.ok(result.data.autoBackup.nextBackupAt);
  assert.equal(result.data.autoBackup.lastSuccessfulBackupAt, null);

  result = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools/auto-backup', {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: createJsonBody({
      enabled: true,
      intervalDays: 3,
    }),
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.autoBackup.intervalDays, 3);
  assert.equal(result.data.autoBackup.enabled, true);

  result = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools/auto-backup/run', {
    method: 'POST',
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.data.skipped, false);
  assert.ok(result.data.backupFile.outputPath);
  assert.ok(fs.existsSync(result.data.backupFile.outputPath));
  assert.match(result.data.backupFile.outputPath, /auto-backups/);
  assert.ok(result.data.autoBackup.lastSuccessfulBackupAt);
  assert.equal(result.data.autoBackup.lastError, null);

  const listedBackups = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools/auto-backup/files');
  assert.equal(listedBackups.response.status, 200);
  assert.equal(listedBackups.data.files.length, 1);
  assert.equal(listedBackups.data.files[0].name, path.basename(result.data.backupFile.outputPath));

  const downloadResponse = await fetch(`${server.baseUrl}/api/owner-tools/auto-backup/files/${encodeURIComponent(listedBackups.data.files[0].name)}/download`, {
    headers: ownerJar.apply(),
  });
  ownerJar.store(downloadResponse);
  assert.equal(downloadResponse.status, 200);
  assert.match(downloadResponse.headers.get('content-disposition') || '', /lan-share-auto-backup-/);
  assert.ok((await downloadResponse.arrayBuffer()).byteLength > 0);

  result = await requestJson(server.baseUrl, ownerJar, '/api/owner-tools');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.autoBackup.intervalDays, 3);
  assert.ok(result.data.autoBackup.lastSuccessfulBackupAt);
  assert.ok(result.data.autoBackup.nextBackupAt);
});

test('backup export and import restore previous data while keeping current device owner', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-1',
    deviceName: '办公室电脑',
  });

  let result = await requestJson(server.baseUrl, ownerJar, '/api/messages', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      sender: '桌面端',
      text: '备份前的消息',
    }),
  });
  assert.equal(result.response.status, 201);

  const exportResponse = await fetch(`${server.baseUrl}/api/owner-tools/export-backup`, {
    headers: ownerJar.apply(),
  });
  ownerJar.store(exportResponse);
  const backupBlob = new Blob([await exportResponse.arrayBuffer()], { type: 'application/zip' });
  assert.equal(exportResponse.status, 200);
  assert.match(exportResponse.headers.get('content-disposition') || '', /lan-share-backup-/);

  result = await requestJson(server.baseUrl, ownerJar, '/api/messages', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      sender: '桌面端',
      text: '备份后的消息',
    }),
  });
  assert.equal(result.response.status, 201);

  const importForm = new FormData();
  importForm.append('keepCurrentDeviceOwner', 'true');
  importForm.append('backup', backupBlob, 'backup.zip');

  const importResponse = await fetch(`${server.baseUrl}/api/owner-tools/import-backup`, {
    method: 'POST',
    headers: ownerJar.apply(),
    body: importForm,
  });
  ownerJar.store(importResponse);
  const importData = JSON.parse(await importResponse.text());

  assert.equal(importResponse.status, 200);
  assert.equal(importData.keepCurrentDeviceOwner, true);
  assert.equal(importData.session.allowed, true);
  assert.equal(importData.session.device.isOwner, true);

  result = await requestJson(server.baseUrl, ownerJar, '/api/items?view=active');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].text, '备份前的消息');

  result = await requestJson(server.baseUrl, ownerJar, '/api/devices');
  assert.equal(result.response.status, 200);
  assert.equal(result.data.devices.find((device) => device.id === 'owner-1')?.isOwner, true);
});

test('backup import restores journal entries and journal attachments', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const ownerJar = new CookieJar();
  await registerSession(server.baseUrl, ownerJar, {
    deviceId: 'owner-backup-journal',
    deviceName: '桌面端',
  });

  let result = await requestJson(server.baseUrl, ownerJar, '/api/journal/entries', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      title: 'before-backup',
      content: 'before backup content',
      entryDate: '2026-03-13',
    }),
  });
  assert.equal(result.response.status, 201);
  const beforeBackupEntryId = result.data.entry.id;

  let attachmentUpload = await fetch(`${server.baseUrl}/api/journal/entries/${encodeURIComponent(beforeBackupEntryId)}/attachments`, {
    method: 'POST',
    headers: ownerJar.apply(),
    body: (() => {
      const form = new FormData();
      form.append('files', new Blob(['before backup attachment'], { type: 'text/plain' }), 'before.txt');
      return form;
    })(),
  });
  ownerJar.store(attachmentUpload);
  let attachmentData = JSON.parse(await attachmentUpload.text());
  assert.equal(attachmentUpload.status, 201);
  assert.equal(attachmentData.entry.attachments.length, 1);

  const exportResponse = await fetch(`${server.baseUrl}/api/owner-tools/export-backup`, {
    headers: ownerJar.apply(),
  });
  ownerJar.store(exportResponse);
  const backupBlob = new Blob([await exportResponse.arrayBuffer()], { type: 'application/zip' });
  assert.equal(exportResponse.status, 200);

  result = await requestJson(server.baseUrl, ownerJar, '/api/journal/entries', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: createJsonBody({
      title: 'after-backup',
      content: 'after backup content',
      entryDate: '2026-03-13',
    }),
  });
  assert.equal(result.response.status, 201);

  const importForm = new FormData();
  importForm.append('keepCurrentDeviceOwner', 'true');
  importForm.append('backup', backupBlob, 'backup.zip');

  const importResponse = await fetch(`${server.baseUrl}/api/owner-tools/import-backup`, {
    method: 'POST',
    headers: ownerJar.apply(),
    body: importForm,
  });
  ownerJar.store(importResponse);
  assert.equal(importResponse.status, 200);

  result = await requestJson(server.baseUrl, ownerJar, '/api/journal/entries?view=active');
  assert.equal(result.response.status, 200);
  assert.deepEqual(result.data.entries.map((entry) => entry.title), ['before-backup']);

  result = await requestJson(server.baseUrl, ownerJar, `/api/journal/entries/${encodeURIComponent(beforeBackupEntryId)}`);
  assert.equal(result.response.status, 200);
  assert.equal(result.data.entry.attachments.length, 1);

  const restoredAttachment = await fetch(`${server.baseUrl}${result.data.entry.attachments[0].url}`, {
    headers: ownerJar.apply(),
  });
  ownerJar.store(restoredAttachment);
  assert.equal(restoredAttachment.status, 200);
  assert.equal(await restoredAttachment.text(), 'before backup attachment');
});
