(function attachLanShareItemsViewManager(global) {
  function createLanShareItemsViewManager({
    state,
    itemTemplate,
    feed,
    formatBytes,
    parseTags,
    createItemTags,
    toggleSelectedItem,
    updateSelectionUI,
    showError,
    patchItem,
    runBulkItemAction,
    clearTrashItems,
    editDialog,
    editTitle,
    editTextLabel,
    editSenderInput,
    editTextInput,
    editTodoStatus,
    editTagsInput,
    saveEditBtn,
    imageSaver,
    archiveItemToJournal,
  }) {
    const fileKinds = global.LanShareFileKinds || {
      getItemKind(item) {
        return item?.type === 'message' ? 'message' : 'file';
      },
      getItemKindLabel(kind) {
        return kind === 'message' ? '文字' : '文件';
      },
    };
    const clipboard = global.LanShareClipboard || {
      async writeText() {
        throw new Error('当前环境不支持复制。');
      },
    };
    const imageLightbox = global.createLanShareImageLightbox
      ? global.createLanShareImageLightbox()
      : null;
    const emptyStates = global.LanShareEmptyStates || null;

    function renderText(parent, text) {
      const content = global.document.createElement('div');
      content.className = 'text-content';
      content.textContent = text;
      parent.appendChild(content);
    }

    function renderPreview(parent, item) {
      const fileKind = fileKinds.getItemKind(item);
      if (!item.file || fileKind === 'file' || fileKind === 'message') {
        return;
      }

      if (fileKind === 'image') {
        const image = global.document.createElement('img');
        image.className = 'preview preview-image';
        image.src = item.file.url;
        image.alt = item.file.originalName;
        if (imageLightbox) {
          image.addEventListener('click', () => {
            imageLightbox.open({
              src: item.file.url,
              alt: item.file.originalName,
            });
          });
        }
        parent.appendChild(image);

        if (imageSaver) {
          const saveBtn = global.document.createElement('button');
          saveBtn.className = 'action-btn image-saver-btn';
          saveBtn.type = 'button';
          saveBtn.textContent = '保存图片';
          saveBtn.addEventListener('click', async () => {
            const stopLoading = global.LanShareButtonLoading?.start?.(saveBtn, {
              label: '保存中…',
              iconName: 'refresh',
            }) || (() => {});
            try {
              const result = await imageSaver.saveImage(item.file.url, item.file.originalName);
              global.LanShareToasts?.success?.(
                result === 'shared' ? '已通过系统分享。' : '图片已开始下载。',
                { title: '保存图片' },
              );
            } catch (error) {
              global.LanShareToasts?.error?.(error.message || '保存失败', { title: '保存图片失败' });
            } finally {
              stopLoading();
            }
          });
          parent.appendChild(saveBtn);
        }

        return;
      }

      if (fileKind === 'video') {
        const video = global.document.createElement('video');
        video.className = 'preview preview-video';
        video.src = item.file.url;
        video.controls = true;
        video.preload = 'metadata';
        parent.appendChild(video);
        return;
      }

      if (fileKind === 'audio') {
        const audio = global.document.createElement('audio');
        audio.className = 'preview preview-audio';
        audio.src = item.file.url;
        audio.controls = true;
        audio.preload = 'metadata';
        parent.appendChild(audio);
        return;
      }

      if (fileKind === 'pdf' || fileKind === 'text') {
        const frame = global.document.createElement('iframe');
        frame.className = 'preview preview-frame';
        frame.src = item.file.url;
        frame.loading = 'lazy';
        frame.title = `${fileKinds.getItemKindLabel(fileKind)}预览：${item.file.originalName}`;
        parent.appendChild(frame);
      }
    }

    function renderFile(parent, item) {
      const wrapper = global.document.createElement('div');
      wrapper.className = 'file-card';

      if (item.text) {
        renderText(wrapper, item.text);
      }

      const link = global.document.createElement('a');
      link.className = 'file-link';
      link.href = item.file.url;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = `下载：${item.file.originalName}`;
      wrapper.appendChild(link);

      renderPreview(wrapper, item);

      if (item.file.relativePath) {
        const subpath = global.document.createElement('div');
        subpath.className = 'file-subpath';
        subpath.textContent = `目录：${item.file.relativePath}`;
        wrapper.appendChild(subpath);
      }

      const meta = global.document.createElement('div');
      meta.className = 'file-meta';
      const fileKind = fileKinds.getItemKind(item);
      meta.textContent = `${fileKinds.getItemKindLabel(fileKind)} · ${item.file.mimeType || '未知类型'} · ${formatBytes(item.file.size)}`;
      wrapper.appendChild(meta);

      parent.appendChild(wrapper);
    }

    function createActionButton(text, className, onClick, iconName = null) {
      const button = global.document.createElement('button');
      button.className = className;
      button.type = 'button';
      button.textContent = text;
      button.addEventListener('click', onClick);
      global.LanShareButtonIcons?.decorateButton?.(button, { iconName });
      return button;
    }

    function buildItemCopyText(item) {
      if (item.type === 'message') {
        return item.text || '';
      }

      const lines = [];

      if (item.text) {
        lines.push(item.text);
      }

      if (item.file?.originalName) {
        lines.push(`文件：${item.file.originalName}`);
      }

      if (item.file?.relativePath) {
        lines.push(`目录：${item.file.relativePath}`);
      }

      if (item.file?.url) {
        lines.push(`链接：${new global.URL(item.file.url, global.location.origin).toString()}`);
      }

      return lines.join('\n').trim();
    }

    async function copyItem(item, button) {
      const copyText = buildItemCopyText(item);
      if (!copyText) {
        throw new Error('这条记录没有可复制的内容。');
      }

      await clipboard.writeText(copyText);

      if (!button) {
        return;
      }

      const originalText = button.textContent;
      if (global.LanShareButtonIcons?.setButtonLabel) {
        global.LanShareButtonIcons.setButtonLabel(button, '已复制');
      } else {
        button.textContent = '已复制';
      }
      button.disabled = true;
      global.setTimeout(() => {
        if (global.LanShareButtonIcons?.setButtonLabel) {
          global.LanShareButtonIcons.setButtonLabel(button, originalText);
        } else {
          button.textContent = originalText;
        }
        button.disabled = false;
      }, 1200);
    }

    function openEditDialog(item) {
      state.editingId = item.id;
      editTitle.textContent = item.type === 'file' ? '编辑文件记录' : '编辑文字记录';
      editTextLabel.textContent = item.type === 'file' ? '备注' : '内容';
      editSenderInput.value = item.sender || '匿名';
      editTextInput.value = item.text || '';
      editTodoStatus.value = item.todoStatus || 'none';
      editTagsInput.value = (item.tags || []).join(', ');

      if (typeof editDialog.showModal === 'function') {
        editDialog.showModal();
      } else {
        editDialog.setAttribute('open', 'open');
      }
    }

    function closeEditDialog() {
      state.editingId = null;

      if (typeof editDialog.close === 'function') {
        editDialog.close();
      } else {
        editDialog.removeAttribute('open');
      }
    }

    async function applyTodoStatus(item, todoStatus) {
      await patchItem(item.id, {
        todoStatus,
      });
    }

    async function togglePinned(item) {
      await patchItem(item.id, {
        pinned: !item.pinned,
      });
    }

    async function toggleFavorite(item) {
      await patchItem(item.id, {
        favorite: !item.favorite,
      });
    }

    async function moveItemToTrash(item) {
      const confirmed = global.confirm(`确定把这条${item.type === 'file' ? '文件' : '消息'}移到回收站吗？`);
      if (!confirmed) {
        return;
      }

      await runBulkItemAction([item.id], 'trash');
    }

    async function restoreItem(item) {
      await runBulkItemAction([item.id], 'restore');
    }

    async function deleteItemPermanently(item) {
      const confirmed = global.confirm([
        `确定彻底删除这条${item.type === 'file' ? '文件' : '消息'}吗？`,
        '删除后无法恢复，请确认这不是仍需保留的共享内容。',
      ].join('\n'));
      if (!confirmed) {
        return;
      }

      await runBulkItemAction([item.id], 'delete');
    }

    async function clearTrash() {
      if (!state.items.length) {
        return;
      }

      const confirmed = global.confirm([
        '确定清空回收站吗？',
        '所有回收站记录都会被彻底删除，且无法恢复。',
        '如果需要保留，请先在回收站里执行恢复。',
      ].join('\n'));
      if (!confirmed) {
        return;
      }

      await clearTrashItems();
    }

    function createItemNode(item) {
      const node = itemTemplate.content.firstElementChild.cloneNode(true);
      node.dataset.id = item.id;
      node.classList.toggle('item-selected', state.selectedItemIds.has(item.id));
      const selectInput = node.querySelector('.item-select');
      selectInput.checked = state.selectedItemIds.has(item.id);
      selectInput.addEventListener('change', () => {
        toggleSelectedItem(item.id, selectInput.checked);
        node.classList.toggle('item-selected', selectInput.checked);
        updateSelectionUI();
      });
      node.querySelector('.item-sender').textContent = item.sender || '匿名';
      const tags = node.querySelector('.item-tags');
      createItemTags(item).forEach((tag) => {
        const badge = global.document.createElement('span');
        badge.className = tag.className;
        badge.textContent = tag.text;
        tags.appendChild(badge);
      });
      node.querySelector('.item-time').textContent = item.updatedAt
        ? `${new Date(item.createdAt).toLocaleString()} · 已修改`
        : new Date(item.createdAt).toLocaleString();

      const actions = node.querySelector('.item-actions');
      const wrapAction = (action) => async () => {
        try {
          await action();
        } catch (error) {
          showError(error);
        }
      };

      const copyButton = createActionButton('复制', 'action-btn', wrapAction(async () => copyItem(item, copyButton)), 'copy');
      actions.appendChild(copyButton);

      if (state.currentView === 'trash') {
        actions.appendChild(createActionButton('恢复', 'action-btn', wrapAction(async () => restoreItem(item)), 'success'));
        actions.appendChild(createActionButton('彻底删除', 'action-btn action-btn-danger', wrapAction(async () => deleteItemPermanently(item)), 'blocked'));
      } else {
        actions.appendChild(createActionButton(item.pinned ? '取消置顶' : '置顶', 'action-btn', wrapAction(async () => togglePinned(item)), 'pin'));
        actions.appendChild(createActionButton(item.favorite ? '取消收藏' : '收藏', 'action-btn', wrapAction(async () => toggleFavorite(item)), 'star'));
        if (typeof archiveItemToJournal === 'function') {
          actions.appendChild(createActionButton('归档到日记', 'action-btn', wrapAction(async () => archiveItemToJournal(item)), 'bookmark'));
        }

        const nextTodoStatus = item.todoStatus === 'doing'
          ? 'done'
          : (item.todoStatus === 'done' ? 'none' : 'doing');
        const nextTodoLabel = item.todoStatus === 'doing'
          ? '完成'
          : (item.todoStatus === 'done' ? '清状态' : '处理中');

        actions.appendChild(createActionButton(nextTodoLabel, 'action-btn', wrapAction(async () => applyTodoStatus(item, nextTodoStatus)), 'pending'));
        actions.appendChild(createActionButton('编辑', 'action-btn', () => {
          openEditDialog(item);
        }, 'edit'));
        actions.appendChild(createActionButton('回收站', 'action-btn action-btn-danger', wrapAction(async () => moveItemToTrash(item)), 'trash'));
      }

      const body = node.querySelector('.item-body');
      if (item.type === 'message') {
        renderText(body, item.text || '');
      } else if (item.type === 'file' && item.file) {
        renderFile(body, item);
      }

      return node;
    }

    function renderItems(groups) {
      if (!groups.length) {
        feed.innerHTML = '';

        if (emptyStates?.createEmptyState) {
          const config = state.items.length
              ? {
                iconName: 'search',
                title: '当前筛选没有结果',
                message: '试试放宽关键词、标签或时间范围，看看其他记录。',
                tone: 'neutral',
              }
            : (state.currentView === 'trash'
              ? {
                  iconName: 'trash',
                  title: '回收站还是空的',
                  message: '暂时没有被移入回收站的记录。',
                  tone: 'neutral',
                }
              : {
                  iconName: 'sparkles',
                  title: '还没有共享内容',
                  message: '先发一条文字、上传一个文件，记录就会出现在这里。',
                  tone: 'primary',
                });

          feed.appendChild(emptyStates.createEmptyState(config));
          return;
        }

        const message = state.items.length
          ? '没有符合当前筛选条件的记录。'
          : (state.currentView === 'trash'
            ? '回收站还是空的。'
            : '还没有共享内容，先发一条试试。');
        feed.innerHTML = `<p class="empty">${message}</p>`;
        return;
      }

      feed.innerHTML = '';
      const fragment = global.document.createDocumentFragment();

      groups.forEach((group) => {
        const section = global.document.createElement('section');
        section.className = 'feed-group';

        const header = global.document.createElement('div');
        header.className = 'feed-group-header';

        const title = global.document.createElement('div');
        title.className = 'feed-group-title';
        title.textContent = group.label;
        header.appendChild(title);

        const meta = global.document.createElement('div');
        meta.className = 'feed-group-meta';
        meta.textContent = `${group.items.length} 条记录`;
        header.appendChild(meta);

        section.appendChild(header);

        const list = global.document.createElement('div');
        list.className = 'feed-group-list';
        group.items.forEach((item) => {
          list.appendChild(createItemNode(item));
        });

        section.appendChild(list);
        fragment.appendChild(section);
      });

      feed.appendChild(fragment);
    }

    async function saveEdit(event) {
      event.preventDefault();

      if (!state.editingId) {
        return;
      }

      saveEditBtn.disabled = true;

      try {
        await patchItem(state.editingId, {
          sender: editSenderInput.value,
          text: editTextInput.value,
          todoStatus: editTodoStatus.value,
          tags: parseTags(editTagsInput.value),
        });

        closeEditDialog();
      } catch (error) {
        showError(error);
      } finally {
        saveEditBtn.disabled = false;
      }
    }

    return {
      openEditDialog,
      closeEditDialog,
      clearTrash,
      renderItems,
      saveEdit,
    };
  }

  global.createLanShareItemsViewManager = createLanShareItemsViewManager;
}(window));
