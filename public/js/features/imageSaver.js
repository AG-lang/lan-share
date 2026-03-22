(function attachLanShareImageSaver(global) {
  function createLanShareImageSaver() {
    function ensureResponseOk(response) {
      if (!response?.ok) {
        throw new Error(`保存图片失败（${response?.status || 'unknown'}）`);
      }
    }

    function isMobileDevice() {
      return /Android|iPhone|iPad|iPod/i.test(global.navigator.userAgent)
        || (global.navigator.maxTouchPoints > 1);
    }

    function canShareFiles() {
      return !!(global.navigator.share && global.navigator.canShare);
    }

    async function shareImage(url, filename) {
      const response = await fetch(url);
      ensureResponseOk(response);
      const blob = await response.blob();
      const file = new File([blob], filename, { type: blob.type });
      if (global.navigator.canShare?.({ files: [file] })) {
        await global.navigator.share({ files: [file], title: filename });
        return true;
      }
      return false;
    }

    async function downloadImage(url, filename) {
      const response = await fetch(url);
      ensureResponseOk(response);
      const blob = await response.blob();
      const objectUrl = global.URL.createObjectURL(blob);
      const link = global.document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      link.style.display = 'none';
      global.document.body.appendChild(link);
      link.click();
      global.setTimeout(() => {
        link.remove();
        global.URL.revokeObjectURL(objectUrl);
      }, 200);
    }

    async function saveImage(url, filename) {
      if (isMobileDevice() && canShareFiles()) {
        const shared = await shareImage(url, filename);
        if (shared) {
          return 'shared';
        }
      }
      await downloadImage(url, filename);
      return 'downloaded';
    }

    return { saveImage, isMobileDevice, canShareFiles };
  }

  global.createLanShareImageSaver = createLanShareImageSaver;
}(window));
