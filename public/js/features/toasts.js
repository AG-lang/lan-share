(function attachLanShareToasts(global) {
  function createLanShareToasts() {
    let viewport = null;

    function ensureViewport() {
      if (viewport) {
        return viewport;
      }

      viewport = global.document.createElement('div');
      viewport.className = 'toast-viewport';
      viewport.setAttribute('aria-live', 'polite');
      viewport.setAttribute('aria-atomic', 'false');
      global.document.body.appendChild(viewport);
      return viewport;
    }

    function show({
      tone = 'info',
      title = '',
      message = '',
      iconName = tone,
      duration = 2600,
    } = {}) {
      const root = global.document.createElement('section');
      root.className = `toast-card tone-${tone}`;

      const icon = global.document.createElement('div');
      icon.className = 'toast-icon';
      if (global.LanShareUiIcons?.renderIcon) {
        global.LanShareUiIcons.renderIcon(icon, iconName || tone);
      }
      root.appendChild(icon);

      const copy = global.document.createElement('div');
      copy.className = 'toast-copy';

      if (title) {
        const titleEl = global.document.createElement('strong');
        titleEl.className = 'toast-title';
        titleEl.textContent = title;
        copy.appendChild(titleEl);
      }

      if (message) {
        const messageEl = global.document.createElement('p');
        messageEl.className = 'toast-message';
        messageEl.textContent = message;
        copy.appendChild(messageEl);
      }

      root.appendChild(copy);
      ensureViewport().appendChild(root);

      const remove = () => {
        root.classList.add('is-exit');
        global.setTimeout(() => root.remove(), 180);
      };

      global.setTimeout(remove, duration);
      root.addEventListener('click', remove);
    }

    return {
      show,
      success(message, options = {}) {
        show({
          tone: 'success',
          title: options.title || '操作成功',
          message,
          iconName: options.iconName || 'success',
          duration: options.duration || 2200,
        });
      },
      info(message, options = {}) {
        show({
          tone: 'info',
          title: options.title || '提示',
          message,
          iconName: options.iconName || 'info',
          duration: options.duration || 2400,
        });
      },
      warning(message, options = {}) {
        show({
          tone: 'warning',
          title: options.title || '注意',
          message,
          iconName: options.iconName || 'warning',
          duration: options.duration || 2800,
        });
      },
      error(message, options = {}) {
        show({
          tone: 'error',
          title: options.title || '操作失败',
          message,
          iconName: options.iconName || 'warning',
          duration: options.duration || 3600,
        });
      },
    };
  }

  global.LanShareToasts = createLanShareToasts();
}(window));
