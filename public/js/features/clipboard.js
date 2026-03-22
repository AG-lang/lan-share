(function attachLanShareClipboard(global) {
  async function writeText(text) {
    const value = String(text || '');

    if (global.navigator?.clipboard?.writeText) {
      await global.navigator.clipboard.writeText(value);
      return;
    }

    const textarea = global.document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', 'readonly');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    global.document.body.appendChild(textarea);
    textarea.select();

    try {
      const success = global.document.execCommand('copy');
      if (!success) {
        throw new Error('复制失败。');
      }
    } finally {
      textarea.remove();
    }
  }

  global.LanShareClipboard = {
    writeText,
  };
}(window));
