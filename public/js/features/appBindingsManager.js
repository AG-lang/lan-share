(function attachLanShareAppBindingsManager(global) {
  function createLanShareAppBindingsManager({
    state,
    senderInput,
    deviceNameInput,
    sendMessageBtn,
    uploadBtn,
    fileInput,
    fileNote,
    clearQueueBtn,
    uploadQueue,
    refreshBtn,
    readClipboardTextBtn,
    readClipboardImageBtn,
    accessStateRefreshBtn,
    getAccessStatePrimaryAction,
    dropZone,
    pasteZone,
    activeViewBtn,
    trashViewBtn,
    searchInput,
    senderFilter,
    typeFilter,
    groupBySelect,
    todoFilter,
    tagFilterInput,
    dateFromInput,
    dateToInput,
    pinnedOnlyToggle,
    favoriteOnlyToggle,
    clearTrashBtn,
    pageSizeSelect,
    prevPageBtn,
    nextPageBtn,
    selectVisibleBtn,
    clearSelectionBtn,
    batchTodoStatusSelect,
    applyBatchTodoBtn,
    addBatchTagsBtn,
    replaceBatchTagsBtn,
    clearBatchTagsBtn,
    batchDownloadZipBtn,
    batchTrashBtn,
    batchRestoreBtn,
    batchDeleteBtn,
    closeEditBtn,
    cancelEditBtn,
    editForm,
    editDialog,
    messageText,
    urlsEl,
    dashboard,
    setActionAvailability,
    updateViewControls,
    renderFeedNotice,
    loadConfig,
    loadItems,
    refreshApp,
    switchView,
    changeItemsPage,
    changeItemsPageSize,
    renderVisibleItems,
    getVisibleFilteredItems,
    clearSelection,
    clearTrash,
    applySelectedTodoStatus,
    applySelectedTags,
    downloadSelectedFilesZip,
    getSelectedIds,
    runBulkItemAction,
    uploadFiles,
    readClipboardText,
    readClipboardImages,
    handleClipboardPaste,
    toggleDropZone,
    resetQueueEmptyState,
    closeEditDialog,
    saveEdit,
    sendMessage,
    showError,
  }) {
    let filterReloadTimer = null;

    function reloadItemsWithCurrentFilters({ debounceMs = 0 } = {}) {
      global.clearTimeout(filterReloadTimer);

      const runReload = () => {
        filterReloadTimer = null;
        state.pagination.page = 1;
        state.selectedItemIds.clear();
        updateViewControls();
        loadItems({ force: true }).catch(showError);
      };

      if (debounceMs > 0) {
        filterReloadTimer = global.setTimeout(runReload, debounceMs);
        return;
      }

      runReload();
    }

    function bindIdentityInputs() {
      senderInput.addEventListener('input', () => {
        global.localStorage.setItem('lan-share-sender', senderInput.value.trim());
      });

      deviceNameInput?.addEventListener('input', () => {
        if (!global.LanShareSession?.setDeviceName || !deviceNameInput.value.trim()) {
          return;
        }

        global.LanShareSession.setDeviceName(deviceNameInput.value);
      });

      deviceNameInput?.addEventListener('blur', () => {
        if (!global.LanShareSession?.setDeviceName) {
          return;
        }

        deviceNameInput.value = global.LanShareSession.setDeviceName(deviceNameInput.value);
      });
    }

    function bindPrimaryActions() {
      sendMessageBtn.addEventListener('click', () => {
        sendMessage();
      });

      uploadBtn.addEventListener('click', () => {
        uploadFiles(fileInput.files, {
          sourceLabel: '文件上传',
          resetPicker: true,
          clearNote: true,
        });
      });

      clearQueueBtn.addEventListener('click', () => {
        uploadQueue.innerHTML = '';
        resetQueueEmptyState();
      });

      accessStateRefreshBtn?.addEventListener('click', () => {
        const action = typeof getAccessStatePrimaryAction === 'function'
          ? getAccessStatePrimaryAction()
          : null;

        if (action?.useLoading === false) {
          Promise.resolve(action.run?.())
            .catch(showError);
          return;
        }

        const stopLoading = global.LanShareButtonLoading?.start?.(accessStateRefreshBtn, {
          label: action?.loadingLabel || '刷新中…',
          iconName: action?.loadingIconName || 'refresh',
        }) || (() => {
          accessStateRefreshBtn.disabled = true;
        });
        Promise.resolve(action?.run?.() || refreshApp(true))
          .catch(showError)
          .finally(() => {
            stopLoading();
          });
      });

      refreshBtn.addEventListener('click', () => {
        const stopLoading = global.LanShareButtonLoading?.start?.(refreshBtn, {
          label: '刷新中…',
          iconName: 'refresh',
        }) || (() => {});
        refreshApp(!state.session?.allowed)
          .catch(showError)
          .finally(() => {
            stopLoading();
          });
      });

      readClipboardTextBtn.addEventListener('click', () => {
        readClipboardText().catch(showError);
      });

      readClipboardImageBtn.addEventListener('click', () => {
        readClipboardImages().catch(showError);
      });

      messageText.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          sendMessage();
        }
      });
    }

    function bindViewFilters() {
      activeViewBtn.addEventListener('click', () => {
        switchView('active').catch(showError);
      });

      trashViewBtn.addEventListener('click', () => {
        switchView('trash').catch(showError);
      });

      searchInput.addEventListener('input', () => {
        state.searchQuery = searchInput.value.trim();
        reloadItemsWithCurrentFilters({ debounceMs: 220 });
      });

      senderFilter.addEventListener('change', () => {
        state.senderFilter = senderFilter.value;
        reloadItemsWithCurrentFilters();
      });

      typeFilter.addEventListener('change', () => {
        state.typeFilter = typeFilter.value;
        reloadItemsWithCurrentFilters();
      });

      groupBySelect.addEventListener('change', () => {
        state.groupBy = groupBySelect.value;
        renderVisibleItems();
      });

      todoFilter.addEventListener('change', () => {
        state.todoFilter = todoFilter.value;
        reloadItemsWithCurrentFilters();
      });

      tagFilterInput.addEventListener('input', () => {
        state.tagFilter = tagFilterInput.value.trim();
        reloadItemsWithCurrentFilters({ debounceMs: 220 });
      });

      dateFromInput.addEventListener('change', () => {
        state.dateFrom = dateFromInput.value;
        reloadItemsWithCurrentFilters();
      });

      dateToInput.addEventListener('change', () => {
        state.dateTo = dateToInput.value;
        reloadItemsWithCurrentFilters();
      });

      pinnedOnlyToggle.addEventListener('change', () => {
        state.pinnedOnly = pinnedOnlyToggle.checked;
        reloadItemsWithCurrentFilters();
      });

      favoriteOnlyToggle.addEventListener('change', () => {
        state.favoriteOnly = favoriteOnlyToggle.checked;
        reloadItemsWithCurrentFilters();
      });

      function applyPageSizeInput() {
        const nextPageSize = Number.parseInt(pageSizeSelect.value, 10) || 50;
        const normalizedPageSize = Math.min(200, Math.max(1, nextPageSize));
        pageSizeSelect.value = String(normalizedPageSize);
        changeItemsPageSize(normalizedPageSize).catch(showError);
      }

      pageSizeSelect?.addEventListener('change', applyPageSizeInput);
      pageSizeSelect?.addEventListener('blur', applyPageSizeInput);
      pageSizeSelect?.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') {
          return;
        }

        event.preventDefault();
        applyPageSizeInput();
      });

      prevPageBtn?.addEventListener('click', () => {
        if (!state.pagination?.hasPreviousPage) {
          return;
        }

        changeItemsPage((state.pagination?.page || 1) - 1).catch(showError);
      });

      nextPageBtn?.addEventListener('click', () => {
        if (!state.pagination?.hasNextPage) {
          return;
        }

        changeItemsPage((state.pagination?.page || 1) + 1).catch(showError);
      });

      clearTrashBtn.addEventListener('click', () => {
        clearTrash().catch(showError);
      });
    }

    function runBulkActionWithSelection({
      action,
      confirmMessage,
      requireSelectionMessage = '请先选择记录。',
      afterSuccess,
    }) {
      const ids = getSelectedIds();
      if (!ids.length) {
        showError(new Error(requireSelectionMessage));
        return;
      }

      if (confirmMessage && !global.confirm(confirmMessage(ids))) {
        return;
      }

      runBulkItemAction(ids, action)
        .then(() => {
          afterSuccess?.();
        })
        .catch(showError);
    }

    function bindSelectionActions() {
      selectVisibleBtn.addEventListener('click', () => {
        getVisibleFilteredItems().forEach((item) => {
          state.selectedItemIds.add(item.id);
        });
        renderVisibleItems();
      });

      clearSelectionBtn.addEventListener('click', () => {
        clearSelection();
      });

      applyBatchTodoBtn.addEventListener('click', () => {
        applySelectedTodoStatus()
          .then(() => {
            batchTodoStatusSelect.value = 'todo';
          })
          .catch(showError);
      });

      addBatchTagsBtn.addEventListener('click', () => {
        applySelectedTags('add').catch(showError);
      });

      replaceBatchTagsBtn.addEventListener('click', () => {
        applySelectedTags('replace').catch(showError);
      });

      clearBatchTagsBtn.addEventListener('click', () => {
        applySelectedTags('clear').catch(showError);
      });

      batchDownloadZipBtn.addEventListener('click', () => {
        downloadSelectedFilesZip().catch(showError);
      });

      batchTrashBtn.addEventListener('click', () => {
        runBulkActionWithSelection({
          action: 'trash',
          confirmMessage: (ids) => `确定把选中的 ${ids.length} 条记录移到回收站吗？`,
          afterSuccess: () => clearSelection(),
        });
      });

      batchRestoreBtn.addEventListener('click', () => {
        runBulkActionWithSelection({
          action: 'restore',
          afterSuccess: () => clearSelection(),
        });
      });

      batchDeleteBtn.addEventListener('click', () => {
        runBulkActionWithSelection({
          action: 'delete',
          confirmMessage: (ids) => [
            `确定彻底删除选中的 ${ids.length} 条记录吗？`,
            '删除后无法恢复，请确认这些内容不再需要。',
          ].join('\n'),
          afterSuccess: () => clearSelection(),
        });
      });
    }

    function bindDragAndPaste() {
      dropZone.addEventListener('click', () => fileInput.click());
      dropZone.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          fileInput.click();
        }
      });

      ['dragenter', 'dragover'].forEach((eventName) => {
        dropZone.addEventListener(eventName, (event) => {
          event.preventDefault();
          toggleDropZone(true);
        });
      });

      ['dragleave', 'dragend', 'drop'].forEach((eventName) => {
        dropZone.addEventListener(eventName, (event) => {
          event.preventDefault();
          toggleDropZone(false);
        });
      });

      dropZone.addEventListener('drop', (event) => {
        const files = event.dataTransfer?.files || [];
        uploadFiles(files, {
          sourceLabel: '拖拽上传',
          note: fileNote.value.trim(),
          resetPicker: false,
        });
      });

      global.document.addEventListener('dragover', (event) => {
        const dragTypes = Array.from(event.dataTransfer?.types || []);
        if (dragTypes.includes('Files')) {
          event.preventDefault();
        }
      });

      global.document.addEventListener('drop', (event) => {
        if (event.target !== dropZone && event.dataTransfer?.files?.length) {
          event.preventDefault();
        }
      });

      pasteZone.addEventListener('click', () => pasteZone.focus());
      pasteZone.addEventListener('paste', (event) => {
        handleClipboardPaste(event).catch(showError);
      });
      global.document.addEventListener('paste', (event) => {
        if (!event.defaultPrevented) {
          handleClipboardPaste(event).catch(showError);
        }
      });
    }

    function bindEditDialog() {
      closeEditBtn.addEventListener('click', closeEditDialog);
      cancelEditBtn.addEventListener('click', closeEditDialog);
      editForm.addEventListener('submit', saveEdit);
      editDialog.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeEditDialog();
      });
    }

    function bindEvents() {
      bindIdentityInputs();
      bindPrimaryActions();
      bindViewFilters();
      bindSelectionActions();
      bindDragAndPaste();
      bindEditDialog();
    }

    async function initializeApp() {
      setActionAvailability(false);
      updateViewControls();
      dashboard?.clearStats('等待设备接入后加载统计…');

      try {
        await loadConfig();
      } catch (error) {
        urlsEl.textContent = `读取配置失败：${error.message}`;
      }

      try {
        await refreshApp(true);
      } catch (error) {
        if (state.session?.allowed) {
          renderFeedNotice(`读取记录失败：${error.message}`);
        }
      }
    }

    return {
      bindEvents,
      initializeApp,
    };
  }

  global.createLanShareAppBindingsManager = createLanShareAppBindingsManager;
}(window));
