(function attachLanShareOwnerTools(global) {
  function createLanShareOwnerTools({ fetchJson, onError, onImported, getShareBaseUrl }) {
    const root = document.querySelector('#ownerToolsDetails');
    const recoveryCodeValue = document.querySelector('#ownerRecoveryCodeValue');
    const rotateRecoveryCodeBtn = document.querySelector('#rotateRecoveryCodeBtn');
    const guestDropEnabledToggle = document.querySelector('#guestDropEnabledToggle');
    const guestDropLinkValue = document.querySelector('#guestDropLinkValue');
    const copyGuestDropLinkBtn = document.querySelector('#copyGuestDropLinkBtn');
    const rotateGuestDropLinkBtn = document.querySelector('#rotateGuestDropLinkBtn');
    const guestDropStatus = document.querySelector('#guestDropStatus');
    const cleanupTrashRetentionDays = document.querySelector('#cleanupTrashRetentionDays');
    const cleanupAccessLogRetentionDays = document.querySelector('#cleanupAccessLogRetentionDays');
    const cleanupMaxStoredAccessLogs = document.querySelector('#cleanupMaxStoredAccessLogs');
    const saveCleanupSettingsBtn = document.querySelector('#saveCleanupSettingsBtn');
    const runCleanupBtn = document.querySelector('#runCleanupBtn');
    const exportBackupBtn = document.querySelector('#exportBackupBtn');
    const importBackupInput = document.querySelector('#importBackupInput');
    const keepCurrentDeviceOwnerToggle = document.querySelector('#keepCurrentDeviceOwnerToggle');
    const importBackupBtn = document.querySelector('#importBackupBtn');
    const backupImportStatus = document.querySelector('#backupImportStatus');
    const ownerToolsStatus = document.querySelector('#ownerToolsStatus');
    const loadingStates = global.LanShareLoadingStates || null;
    const autoBackupPanel = global.createLanShareOwnerToolsAutoBackup
      ? global.createLanShareOwnerToolsAutoBackup({
          fetchJson,
          onError,
        })
      : null;

    let currentSession = null;
    let refreshPromise = null;

    function isOwnerSession(session = currentSession) {
      return Boolean(session?.allowed && session.device?.isOwner);
    }

    function setStatus(message) {
      ownerToolsStatus.textContent = message;
    }

    function setImportStatus(message) {
      backupImportStatus.textContent = message;
    }

    function setGuestDropStatus(message) {
      guestDropStatus.textContent = message;
    }

    function renderLoadingState() {
      loadingStates?.applyInlineSkeleton?.(recoveryCodeValue, { width: '16ch' });
      loadingStates?.applyInlineSkeleton?.(guestDropLinkValue, { width: '100%' });
      autoBackupPanel?.renderLoadingState?.();
      guestDropEnabledToggle.disabled = true;
      copyGuestDropLinkBtn.disabled = true;
      rotateGuestDropLinkBtn.disabled = true;
      saveCleanupSettingsBtn.disabled = true;
      runCleanupBtn.disabled = true;
      exportBackupBtn.disabled = true;
      importBackupBtn.disabled = true;
    }

    function confirmHighRisk(lines) {
      return global.confirm((Array.isArray(lines) ? lines : [lines]).join('\n'));
    }

    function getDownloadFilename(contentDisposition, fallback) {
      if (!contentDisposition) {
        return fallback;
      }

      const encodedMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
      if (encodedMatch) {
        return decodeURIComponent(encodedMatch[1]);
      }

      const plainMatch = contentDisposition.match(/filename="([^"]+)"/i);
      return plainMatch ? plainMatch[1] : fallback;
    }

    function hide() {
      root.hidden = true;
      autoBackupPanel?.hide?.();
      guestDropEnabledToggle.checked = false;
      guestDropEnabledToggle.disabled = true;
      copyGuestDropLinkBtn.disabled = true;
      rotateGuestDropLinkBtn.disabled = true;
      setStatus('仅主设备可修改这些设置。');
      setGuestDropStatus('关闭后，现有投递链接会立即失效。');
      setImportStatus('仅支持导入本应用导出的完整备份 ZIP。');
    }

    function buildGuestDropLink(token) {
      const fallbackBase = global.location.origin;
      const baseUrl = typeof getShareBaseUrl === 'function'
        ? (getShareBaseUrl() || fallbackBase)
        : fallbackBase;

      try {
        const url = new global.URL('/guest-drop.html', baseUrl);
        url.hash = `token=${encodeURIComponent(token || '')}`;
        return url.toString();
      } catch (_error) {
        return `${fallbackBase.replace(/\/$/, '')}/guest-drop.html#token=${encodeURIComponent(token || '')}`;
      }
    }

    function renderState(data) {
      const cleanupSettings = data.cleanupSettings || {};
      const guestDrop = data.guestDrop || {};
      const guestDropLink = buildGuestDropLink(guestDrop.token);
      autoBackupPanel?.renderState?.(data.autoBackup || {});
      recoveryCodeValue.textContent = data.recoveryCode || '未生成';
      guestDropEnabledToggle.disabled = false;
      guestDropEnabledToggle.checked = Boolean(guestDrop.enabled);
      guestDropLinkValue.textContent = guestDropLink;
      copyGuestDropLinkBtn.disabled = !guestDrop.enabled || !guestDrop.token;
      rotateGuestDropLinkBtn.disabled = !guestDrop.token;
      cleanupTrashRetentionDays.value = cleanupSettings.trashRetentionDays ?? 30;
      cleanupAccessLogRetentionDays.value = cleanupSettings.accessLogRetentionDays ?? 30;
      cleanupMaxStoredAccessLogs.value = cleanupSettings.maxStoredAccessLogs ?? 500;
      setStatus('自动清理已启用，可按需调整策略。');
      setGuestDropStatus(guestDrop.enabled ? '访客投递箱已启用，当前链接可直接分享。' : '关闭后，现有投递链接会立即失效。');
      setImportStatus('仅支持导入本应用导出的完整备份 ZIP。');
    }

    async function refresh() {
      if (!isOwnerSession()) {
        hide();
        return null;
      }

      if (refreshPromise) {
        return refreshPromise;
      }

      root.hidden = false;
      setStatus('正在加载主设备工具…');
      renderLoadingState();

      refreshPromise = fetchJson('/api/owner-tools')
        .then((data) => {
          renderState(data);
          return data;
        })
        .catch((error) => {
          setStatus(`读取主设备工具失败：${error.message}`);
          throw error;
        })
        .finally(() => {
          saveCleanupSettingsBtn.disabled = false;
          runCleanupBtn.disabled = false;
          exportBackupBtn.disabled = false;
          importBackupBtn.disabled = false;
          refreshPromise = null;
        });

      return refreshPromise;
    }

    async function saveCleanupSettings() {
      saveCleanupSettingsBtn.disabled = true;

      try {
        const response = await fetchJson('/api/owner-tools/cleanup', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            trashRetentionDays: cleanupTrashRetentionDays.value,
            accessLogRetentionDays: cleanupAccessLogRetentionDays.value,
            maxStoredAccessLogs: cleanupMaxStoredAccessLogs.value,
          }),
        });

        renderState({
          cleanupSettings: response.cleanupSettings,
          recoveryCode: recoveryCodeValue.textContent,
        });
        setStatus('自动清理设置已保存。');
      } catch (error) {
        onError(error);
      } finally {
        saveCleanupSettingsBtn.disabled = false;
      }
    }

    async function saveGuestDropSettings() {
      guestDropEnabledToggle.disabled = true;

      try {
        const response = await fetchJson('/api/owner-tools/guest-drop', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            enabled: guestDropEnabledToggle.checked,
          }),
        });

        renderState({
          ...await refresh(),
          guestDrop: response.guestDrop,
        });
      } finally {
        guestDropEnabledToggle.disabled = false;
      }
    }

    async function rotateGuestDropLink() {
      const confirmed = confirmHighRisk([
        '确定生成新的访客投递链接吗？',
        '旧链接会立即失效，已经发出去的链接将不能再使用。',
      ]);
      if (!confirmed) {
        return;
      }

      rotateGuestDropLinkBtn.disabled = true;

      try {
        const response = await fetchJson('/api/owner-tools/guest-drop/rotate', {
          method: 'POST',
        });
        renderState({
          ...await refresh(),
          guestDrop: response.guestDrop,
        });
        setGuestDropStatus('新的访客投递链接已生成，旧链接已失效。');
      } finally {
        rotateGuestDropLinkBtn.disabled = false;
      }
    }

    async function copyGuestDropLink() {
      const link = guestDropLinkValue.textContent.trim();
      if (!link || copyGuestDropLinkBtn.disabled) {
        return;
      }

      try {
        await global.navigator.clipboard.writeText(link);
        setGuestDropStatus('访客投递链接已复制，可直接分享。');
      } catch (_error) {
        throw new Error('复制访客投递链接失败，请手动复制。');
      }
    }

    async function rotateRecoveryCode() {
      rotateRecoveryCodeBtn.disabled = true;

      try {
        const confirmed = confirmHighRisk([
          '确定生成新的恢复码吗？',
          '旧恢复码会立刻失效，之前保存的恢复码将不能再用。',
          '请在生成后立刻把新恢复码保存到安全位置。',
        ]);
        if (!confirmed) {
          return;
        }

        const response = await fetchJson('/api/owner-tools/recovery-code/rotate', {
          method: 'POST',
        });
        recoveryCodeValue.textContent = response.recoveryCode || '未生成';
        setStatus('恢复码已更新，请立即妥善保存。');
      } catch (error) {
        onError(error);
      } finally {
        rotateRecoveryCodeBtn.disabled = false;
      }
    }

    async function runCleanup() {
      const confirmed = confirmHighRisk([
        '确定立即执行一次清理吗？',
        '这会按照当前策略清理共享回收站、日记回收站和访问日志。',
        '回收站里超过保留期限的内容会被彻底删除。',
      ]);
      if (!confirmed) {
        return;
      }

      runCleanupBtn.disabled = true;

      try {
        const response = await fetchJson('/api/owner-tools/run-cleanup', {
          method: 'POST',
        });
        const result = response.result || {};
        setStatus(`清理完成：共享回收站 ${result.deletedTrashCount || 0} 条，日记回收站 ${result.deletedJournalCount || 0} 篇，访问日志 ${((result.expiredAccessLogsRemoved || 0) + (result.trimmedAccessLogsRemoved || 0))} 条。`);
      } catch (error) {
        onError(error);
      } finally {
        runCleanupBtn.disabled = false;
      }
    }

    async function exportBackup() {
      exportBackupBtn.disabled = true;

      try {
        setStatus('正在生成完整备份…');
        const response = await fetch('/api/owner-tools/export-backup', {
          method: 'GET',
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
        const objectUrl = global.URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = objectUrl;
        link.download = getDownloadFilename(
          response.headers.get('content-disposition'),
          `lan-share-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`,
        );
        document.body.appendChild(link);
        link.click();
        link.remove();
        global.setTimeout(() => {
          global.URL.revokeObjectURL(objectUrl);
        }, 1000);
        setStatus('完整备份 ZIP 已开始下载。');
      } catch (error) {
        onError(error);
      } finally {
        exportBackupBtn.disabled = false;
      }
    }

    async function importBackup() {
      const file = importBackupInput.files?.[0];
      if (!file) {
        throw new Error('请先选择备份 ZIP 文件。');
      }

      const confirmed = global.confirm(
        keepCurrentDeviceOwnerToggle.checked
          ? [
              '确定导入并恢复这个备份吗？',
              '恢复前会先生成当前数据的恢复点。',
              '恢复后将保留当前设备为主设备，并用备份内容覆盖现有数据。',
            ].join('\n')
          : [
              '确定导入并恢复这个备份吗？',
              '恢复前会先生成当前数据的恢复点。',
              '恢复后当前设备可能失去主设备权限，且现有数据会被备份内容覆盖。',
            ].join('\n'),
      );
      if (!confirmed) {
        return;
      }

      importBackupBtn.disabled = true;

      try {
        setImportStatus('正在上传备份并恢复数据…');
        const formData = new FormData();
        formData.append('backup', file);
        formData.append('keepCurrentDeviceOwner', keepCurrentDeviceOwnerToggle.checked ? 'true' : 'false');

        const response = await fetch('/api/owner-tools/import-backup', {
          method: 'POST',
          body: formData,
        });

        const rawText = await response.text();
        let data = {};
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch (_error) {
          data = {};
        }

        if (!response.ok) {
          throw new Error(data.error || `请求失败（${response.status}）。`);
        }

        importBackupInput.value = '';
        const restorePointPath = data.result?.restorePoint?.outputPath || '已生成恢复点';
        setImportStatus(`备份已恢复。当前恢复点：${restorePointPath}`);
        setStatus('备份恢复完成，正在刷新页面…');

        if (typeof onImported === 'function') {
          await onImported(data);
          return;
        }

        global.location.reload();
      } catch (error) {
        setImportStatus(`导入失败：${error.message}`);
        onError(error);
      } finally {
        importBackupBtn.disabled = false;
      }
    }

    function setSession(session) {
      currentSession = session;

      if (!isOwnerSession(session)) {
        hide();
        return;
      }

      root.hidden = false;
      setStatus('正在加载主设备工具…');
    }

    rotateRecoveryCodeBtn.addEventListener('click', () => {
      rotateRecoveryCode().catch(onError);
    });

    guestDropEnabledToggle.addEventListener('change', () => {
      saveGuestDropSettings().catch(onError);
    });

    copyGuestDropLinkBtn.addEventListener('click', () => {
      copyGuestDropLink().catch(onError);
    });

    rotateGuestDropLinkBtn.addEventListener('click', () => {
      rotateGuestDropLink().catch(onError);
    });

    saveCleanupSettingsBtn.addEventListener('click', () => {
      saveCleanupSettings().catch(onError);
    });

    runCleanupBtn.addEventListener('click', () => {
      runCleanup().catch(onError);
    });

    exportBackupBtn.addEventListener('click', () => {
      exportBackup().catch(onError);
    });

    importBackupBtn.addEventListener('click', () => {
      importBackup().catch(onError);
    });

    hide();

    return {
      hide,
      refresh,
      setSession,
      isOwnerSession,
    };
  }

  global.createLanShareOwnerTools = createLanShareOwnerTools;
}(window));
