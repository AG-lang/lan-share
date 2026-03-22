(function attachLanShareDataManager(global) {
  function createLanShareDataManager({
    state,
    urlsEl,
    dashboard,
    ensureApprovedSession,
    fetchJson,
    getCurrentView,
    getFilteredItems,
    getGroupedItems,
    createCurrentPeriodSummary,
    pruneSelection,
    renderVisibleItems,
    getSelectedIds,
    getSelectedItems,
    batchDownloadZipBtn,
    updateSelectionUI,
    renderItemsLoading,
  }) {
    function buildItemsQuery() {
      const params = new global.URLSearchParams();
      params.set('view', getCurrentView());
      params.set('page', String(state.pagination?.page || 1));
      params.set('pageSize', String(state.pagination?.pageSize || 50));

      if (state.searchQuery) {
        params.set('search', state.searchQuery);
      }

      if (state.senderFilter && state.senderFilter !== 'all') {
        params.set('sender', state.senderFilter);
      }

      if (state.typeFilter && state.typeFilter !== 'all') {
        params.set('type', state.typeFilter);
      }

      if (state.todoFilter && state.todoFilter !== 'all') {
        params.set('todoStatus', state.todoFilter);
      }

      if (state.tagFilter) {
        params.set('tag', state.tagFilter);
      }

      if (state.dateFrom) {
        params.set('dateFrom', state.dateFrom);
      }

      if (state.dateTo) {
        params.set('dateTo', state.dateTo);
      }

      if (state.pinnedOnly) {
        params.set('pinnedOnly', 'true');
      }

      if (state.favoriteOnly) {
        params.set('favoriteOnly', 'true');
      }

      return params.toString();
    }

    async function loadConfig() {
      const config = await fetchJson('/api/config');
      urlsEl.innerHTML = '';
      dashboard?.renderConfig(config);

      if (!Array.isArray(config.urls) || !config.urls.length) {
        const line = global.document.createElement('div');
        line.textContent = '请查看本机 IPv4 地址，然后在手机上访问 http://你的IPv4:3000';
        urlsEl.appendChild(line);
        return;
      }

      config.urls.forEach((url, index) => {
        const line = global.document.createElement('div');
        line.className = `url-line${index === 0 ? ' url-line-primary' : ''}`;
        line.textContent = url;
        urlsEl.appendChild(line);
      });
    }

    function loadItems(options = {}) {
      const force = Boolean(options.force);
      if (state.loadItemsPromise && !force) {
        return state.loadItemsPromise;
      }

      const requestToken = (state.itemsRequestToken || 0) + 1;
      state.itemsRequestToken = requestToken;

      const promise = ensureApprovedSession()
        .then(() => {
          renderItemsLoading?.();
          return fetchJson(`/api/items?${buildItemsQuery()}`);
        })
        .then((data) => {
          if (requestToken !== state.itemsRequestToken) {
            return state.items;
          }

          state.items = data.items || [];
          state.availableSenders = data.filters?.availableSenders || [];
          state.pagination = {
            page: data.pagination?.page || 1,
            pageSize: data.pagination?.pageSize || state.pagination?.pageSize || 50,
            totalItems: data.pagination?.totalItems || 0,
            totalPages: data.pagination?.totalPages || 1,
            hasPreviousPage: Boolean(data.pagination?.hasPreviousPage),
            hasNextPage: Boolean(data.pagination?.hasNextPage),
          };
          pruneSelection();
          renderVisibleItems();
          return state.items;
        })
        .finally(() => {
          if (state.loadItemsPromise === promise) {
            state.loadItemsPromise = null;
          }
        });

      state.loadItemsPromise = promise;
      return promise;
    }

    function loadStats() {
      if (state.loadStatsPromise) {
        return state.loadStatsPromise;
      }

      state.loadStatsPromise = ensureApprovedSession()
        .then(() => fetchJson('/api/stats'))
        .then((data) => {
          state.stats = data.stats || {};
          const groupedItems = getGroupedItems(getFilteredItems());
          dashboard?.renderStats(state.stats, createCurrentPeriodSummary(groupedItems));
          return state.stats;
        })
        .finally(() => {
          state.loadStatsPromise = null;
        });

      return state.loadStatsPromise;
    }

    async function refreshItemsAndStats() {
      await Promise.all([
        loadItems({ force: true }),
        loadStats(),
      ]);
    }

    async function patchItem(itemId, changes) {
      await ensureApprovedSession();
      await fetchJson(`/api/items/${encodeURIComponent(itemId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(changes),
      });

      await refreshItemsAndStats();
    }

    async function runBulkMetadataUpdate(ids, changes) {
      if (!ids.length) {
        throw new Error('请先选择记录。');
      }

      await ensureApprovedSession();
      await fetchJson('/api/items/bulk', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ids,
          ...changes,
        }),
      });

      await refreshItemsAndStats();
    }

    async function runBulkItemAction(ids, action) {
      await ensureApprovedSession();
      await fetchJson('/api/items/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ids,
          action,
        }),
      });

      await refreshItemsAndStats();
    }

    async function clearTrash() {
      await ensureApprovedSession();
      await fetchJson('/api/items/trash', {
        method: 'DELETE',
      });
      await refreshItemsAndStats();
    }

    function getDownloadFilename(contentDisposition, fallback = 'lan-share.zip') {
      if (!contentDisposition) {
        return fallback;
      }

      const encodedMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
      if (encodedMatch) {
        return decodeURIComponent(encodedMatch[1]);
      }

      const plainMatch = contentDisposition.match(/filename="([^"]+)"/i);
      if (plainMatch) {
        return plainMatch[1];
      }

      return fallback;
    }

    async function downloadSelectedFilesZip() {
      const selectedIds = getSelectedIds();
      const selectedFiles = getSelectedItems().filter((item) => item.file?.storedName);

      if (!selectedIds.length || !selectedFiles.length) {
        throw new Error('请先选择至少一个文件。');
      }

      batchDownloadZipBtn.disabled = true;

      try {
        await ensureApprovedSession();
        const response = await global.fetch('/api/downloads/zip', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ids: selectedIds,
          }),
        });

        if (!response.ok) {
          const rawText = await response.text();
          let message = `请求失败（${response.status}）。`;

          if (rawText) {
            try {
              const parsed = JSON.parse(rawText);
              message = parsed.error || message;
            } catch (_error) {
              message = rawText.replace(/<[^>]+>/g, ' ').trim() || message;
            }
          }

          throw new Error(message);
        }

        const blob = await response.blob();
        const filename = getDownloadFilename(
          response.headers.get('content-disposition'),
          `lan-share-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`,
        );
        const objectUrl = global.URL.createObjectURL(blob);
        const link = global.document.createElement('a');

        link.href = objectUrl;
        link.download = filename;
        global.document.body.appendChild(link);
        link.click();
        link.remove();
        global.setTimeout(() => {
          global.URL.revokeObjectURL(objectUrl);
        }, 1000);
      } finally {
        updateSelectionUI();
      }
    }

    return {
      loadConfig,
      loadItems,
      loadStats,
      refreshItemsAndStats,
      patchItem,
      runBulkMetadataUpdate,
      runBulkItemAction,
      clearTrash,
      downloadSelectedFilesZip,
    };
  }

  global.createLanShareDataManager = createLanShareDataManager;
}(window));
