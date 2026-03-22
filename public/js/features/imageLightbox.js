(function attachLanShareImageLightbox(global) {
  function createLanShareImageLightbox() {
    let dialog = null;
    let image = null;
    let caption = null;

    function ensureDialog() {
      if (dialog) {
        return;
      }

      dialog = global.document.createElement('dialog');
      dialog.className = 'image-lightbox';
      dialog.innerHTML = `
        <form method="dialog" class="image-lightbox-shell">
          <button class="image-lightbox-close" type="submit" aria-label="关闭预览">×</button>
          <img class="image-lightbox-image" alt="" />
          <p class="image-lightbox-caption hint"></p>
        </form>
      `;

      global.document.body.appendChild(dialog);
      image = dialog.querySelector('.image-lightbox-image');
      caption = dialog.querySelector('.image-lightbox-caption');

      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) {
          dialog.close();
        }
      });
    }

    function open({ src, alt = '' }) {
      ensureDialog();
      image.src = src;
      image.alt = alt;
      caption.textContent = alt;

      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
        return;
      }

      dialog.setAttribute('open', 'open');
    }

    return {
      open,
    };
  }

  global.createLanShareImageLightbox = createLanShareImageLightbox;
}(window));
