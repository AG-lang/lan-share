(function attachLanShareAccessStateBanner(global) {
  function createLanShareAccessStateBanner({
    root,
    badge,
    title,
    message,
    hint,
    illustration,
    refreshButton,
    list,
  }) {
    function setPrimaryButton(text, iconName = 'refresh') {
      if (!refreshButton) {
        return;
      }

      global.LanShareButtonIcons?.decorateButton?.(refreshButton, { iconName });

      if (global.LanShareButtonIcons?.setButtonLabel) {
        global.LanShareButtonIcons.setButtonLabel(refreshButton, text);
        return;
      }

      refreshButton.textContent = text;
    }

    function clearList() {
      if (!list) {
        return;
      }

      list.innerHTML = '';
      list.hidden = true;
    }

    function setTone(tone) {
      if (!root) {
        return;
      }

      root.className = `card access-state-banner tone-${tone}`;
      root.hidden = false;
      if (illustration) {
        illustration.innerHTML = '';
      }
    }

    function formatTime(value) {
      if (!value) {
        return '刚刚登记';
      }

      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '刚刚登记';
      }

      return new global.Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(date);
    }

    function parseClientSummary(userAgent) {
      const source = String(userAgent || '');
      const lower = source.toLowerCase();

      let platform = '未知设备';
      if (lower.includes('iphone')) {
        platform = 'iPhone';
      } else if (lower.includes('ipad')) {
        platform = 'iPad';
      } else if (lower.includes('android')) {
        platform = 'Android';
      } else if (lower.includes('windows')) {
        platform = 'Windows';
      } else if (lower.includes('mac os') || lower.includes('macintosh')) {
        platform = 'macOS';
      } else if (lower.includes('linux')) {
        platform = 'Linux';
      }

      let browser = '浏览器';
      if (lower.includes('edg/')) {
        browser = 'Edge';
      } else if (lower.includes('chrome/')) {
        browser = 'Chrome';
      } else if (lower.includes('safari/') && !lower.includes('chrome/')) {
        browser = 'Safari';
      } else if (lower.includes('firefox/')) {
        browser = 'Firefox';
      }

      return `${platform} · ${browser}`;
    }

    function renderPendingDevices(devices) {
      if (!list) {
        return;
      }

      list.innerHTML = '';

      const sortedDevices = [...devices].sort((left, right) => (
        new Date(right.lastSeenAt).getTime() - new Date(left.lastSeenAt).getTime()
      ));

      sortedDevices.slice(0, 3).forEach((device) => {
        const item = global.document.createElement('article');
        item.className = 'access-state-item';

        const head = global.document.createElement('div');
        head.className = 'access-state-item-head';

        const nameNode = global.document.createElement('strong');
        nameNode.className = 'access-state-item-name';
        nameNode.textContent = device.name || '未命名设备';
        head.appendChild(nameNode);

        const statusNode = global.document.createElement('span');
        statusNode.className = 'device-badge status-pending';
        statusNode.textContent = '待审批';
        head.appendChild(statusNode);
        item.appendChild(head);

        const metaNode = global.document.createElement('div');
        metaNode.className = 'access-state-item-meta';
        metaNode.textContent = `${parseClientSummary(device.userAgent)} · 最近活跃 ${formatTime(device.lastSeenAt)}`;
        item.appendChild(metaNode);

        if (device.lastIp) {
          const ipNode = global.document.createElement('div');
          ipNode.className = 'access-state-item-subtle';
          ipNode.textContent = `IP ${device.lastIp}`;
          item.appendChild(ipNode);
        }

        list.appendChild(item);
      });

      list.hidden = devices.length === 0;
    }

    function hide() {
      if (!root) {
        return;
      }

      clearList();
      root.hidden = true;
      root.className = 'card access-state-banner';
      setPrimaryButton('刷新状态', 'refresh');
      if (illustration) {
        illustration.innerHTML = '';
      }
    }

    function renderSessionState({ accessState }) {
      if (!root || !accessState) {
        return;
      }

      clearList();
      title.textContent = accessState.title;
      message.textContent = accessState.message;
      hint.textContent = accessState.hint;
      if (badge) {
        badge.textContent = accessState.shortLabel;
        badge.className = `device-badge access-state-badge tone-${accessState.tone}`;
      }
      setPrimaryButton('刷新状态', 'refresh');
      setTone(accessState.tone);
    }

    function renderOwnerSummary({ devices = [], error = null } = {}) {
      if (!root) {
        return;
      }

      const approvedCount = devices.filter((device) => device.status === 'approved').length;
      const pendingDevices = devices.filter((device) => device.status === 'pending');
      const blockedCount = devices.filter((device) => device.status === 'blocked').length;

      if (error) {
        clearList();
        if (badge) {
          badge.textContent = '主设备';
          badge.className = 'device-badge access-state-badge tone-neutral';
        }
        title.textContent = '设备审批摘要暂不可用';
        message.textContent = '当前设备仍是主设备，但侧边栏摘要刚刚读取失败。';
        hint.textContent = '可点击“前往审批”查看完整设备列表，并在管理区直接处理。';
        setPrimaryButton('前往审批', 'device');
        setTone('neutral');
        return;
      }

      if (pendingDevices.length > 0) {
        if (badge) {
          badge.textContent = `待审批 ${pendingDevices.length}`;
          badge.className = 'device-badge access-state-badge tone-pending';
        }
        title.textContent = pendingDevices.length === 1
          ? '有 1 台设备待审批'
          : `有 ${pendingDevices.length} 台设备待审批`;
        message.textContent = '下面显示最近登记但尚未批准的设备，方便你在右侧先快速判断。';
        hint.textContent = blockedCount > 0
          ? `另外有 ${blockedCount} 台已阻止设备；完整操作请到“管理 → 设备审批”。`
          : '可点击“前往审批”直接跳到设备审批区，执行批准或阻止。';
        renderPendingDevices(pendingDevices);
        setPrimaryButton('前往审批', 'device');
        setTone('pending');
        return;
      }

      clearList();
      if (badge) {
        badge.textContent = '主设备';
        badge.className = 'device-badge access-state-badge tone-approved';
      }
      title.textContent = '当前设备是主设备';
      message.textContent = '暂无待审批设备；新的设备一旦登记，会优先显示在这里。';
      hint.textContent = blockedCount > 0
        ? `当前已批准 ${approvedCount} 台设备，另有 ${blockedCount} 台已阻止设备。`
        : `当前已批准 ${approvedCount} 台设备，可在“管理 → 设备审批”查看完整名单。`;
      setPrimaryButton('前往审批', 'device');
      setTone('approved');
    }

    return {
      hide,
      renderSessionState,
      renderOwnerSummary,
    };
  }

  global.createLanShareAccessStateBanner = createLanShareAccessStateBanner;
}(window));
