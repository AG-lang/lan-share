(function attachLanShareSessionRuntimeManager(global) {
  function createLanShareSessionRuntimeManager({
    state,
    deviceNameInput,
    dashboard,
    deviceAdmin,
    ownerTools,
    ownerRecovery,
    sectionNav,
    setActionAvailability,
    setSocketStatus,
    getSessionAccessState,
    getSessionAccessMessage,
    hideAccessStateBanner,
    renderAccessStateBanner,
    renderOwnerAccessStateBanner,
    renderFeedNotice,
    loadItems,
    loadStats,
    onSessionChanged,
  }) {
    function isRealtimeConnected() {
      return Boolean(state.socket && state.socket.readyState === global.WebSocket.OPEN);
    }

    function stopPolling() {
      if (!state.pollTimer) {
        return;
      }

      global.clearInterval(state.pollTimer);
      state.pollTimer = null;
    }

    function stopRealtime(statusText) {
      global.clearTimeout(state.reconnectTimer);
      state.reconnectTimer = null;
      global.clearTimeout(state.deviceSyncTimer);
      state.deviceSyncTimer = null;
      state.deviceSyncPending = false;

      if (state.socket) {
        const socket = state.socket;
        state.socket = null;

        if (socket.readyState === global.WebSocket.OPEN || socket.readyState === global.WebSocket.CONNECTING) {
          socket.close();
        }
      }

      if (statusText) {
        setSocketStatus('disconnected', statusText);
      }
    }

    function syncOwnerPanels(session) {
      if (deviceAdmin?.isOwnerSession(session)) {
        return Promise.allSettled([
          deviceAdmin.refresh(),
          ownerTools?.refresh?.(),
        ]).then(([devicesResult]) => {
          renderOwnerAccessStateBanner?.(session, {
            devices: devicesResult?.status === 'fulfilled' ? (devicesResult.value?.devices || []) : [],
            error: devicesResult?.status === 'rejected' ? devicesResult.reason : null,
          });
          return session;
        });
      }

      deviceAdmin?.hide();
      ownerTools?.hide();
      return Promise.resolve(session);
    }

    function refreshRealtimeDeviceState() {
      if (state.deviceSyncPromise) {
        state.deviceSyncPending = true;
        return state.deviceSyncPromise;
      }

      state.deviceSyncPending = false;
      state.deviceSyncPromise = ensureDeviceSession(true)
        .then((session) => {
          if (!session.allowed) {
            return session;
          }

          return loadStats()
            .catch(() => {})
            .then(() => session);
        })
        .then((session) => {
          if (!session) {
            return null;
          }

          return syncOwnerPanels(session);
        })
        .catch(() => null)
        .finally(() => {
          state.deviceSyncPromise = null;

          if (state.deviceSyncPending) {
            state.deviceSyncPending = false;
            scheduleRealtimeDeviceRefresh();
          }
        });

      return state.deviceSyncPromise;
    }

    function scheduleRealtimeDeviceRefresh(delay = 120) {
      if (!state.realtimeEnabled) {
        return;
      }

      global.clearTimeout(state.deviceSyncTimer);
      state.deviceSyncTimer = global.setTimeout(() => {
        state.deviceSyncTimer = null;
        refreshRealtimeDeviceState();
      }, delay);
    }

    function startPolling() {
      stopPolling();

      if (!state.session?.allowed || isRealtimeConnected()) {
        return;
      }

      state.pollTimer = global.setInterval(() => {
        Promise.all([
          loadItems(),
          loadStats(),
        ])
          .then(() => syncOwnerPanels(state.session))
          .catch(() => {});
      }, 15000);
    }

    function scheduleSessionRefresh() {
      global.clearTimeout(state.sessionRetryTimer);
      state.sessionRetryTimer = global.setTimeout(() => {
        refreshApp(true)
          .then((session) => {
            if (session.allowed) {
              return;
            }
          })
          .catch(() => {
            scheduleSessionRefresh();
          });
      }, 5000);
    }

    function applySessionState(session) {
      state.session = session;
      state.realtimeEnabled = Boolean(session?.allowed);
      onSessionChanged?.(session);
      global.clearTimeout(state.sessionRetryTimer);
      state.sessionRetryTimer = null;
      state.selectedItemIds.clear();
      deviceAdmin?.setSession(session);
      ownerTools?.setSession(session);
      ownerRecovery?.setSession(session);
      sectionNav?.refresh?.();

      if (state.realtimeEnabled) {
        hideAccessStateBanner();
      } else {
        renderAccessStateBanner(session);
      }

      if (state.realtimeEnabled) {
        setActionAvailability(true);
        dashboard?.clearStats('正在加载统计…');

        if (!state.socket || state.socket.readyState === global.WebSocket.CLOSED) {
          setSocketStatus('connecting', '准备连接…');
        }

        return;
      }

      setActionAvailability(false);
      state.stats = null;
      const accessState = getSessionAccessState(session);
      dashboard?.clearStats(accessState.message);
      stopPolling();
      renderFeedNotice(accessState.message);

      if (session?.device?.status === 'pending') {
        stopRealtime(accessState.socketLabel);
        scheduleSessionRefresh();
        return;
      }

      stopRealtime(accessState.socketLabel);
    }

    function ensureDeviceSession(forceRefresh = false) {
      if (!global.LanShareSession?.ensureSession) {
        return Promise.reject(new Error('会话模块加载失败。'));
      }

      if (!forceRefresh && state.session) {
        return Promise.resolve(state.session);
      }

      if (state.sessionPromise) {
        return state.sessionPromise;
      }

      state.sessionPromise = global.LanShareSession.ensureSession({
        deviceNameValue: deviceNameInput?.value,
      })
        .then((session) => {
          applySessionState(session);
          return session;
        })
        .catch((error) => {
          state.session = null;
          state.realtimeEnabled = false;
          state.stats = null;
          state.selectedItemIds.clear();
          setActionAvailability(false);
          dashboard?.clearStats(`统计暂不可用：${error.message}`);
          deviceAdmin?.hide();
          ownerTools?.hide();
          ownerRecovery?.hide();
          sectionNav?.refresh?.();
          stopPolling();
          stopRealtime('连接失败');
          hideAccessStateBanner();
          renderFeedNotice(`设备登记失败：${error.message}`);
          throw error;
        })
        .finally(() => {
          state.sessionPromise = null;
        });

      return state.sessionPromise;
    }

    async function ensureApprovedSession(forceRefresh = false) {
      const session = await ensureDeviceSession(forceRefresh);

      if (!session.allowed) {
        throw new Error(getSessionAccessMessage(session));
      }

      return session;
    }

    async function refreshApp(forceSessionRefresh = false) {
      const session = await ensureDeviceSession(forceSessionRefresh);

      if (!session.allowed) {
        deviceAdmin?.hide();
        ownerTools?.hide();
        return session;
      }

      await Promise.all([
        loadItems(),
        loadStats(),
      ]);
      await syncOwnerPanels(state.session);
      connectRealtime();
      startPolling();
      return session;
    }

    function connectRealtime() {
      if (!state.realtimeEnabled) {
        return;
      }

      if (state.socket && (state.socket.readyState === global.WebSocket.OPEN || state.socket.readyState === global.WebSocket.CONNECTING)) {
        return;
      }

      const protocol = global.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new global.WebSocket(`${protocol}//${global.location.host}`);
      state.socket = socket;
      setSocketStatus('connecting', '连接中…');

      socket.addEventListener('open', () => {
        stopPolling();
        setSocketStatus('connected', '已连接');
      });

      socket.addEventListener('message', async (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'items:changed' || data.event === 'items:removed') {
            await Promise.all([
              loadItems(),
              loadStats(),
            ]);
            return;
          }

          if (data.event === 'devices:changed' || data.event === 'access:changed') {
            scheduleRealtimeDeviceRefresh();
          }
        } catch (_error) {
          //
        }
      });

      socket.addEventListener('close', (event) => {
        if (state.socket === socket) {
          state.socket = null;
        }

        if (!state.realtimeEnabled) {
          return;
        }

        if (event.code === 1008) {
          setSocketStatus('connecting', '正在重新登记…');
          global.clearTimeout(state.reconnectTimer);
          state.reconnectTimer = global.setTimeout(() => {
            refreshApp(true).catch(() => {});
          }, 2000);
          return;
        }

        startPolling();
        setSocketStatus('disconnected', '已断开，自动刷新中');
        global.clearTimeout(state.reconnectTimer);
        state.reconnectTimer = global.setTimeout(connectRealtime, 2000);
      });

      socket.addEventListener('error', () => {
        socket.close();
      });
    }

    return {
      ensureDeviceSession,
      ensureApprovedSession,
      refreshApp,
    };
  }

  global.createLanShareSessionRuntimeManager = createLanShareSessionRuntimeManager;
}(window));
