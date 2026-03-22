(function attachLanShareDashboard(global) {
  function createLanShareDashboard({ formatBytes, onError }) {
    const statsActiveCount = document.querySelector('#statsActiveCount');
    const statsTrashCount = document.querySelector('#statsTrashCount');
    const statsPinnedCount = document.querySelector('#statsPinnedCount');
    const statsFavoriteCount = document.querySelector('#statsFavoriteCount');
    const statsApprovedDevices = document.querySelector('#statsApprovedDevices');
    const statsStorageBytes = document.querySelector('#statsStorageBytes');
    const statsFootnote = document.querySelector('#statsFootnote');
    const primaryShareUrl = document.querySelector('#primaryShareUrl');
    const copyShareUrlBtn = document.querySelector('#copyShareUrlBtn');
    const shareQrImage = document.querySelector('#shareQrImage');
    const shareQrPlaceholder = document.querySelector('#shareQrPlaceholder');
    const appBuildBadge = document.querySelector('#appBuildBadge');

    let currentShareUrl = '';

    global.LanShareButtonIcons?.decorateButton?.(copyShareUrlBtn, { iconName: 'copy' });

    function setStatsValues(values) {
      statsActiveCount.textContent = values.activeCount;
      statsTrashCount.textContent = values.trashCount;
      statsPinnedCount.textContent = values.pinnedCount;
      statsFavoriteCount.textContent = values.favoriteCount;
      statsApprovedDevices.textContent = values.approvedDevices;
      statsStorageBytes.textContent = values.storageBytes;
    }

    function createGlobalFootnote(devices, storage) {
      return `全局待批准设备 ${devices.pendingCount || 0} 台，数据库 ${formatBytes(storage.databaseBytes || 0)}。`;
    }

    function formatBuildTime(value, options = {}) {
      if (!value) {
        return '未知';
      }

      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '未知';
      }

      const formatter = new global.Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        ...(options.includeYear ? { year: 'numeric' } : {}),
      });

      return formatter.format(date);
    }

    function renderBuildInfo(buildInfo) {
      if (!appBuildBadge) {
        return;
      }

      if (!buildInfo?.appVersion && !buildInfo?.builtAt) {
        appBuildBadge.hidden = true;
        return;
      }

      const shortBuiltAt = formatBuildTime(buildInfo.builtAt);
      const fullBuiltAt = formatBuildTime(buildInfo.builtAt, { includeYear: true });

      appBuildBadge.hidden = false;
      appBuildBadge.textContent = `前端 v${buildInfo.appVersion || '--'} · ${shortBuiltAt}`;
      appBuildBadge.title = [
        `前端版本：v${buildInfo.appVersion || '--'}`,
        `资源版本：${buildInfo.assetVersion || '--'}`,
        `构建时间：${fullBuiltAt}`,
        '排查缓存时，确认两台设备看到的是同一个构建时间。',
      ].join('\n');

      global.__lanShareBuildInfo = buildInfo;
    }

    function renderConfig(config) {
      currentShareUrl = config.primaryUrl || config.urls?.[0] || '';
      primaryShareUrl.textContent = currentShareUrl || '未找到可分享地址';
      copyShareUrlBtn.disabled = !currentShareUrl;
      renderBuildInfo(config.buildInfo);

      if (config.qrCodeDataUrl) {
        shareQrImage.src = config.qrCodeDataUrl;
        shareQrImage.hidden = false;
        shareQrPlaceholder.hidden = true;
        return;
      }

      shareQrImage.hidden = true;
      shareQrPlaceholder.hidden = false;
      shareQrPlaceholder.textContent = '暂时无法生成二维码，请复制右侧地址。';
    }

    function renderStats(stats, periodSummary = null) {
      const items = stats.items || {};
      const devices = stats.devices || {};
      const storage = stats.storage || {};
      const effectiveItems = periodSummary
        ? {
            activeCount: periodSummary.activeCount,
            trashCount: periodSummary.trashCount,
            pinnedCount: periodSummary.pinnedCount,
            favoriteCount: periodSummary.favoriteCount,
          }
        : items;

      setStatsValues({
        activeCount: String(effectiveItems.activeCount || 0),
        trashCount: String(effectiveItems.trashCount || 0),
        pinnedCount: String(effectiveItems.pinnedCount || 0),
        favoriteCount: String(effectiveItems.favoriteCount || 0),
        approvedDevices: String(devices.approvedCount || 0),
        storageBytes: formatBytes(storage.totalBytes || 0),
      });

      if (periodSummary) {
        const globalFootnote = createGlobalFootnote(devices, storage);
        const itemScopeLabel = periodSummary.isPageScoped ? '本页' : '全部';

        if (periodSummary.itemCount > 0) {
          statsFootnote.textContent = `当前${periodSummary.periodLabel}，${periodSummary.groupLabel}，${itemScopeLabel} ${periodSummary.itemCount} 条记录，发送人 ${periodSummary.senderCount} 位。${globalFootnote}`;
          return;
        }

        statsFootnote.textContent = `当前${periodSummary.periodLabel}暂无记录。${globalFootnote}`;
        return;
      }

      statsFootnote.textContent = `总记录 ${items.totalCount || 0} 条，${createGlobalFootnote(devices, storage)}`;
    }

    function clearStats(message) {
      setStatsValues({
        activeCount: '--',
        trashCount: '--',
        pinnedCount: '--',
        favoriteCount: '--',
        approvedDevices: '--',
        storageBytes: '--',
      });

      statsFootnote.textContent = message;
    }

    copyShareUrlBtn.addEventListener('click', async () => {
      if (!currentShareUrl) {
        return;
      }

      try {
        await global.navigator.clipboard.writeText(currentShareUrl);
        if (global.LanShareButtonIcons?.setButtonLabel) {
          global.LanShareButtonIcons.setButtonLabel(copyShareUrlBtn, '已复制');
        } else {
          copyShareUrlBtn.textContent = '已复制';
        }
        global.setTimeout(() => {
          if (global.LanShareButtonIcons?.setButtonLabel) {
            global.LanShareButtonIcons.setButtonLabel(copyShareUrlBtn, '复制地址');
          } else {
            copyShareUrlBtn.textContent = '复制地址';
          }
        }, 1600);
      } catch (_error) {
        onError(new Error('复制地址失败，请手动长按或选中文本复制。'));
      }
    });

    return {
      renderConfig,
      renderStats,
      clearStats,
      getCurrentShareUrl() {
        return currentShareUrl;
      },
    };
  }

  global.createLanShareDashboard = createLanShareDashboard;
}(window));
