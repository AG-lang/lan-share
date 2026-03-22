(function attachLanShareSelectionManager(global) {
  function createLanShareSelectionManager({
    state,
    getFilteredItems,
    renderVisibleItems,
    selectionSummary,
    selectVisibleBtn,
    clearSelectionBtn,
    recordBatchDetails,
    recordBatchTitle,
    recordBatchHint,
    applyBatchTodoBtn,
    batchTagsInput,
    addBatchTagsBtn,
    replaceBatchTagsBtn,
    clearBatchTagsBtn,
    batchDownloadZipBtn,
    batchTrashBtn,
    batchRestoreBtn,
    batchDeleteBtn,
  }) {
    let hadSelection = false;

    function toggleSelectedItem(itemId, selected) {
      if (selected) {
        state.selectedItemIds.add(itemId);
      } else {
        state.selectedItemIds.delete(itemId);
      }
    }

    function getSelectedIds() {
      return [...state.selectedItemIds];
    }

    function getSelectedItems() {
      const selectedIdSet = new Set(getSelectedIds());
      return state.items.filter((item) => selectedIdSet.has(item.id));
    }

    function getVisibleFilteredItems() {
      return getFilteredItems();
    }

    function pruneSelection() {
      const existingIdSet = new Set(state.items.map((item) => item.id));
      state.selectedItemIds.forEach((itemId) => {
        if (!existingIdSet.has(itemId)) {
          state.selectedItemIds.delete(itemId);
        }
      });
    }

    function updateSelectionUI(filteredItems = getVisibleFilteredItems()) {
      const selectedCount = state.selectedItemIds.size;
      const visibleIds = filteredItems.map((item) => item.id);
      const visibleSelectedCount = visibleIds.filter((id) => state.selectedItemIds.has(id)).length;
      const hasSelection = selectedCount > 0;
      const inTrash = state.currentView === 'trash';
      const selectedFileCount = getSelectedItems().filter((item) => item.file?.storedName).length;

      selectionSummary.textContent = hasSelection
        ? `已选 ${selectedCount} 条（当前筛选结果命中 ${visibleSelectedCount} 条）`
        : '未选择记录';

      if (recordBatchDetails) {
        recordBatchDetails.hidden = !hasSelection;
        if (!hasSelection) {
          recordBatchDetails.open = false;
        }
      }

      if (recordBatchTitle) {
        recordBatchTitle.textContent = hasSelection
          ? `批量处理（${selectedCount}）`
          : '批量处理';
      }

      if (recordBatchHint) {
        recordBatchHint.textContent = hasSelection
          ? '可批量改状态、打标签、打包或回收'
          : '选择记录后显示';
      }

      selectVisibleBtn.disabled = !filteredItems.length || visibleSelectedCount === filteredItems.length;
      clearSelectionBtn.disabled = !hasSelection;
      applyBatchTodoBtn.disabled = !hasSelection;
      batchTagsInput.disabled = !hasSelection;
      addBatchTagsBtn.disabled = !hasSelection;
      replaceBatchTagsBtn.disabled = !hasSelection;
      clearBatchTagsBtn.disabled = !hasSelection;
      batchDownloadZipBtn.disabled = !selectedFileCount;
      batchDownloadZipBtn.textContent = selectedFileCount
        ? `打包下载 ZIP（${selectedFileCount} 个文件）`
        : '打包下载 ZIP';
      batchTrashBtn.hidden = inTrash;
      batchTrashBtn.disabled = !hasSelection || inTrash;
      batchRestoreBtn.hidden = !inTrash;
      batchDeleteBtn.hidden = !inTrash;
      batchRestoreBtn.disabled = !hasSelection || !inTrash;
      batchDeleteBtn.disabled = !hasSelection || !inTrash;

      if (!hadSelection && hasSelection && recordBatchDetails && global.matchMedia?.('(max-width: 840px)').matches) {
        recordBatchDetails.open = true;
      }
      hadSelection = hasSelection;
    }

    function clearSelection() {
      state.selectedItemIds.clear();
      updateSelectionUI();
      renderVisibleItems();
    }

    return {
      toggleSelectedItem,
      clearSelection,
      getSelectedIds,
      getSelectedItems,
      getVisibleFilteredItems,
      pruneSelection,
      updateSelectionUI,
    };
  }

  global.createLanShareSelectionManager = createLanShareSelectionManager;
}(window));
