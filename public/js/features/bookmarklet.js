(function attachLanShareBookmarklet(global) {
  function createLanShareBookmarklet({
    bookmarkletLink,
    bookmarkletCode,
    copyBookmarkletBtn,
    refreshBookmarkletBtn,
    getShareBaseUrl,
    getBookmarkletCredentials,
    showError,
  }) {
    const clipboard = global.LanShareClipboard || {
      async writeText() {
        throw new Error('当前环境不支持复制。');
      },
    };

    function generateBookmarkletCode(serverUrl, credentials) {
      const actionUrl = `${serverUrl}/api/bookmarklet/send`;
      const script = [
        '(function(){',
        'var s=window.getSelection().toString().trim();',
        'var t=s||(document.title+" "+location.href);',
        'if(!t){alert("没有选中文字，也无法获取页面信息。");return;}',
        'var targetName="lanShareBookmarklet"+Date.now();',
        'window.open("about:blank",targetName,"width=440,height=360");',
        'var form=document.createElement("form");',
        'form.method="POST";',
        `form.action=${JSON.stringify(actionUrl)};`,
        'form.target=targetName;',
        'form.style.display="none";',
        `var fields={sender:"书签工具",text:t,deviceId:${JSON.stringify(credentials.deviceId)},token:${JSON.stringify(credentials.token)}};`,
        'Object.keys(fields).forEach(function(key){',
        'var input=document.createElement("input");',
        'input.type="hidden";',
        'input.name=key;',
        'input.value=fields[key];',
        'form.appendChild(input);',
        '});',
        'document.body.appendChild(form);',
        'form.submit();',
        'setTimeout(function(){form.remove();},1000);',
        '})();',
      ].join('');
      return `javascript:${encodeURIComponent(script)}`;
    }

    function render() {
      const serverUrl = getShareBaseUrl();
      const credentials = typeof getBookmarkletCredentials === 'function'
        ? getBookmarkletCredentials()
        : null;

      if (!serverUrl) {
        bookmarkletCode.textContent = '等待服务地址加载…';
        bookmarkletLink.href = '#';
        return;
      }

      if (!credentials?.deviceId || !credentials?.token) {
        bookmarkletCode.textContent = '等待当前设备连接并批准后生成书签工具…';
        bookmarkletLink.href = '#';
        return;
      }

      const href = generateBookmarkletCode(serverUrl, credentials);
      bookmarkletLink.href = href;
      bookmarkletCode.textContent = decodeURIComponent(href.replace('javascript:', ''));
    }

    async function copyCode() {
      const code = bookmarkletLink.href;
      if (!code || code === '#' || code.endsWith('#')) {
        showError(new Error('书签代码还未生成。'));
        return;
      }
      await clipboard.writeText(code);
      global.LanShareToasts?.success?.('书签代码已复制到剪贴板。', { title: '已复制' });
    }

    function bind() {
      copyBookmarkletBtn.addEventListener('click', () => {
        copyCode().catch(showError);
      });
      refreshBookmarkletBtn.addEventListener('click', render);
      bookmarkletLink.addEventListener('click', (event) => {
        event.preventDefault();
        global.LanShareToasts?.info?.('请把这个按钮拖到书签栏使用，不要直接点击。', { title: '提示' });
      });
      render();
    }

    return { bind, render };
  }

  global.createLanShareBookmarklet = createLanShareBookmarklet;
}(window));
