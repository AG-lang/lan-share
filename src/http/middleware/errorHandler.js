const multer = require('multer');

function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  if (error instanceof multer.MulterError) {
    return response.status(400).json({ error: `上传失败：${error.message}` });
  }

  if (error?.status) {
    return response.status(error.status).json({ error: error.message });
  }

  return response.status(500).json({ error: '服务器内部错误。' });
}

module.exports = {
  errorHandler,
};
