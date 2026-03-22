const test = require('node:test');
const assert = require('node:assert/strict');
const { requestJson, startLanShareServer } = require('../test-support/serverHarness');

test('config route exposes build info for cache diagnostics', async (t) => {
  const server = await startLanShareServer();
  t.after(async () => {
    await server.stop();
  });

  const result = await requestJson(server.baseUrl, null, '/api/config');

  assert.equal(result.response.status, 200);
  assert.equal(typeof result.data.buildInfo?.appVersion, 'string');
  assert.match(result.data.buildInfo.appVersion, /^\d+\.\d+\.\d+/);
  assert.equal(typeof result.data.buildInfo?.assetVersion, 'string');
  assert.match(result.data.buildInfo.assetVersion, /^public-/);
  assert.ok(Number.isFinite(Date.parse(result.data.buildInfo?.builtAt)));
});
