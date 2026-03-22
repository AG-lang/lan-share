(function attachLanShareDeviceAdmin(global) {
  function createStatusLabel(status) {
    if (status === 'approved') {
      return '已批准';
    }

    if (status === 'blocked') {
      return '已阻止';
    }

    return '待批准';
  }

  function createEventLabel(event) {
    const labels = {
      allowed: '已访问',
      pending: '待批准',
      blocked: '已阻止',
      'auto-approved': '自动批准',
      'device-approved': '批准设备',
      'device-pending': '改回待批准',
      'device-blocked': '阻止设备',
      'owner-transferred': '转移主设备',
      'owner-recovered': '恢复为主设备',
      'owner-retained-after-restore': '导入后保留主设备',
    };

    return labels[event] || event;
  }

  function formatTime(value) {
    if (!value) {
      return '暂无';
    }

    return new Date(value).toLocaleString();
  }

  function formatRelativeTime(value) {
    if (!value) {
      return '暂无';
    }

    const diffMs = Date.now() - new Date(value).getTime();
    if (!Number.isFinite(diffMs)) {
      return formatTime(value);
    }

    const diffMinutes = Math.floor(diffMs / (60 * 1000));
    if (diffMinutes < 1) {
      return '刚刚';
    }

    if (diffMinutes < 60) {
      return `${diffMinutes} 分钟前`;
    }

    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      return `${diffHours} 小时前`;
    }

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} 天前`;
  }

  function parseClientInfo(userAgent) {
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

    let browser = '未知浏览器';
    if (lower.includes('edg/')) {
      browser = 'Edge';
    } else if (lower.includes('chrome/')) {
      browser = 'Chrome';
    } else if (lower.includes('safari/') && !lower.includes('chrome/')) {
      browser = 'Safari';
    } else if (lower.includes('firefox/')) {
      browser = 'Firefox';
    }

    const deviceType = /iphone|ipad|android|mobile/i.test(source) ? 'mobile' : 'desktop';
    return {
      platform,
      browser,
      deviceType,
      summary: browser === '未知浏览器' ? platform : `${platform} · ${browser}`,
    };
  }

  function createActionButton(text, className, onClick, iconName = null) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.addEventListener('click', onClick);
    global.LanShareButtonIcons?.decorateButton?.(button, { iconName });
    return button;
  }

  function createMetaFact(label, value) {
    const wrapper = document.createElement('div');
    wrapper.className = 'device-fact';

    const labelNode = document.createElement('span');
    labelNode.className = 'device-fact-label';
    labelNode.textContent = label;
    wrapper.appendChild(labelNode);

    const valueNode = document.createElement('strong');
    valueNode.className = 'device-fact-value';
    valueNode.textContent = value || '暂无';
    wrapper.appendChild(valueNode);

    return wrapper;
  }

  function summarizeAccessLogs(devices, logs) {
    const deviceMap = new Map((devices || []).map((device) => [device.id, device]));
    const summaries = new Map();

    (logs || []).forEach((log) => {
      const key = log.deviceId || `${log.detail || 'unknown'}|${log.ip || 'unknown'}|${log.userAgent || 'unknown'}`;
      const device = log.deviceId ? deviceMap.get(log.deviceId) : null;
      const existing = summaries.get(key) || {
        key,
        deviceId: log.deviceId || null,
        name: device?.name || log.detail || '未识别设备',
        status: device?.status || null,
        latestAt: log.createdAt,
        latestEvent: log.event,
        latestIp: log.ip || device?.lastIp || '未知',
        userAgent: log.userAgent || device?.userAgent || '',
        count: 0,
        pendingCount: 0,
        blockedCount: 0,
      };

      existing.count += 1;
      if (log.event.includes('pending')) {
        existing.pendingCount += 1;
      }
      if (log.event.includes('blocked')) {
        existing.blockedCount += 1;
      }

      if (!existing.latestAt || new Date(log.createdAt).getTime() >= new Date(existing.latestAt).getTime()) {
        existing.latestAt = log.createdAt;
        existing.latestEvent = log.event;
        existing.latestIp = log.ip || existing.latestIp;
        existing.userAgent = log.userAgent || existing.userAgent;
        existing.name = device?.name || existing.name || log.detail || '未识别设备';
        existing.status = device?.status || existing.status;
      }

      summaries.set(key, existing);
    });

    return [...summaries.values()]
      .map((summary) => ({
        ...summary,
        client: parseClientInfo(summary.userAgent),
      }))
      .sort((left, right) => new Date(right.latestAt).getTime() - new Date(left.latestAt).getTime());
  }

  function createLanShareDeviceAdmin({ fetchJson, onError, onOwnershipChanged }) {
    const root = document.querySelector('#deviceManagementSection');
    const summary = document.querySelector('#deviceAdminSummary');
    const devicesList = document.querySelector('#devicesList');
    const accessLogSummaryList = document.querySelector('#accessLogSummaryList');
    const accessLogsList = document.querySelector('#accessLogsList');
    const refreshButton = document.querySelector('#refreshDevicesBtn');
    const emptyStates = document.defaultView?.LanShareEmptyStates || null;
    const loadingStates = document.defaultView?.LanShareLoadingStates || null;

    let currentSession = null;
    let refreshPromise = null;

    function clearList(container, messageOrOptions) {
      if (!container) {
        return;
      }

      container.innerHTML = '';
      const options = typeof messageOrOptions === 'string'
        ? {
            icon: 'ℹ️',
            title: messageOrOptions,
            message: '',
            tone: 'neutral',
          }
        : (messageOrOptions || {});

      if (emptyStates?.createEmptyState) {
        container.appendChild(emptyStates.createEmptyState(options));
        return;
      }

      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = options.title || '';
      container.appendChild(empty);
    }

    function renderLoadingState() {
      summary.textContent = '正在加载设备管理…';
      devicesList.innerHTML = '';
      accessLogSummaryList.innerHTML = '';
      accessLogsList.innerHTML = '';
      loadingStates?.renderSkeletonList?.(devicesList, { count: 3, kind: 'device' });
      loadingStates?.renderSkeletonList?.(accessLogSummaryList, { count: 2, kind: 'panel' });
      loadingStates?.renderSkeletonList?.(accessLogsList, { count: 3, kind: 'log' });
    }

    function isOwnerSession(session = currentSession) {
      return Boolean(session?.allowed && session.device?.isOwner);
    }

    function hide() {
      root.hidden = true;
      hasRendered = false;
      clearList(devicesList, {
        iconName: 'lock',
        title: '仅主设备可查看',
        message: '请在主设备上打开管理台，处理设备审批和系统设置。',
      });
      clearList(accessLogSummaryList, {
        iconName: 'chart',
        title: '暂无访问摘要',
        message: '成为主设备后，这里会显示按设备聚合的访问概况。',
      });
      clearList(accessLogsList, {
        iconName: 'log',
        title: '暂无访问记录',
        message: '成为主设备后，这里会显示详细访问日志。',
      });
      summary.textContent = '当前设备不是主设备。';
      refreshButton.disabled = true;
    }

    function renderSummary(devices) {
      const approvedCount = devices.filter((device) => device.status === 'approved').length;
      const pendingCount = devices.filter((device) => device.status === 'pending').length;
      const blockedCount = devices.filter((device) => device.status === 'blocked').length;
      const actionHint = pendingCount > 0
        ? `，建议优先处理 ${pendingCount} 台待批准设备`
        : '，当前没有待处理审批';
      summary.textContent = `共 ${devices.length} 台设备：已批准 ${approvedCount}，待批准 ${pendingCount}，已阻止 ${blockedCount}${actionHint}`;
    }

    function renderErrorState(error) {
      root.hidden = false;
      summary.textContent = '设备管理加载失败';
      clearList(devicesList, {
        iconName: 'warning',
        title: '读取设备列表失败',
        message: error.message,
        tone: 'warning',
      });
      clearList(accessLogSummaryList, {
        iconName: 'warning',
        title: '读取访问摘要失败',
        message: '请稍后刷新再试。',
        tone: 'warning',
      });
      clearList(accessLogsList, {
        iconName: 'warning',
        title: '读取访问记录失败',
        message: '请稍后刷新再试。',
        tone: 'warning',
      });
    }

    function getDeviceSortWeight(device) {
      const statusWeight = {
        pending: 0,
        approved: 1,
        blocked: 2,
      };

      return statusWeight[device.status] ?? 3;
    }

    function sortDevicesForDisplay(devices) {
      return [...devices].sort((left, right) => {
        const statusDiff = getDeviceSortWeight(left) - getDeviceSortWeight(right);
        if (statusDiff !== 0) {
          return statusDiff;
        }

        if (left.isOwner !== right.isOwner) {
          return left.isOwner ? -1 : 1;
        }

        if ((left.id === currentSession?.device?.id) !== (right.id === currentSession?.device?.id)) {
          return left.id === currentSession?.device?.id ? -1 : 1;
        }

        return new Date(right.lastSeenAt).getTime() - new Date(left.lastSeenAt).getTime();
      });
    }

    async function updateDevice(deviceId, changes) {
      refreshButton.disabled = true;

      try {
        await fetchJson(`/api/devices/${encodeURIComponent(deviceId)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(changes),
        });

        await refresh();
      } catch (error) {
        onError(error);
      } finally {
        refreshButton.disabled = false;
      }
    }

    async function transferOwner(deviceId) {
      refreshButton.disabled = true;

      try {
        await fetchJson(`/api/devices/${encodeURIComponent(deviceId)}/transfer-owner`, {
          method: 'POST',
        });

        if (typeof onOwnershipChanged === 'function') {
          await onOwnershipChanged();
          return;
        }

        await refresh();
      } catch (error) {
        onError(error);
      } finally {
        refreshButton.disabled = false;
      }
    }

    async function deleteDevice(deviceId, deviceName) {
      const confirmed = global.confirm(`确定要删除设备「${deviceName}」吗？\n\n删除后该设备的登记信息会被清除，如果该设备再次访问会重新进入待批准状态。`);
      if (!confirmed) {
        return;
      }

      refreshButton.disabled = true;

      try {
        await fetchJson(`/api/devices/${encodeURIComponent(deviceId)}`, {
          method: 'DELETE',
        });

        await refresh();
        global.LanShareToasts?.success?.(`设备「${deviceName}」已删除。`);
      } catch (error) {
        onError(error);
      } finally {
        refreshButton.disabled = false;
      }
    }

    function renderDevices(devices) {
      devicesList.innerHTML = '';

      if (!devices.length) {
        clearList(devicesList, {
          iconName: 'device',
          title: '还没有已登记的设备',
          message: '当新设备访问这个地址并完成登记后，就会出现在这里。',
        });
        return;
      }

      const fragment = document.createDocumentFragment();

      sortDevicesForDisplay(devices).forEach((device) => {
        const client = parseClientInfo(device.userAgent);
        const card = document.createElement('article');
        card.className = `device-card tone-${device.status}`;

        const meta = document.createElement('div');
        meta.className = 'device-card-head';

        const titleGroup = document.createElement('div');
        titleGroup.className = 'device-card-title';

        const name = document.createElement('strong');
        name.textContent = device.name;
        titleGroup.appendChild(name);

        const badges = document.createElement('div');
        badges.className = 'device-badges';

        const statusBadge = document.createElement('span');
        statusBadge.className = `device-badge status-${device.status}`;
        statusBadge.textContent = createStatusLabel(device.status);
        badges.appendChild(statusBadge);

        const clientBadge = document.createElement('span');
        clientBadge.className = `device-badge platform ${client.deviceType}`;
        clientBadge.textContent = client.summary;
        badges.appendChild(clientBadge);

        if (device.isOwner) {
          const ownerBadge = document.createElement('span');
          ownerBadge.className = 'device-badge owner';
          ownerBadge.textContent = '主设备';
          badges.appendChild(ownerBadge);
        }

        if (device.id === currentSession?.device?.id) {
          const currentBadge = document.createElement('span');
          currentBadge.className = 'device-badge current';
          currentBadge.textContent = '当前设备';
          badges.appendChild(currentBadge);
        }

        titleGroup.appendChild(badges);
        meta.appendChild(titleGroup);

        const details = document.createElement('div');
        details.className = 'device-facts';
        details.appendChild(createMetaFact('首次登记', formatTime(device.createdAt)));
        details.appendChild(createMetaFact('最近活跃', `${formatTime(device.lastSeenAt)}（${formatRelativeTime(device.lastSeenAt)}）`));
        details.appendChild(createMetaFact('最近 IP', device.lastIp || '未知'));
        details.appendChild(createMetaFact('平台 / 浏览器', client.summary));
        meta.appendChild(details);

        card.appendChild(meta);

        const actions = document.createElement('div');
        actions.className = 'device-actions';

        const canEdit = !device.isOwner;

        const approveButton = createActionButton('批准', 'primary small-btn', () => {
          updateDevice(device.id, { status: 'approved' });
        }, 'success');
        approveButton.disabled = !canEdit || device.status === 'approved';
        actions.appendChild(approveButton);

        const pendingButton = createActionButton('改回待批准', 'secondary small-btn', () => {
          updateDevice(device.id, { status: 'pending' });
        }, 'pending');
        pendingButton.disabled = !canEdit || device.status === 'pending';
        actions.appendChild(pendingButton);

        const blockButton = createActionButton('阻止', 'danger small-btn', () => {
          updateDevice(device.id, { status: 'blocked' });
        }, 'blocked');
        blockButton.disabled = !canEdit || device.status === 'blocked';
        actions.appendChild(blockButton);

        if (!device.isOwner && device.status === 'approved') {
          const transferButton = createActionButton('设为主设备', 'secondary small-btn', () => {
            const confirmed = global.confirm([
              `确定把主设备身份转移给「${device.name}」吗？`,
              '转移后，当前设备会失去主设备权限。',
              '请确认目标设备在你手上，且已经完成审批。',
            ].join('\n'));
            if (!confirmed) {
              return;
            }

            transferOwner(device.id);
          }, 'owner');
          actions.appendChild(transferButton);
        }

        if (!device.isOwner) {
          const deleteButton = createActionButton('删除', 'danger small-btn', () => {
            deleteDevice(device.id, device.name);
          }, 'delete');
          actions.appendChild(deleteButton);
        }

        card.appendChild(actions);
        fragment.appendChild(card);
      });

      devicesList.appendChild(fragment);
    }

    function renderAccessLogSummary(devices, logs) {
      accessLogSummaryList.innerHTML = '';

      const summaries = summarizeAccessLogs(devices, logs);
      if (!summaries.length) {
        clearList(accessLogSummaryList, {
          iconName: 'chart',
          title: '暂无访问摘要',
          message: '当前还没有足够的访问日志形成设备摘要。',
        });
        return;
      }

      const fragment = document.createDocumentFragment();
      summaries.forEach((summaryItem) => {
        const card = document.createElement('article');
        card.className = 'access-log-summary-card';

        const head = document.createElement('div');
        head.className = 'access-log-summary-head';

        const title = document.createElement('strong');
        title.textContent = summaryItem.name;
        head.appendChild(title);

        const badges = document.createElement('div');
        badges.className = 'device-badges';
        if (summaryItem.status) {
          const statusBadge = document.createElement('span');
          statusBadge.className = `device-badge status-${summaryItem.status}`;
          statusBadge.textContent = createStatusLabel(summaryItem.status);
          badges.appendChild(statusBadge);
        }

        const eventBadge = document.createElement('span');
        eventBadge.className = 'device-badge platform';
        eventBadge.textContent = createEventLabel(summaryItem.latestEvent);
        badges.appendChild(eventBadge);

        head.appendChild(badges);
        card.appendChild(head);

        const facts = document.createElement('div');
        facts.className = 'access-log-summary-facts';
        facts.appendChild(createMetaFact('最近记录', `${formatTime(summaryItem.latestAt)}（${formatRelativeTime(summaryItem.latestAt)}）`));
        facts.appendChild(createMetaFact('最近 IP', summaryItem.latestIp || '未知'));
        facts.appendChild(createMetaFact('设备概况', summaryItem.client.summary));
        facts.appendChild(createMetaFact('日志条数', `${summaryItem.count} 条`));
        if (summaryItem.pendingCount > 0) {
          facts.appendChild(createMetaFact('待批准记录', `${summaryItem.pendingCount} 条`));
        }
        if (summaryItem.blockedCount > 0) {
          facts.appendChild(createMetaFact('阻止记录', `${summaryItem.blockedCount} 条`));
        }
        card.appendChild(facts);

        fragment.appendChild(card);
      });

      accessLogSummaryList.appendChild(fragment);
    }

    function renderAccessLogs(logs, devices) {
      accessLogsList.innerHTML = '';

      if (!logs.length) {
        clearList(accessLogsList, {
          iconName: 'log',
          title: '暂无访问记录',
          message: '有设备登记、审批或切换状态后，这里会出现详细日志。',
        });
        return;
      }

      const deviceMap = new Map((devices || []).map((device) => [device.id, device]));
      const fragment = document.createDocumentFragment();

      logs.forEach((log) => {
        const row = document.createElement('article');
        row.className = 'access-log-item';

        const device = log.deviceId ? deviceMap.get(log.deviceId) : null;
        const client = parseClientInfo(log.userAgent || device?.userAgent);

        const head = document.createElement('div');
        head.className = 'access-log-head';
        head.textContent = `${formatTime(log.createdAt)} · ${createEventLabel(log.event)}`;
        row.appendChild(head);

        const detail = document.createElement('div');
        detail.className = 'access-log-detail';
        const parts = [];

        if (device?.name) {
          parts.push(`设备：${device.name}`);
        } else if (log.detail) {
          parts.push(log.detail);
        }

        if (log.ip) {
          parts.push(`IP：${log.ip}`);
        }

        if (client.summary !== '未知设备 · 未知浏览器' && client.summary !== '未知设备') {
          parts.push(client.summary);
        }

        if (log.userAgent) {
          parts.push(log.userAgent);
        }

        detail.textContent = parts.join(' · ') || '无额外信息';
        row.appendChild(detail);

        fragment.appendChild(row);
      });

      accessLogsList.appendChild(fragment);
    }

    let hasRendered = false;

    async function refresh() {
      if (!isOwnerSession()) {
        hide();
        return null;
      }

      if (refreshPromise) {
        return refreshPromise;
      }

      refreshButton.disabled = true;
      root.hidden = false;

      if (!hasRendered) {
        renderLoadingState();
      }

      refreshPromise = Promise.all([
        fetchJson('/api/devices'),
        fetchJson('/api/access-logs'),
      ])
        .then(([devicesResponse, logsResponse]) => {
          const devices = devicesResponse.devices || [];
          const logs = logsResponse.logs || [];
          renderSummary(devices);
          renderDevices(devices);
          renderAccessLogSummary(devices, logs);
          renderAccessLogs(logs, devices);
          hasRendered = true;
          return { devices, logs };
        })
        .catch((error) => {
          renderErrorState(error);
          throw error;
        })
        .finally(() => {
          refreshPromise = null;
          refreshButton.disabled = false;
        });

      return refreshPromise;
    }

    function setSession(session) {
      currentSession = session;

      if (!isOwnerSession(session)) {
        hide();
        return;
      }

      root.hidden = false;
      renderLoadingState();
      refreshButton.disabled = false;
    }

    refreshButton.addEventListener('click', () => {
      refresh().catch(onError);
    });

    hide();

    return {
      setSession,
      refresh,
      hide,
      isOwnerSession,
    };
  }

  global.createLanShareDeviceAdmin = createLanShareDeviceAdmin;
}(window));
