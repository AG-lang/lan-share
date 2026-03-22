(function attachLanShareOwnerRecovery(global) {
  function createLanShareOwnerRecovery({ fetchJson, onError, onRecovered }) {
    const root = document.querySelector('#ownerRecoveryPanel');
    const ownerRecoveryCodeInput = document.querySelector('#ownerRecoveryCodeInput');
    const ownerRecoveryBtn = document.querySelector('#ownerRecoveryBtn');
    const ownerRecoveryStatus = document.querySelector('#ownerRecoveryStatus');

    function setStatus(message) {
      ownerRecoveryStatus.textContent = message;
    }

    function hide() {
      root.hidden = true;
      ownerRecoveryCodeInput.value = '';
      setStatus('如需找回主设备，可在这里输入恢复码。');
    }

    function setSession(session) {
      const shouldShow = Boolean(session && !session.device?.isOwner);
      root.hidden = !shouldShow;

      if (!shouldShow) {
        ownerRecoveryCodeInput.value = '';
        setStatus('如需找回主设备，可在这里输入恢复码。');
        return;
      }

      const accessState = global.LanShareSession?.getAccessState?.(session);
      setStatus(session.allowed
        ? '当前设备已可访问共享内容；如需接管管理权，可输入恢复码。'
        : (accessState?.hint || '如果这是你自己的服务器，可以输入恢复码直接把当前设备恢复为主设备。'));
    }

    async function recover() {
      const recoveryCode = ownerRecoveryCodeInput.value.trim();
      if (!recoveryCode) {
        throw new Error('请先输入恢复码。');
      }

      const confirmed = global.confirm([
        '确定使用恢复码接管当前设备吗？',
        '这会把当前设备直接恢复为主设备，并立即拥有设备管理权限。',
        '如果你不是这台服务的管理员，请不要继续。',
      ].join('\n'));
      if (!confirmed) {
        return;
      }

      ownerRecoveryBtn.disabled = true;
      setStatus('正在验证恢复码…');

      try {
        const session = await fetchJson('/api/owner/recover', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            recoveryCode,
          }),
        });

        ownerRecoveryCodeInput.value = '';
        setStatus('当前设备已恢复为主设备。');

        if (typeof onRecovered === 'function') {
          await onRecovered(session);
        }
      } catch (error) {
        setStatus(`恢复失败：${error.message}`);
        onError(error);
      } finally {
        ownerRecoveryBtn.disabled = false;
      }
    }

    ownerRecoveryBtn.addEventListener('click', () => {
      recover().catch(onError);
    });

    ownerRecoveryCodeInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        recover().catch(onError);
      }
    });

    hide();

    return {
      hide,
      setSession,
    };
  }

  global.createLanShareOwnerRecovery = createLanShareOwnerRecovery;
}(window));
