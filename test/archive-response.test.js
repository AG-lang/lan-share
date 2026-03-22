const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('events');
const { pipeArchiveResponse } = require('../src/http/utils/pipeArchiveResponse');

function createArchive() {
  const archive = new EventEmitter();
  archive.aborted = false;
  archive.finalized = false;
  archive.pipedResponse = null;
  archive.pipe = (response) => {
    archive.pipedResponse = response;
  };
  archive.abort = () => {
    archive.aborted = true;
  };
  archive.finalize = () => {
    archive.finalized = true;
  };
  return archive;
}

function createResponse({ headersSent = false } = {}) {
  const response = new EventEmitter();
  response.headersSent = headersSent;
  response.writableEnded = false;
  response.destroyedWith = null;
  response.destroy = (error) => {
    response.destroyedWith = error;
    response.writableEnded = true;
  };
  return response;
}

test('pipeArchiveResponse forwards pre-stream archive errors to next', () => {
  const archive = createArchive();
  const response = createResponse({ headersSent: false });
  let nextError = null;

  pipeArchiveResponse(archive, response, (error) => {
    nextError = error;
  });

  const failure = new Error('archive failed');
  archive.emit('error', failure);

  assert.equal(archive.finalized, true);
  assert.equal(archive.aborted, true);
  assert.equal(nextError, failure);
  assert.equal(response.destroyedWith, null);
});

test('pipeArchiveResponse destroys the response after headers are sent', () => {
  const archive = createArchive();
  const response = createResponse({ headersSent: true });
  let nextCalls = 0;

  pipeArchiveResponse(archive, response, () => {
    nextCalls += 1;
  });

  const failure = new Error('stream broke');
  archive.emit('error', failure);

  assert.equal(archive.finalized, true);
  assert.equal(archive.aborted, true);
  assert.equal(nextCalls, 0);
  assert.equal(response.destroyedWith, failure);
});
