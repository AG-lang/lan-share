(function attachLanShareLoadingStates(global) {
  function createSkeletonLine(className = '') {
    const line = global.document.createElement('div');
    line.className = `skeleton-line${className ? ` ${className}` : ''}`;
    return line;
  }

  function createSkeletonCard(kind = 'record') {
    const card = global.document.createElement('article');
    card.className = `skeleton-card skeleton-${kind}`;

    if (kind === 'record') {
      const meta = global.document.createElement('div');
      meta.className = 'skeleton-meta-row';
      meta.appendChild(createSkeletonLine('is-pill short'));
      meta.appendChild(createSkeletonLine('is-pill medium'));
      card.appendChild(meta);
      card.appendChild(createSkeletonLine('long'));
      card.appendChild(createSkeletonLine('medium'));
      card.appendChild(createSkeletonLine('wide'));
      return card;
    }

    if (kind === 'device') {
      card.appendChild(createSkeletonLine('medium'));
      card.appendChild(createSkeletonLine('wide'));
      const row = global.document.createElement('div');
      row.className = 'skeleton-meta-row';
      row.appendChild(createSkeletonLine('is-pill short'));
      row.appendChild(createSkeletonLine('is-pill short'));
      row.appendChild(createSkeletonLine('is-pill short'));
      card.appendChild(row);
      card.appendChild(createSkeletonLine('wide'));
      return card;
    }

    if (kind === 'log') {
      card.appendChild(createSkeletonLine('medium'));
      card.appendChild(createSkeletonLine('wide'));
      return card;
    }

    if (kind === 'panel') {
      card.appendChild(createSkeletonLine('medium'));
      card.appendChild(createSkeletonLine('wide'));
      card.appendChild(createSkeletonLine('wide'));
      return card;
    }

    card.appendChild(createSkeletonLine('medium'));
    card.appendChild(createSkeletonLine('wide'));
    return card;
  }

  function renderSkeletonList(container, {
    count = 3,
    kind = 'record',
  } = {}) {
    if (!container) {
      return;
    }

    container.innerHTML = '';
    const fragment = global.document.createDocumentFragment();
    for (let index = 0; index < count; index += 1) {
      fragment.appendChild(createSkeletonCard(kind));
    }
    container.appendChild(fragment);
  }

  function applyInlineSkeleton(target, { width = '12ch' } = {}) {
    if (!target) {
      return;
    }

    target.innerHTML = '';
    const node = global.document.createElement('span');
    node.className = 'skeleton-inline';
    node.style.setProperty('--skeleton-width', width);
    target.appendChild(node);
  }

  global.LanShareLoadingStates = {
    applyInlineSkeleton,
    renderSkeletonList,
  };
}(window));
