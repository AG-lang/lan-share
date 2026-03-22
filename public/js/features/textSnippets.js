(function attachLanShareTextSnippets(global) {
  const STORAGE_KEY = 'lan-share-text-snippets';

  function createLanShareTextSnippets({
    snippetsList,
    snippetTitleInput,
    snippetContentInput,
    addSnippetBtn,
    messageText,
    sendMessage,
  }) {
    const clipboard = global.LanShareClipboard || {
      async writeText() {
        throw new Error('当前环境不支持复制。');
      },
    };

    function loadSnippets() {
      try {
        return JSON.parse(global.localStorage.getItem(STORAGE_KEY)) || [];
      } catch (_error) {
        return [];
      }
    }

    function saveSnippets(snippets) {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
      } catch (_error) {
        //
      }
    }

    function generateId() {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    function addSnippet() {
      const content = snippetContentInput.value.trim();
      if (!content) {
        global.LanShareToasts?.warning?.('请先输入要保存的文字内容。');
        return;
      }

      const title = snippetTitleInput.value.trim() || content.slice(0, 30);
      const snippets = loadSnippets();
      snippets.unshift({
        id: generateId(),
        title,
        content,
        createdAt: new Date().toISOString(),
      });
      saveSnippets(snippets);
      snippetTitleInput.value = '';
      snippetContentInput.value = '';
      renderSnippets();
      global.LanShareToasts?.success?.('已保存常用文字。', { title: '保存成功' });
    }

    function deleteSnippet(id) {
      const snippets = loadSnippets().filter((s) => s.id !== id);
      saveSnippets(snippets);
      renderSnippets();
      global.LanShareToasts?.info?.('已删除。');
    }

    function editSnippet(id) {
      const snippets = loadSnippets();
      const snippet = snippets.find((s) => s.id === id);
      if (!snippet) {
        return;
      }

      snippetTitleInput.value = snippet.title;
      snippetContentInput.value = snippet.content;
      snippetTitleInput.focus();
      deleteSnippet(id);
    }

    async function copySnippet(snippet, button) {
      await clipboard.writeText(snippet.content);
      const originalText = button.textContent;
      button.textContent = '已复制';
      button.disabled = true;
      global.setTimeout(() => {
        button.textContent = originalText;
        button.disabled = false;
      }, 1200);
    }

    function insertSnippet(snippet) {
      if (!messageText) {
        return;
      }

      messageText.value += snippet.content;
      messageText.focus();
      messageText.dispatchEvent(new Event('input'));
      global.LanShareToasts?.info?.('已插入到文本框。');
    }

    function createBtn(text, className, onClick) {
      const btn = global.document.createElement('button');
      btn.className = className;
      btn.type = 'button';
      btn.textContent = text;
      btn.addEventListener('click', onClick);
      return btn;
    }

    function renderSnippets() {
      const snippets = loadSnippets();
      snippetsList.innerHTML = '';

      if (!snippets.length) {
        const empty = global.document.createElement('p');
        empty.className = 'empty snippets-empty';
        empty.textContent = '还没有保存常用文字。';
        snippetsList.appendChild(empty);
        return;
      }

      snippets.forEach((snippet) => {
        const item = global.document.createElement('article');
        item.className = 'snippets-item';

        const title = global.document.createElement('strong');
        title.className = 'snippets-item-title';
        title.textContent = snippet.title;

        const preview = global.document.createElement('p');
        preview.className = 'snippets-item-preview hint';
        preview.textContent = snippet.content.length > 80
          ? snippet.content.slice(0, 80) + '…'
          : snippet.content;

        const actions = global.document.createElement('div');
        actions.className = 'snippets-item-actions';

        const copyBtn = createBtn('复制', 'action-btn', () => {
          copySnippet(snippet, copyBtn).catch(() => {});
        });
        const insertBtn = createBtn('插入', 'action-btn', () => insertSnippet(snippet));
        const quickSendBtn = createBtn('发送', 'action-btn', () => sendMessage(snippet.content));
        const editBtn = createBtn('编辑', 'action-btn', () => editSnippet(snippet.id));
        const delBtn = createBtn('删除', 'action-btn action-btn-danger', () => {
          if (global.confirm('确定删除这条常用文字吗？')) {
            deleteSnippet(snippet.id);
          }
        });

        actions.append(copyBtn, insertBtn, quickSendBtn, editBtn, delBtn);
        item.append(title, preview, actions);
        snippetsList.appendChild(item);
      });
    }

    function bind() {
      addSnippetBtn.addEventListener('click', addSnippet);
      renderSnippets();
    }

    return { bind, renderSnippets, addSnippet };
  }

  global.createLanShareTextSnippets = createLanShareTextSnippets;
}(window));
