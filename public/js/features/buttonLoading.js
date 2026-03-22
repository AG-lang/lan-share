(function attachLanShareButtonLoading(global) {
  const stateMap = new WeakMap();

  function getCurrentLabel(button) {
    return button.querySelector('.btn-label')?.textContent || button.textContent.trim();
  }

  function start(button, {
    label = '处理中…',
    iconName = 'refresh',
  } = {}) {
    if (!button) {
      return () => {};
    }

    if (!stateMap.has(button)) {
      stateMap.set(button, {
        disabled: button.disabled,
        label: getCurrentLabel(button),
        iconName: button.querySelector('.btn-icon')?.dataset.icon || '',
      });
    }

    button.disabled = true;
    button.classList.add('is-loading');
    global.LanShareButtonIcons?.setButtonLabel?.(button, label);
    global.LanShareButtonIcons?.decorateButton?.(button, { iconName });

    return () => stop(button);
  }

  function stop(button) {
    if (!button || !stateMap.has(button)) {
      return;
    }

    const previousState = stateMap.get(button);
    stateMap.delete(button);

    button.disabled = previousState.disabled;
    button.classList.remove('is-loading');
    global.LanShareButtonIcons?.setButtonLabel?.(button, previousState.label);
    if (previousState.iconName) {
      global.LanShareButtonIcons?.decorateButton?.(button, {
        iconName: previousState.iconName,
      });
    } else {
      button.querySelectorAll('.btn-icon').forEach((node) => node.remove());
    }
  }

  global.LanShareButtonLoading = {
    start,
    stop,
  };
}(window));
