(function attachLanShareEmptyStates(global) {
  function createEmptyState({
    iconName = 'info',
    icon = 'ℹ️',
    title = '暂无内容',
    message = '',
    tone = 'neutral',
  } = {}) {
    const wrapper = global.document.createElement('section');
    wrapper.className = `empty-state-card tone-${tone}`;

    const iconEl = global.document.createElement('div');
    iconEl.className = 'empty-state-icon';
    iconEl.setAttribute('aria-hidden', 'true');
    if (global.LanShareUiIcons?.renderIcon) {
      global.LanShareUiIcons.renderIcon(iconEl, iconName);
    } else {
      iconEl.textContent = icon;
    }
    wrapper.appendChild(iconEl);

    const copy = global.document.createElement('div');
    copy.className = 'empty-state-copy';

    const titleEl = global.document.createElement('h3');
    titleEl.className = 'empty-state-title';
    titleEl.textContent = title;
    copy.appendChild(titleEl);

    if (message) {
      const messageEl = global.document.createElement('p');
      messageEl.className = 'empty-state-message hint';
      messageEl.textContent = message;
      copy.appendChild(messageEl);
    }

    wrapper.appendChild(copy);
    return wrapper;
  }

  global.LanShareEmptyStates = {
    createEmptyState,
  };
}(window));
