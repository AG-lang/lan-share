(function attachLanShareVoiceRecorder(global) {
  function createLanShareVoiceRecorder({
    voiceRecordBtn,
    voiceRecordStatus,
    voiceRecordTimer,
    voiceRecordPreview,
    voiceRecordAudio,
    voiceRecordSendBtn,
    voiceRecordDiscardBtn,
    voiceRecorderPanel,
    voiceRecordNativeInput,
    uploadFiles,
    getSenderName,
    showError,
  }) {
    let mediaRecorder = null;
    let audioChunks = [];
    let recordingBlob = null;
    let timerInterval = null;
    let startTime = 0;
    let mimeType = 'audio/webm';
    let useNativeFallback = false;
    let nativeInputBound = false;

    function isIos() {
      const userAgent = global.navigator?.userAgent || '';
      return /iPhone|iPad|iPod/i.test(userAgent);
    }

    function isSecure() {
      return global.isSecureContext === true;
    }

    function hasMediaRecorderAPI() {
      return !!(global.navigator.mediaDevices && global.navigator.mediaDevices.getUserMedia);
    }

    function detectMimeType() {
      if (global.MediaRecorder?.isTypeSupported?.('audio/webm')) return 'audio/webm';
      if (global.MediaRecorder?.isTypeSupported?.('audio/mp4')) return 'audio/mp4';
      if (global.MediaRecorder?.isTypeSupported?.('audio/ogg')) return 'audio/ogg';
      return '';
    }

    function getFileExtension(mime) {
      if (mime.includes('webm')) return 'webm';
      if (mime.includes('mp4')) return 'm4a';
      if (mime.includes('ogg')) return 'ogg';
      return 'wav';
    }

    function formatDuration(seconds) {
      const m = String(Math.floor(seconds / 60)).padStart(2, '0');
      const s = String(Math.floor(seconds % 60)).padStart(2, '0');
      return `${m}:${s}`;
    }

    function updateTimer() {
      const elapsed = (Date.now() - startTime) / 1000;
      voiceRecordTimer.textContent = formatDuration(elapsed);
    }

    function setRecordButtonLabel(label) {
      if (global.LanShareButtonIcons?.setButtonLabel) {
        global.LanShareButtonIcons.setButtonLabel(voiceRecordBtn, label);
        return;
      }

      voiceRecordBtn.textContent = label;
    }

    function configureNativeInput() {
      if (!voiceRecordNativeInput) {
        return;
      }

      voiceRecordNativeInput.hidden = true;

      if (isIos() && !isSecure()) {
        voiceRecordNativeInput.removeAttribute('accept');
        voiceRecordNativeInput.removeAttribute('capture');
      } else {
        voiceRecordNativeInput.setAttribute(
          'accept',
          'audio/*,.m4a,.mp3,.aac,.wav,.ogg,.webm,.3gp,.amr,.opus',
        );
        voiceRecordNativeInput.setAttribute('capture', '');
      }

      if (!nativeInputBound) {
        voiceRecordNativeInput.addEventListener('change', handleNativeFile);
        nativeInputBound = true;
      }
    }

    function openNativeInput() {
      if (!voiceRecordNativeInput) {
        return;
      }

      configureNativeInput();
      voiceRecordNativeInput.click();
    }

    function switchToNativeMode() {
      useNativeFallback = true;
      voiceRecordBtn.hidden = false;
      setRecordButtonLabel(isIos() ? '选择音频文件' : '选择或录制音频');
      voiceRecordPreview.hidden = true;
      voiceRecordTimer.hidden = true;
      voiceRecordStatus.textContent = isIos()
        ? 'iPhone Safari 在局域网 HTTP 下通常不能直接网页录音；请先用“语音备忘录”录好，再点这里选择音频文件。'
        : '点击按钮调起系统音频选择或录音。';
      configureNativeInput();
    }

    async function startRecording() {
      mimeType = detectMimeType();
      let stream;
      try {
        stream = await global.navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (_error) {
        switchToNativeMode();
        global.LanShareToasts?.info?.('已切换为系统录音模式，请点击下方按钮录音。', { title: '提示' });
        return;
      }

      const options = mimeType ? { mimeType } : {};
      mediaRecorder = new global.MediaRecorder(stream, options);
      audioChunks = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const actualMime = mimeType || 'audio/webm';
        recordingBlob = new Blob(audioChunks, { type: actualMime });
        const url = global.URL.createObjectURL(recordingBlob);
        voiceRecordAudio.src = url;
        voiceRecordPreview.hidden = false;
        voiceRecordStatus.textContent = '录音完成，可预览或发送。';
        voiceRecorderPanel?.classList.remove('is-recording');
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      startTime = Date.now();
      timerInterval = global.setInterval(updateTimer, 500);
      voiceRecordTimer.hidden = false;
      setRecordButtonLabel('停止录音');
      voiceRecordStatus.textContent = '录音中…';
      voiceRecorderPanel?.classList.add('is-recording');
    }

    function stopRecording() {
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
      }
      global.clearInterval(timerInterval);
      timerInterval = null;
      setRecordButtonLabel('开始录音');
    }

    async function toggleRecording() {
      if (useNativeFallback) {
        openNativeInput();
        return;
      }

      if (mediaRecorder && mediaRecorder.state === 'recording') {
        stopRecording();
      } else {
        await startRecording();
      }
    }

    async function sendRecording() {
      if (!recordingBlob) return;

      const ext = getFileExtension(mimeType);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const file = new File([recordingBlob], `录音-${timestamp}.${ext}`, {
        type: recordingBlob.type,
      });

      await uploadFiles([file], {
        sourceLabel: '录音上传',
        note: '',
        resetPicker: false,
      });

      discardRecording();
      global.LanShareToasts?.success?.('录音已发送。', { title: '发送成功' });
    }

    function discardRecording() {
      if (voiceRecordAudio.src) {
        global.URL.revokeObjectURL(voiceRecordAudio.src);
        voiceRecordAudio.removeAttribute('src');
      }
      recordingBlob = null;
      audioChunks = [];
      voiceRecordPreview.hidden = true;
      voiceRecordTimer.hidden = true;
      voiceRecordTimer.textContent = '00:00';
      voiceRecordStatus.textContent = useNativeFallback
        ? (isIos()
            ? 'iPhone Safari 在局域网 HTTP 下通常不能直接网页录音；请先用“语音备忘录”录好，再点这里选择音频文件。'
            : '点击按钮调起系统音频选择或录音。')
        : '点击按钮开始录音';
      voiceRecorderPanel?.classList.remove('is-recording');
      if (useNativeFallback) {
        setRecordButtonLabel(isIos() ? '选择音频文件' : '选择或录制音频');
      }
    }

    function isLikelyAudioFile(file) {
      if (!file) {
        return false;
      }

      if (file.type && file.type.startsWith('audio/')) {
        return true;
      }

      return /\.(m4a|mp3|aac|wav|ogg|webm|3gp|amr|opus)$/i.test(file.name || '');
    }

    function handleNativeFile(event) {
      const files = [...(event.target.files || [])];
      if (!files.length) return;

      const audioFiles = files.filter(isLikelyAudioFile);
      if (!audioFiles.length) {
        global.LanShareToasts?.warning?.('当前浏览器没有返回音频文件，可能被系统切到了录像入口。', {
          title: '未获取到录音',
        });
        event.target.value = '';
        return;
      }

      uploadFiles(audioFiles, {
        sourceLabel: '录音上传',
        note: '',
        resetPicker: false,
      }).then(() => {
        global.LanShareToasts?.success?.('录音已发送。', { title: '发送成功' });
      }).catch(showError);

      event.target.value = '';
    }

    function bind() {
      configureNativeInput();

      voiceRecordBtn.addEventListener('click', () => {
        toggleRecording().catch(showError);
      });
      voiceRecordSendBtn.addEventListener('click', () => {
        sendRecording().catch(showError);
      });
      voiceRecordDiscardBtn.addEventListener('click', discardRecording);

      if (!isSecure() || !hasMediaRecorderAPI()) {
        switchToNativeMode();
        return;
      }
    }

    return { bind };
  }

  global.createLanShareVoiceRecorder = createLanShareVoiceRecorder;
}(window));
