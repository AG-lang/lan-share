(function attachLanShareButtonIcons(global) {
  function ensureButtonStructure(button) {
    if (!button) {
      return null;
    }

    let label = button.querySelector('.btn-label');
    if (!label) {
      const text = button.textContent.trim();
      button.textContent = '';

      label = global.document.createElement('span');
      label.className = 'btn-label';
      label.textContent = text;
      button.appendChild(label);
    }

    button.classList.add('btn-with-icon');
    return label;
  }

  function setButtonLabel(button, text) {
    const label = ensureButtonStructure(button);
    if (!label) {
      return;
    }

    label.textContent = String(text || '');
  }

  function decorateButton(button, { iconName, position = 'start' } = {}) {
    const label = ensureButtonStructure(button);
    if (!label || !iconName || !global.LanShareUiIcons?.createIconElement) {
      return button;
    }

    button.querySelectorAll('.btn-icon').forEach((node) => node.remove());
    const icon = global.LanShareUiIcons.createIconElement(iconName, 'btn-icon');
    if (position === 'end') {
      button.appendChild(icon);
    } else {
      button.insertBefore(icon, label);
    }

    return button;
  }

  function decorateStaticButtons(config = []) {
    config.forEach(({ selector, iconName, position }) => {
      global.document.querySelectorAll(selector).forEach((button) => {
        decorateButton(button, { iconName, position });
      });
    });
  }

  global.LanShareButtonIcons = {
    decorateButton,
    decorateStaticButtons,
    setButtonLabel,
  };
}(window));
