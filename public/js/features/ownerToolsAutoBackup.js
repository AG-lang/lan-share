(function attachLanShareOwnerToolsAutoBackup(global) {
  function createLanShareOwnerToolsAutoBackup({ fetchJson, onError }) {
    const enabledToggle = document.querySelector('#autoBackupEnabledToggle');
    const intervalDaysInput = document.querySelector('#autoBackupIntervalDays');
    const directoryValue = document.querySelector('#autoBackupDirectoryValue');
    const openFolderBtn = document.querySelector('#openAutoBackupFolderBtn');
    const lastRunValue = document.querySelector('#autoBackupLastRunValue');
    const lastRunMeta = document.querySelector('#autoBackupLastRunMeta');
    const nextRunValue = document.querySelector('#autoBackupNextRunValue');
    const errorMessage = document.querySelector('#autoBackupErrorMessage');
    const status = document.querySelector('#autoBackupStatus');
    const saveBtn = document.querySelector('#saveAutoBackupSettingsBtn');
    const runBtn = document.querySelector('#runAutoBackupBtn');
    const filesList = document.querySelector('#autoBackupFilesList');

    const buttonLoading = global.LanShareButtonLoading || null;
    const loadingStates = global.LanShareLoadingStates || null;
    const toasts = global.LanShareToasts || null;
    const emptyStates = global.LanShareEmptyStates || null;

    let filesPromise = null;

    function formatDateTime(value) {
      if (!value) {
        return '尚未执行';
      }

      const parsed = new Date(value);
      if (!Number.isFinite(parsed.getTime())) {
        return '时间无效';
      }

      return parsed.toLocaleString();
    }

    function formatBytes(bytes) {
      const value = Number(bytes) || 0;
      if (value <= 0) {
        return '0 B';
      }

      if (value < 1024) {
        return `${value} B`;
      }

      const units = ['KB', 'MB', 'GB'];
      let size = value / 1024;
      let index = 0;

      while (size >= 1024 && index < units.length - 1) {
        size /= 1024;
        index += 1;
      }

      return `${size.toFixed(size >= 100 ? 0 : 1)} ${units[index]}`;
    }

    function setStatus(message) {
      status.textContent = message;
    }

    function createFileItem(file) {
      const card = global.document.createElement('article');
      card.className = 'access-log-summary-card';

      const head = global.document.createElement('div');
      head.className = 'access-log-summary-head';

      const title = global.document.createElement('strong');
      title.textContent = file.name;
      head.appendChild(title);

      const badge = global.document.createElement('span');
      badge.className = 'device-badge platform';
      badge.textContent = formatBytes(file.size);
      head.appendChild(badge);
      card.appendChild(head);

      const facts = global.document.createElement('div');
      facts.className = 'access-log-summary-facts';

      const createdAt = global.document.createElement('div');
      createdAt.className = 'device-fact';
      createdAt.innerHTML = `<span class="device-fact-label">生成时间</span><strong class="device-fact-value">${formatDateTime(file.createdAt)}</strong>`;
      facts.appendChild(createdAt);

      const fullPath = global.document.createElement('div');
      fullPath.className = 'device-fact';
      fullPath.innerHTML = `<span class="device-fact-label">文件路径</span><strong class="device-fact-value">${file.path}</strong>`;
      facts.appendChild(fullPath);

      card.appendChild(facts);

      const actions = global.document.createElement('div');
      actions.className = 'device-actions';

      const downloadBtn = global.document.createElement('button');
      downloadBtn.type = 'button';
      downloadBtn.className = 'secondary small-btn';
      downloadBtn.textContent = '下载';
      global.LanShareButtonIcons?.decorateButton?.(downloadBtn, { iconName: 'download' });
      downloadBtn.addEventListener('click', () => {
        const link = global.document.createElement('a');
        link.href = `/api/owner-tools/auto-backup/files/${encodeURIComponent(file.name)}/download`;
        global.document.body.appendChild(link);
        link.click();
        link.remove();
      });
      actions.appendChild(downloadBtn);

      const copyPathBtn = global.document.createElement('button');
      copyPathBtn.type = 'button';
      copyPathBtn.className = 'secondary small-btn';
      copyPathBtn.textContent = '复制路径';
      global.LanShareButtonIcons?.decorateButton?.(copyPathBtn, { iconName: 'copy' });
      copyPathBtn.addEventListener('click', async () => {
        try {
          await global.navigator.clipboard.writeText(file.path);
          toasts?.success?.('备份文件路径已复制。', {
            title: '已复制',
            iconName: 'copy',
          });
        } catch (_error) {
          onError(new Error('复制备份文件路径失败，请手动复制。'));
        }
      });
      actions.appendChild(copyPathBtn);

      card.appendChild(actions);
      return card;
    }

    function renderFiles(files) {
      filesList.innerHTML = '';

      if (!Array.isArray(files) || !files.length) {
        if (emptyStates?.createEmptyState) {
          filesList.appendChild(emptyStates.createEmptyState({
            iconName: 'backup',
            title: '还没有自动备份文件',
            message: '计划执行或手动运行一次后，这里会列出最近生成的自动备份。',
            tone: 'neutral',
          }));
          return;
        }

        filesList.innerHTML = '<p class="empty">还没有自动备份文件。</p>';
        return;
      }

      const fragment = global.document.createDocumentFragment();
      files.forEach((file) => {
        fragment.appendChild(createFileItem(file));
      });
      filesList.appendChild(fragment);
    }

    async function refreshFiles() {
      if (filesPromise) {
        return filesPromise;
      }

      loadingStates?.renderSkeletonList?.(filesList, { count: 2, kind: 'panel' });

      filesPromise = fetchJson('/api/owner-tools/auto-backup/files')
        .then((data) => {
          renderFiles(data.files || []);
          return data.files || [];
        })
        .finally(() => {
          filesPromise = null;
        });

      return filesPromise;
    }

    function renderLoadingState() {
      loadingStates?.applyInlineSkeleton?.(directoryValue, { width: '100%' });
      loadingStates?.applyInlineSkeleton?.(lastRunValue, { width: '14ch' });
      loadingStates?.applyInlineSkeleton?.(nextRunValue, { width: '14ch' });
      loadingStates?.renderSkeletonList?.(filesList, { count: 2, kind: 'panel' });
      enabledToggle.disabled = true;
      intervalDaysInput.disabled = true;
      openFolderBtn.disabled = true;
      saveBtn.disabled = true;
      runBtn.disabled = true;
      setStatus('正在加载自动备份计划…');
    }

    function hide() {
      enabledToggle.checked = false;
      enabledToggle.disabled = true;
      intervalDaysInput.value = 7;
      intervalDaysInput.disabled = true;
      directoryValue.textContent = '仅主设备可查看';
      filesList.innerHTML = '<p class="empty">仅主设备可查看自动备份记录。</p>';
      lastRunValue.textContent = '尚未执行';
      lastRunMeta.textContent = '首次启用后会按计划执行。';
      nextRunValue.textContent = '尚未安排';
      errorMessage.textContent = '当前没有自动备份错误。';
      openFolderBtn.disabled = true;
      saveBtn.disabled = true;
      runBtn.disabled = true;
      setStatus('仅主设备可配置自动备份计划。');
    }

    function renderState(autoBackup = {}) {
      enabledToggle.disabled = false;
      intervalDaysInput.disabled = false;
      openFolderBtn.disabled = false;
      enabledToggle.checked = Boolean(autoBackup.enabled);
      intervalDaysInput.value = autoBackup.intervalDays ?? 7;
      directoryValue.textContent = autoBackup.directory || '未配置';
      lastRunValue.textContent = autoBackup.lastSuccessfulBackupAt
        ? formatDateTime(autoBackup.lastSuccessfulBackupAt)
        : '尚未执行';
      lastRunMeta.textContent = autoBackup.lastBackupPath
        ? `${autoBackup.lastBackupPath} · ${formatBytes(autoBackup.lastBackupSize)}`
        : '首次启用后会按计划执行。';
      nextRunValue.textContent = autoBackup.enabled
        ? formatDateTime(autoBackup.nextBackupAt)
        : '自动备份已关闭';
      errorMessage.textContent = autoBackup.lastError
        ? `最近一次失败：${autoBackup.lastError}`
        : '当前没有自动备份错误。';
      saveBtn.disabled = false;
      runBtn.disabled = false;
      setStatus(
        autoBackup.enabled
          ? `自动备份已启用：每 ${autoBackup.intervalDays || 7} 天执行一次。`
          : '自动备份已关闭，可随时重新启用。',
      );

      refreshFiles().catch(onError);
    }

    async function saveSettings() {
      const stopLoading = buttonLoading?.start?.(saveBtn, {
        label: '保存中…',
        iconName: 'refresh',
      }) || (() => {
        saveBtn.disabled = true;
      });

      try {
        const response = await fetchJson('/api/owner-tools/auto-backup', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            enabled: enabledToggle.checked,
            intervalDays: intervalDaysInput.value,
          }),
        });
        renderState(response.autoBackup);
        toasts?.success?.('自动备份计划已保存。', {
          title: '已保存',
          iconName: 'backup',
        });
      } finally {
        stopLoading();
      }
    }

    async function runNow() {
      const stopLoading = buttonLoading?.start?.(runBtn, {
        label: '执行中…',
        iconName: 'refresh',
      }) || (() => {
        runBtn.disabled = true;
      });

      try {
        const response = await fetchJson('/api/owner-tools/auto-backup/run', {
          method: 'POST',
        });
        renderState(response.autoBackup);
        setStatus(`自动备份已生成：${response.backupFile?.outputPath || '已完成'}`);
        toasts?.success?.('自动备份已完成。', {
          title: '备份完成',
          iconName: 'backup',
        });
      } catch (error) {
        onError(error);
      } finally {
        stopLoading();
      }
    }

    async function openFolder() {
      const stopLoading = buttonLoading?.start?.(openFolderBtn, {
        label: '打开中…',
        iconName: 'refresh',
      }) || (() => {
        openFolderBtn.disabled = true;
      });

      try {
        const response = await fetchJson('/api/owner-tools/auto-backup/open-folder', {
          method: 'POST',
        });
        toasts?.success?.(`已在主机上打开备份目录：${response.directory}`, {
          title: '目录已打开',
          iconName: 'folder',
          duration: 3200,
        });
      } finally {
        stopLoading();
      }
    }

    saveBtn.addEventListener('click', () => {
      saveSettings().catch(onError);
    });

    runBtn.addEventListener('click', () => {
      runNow().catch(onError);
    });

    openFolderBtn.addEventListener('click', () => {
      openFolder().catch(onError);
    });

    hide();

    return {
      hide,
      renderLoadingState,
      renderState,
      refreshFiles,
    };
  }

  global.createLanShareOwnerToolsAutoBackup = createLanShareOwnerToolsAutoBackup;
}(window));
