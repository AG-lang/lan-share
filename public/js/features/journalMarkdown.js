(function attachLanShareJournalMarkdown(global) {
  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function slugifyHeading(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fff\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section';
  }

  function applyInlineMarkdown(text) {
    return escapeHtml(text)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/_([^_]+)_/g, '<em>$1</em>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  }

function extractHeadings(source) {
  return String(source || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line, lineIndex) => ({ line, lineIndex }))
    .map(({ line, lineIndex }) => {
      const match = line.match(/^(#{1,6})\s+(.*)$/);
      return match
        ? {
            level: match[1].length,
            text: match[2].trim(),
            id: `${slugifyHeading(match[2])}-${lineIndex + 1}`,
            lineIndex,
          }
        : null;
    })
    .filter(Boolean);
}

  function renderMarkdown(source) {
    const text = String(source || '').replace(/\r\n/g, '\n');
    const lines = text.split('\n');
    const output = [];
    const headings = [];
    let inCodeBlock = false;
    let listMode = null;
    let blockquoteMode = false;

    function closeList() {
      if (listMode) {
        output.push(`</${listMode}>`);
        listMode = null;
      }
    }

    function closeBlockquote() {
      if (blockquoteMode) {
        closeList();
        output.push('</blockquote>');
        blockquoteMode = false;
      }
    }

    lines.forEach((line, lineIndex) => {
      if (line.trim().startsWith('```')) {
        closeList();
        closeBlockquote();
        output.push(inCodeBlock ? '</code></pre>' : '<pre><code>');
        inCodeBlock = !inCodeBlock;
        return;
      }

      if (inCodeBlock) {
        output.push(`${escapeHtml(line)}\n`);
        return;
      }

      if (!line.trim()) {
        closeList();
        closeBlockquote();
        output.push('');
        return;
      }

      const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
      if (headingMatch) {
        closeList();
        closeBlockquote();
        const level = headingMatch[1].length;
        const headingText = headingMatch[2].trim();
        const headingId = `${slugifyHeading(headingText)}-${lineIndex + 1}`;
        headings.push({
          level,
          text: headingText,
          id: headingId,
          lineIndex,
        });
        output.push(`<h${level} id="${headingId}" class="journal-markdown-preview-heading" data-heading-id="${headingId}" data-line-index="${lineIndex}">${applyInlineMarkdown(headingText)}</h${level}>`);
        return;
      }

      if (/^---+$/.test(line.trim())) {
        closeList();
        closeBlockquote();
        output.push('<hr />');
        return;
      }

      const blockquoteMatch = line.match(/^>\s?(.*)$/);
      if (blockquoteMatch) {
        if (!blockquoteMode) {
          closeList();
          output.push('<blockquote>');
          blockquoteMode = true;
        }
        output.push(`<p>${applyInlineMarkdown(blockquoteMatch[1])}</p>`);
        return;
      }

      closeBlockquote();

      const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
      if (orderedMatch) {
        if (listMode !== 'ol') {
          closeList();
          output.push('<ol>');
          listMode = 'ol';
        }
        output.push(`<li>${applyInlineMarkdown(orderedMatch[1])}</li>`);
        return;
      }

      const taskMatch = line.match(/^[-*]\s+\[( |x|X)\]\s+(.*)$/);
      if (taskMatch) {
        if (listMode !== 'ul') {
          closeList();
          output.push('<ul class="task-list">');
          listMode = 'ul';
        }
        const checked = taskMatch[1].toLowerCase() === 'x';
        output.push(`<li class="task-list-item"><input type="checkbox" disabled ${checked ? 'checked' : ''} /><span>${applyInlineMarkdown(taskMatch[2])}</span></li>`);
        return;
      }

      const unorderedMatch = line.match(/^[-*]\s+(.*)$/);
      if (unorderedMatch) {
        if (listMode !== 'ul') {
          closeList();
          output.push('<ul>');
          listMode = 'ul';
        }
        output.push(`<li>${applyInlineMarkdown(unorderedMatch[1])}</li>`);
        return;
      }

      closeList();
      output.push(`<p>${applyInlineMarkdown(line)}</p>`);
    });

    closeList();
    closeBlockquote();
    if (inCodeBlock) {
      output.push('</code></pre>');
    }

    return {
      html: output.join('\n'),
      headings,
    };
  }

  function replaceSelection(textarea, nextValue, selectionStart, selectionEnd) {
    textarea.value = nextValue;
    textarea.focus();
    textarea.setSelectionRange(selectionStart, selectionEnd);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function surroundSelection(textarea, prefix, suffix = prefix, placeholder = '') {
    if (!textarea) return;
    const value = textarea.value || '';
    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    replaceSelection(
      textarea,
      `${value.slice(0, start)}${prefix}${selected}${suffix}${value.slice(end)}`,
      start + prefix.length,
      start + prefix.length + selected.length,
    );
  }

  function insertLinePrefix(textarea, prefix, placeholder = '') {
    if (!textarea) return;
    const value = textarea.value || '';
    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const lines = selected.split('\n').map((line) => `${prefix}${line}`);
    replaceSelection(
      textarea,
      `${value.slice(0, start)}${lines.join('\n')}${value.slice(end)}`,
      start,
      start + lines.join('\n').length,
    );
  }

  function insertText(textarea, text, selectLength = 0) {
    if (!textarea) return;
    const value = textarea.value || '';
    const start = textarea.selectionStart ?? value.length;
    replaceSelection(
      textarea,
      `${value.slice(0, start)}${text}${value.slice(start)}`,
      start + text.length - selectLength,
      start + text.length,
    );
  }

  global.LanShareJournalMarkdown = {
    renderMarkdown,
    extractHeadings,
    surroundSelection,
    insertLinePrefix,
    insertText,
  };
}(window));
