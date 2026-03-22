const express = require('express');

function respondResultPage(response, status, title, detail, success) {
  response.status(status).type('html').send(resultPage(title, detail, success));
}

function createBookmarkletRoutes(itemsService, devicesService, realtimeHub) {
  const router = express.Router();

  router.get('/bookmarklet/send', (_request, response) => {
    respondResultPage(
      response,
      405,
      '请更新书签工具',
      '当前书签工具已升级，请回到 LAN Share 页面重新拖拽最新的书签工具按钮。',
      false,
    );
  });

  router.post('/bookmarklet/send', (request, response, next) => {
    const deviceId = String(request.body.deviceId || '').trim();
    const token = String(request.body.token || '').trim();
    const device = devicesService.getBookmarkletDevice(deviceId, token);

    if (!device) {
      respondResultPage(
        response,
        403,
        '书签凭证无效',
        '请回到 LAN Share 页面重新生成书签工具，然后再试一次。',
        false,
      );
      return;
    }

    const text = String(request.body.text || '').slice(0, 100000);
    const sender = String(request.body.sender || '书签工具').slice(0, 30);

    if (!text.trim()) {
      respondResultPage(response, 400, '没有收到内容', '书签工具没有捕获到任何文字。', false);
      return;
    }

    try {
      itemsService.createMessage({
        sender,
        text,
        todoStatus: 'none',
        tags: ['书签'],
      });
      realtimeHub.broadcast('items:changed', { reason: 'bookmarklet' });
      respondResultPage(
        response,
        200,
        '已发送',
        text.length > 100 ? `${text.slice(0, 100)}…` : text,
        true,
      );
    } catch (error) {
      next(error);
    }
  });

  return router;
}

function resultPage(title, detail, success) {
  const color = success ? '#16a34a' : '#dc2626';
  const icon = success ? '&#10003;' : '&#10007;';
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} - 局域网传图传字</title>
<style>*{margin:0;box-sizing:border-box}body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;color:#334155;padding:20px}
.card{background:#fff;border-radius:16px;box-shadow:0 2px 12px rgba(0,0,0,.08);padding:32px;max-width:420px;width:100%;text-align:center}
.icon{font-size:48px;color:${color};margin-bottom:12px}h1{font-size:20px;margin-bottom:8px}
.detail{font-size:14px;color:#64748b;word-break:break-all;margin-bottom:20px;line-height:1.6}
button{padding:10px 24px;border:none;border-radius:10px;background:${color};color:#fff;font-size:15px;font-weight:600;cursor:pointer}</style></head>
<body><div class="card"><div class="icon">${icon}</div><h1>${escapeHtml(title)}</h1><p class="detail">${escapeHtml(detail)}</p>
<button onclick="window.close()">关闭此页</button></div></body></html>`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = { createBookmarkletRoutes };
