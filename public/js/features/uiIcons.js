(function attachLanShareUiIcons(global) {
  const ICONS = {
    info: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 10.2v5.1" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><circle cx="12" cy="7.4" r="1.1" fill="currentColor"/></svg>
    `,
    search: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.2 15.2 19 19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    trash: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 8.2v8.3c0 1 .8 1.8 1.8 1.8h5.4c1 0 1.8-.8 1.8-1.8V8.2" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><path d="M5.8 6.2h12.4M9.6 6.2l.6-1.6h3.6l.6 1.6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    sparkles: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4.8 1.5 3.9 3.9 1.5-3.9 1.5L12 15.6l-1.5-3.9-3.9-1.5 3.9-1.5Zm6 8.5.8 2 .8-2 2-.8-2-.8-.8-2-.8 2-2 .8Zm-11 4 .9 2.2.9-2.2 2.2-.9-2.2-.9-.9-2.2-.9 2.2-2.2.9Z" fill="currentColor"/></svg>
    `,
    device: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5.5" width="14" height="10.5" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.5 18.5h5M8.5 16h7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    chart: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.2 17.5V10m5.8 7.5V7m5.8 10.5v-4.6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><path d="M4.8 19.2h14.4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    log: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4.8" width="12" height="14.4" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 9.2h6M9 12h6M9 14.8h4.2" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    warning: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.2 19 18H5z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/><path d="M12 9.4v4.4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><circle cx="12" cy="16.3" r="1" fill="currentColor"/></svg>
    `,
    lock: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="10" width="11" height="8.2" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 10V8.3A3 3 0 0 1 12 5.5a3 3 0 0 1 3 2.8V10" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    pending: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.8v4.7l3 1.8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    blocked: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m8.6 8.6 6.8 6.8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><path d="m15.4 8.6-6.8 6.8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    success: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m8.8 12.2 2.2 2.2 4.3-4.7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    copy: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="7" width="9" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7.3 15.6H7a2 2 0 0 1-2-2V6.9A2 2 0 0 1 7 5h6.6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    pin: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.2 7.2 4.7-2.2 2 2-2.2 4.7 2.8 2.8-1.3 1.3-2.8-2.8-4.7 2.2-1.4-1.4 2.2-4.7-2.8-2.8L6 5.8Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6"/><path d="M11.8 12.2 8.3 15.7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6"/></svg>
    `,
    star: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 5 2.1 4.3 4.7.7-3.4 3.3.8 4.7L12 15.8 7.8 18l.8-4.7-3.4-3.3 4.7-.7Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"/></svg>
    `,
    edit: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.8 16.7 15.9 6.6a1.8 1.8 0 0 1 2.5 0l.9.9a1.8 1.8 0 0 1 0 2.5L9.2 20.1 5 21l.8-4.3Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"/></svg>
    `,
    refresh: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.5 10.2A6.8 6.8 0 0 0 6.9 8.1M5.5 13.8a6.8 6.8 0 0 0 11.6 2.1" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><path d="M18.5 5.8v4.4h-4.4M5.5 18.2v-4.4h4.4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    send: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.8 11.6 19 5.5l-3.9 13-4.1-4.3-6.2-2.6Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/><path d="m19 5.5-8 8.7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    folder: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.8 8.1A2.1 2.1 0 0 1 6.9 6h3.4l1.4 1.8H17a2.1 2.1 0 0 1 2.1 2.1v6.7A2.1 2.1 0 0 1 17 18.7H6.9a2.1 2.1 0 0 1-2.1-2.1Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    clipboard: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.8" width="10" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.5 5.8V4.9a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v.9" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    upload: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16.8V7.4m0 0-3 3m3-3 3 3M5.5 18.5h13" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    download: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.8v9.4m0 0-3-3m3 3 3-3M5.5 18.5h13" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    backup: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.2 8.2h11.6a1.8 1.8 0 0 1 1.8 1.8v5.8a1.8 1.8 0 0 1-1.8 1.8H6.2A1.8 1.8 0 0 1 4.4 15.8V10a1.8 1.8 0 0 1 1.8-1.8Z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 8.2V6.7A1.7 1.7 0 0 1 10.2 5h3.6a1.7 1.7 0 0 1 1.7 1.7v1.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    import: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7.2v9.4m0 0-3-3m3 3 3-3M5.5 5.5h13M6.2 18.5h11.6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    owner: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4.8 2.1 4.4 4.8.7-3.5 3.3.8 4.8-4.2-2.3-4.2 2.3.8-4.8L5.1 9.9l4.8-.7Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"/></svg>
    `,
    chevronLeft: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.8 6.8-5.3 5.2 5.3 5.2" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>
    `,
    chevronRight: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.2 6.8 5.3 5.2-5.3 5.2" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>
    `,
    homePlus: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.8 10.2 12 5l6.2 5.2v7.2a1.6 1.6 0 0 1-1.6 1.6h-9.2a1.6 1.6 0 0 1-1.6-1.6Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/><path d="M12 10.2v6.4M8.8 13.4h6.4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    close: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8 8 8M16 8l-8 8" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.9"/></svg>
    `,
    share: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.8V5.9m0 0-3 3m3-3 3 3M6 13.5v4a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 17.5v-4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    mic: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3.8" width="6" height="10.4" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.8 12a6.2 6.2 0 0 0 12.4 0" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/><path d="M12 18.2v2.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg>
    `,
    bookmark: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5h11A1.5 1.5 0 0 1 19 6v14l-7-3.5L5 20V6a1.5 1.5 0 0 1 1.5-1.5Z" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/></svg>
    `,
    save: `
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v10m0 0-3.5-3.5M12 15l3.5-3.5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/><rect x="5" y="17" width="14" height="2.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
    `,
  };

  function renderIcon(target, name = 'info') {
    if (!target) {
      return;
    }

    target.innerHTML = ICONS[name] || ICONS.info;
    target.dataset.icon = name;
  }

  function createIconElement(name = 'info', className = 'ui-icon') {
    const node = global.document.createElement('span');
    node.className = className;
    renderIcon(node, name);
    return node;
  }

  global.LanShareUiIcons = {
    createIconElement,
    renderIcon,
  };
}(window));
