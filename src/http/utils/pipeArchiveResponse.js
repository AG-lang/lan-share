function pipeArchiveResponse(archive, response, next) {
  let finished = false;

  const handleError = (error) => {
    if (finished) {
      return;
    }

    finished = true;

    if (typeof archive.abort === 'function') {
      try {
        archive.abort();
      } catch (_error) {
        //
      }
    }

    if (!response.headersSent && !response.writableEnded) {
      next(error);
      return;
    }

    response.destroy(error);
  };

  archive.once('error', handleError);
  response.once('close', () => {
    if (!response.writableEnded && typeof archive.abort === 'function') {
      try {
        archive.abort();
      } catch (_error) {
        //
      }
    }
  });

  archive.pipe(response);

  try {
    archive.finalize();
  } catch (error) {
    handleError(error);
  }
}

module.exports = {
  pipeArchiveResponse,
};
