(function attachLanShareGuestDropPage(global) {
  function createLanShareGuestDropPage() {
    const senderInput = document.querySelector('#guestDropSenderInput');
    const noteInput = document.querySelector('#guestDropNoteInput');
    const fileInput = document.querySelector('#guestDropFileInput');
    const folderInput = document.querySelector('#guestDropFolderInput');
    const pickFolderBtn = document.querySelector('#guestDropPickFolderBtn');
    const clearSelectionBtn = document.querySelector('#guestDropClearSelectionBtn');
    const submitBtn = document.querySelector('#guestDropSubmitBtn');
    const selectionSummary = document.querySelector('#guestDropSelectionSummary');
    const selectionList = document.querySelector('#guestDropSelectionList');
    const statusMessage = document.querySelector('#guestDropStatusMessage');

    const uploadFileHelpers = global.LanShareUploadFileHelpers || {
      getUploadDisplayName(file) {
        return file?.name || '未命名文件';
      },
      getUploadRelativePath() {
        return '';
      },
      normalizeUploadFile(file) {
        return file;
      },
    };

    let guestToken = '';
    let selectedFiles = [];
    let accessReady = false;

    function getTokenFromLocation() {
      const hashParams = new global.URLSearchParams(global.location.hash.replace(/^#/, ''));
      const queryParams = new global.URLSearchParams(global.location.search);
      return hashParams.get('token') || queryParams.get('token') || '';
    }

    function setStatus(message) {
      statusMessage.textContent = message;
    }

    function renderSelection() {
      selectionList.innerHTML = '';

      if (!selectedFiles.length) {
        selectionSummary.textContent = '还没有选择文件，可以只提交一段文字。';
        selectionList.innerHTML = '<p class="empty queue-empty">暂无待投递文件。</p>';
        clearSelectionBtn.disabled = true;
        return;
      }

      selectionSummary.textContent = `已选择 ${selectedFiles.length} 个文件，提交时会保留文件夹层级。`;
      clearSelectionBtn.disabled = false;

      const fragment = global.document.createDocumentFragment();
      selectedFiles.slice(0, 12).forEach((file) => {
        const item = global.document.createElement('article');
        item.className = 'upload-job';
        item.innerHTML = `
          <div class="upload-job-head">
            <span class="upload-job-name"></span>
            <span class="upload-job-state">待投递</span>
          </div>
          <div class="upload-job-meta"></div>
        `;
        item.querySelector('.upload-job-name').textContent = uploadFileHelpers.getUploadDisplayName(file);
        item.querySelector('.upload-job-meta').textContent = `${Math.round((file.size || 0) / 1024) || 0} KB`;
        fragment.appendChild(item);
      });

      if (selectedFiles.length > 12) {
        const extra = global.document.createElement('p');
        extra.className = 'hint';
        extra.textContent = `还有 ${selectedFiles.length - 12} 个文件未展开。`;
        fragment.appendChild(extra);
      }

      selectionList.appendChild(fragment);
    }

    function setSelectedFiles(files) {
      selectedFiles = [...files].filter(Boolean)
        .map((file, index) => uploadFileHelpers.normalizeUploadFile(file, index));
      renderSelection();
    }

    async function requestJson(url) {
      const response = await global.fetch(url);
      const rawText = await response.text();
      const data = rawText ? JSON.parse(rawText) : {};

      if (!response.ok) {
        throw new Error(data.error || `请求失败（${response.status}）。`);
      }

      return data;
    }

    async function validateAccess() {
      guestToken = getTokenFromLocation();
      if (!guestToken) {
        throw new Error('缺少访客投递令牌，请让主设备重新分享链接。');
      }

      await requestJson(`/api/guest-drop?token=${encodeURIComponent(guestToken)}`);
      accessReady = true;
      setStatus('链接验证通过，可以开始投递。');
    }

    async function submit() {
      const note = noteInput.value.trim();
      const sender = senderInput.value.trim();

      if (!selectedFiles.length && !note) {
        throw new Error('请至少填写一段文字，或选择文件后再提交。');
      }

      if (!accessReady) {
        throw new Error('投递链接尚未就绪，请稍后重试。');
      }

      submitBtn.disabled = true;
      const originalText = submitBtn.textContent;
      submitBtn.textContent = '提交中…';
      setStatus('正在提交投递…');

      try {
        await new Promise((resolve, reject) => {
          const xhr = new global.XMLHttpRequest();
          const formData = new global.FormData();

          formData.append('token', guestToken);
          formData.append('sender', sender);
          formData.append('note', note);

          selectedFiles.forEach((file) => {
            formData.append('files', file, file.name);
            const relativePath = uploadFileHelpers.getUploadRelativePath(file);
            if (relativePath) {
              formData.append('relativePath', relativePath);
            }
          });

          xhr.open('POST', '/api/guest-drop/submit');
          xhr.upload.addEventListener('progress', (event) => {
            if (!event.lengthComputable) {
              return;
            }

            const percent = Math.round((event.loaded / event.total) * 100);
            setStatus(`正在上传… ${percent}%`);
          });

          xhr.addEventListener('load', () => {
            let data = {};
            try {
              data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
            } catch (_error) {
              data = {};
            }

            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(data);
              return;
            }

            reject(new Error(data.error || `请求失败（${xhr.status}）。`));
          });

          xhr.addEventListener('error', () => {
            reject(new Error('网络错误，提交失败。'));
          });

          xhr.send(formData);
        });

        fileInput.value = '';
        folderInput.value = '';
        noteInput.value = '';
        selectedFiles = [];
        renderSelection();
        setStatus('投递成功，主设备现在可以在共享记录里看到你的内容。');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    }

    function bindEvents() {
      fileInput.addEventListener('change', () => {
        setSelectedFiles(fileInput.files || []);
      });

      pickFolderBtn.addEventListener('click', () => {
        folderInput.click();
      });

      folderInput.addEventListener('change', () => {
        setSelectedFiles(folderInput.files || []);
      });

      clearSelectionBtn.addEventListener('click', () => {
        fileInput.value = '';
        folderInput.value = '';
        setSelectedFiles([]);
      });

      submitBtn.addEventListener('click', () => {
        submit().catch((error) => {
          setStatus(error instanceof Error ? error.message : String(error));
        });
      });
    }

    async function initialize() {
      renderSelection();
      bindEvents();

      try {
        await validateAccess();
      } catch (error) {
        accessReady = false;
        submitBtn.disabled = true;
        pickFolderBtn.disabled = true;
        fileInput.disabled = true;
        folderInput.disabled = true;
        setStatus(error instanceof Error ? error.message : String(error));
      }
    }

    return {
      initialize,
    };
  }

  global.createLanShareGuestDropPage = createLanShareGuestDropPage;
}(window));
