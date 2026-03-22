(function attachLanShareFeedViewManager(global) {
  function createLanShareFeedViewManager({
    state,
    grouping,
    dashboard,
    searchInput,
    senderFilter,
    typeFilter,
    activeViewBtn,
    trashViewBtn,
    clearTrashBtn,
    recordDangerPanel,
    groupBySelect,
    todoFilter,
    tagFilterInput,
    dateFromInput,
    dateToInput,
    pinnedOnlyToggle,
    favoriteOnlyToggle,
    pageSizeSelect,
    prevPageBtn,
    pageIndicator,
    nextPageBtn,
    feedMeta,
    renderItems,
    updateSelectionUI,
  }) {
    const fileKinds = global.LanShareFileKinds || {
      getItemKind(item) {
        return item?.type === 'message' ? 'message' : 'file';
      },
      getItemKindLabel(kind) {
        return kind === 'message' ? '文字' : '文件';
      },
    };

    function getItemKind(item) {
      return fileKinds.getItemKind(item);
    }

    function getTodoStatusLabel(todoStatus) {
      if (todoStatus === 'todo') {
        return '待处理';
      }

      if (todoStatus === 'doing') {
        return '处理中';
      }

      if (todoStatus === 'done') {
        return '已完成';
      }

      return '普通记录';
    }

    function normalizeTagsInput(tags) {
      if (Array.isArray(tags)) {
        return tags;
      }

      return String(tags || '').split(/[\n,，]/);
    }

    function parseTags(tags) {
      const uniqueTags = new Map();

      normalizeTagsInput(tags).forEach((tag) => {
        const cleaned = String(tag || '').trim().slice(0, 20);
        if (!cleaned) {
          return;
        }

        const key = cleaned.toLowerCase();
        if (!uniqueTags.has(key) && uniqueTags.size < 8) {
          uniqueTags.set(key, cleaned);
        }
      });

      return [...uniqueTags.values()];
    }

    function createItemTags(item) {
      const tags = [];

      if (item.pinned) {
        tags.push({ text: '置顶', className: 'item-tag' });
      }

      if (item.favorite) {
        tags.push({ text: '收藏', className: 'item-tag favorite' });
      }

      if (item.todoStatus && item.todoStatus !== 'none') {
        tags.push({
          text: getTodoStatusLabel(item.todoStatus),
          className: `item-tag ${item.todoStatus}`,
        });
      }

      if (state.currentView === 'trash' || item.deletedAt) {
        tags.push({ text: '回收站', className: 'item-tag trash' });
      }

      if (item.type === 'file') {
        tags.push({
          text: fileKinds.getItemKindLabel(getItemKind(item)),
          className: 'item-tag',
        });

        if (item.file?.duplicateCount) {
          tags.push({
            text: `重复 ${item.file.duplicateCount}`,
            className: 'item-tag duplicate',
          });
        }
      }

      (item.tags || []).forEach((tag) => {
        tags.push({
          text: `#${tag}`,
          className: 'item-tag label',
        });
      });

      return tags;
    }

    function getFilteredItems() {
      return state.items;
    }

    function getGroupedItems(items) {
      if (!grouping?.groupItems) {
        return [{
          key: 'all-items',
          label: '全部记录',
          items,
        }];
      }

      return grouping.groupItems(items, state.groupBy);
    }

    function createCurrentPeriodSummary(groups) {
      const periodLabel = grouping?.getPeriodLabel(state.groupBy) || '按日';
      const isPageScoped = Number(state.pagination?.totalPages || 1) > 1;

      if (!groups.length) {
        return {
          periodLabel,
          groupLabel: '暂无记录',
          itemCount: 0,
          activeCount: 0,
          trashCount: 0,
          pinnedCount: 0,
          favoriteCount: 0,
          senderCount: 0,
          isPageScoped,
        };
      }

      const currentGroup = groups[0];
      const currentItems = currentGroup.items || [];
      const senderCount = new Set(currentItems.map((item) => item.sender).filter(Boolean)).size;

      return {
        periodLabel,
        groupLabel: currentGroup.label,
        itemCount: currentItems.length,
        activeCount: state.currentView === 'trash' ? 0 : currentItems.length,
        trashCount: state.currentView === 'trash' ? currentItems.length : 0,
        pinnedCount: currentItems.filter((item) => item.pinned).length,
        favoriteCount: currentItems.filter((item) => item.favorite).length,
        senderCount,
        isPageScoped,
      };
    }

    function updateViewControls() {
      activeViewBtn.classList.toggle('is-active', state.currentView === 'active');
      trashViewBtn.classList.toggle('is-active', state.currentView === 'trash');
      if (recordDangerPanel) {
        recordDangerPanel.hidden = state.currentView !== 'trash';
        if (state.currentView !== 'trash') {
          recordDangerPanel.open = false;
        }
      }
      clearTrashBtn.hidden = state.currentView !== 'trash';
      clearTrashBtn.disabled = state.currentView !== 'trash' || !state.items.length;

      searchInput.value = state.searchQuery;
      typeFilter.value = state.typeFilter;
      groupBySelect.value = state.groupBy;
      todoFilter.value = state.todoFilter;
      tagFilterInput.value = state.tagFilter;
      dateFromInput.value = state.dateFrom;
      dateToInput.value = state.dateTo;
      pinnedOnlyToggle.checked = Boolean(state.pinnedOnly);
      favoriteOnlyToggle.checked = Boolean(state.favoriteOnly);

      if (pageSizeSelect) {
        pageSizeSelect.value = String(state.pagination?.pageSize || 50);
      }

      if (pageIndicator) {
        const page = state.pagination?.page || 1;
        const totalPages = state.pagination?.totalPages || 1;
        const totalItems = state.pagination?.totalItems || 0;
        pageIndicator.textContent = totalItems
          ? `第 ${page} / ${totalPages} 页`
          : '暂无分页';
      }

      if (prevPageBtn) {
        prevPageBtn.disabled = !state.pagination?.hasPreviousPage;
      }

      if (nextPageBtn) {
        nextPageBtn.disabled = !state.pagination?.hasNextPage;
      }
    }

    function updateSenderFilterOptions() {
      const selectedValue = state.senderFilter;
      const senderValues = [...new Set((state.availableSenders || []).filter(Boolean))]
        .sort((left, right) => left.localeCompare(right, 'zh-CN'));

      if (selectedValue && selectedValue !== 'all' && !senderValues.includes(selectedValue)) {
        senderValues.unshift(selectedValue);
      }

      senderFilter.innerHTML = '<option value="all">全部发送人</option>';

      senderValues.forEach((sender) => {
        const option = global.document.createElement('option');
        option.value = sender;
        option.textContent = sender;
        senderFilter.appendChild(option);
      });

      if (selectedValue === 'all' || senderValues.includes(selectedValue)) {
        senderFilter.value = selectedValue;
        return;
      }

      state.senderFilter = 'all';
      senderFilter.value = 'all';
    }

    function updateFeedMetaText(filteredItems, groups) {
      const viewLabel = state.currentView === 'trash' ? '回收站' : '共享区';
      const periodLabel = grouping?.getPeriodLabel(state.groupBy) || '按日';
      const totalItems = state.pagination?.totalItems ?? filteredItems.length;
      const page = state.pagination?.page || 1;
      const totalPages = state.pagination?.totalPages || 1;

      if (!totalItems) {
        feedMeta.textContent = `${viewLabel}${periodLabel}暂无记录。`;
        return;
      }

      if (!filteredItems.length) {
        feedMeta.textContent = `${viewLabel}${periodLabel}共有 ${totalItems} 条结果，但当前页暂无记录。`;
        return;
      }

      const pageText = totalPages > 1
        ? `第 ${page} / ${totalPages} 页，本页 ${filteredItems.length} 条`
        : `共 ${filteredItems.length} 条`;

      feedMeta.textContent = `${viewLabel}${periodLabel}${pageText}，筛选命中 ${totalItems} 条，分为 ${groups.length} 组。`;
    }

    function renderVisibleItems() {
      updateViewControls();
      updateSenderFilterOptions();
      const filteredItems = getFilteredItems();
      const groups = getGroupedItems(filteredItems);
      updateFeedMetaText(filteredItems, groups);
      if (state.stats) {
        dashboard?.renderStats(state.stats, createCurrentPeriodSummary(groups));
      }
      renderItems(groups);
      updateSelectionUI(filteredItems);
    }

    return {
      parseTags,
      createItemTags,
      getFilteredItems,
      getGroupedItems,
      createCurrentPeriodSummary,
      updateViewControls,
      renderVisibleItems,
    };
  }

  global.createLanShareFeedViewManager = createLanShareFeedViewManager;
}(window));
