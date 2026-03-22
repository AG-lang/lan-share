(function attachLanShareUploadsManager(global) {
  function createLanShareUploadsManager({
    uiPanels,
    fileInput,
    folderInput,
    fileNote,
    uploadBtn,
    pickFolderBtn,
    pasteZone,
    dropZone,
    uploadCoordinator,
    getSenderName,
    defaultTodoStatus,
    defaultTagsInput,
    parseTags,
    formatBytes,
    createUploadJob,
    updateUploadJob,
    ensureApprovedSession,
    refreshItemsAndStats,
    resetQueueEmptyState,
    fetchJson,
    sendMessage,
  }) {
    const toasts = global.LanShareToasts || null;
    const LARGE_FILE_DUPLICATE_CHECK_LIMIT = 128 * 1024 * 1024;

    function notify(method, message, options) {
      if (toasts?.[method]) {
        toasts[method](message, options);
        return;
      }

      global.alert(message);
    }

    const uploadFileHelpers = global.LanShareUploadFileHelpers || {
      createClipboardFilename(_file, index) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        return `clipboard-${timestamp}-${index + 1}`;
      },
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

    const {
      createClipboardFilename,
      getUploadDisplayName,
      getUploadRelativePath,
      normalizeUploadFile,
    } = uploadFileHelpers;

    function hexFromBuffer(buffer) {
      return [...new Uint8Array(buffer)]
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('');
    }

    async function computeUploadFileSha256(file) {
      if (!global.crypto?.subtle?.digest) {
        return null;
      }

      const digest = await global.crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      return hexFromBuffer(digest);
    }

    function buildDuplicatePromptMessage(duplicates) {
      const previewLines = duplicates
        .slice(0, 5)
        .map((item) => {
          const examples = Array.isArray(item.matches) && item.matches.length
            ? `，例如：${item.matches.map((match) => match.originalName || '文件').join('、')}`
            : '';
          return `- ${item.name}（已存在 ${item.duplicateCount} 个重复文件${examples}）`;
        });

      const extraLine = duplicates.length > 5
        ? `\n还有 ${duplicates.length - 5} 个重复文件未展开。`
        : '';

      return [
        `发现 ${duplicates.length} 个可能重复的文件：`,
        '',
        ...previewLines,
        extraLine,
        '',
        '点“确定”= 仍然上传这些重复文件',
        '点“取消”= 直接跳过重复文件，只上传其余文件',
      ].filter(Boolean).join('\n');
    }

    async function checkDuplicateUploadsBeforeSubmit(preparedFiles) {
      if (!preparedFiles.length || !global.crypto?.subtle?.digest) {
        return {
          filesToUpload: preparedFiles,
          skippedFiles: [],
          duplicates: [],
          uncheckedFiles: [],
        };
      }

      const candidates = [];
      const uncheckedFiles = [];
      for (const file of preparedFiles) {
        if ((file.size || 0) > LARGE_FILE_DUPLICATE_CHECK_LIMIT) {
          uncheckedFiles.push(file);
          continue;
        }

        const sha256 = await computeUploadFileSha256(file);
        if (!sha256) {
          return {
            filesToUpload: preparedFiles,
            skippedFiles: [],
            duplicates: [],
            uncheckedFiles,
          };
        }

        candidates.push({
          file,
          name: getUploadDisplayName(file),
          size: file.size,
          sha256,
        });
      }

      const response = await fetchJson('/api/upload/check-duplicates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          files: candidates.map((candidate) => ({
            name: candidate.name,
            size: candidate.size,
            sha256: candidate.sha256,
          })),
        }),
      });

      const duplicates = Array.isArray(response.duplicates) ? response.duplicates : [];
      if (!duplicates.length) {
        return {
          filesToUpload: preparedFiles,
          skippedFiles: [],
          duplicates: [],
          uncheckedFiles,
        };
      }

      const keepDuplicates = global.confirm(buildDuplicatePromptMessage(duplicates));
      if (keepDuplicates) {
        return {
          filesToUpload: preparedFiles,
          skippedFiles: [],
          duplicates,
          uncheckedFiles,
        };
      }

      const duplicateHashes = new Set(duplicates.map((duplicate) => duplicate.sha256));
      return {
        filesToUpload: candidates
          .filter((candidate) => !duplicateHashes.has(candidate.sha256))
          .map((candidate) => candidate.file),
        skippedFiles: candidates
          .filter((candidate) => duplicateHashes.has(candidate.sha256))
          .map((candidate) => candidate.file),
        duplicates,
        uncheckedFiles,
      };
    }

    function createDuplicateUploadNotice(uploadedItem) {
      if (!uploadedItem?.file?.duplicateCount) {
        return null;
      }

      const count = uploadedItem.file.duplicateCount;
      const exampleMatches = Array.isArray(uploadedItem.duplicateMatches)
        ? uploadedItem.duplicateMatches.slice(0, 2)
        : [];
      const exampleText = exampleMatches.length
        ? `（例如：${exampleMatches.map((item) => `${item.originalName || '文件'} / ${item.sender || '未知设备'}`).join('、')}）`
        : '';

      return `${uploadedItem.file.originalName || '文件'}：已存在 ${count} 个重复文件${exampleText}`;
    }

    async function uploadSingleFile(file, note, sourceLabel) {
      await ensureApprovedSession();

      return new Promise((resolve, reject) => {
        const job = createUploadJob(file, sourceLabel);
        const xhr = new global.XMLHttpRequest();
        const formData = new global.FormData();
        const relativePath = getUploadRelativePath(file);

        formData.append('sender', getSenderName());
        formData.append('note', note);
        formData.append('todoStatus', defaultTodoStatus.value);
        formData.append('tags', parseTags(defaultTagsInput.value).join(', '));
        formData.append('files', file, file.name);
        if (relativePath) {
          formData.append('relativePath', relativePath);
        }

        updateUploadJob(job, '准备上传', 0, `${sourceLabel} · ${formatBytes(file.size)}`);

        xhr.open('POST', '/api/upload');

        xhr.upload.addEventListener('progress', (event) => {
          const percent = event.lengthComputable ? Math.round((event.loaded / event.total) * 100) : 0;
          updateUploadJob(job, '上传中', percent, `${sourceLabel} · 已发送 ${formatBytes(event.loaded)} / ${formatBytes(file.size)}`);
        });

        xhr.addEventListener('load', async () => {
          let data = {};

          try {
            data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
          } catch (_error) {
            data = {};
          }

          if (xhr.status >= 200 && xhr.status < 300) {
            const uploadedItem = Array.isArray(data.items) ? data.items[0] : null;
            const duplicateMeta = uploadedItem?.file?.duplicateCount
              ? `${sourceLabel} · 上传完成 · 发现 ${uploadedItem.file.duplicateCount} 个重复文件`
              : `${sourceLabel} · 上传完成`;

            updateUploadJob(job, '完成', 100, duplicateMeta);
            await refreshItemsAndStats().catch(() => {});
            resolve({
              data,
              duplicateNotice: createDuplicateUploadNotice(uploadedItem),
            });
            return;
          }

          const errorMessage = data.error || '上传失败。';
          updateUploadJob(job, '失败', 100, `${sourceLabel} · ${errorMessage}`);
          reject(new Error(errorMessage));
        });

        xhr.addEventListener('error', () => {
          updateUploadJob(job, '失败', 100, `${sourceLabel} · 网络错误`);
          reject(new Error('网络错误，上传失败。'));
        });

        xhr.send(formData);
      });
    }

    async function uploadFiles(files, options = {}) {
      uiPanels?.showFileCompose?.();
      const fileList = [...files].filter(Boolean);
      if (!fileList.length) {
        notify('warning', '请先选择要上传的文件。');
        return;
      }

      const preparedFiles = fileList.map((file, index) => normalizeUploadFile(file, index));
      const note = typeof options.note === 'string' ? options.note : fileNote.value.trim();
      const sourceLabel = options.sourceLabel || '文件上传';
      const shouldResetPicker = options.resetPicker !== false;
      const failures = [];
      const duplicateNotices = [];
      const originalUploadButtonText = uploadBtn.textContent;

      uploadBtn.disabled = true;
      uploadBtn.classList.add('is-loading');
      global.LanShareButtonIcons?.decorateButton?.(uploadBtn, { iconName: 'refresh' });
      if (global.LanShareButtonIcons?.setButtonLabel) {
        global.LanShareButtonIcons.setButtonLabel(uploadBtn, '检查重复…');
      } else {
        uploadBtn.textContent = '检查重复…';
      }

      try {
        await ensureApprovedSession();
        const duplicateDecision = await checkDuplicateUploadsBeforeSubmit(preparedFiles);
        const filesToUpload = duplicateDecision.filesToUpload;
        const skippedFiles = duplicateDecision.skippedFiles;
        const uncheckedFiles = duplicateDecision.uncheckedFiles || [];

        if (global.LanShareButtonIcons?.setButtonLabel) {
          global.LanShareButtonIcons.setButtonLabel(uploadBtn, '上传中…');
        } else {
          uploadBtn.textContent = '上传中…';
        }

        if (!filesToUpload.length) {
          if (shouldResetPicker) {
            fileInput.value = '';
            if (folderInput) {
              folderInput.value = '';
            }
            if (options.clearNote) {
              fileNote.value = '';
            }
          }

          if (skippedFiles.length) {
            notify('info', `已跳过 ${skippedFiles.length} 个重复文件，本次没有需要上传的新文件。`, {
              title: '无需上传',
            });
          }
          return;
        }

        const runner = uploadCoordinator?.run
          ? (tasks, worker) => uploadCoordinator.run(tasks, worker)
          : async (tasks, worker) => {
              const results = [];

              for (const [index, task] of tasks.entries()) {
                try {
                  results.push({
                    status: 'fulfilled',
                    value: await worker(task, index),
                  });
                } catch (error) {
                  results.push({
                    status: 'rejected',
                    reason: error,
                  });
                }
              }

              return results;
            };

        const results = await runner(filesToUpload, async (file) => {
          return uploadSingleFile(file, note, sourceLabel);
        });

        results.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            if (result.value?.duplicateNotice) {
              duplicateNotices.push(result.value.duplicateNotice);
            }
            return;
          }

          if (result.status === 'rejected') {
            const file = filesToUpload[index];
            failures.push(`${getUploadDisplayName(file)}：${result.reason.message}`);
          }
        });

        if (shouldResetPicker) {
          fileInput.value = '';
          if (folderInput) {
            folderInput.value = '';
          }
          if (options.clearNote) {
            fileNote.value = '';
          }
        }

        if (failures.length) {
          notify('error', failures.join('；'));
        }

        if (skippedFiles.length) {
          const previewNames = skippedFiles
            .slice(0, 5)
            .map((file) => getUploadDisplayName(file))
            .join('、');
          const suffix = skippedFiles.length > 5
            ? ` 等 ${skippedFiles.length} 个文件`
            : '';
          notify('info', `已跳过重复文件：${previewNames}${suffix}`, {
            title: '已跳过重复',
          });
        }

        if (duplicateNotices.length) {
          notify('warning', `发现可能重复的文件：${duplicateNotices.join('；')}`, {
            title: '重复提醒',
            duration: 3600,
          });
        } else if (!failures.length) {
          notify('success', `已完成 ${filesToUpload.length} 个文件的上传。`, {
            title: '上传完成',
            iconName: 'upload',
          });
        }

        if (uncheckedFiles.length) {
          notify('info', `有 ${uncheckedFiles.length} 个大文件超过 128MB，已跳过上传前重复检测。`, {
            title: '已跳过大文件去重',
            duration: 3200,
          });
        }
      } finally {
        uploadBtn.disabled = false;
        uploadBtn.classList.remove('is-loading');
        global.LanShareButtonIcons?.decorateButton?.(uploadBtn, { iconName: 'upload' });
        if (global.LanShareButtonIcons?.setButtonLabel) {
          global.LanShareButtonIcons.setButtonLabel(uploadBtn, originalUploadButtonText);
        } else {
          uploadBtn.textContent = originalUploadButtonText;
        }
        resetQueueEmptyState();
      }
    }

    function isEditableTarget(target) {
      return target instanceof global.HTMLElement
        && (
          target.tagName === 'INPUT'
          || target.tagName === 'TEXTAREA'
          || target.isContentEditable
        );
    }

    async function handleClipboardPaste(event) {
      if (isEditableTarget(event.target) && event.target !== pasteZone) {
        return;
      }

      const clipboardData = event.clipboardData;
      if (!clipboardData) {
        return;
      }

      const files = [...clipboardData.items]
        .filter((item) => item.kind === 'file')
        .map((item) => item.getAsFile())
        .filter(Boolean);

      if (files.length) {
        event.preventDefault();
        await uploadFiles(files, {
          sourceLabel: '剪贴板上传',
          note: fileNote.value.trim() || '来自剪贴板',
          resetPicker: false,
        });
        return;
      }

      const text = clipboardData.getData('text/plain').trim();
      if (text && (event.target === pasteZone || !isEditableTarget(event.target))) {
        event.preventDefault();
        await sendMessage(text);
      }
    }

    async function readClipboardText() {
      if (!global.navigator.clipboard?.readText) {
        pasteZone.focus();
        notify('info', '当前浏览器不支持直接读取剪贴板文字，请点击提示框后按 Ctrl+V。');
        return;
      }

      try {
        const text = (await global.navigator.clipboard.readText()).trim();
        if (!text) {
          notify('info', '剪贴板里没有可发送的文字。');
          return;
        }

        await sendMessage(text);
      } catch (_error) {
        pasteZone.focus();
        notify('warning', '浏览器没有给读取剪贴板权限，请点击提示框后按 Ctrl+V。');
      }
    }

    async function readClipboardImages() {
      if (!global.navigator.clipboard?.read) {
        pasteZone.focus();
        notify('info', '当前浏览器不支持直接读取剪贴板图片，请点击提示框后按 Ctrl+V。');
        return;
      }

      try {
        const clipboardItems = await global.navigator.clipboard.read();
        const blobs = [];

        for (const item of clipboardItems) {
          const imageType = item.types.find((type) => type.startsWith('image/'));
          if (!imageType) {
            continue;
          }

          const blob = await item.getType(imageType);
          blobs.push(blob);
        }

        if (!blobs.length) {
          notify('info', '剪贴板里没有图片。');
          return;
        }

        await uploadFiles(blobs, {
          sourceLabel: '剪贴板上传',
          note: fileNote.value.trim() || '来自剪贴板',
          resetPicker: false,
        });
      } catch (_error) {
        pasteZone.focus();
        notify('warning', '浏览器没有给读取剪贴板图片权限，请点击提示框后按 Ctrl+V。');
      }
    }

    function toggleDropZone(active) {
      dropZone.classList.toggle('drop-zone-active', active);
    }

    pickFolderBtn?.addEventListener('click', () => {
      folderInput?.click();
    });

    folderInput?.addEventListener('change', () => {
      if (!folderInput.files?.length) {
        return;
      }

      uploadFiles(folderInput.files, {
        sourceLabel: '文件夹上传',
        resetPicker: true,
        clearNote: true,
      }).catch((error) => {
        notify('error', error instanceof Error ? error.message : String(error));
      });
    });

    return {
      createClipboardFilename,
      uploadFiles,
      handleClipboardPaste,
      readClipboardText,
      readClipboardImages,
      toggleDropZone,
    };
  }

  global.createLanShareUploadsManager = createLanShareUploadsManager;
}(window));
