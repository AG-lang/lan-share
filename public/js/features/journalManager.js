(function attachLanShareJournalManager(global) {
  function createLanShareJournalManager({ ensureApprovedSession, fetchJson, showError, elements }) {
    const {
      section,
      newEntryBtn,
      continueTodayBtn,
      emptyCreateBtn,
      fabBtn,
      quickNoteInput,
      quickNoteBtn,
      viewTodayBtn,
      viewRecentBtn,
      viewTimelineBtn,
      viewFoldersBtn,
      viewFavoritesBtn,
      viewCalendarBtn,
      viewTrashBtn,
      searchInput,
      folderFilterSelect,
      tagFilterInput,
      tagPanelHint,
      tagList,
      folderToolbar,
      createFolderBtn,
      monthToolbar,
      monthPrevBtn,
      monthNextBtn,
      monthLabel,
      calendarGrid,
      folderList,
      entryList,
      emptyState,
      editorForm,
      autosaveStatus,
      wordCount,
      exportCurrentBtn,
      exportZipBtn,
      titleInput,
      dateInput,
      folderInput,
      folderSuggestions,
      tagsInput,
      templateSelect,
      applyTemplateBtn,
      saveTemplateBtn,
      modeEditBtn,
      modePreviewBtn,
      modeSplitBtn,
      mdHeadingBtn,
      mdBoldBtn,
      mdItalicBtn,
      mdListBtn,
      mdTaskBtn,
      mdQuoteBtn,
      mdCodeBtn,
      mdLinkBtn,
      mdDividerBtn,
      contentInput,
      markdownStage,
      markdownPreviewPane,
      markdownToc,
      markdownPreview,
      archiveHintBtn,
      addAttachmentBtn,
      attachmentInput,
      favoriteToggle,
      pinnedToggle,
      deleteEntryBtn,
      restoreEntryBtn,
      deleteForeverBtn,
      attachmentsList,
      revisionsDetails,
      revisionsList,
      archiveDialog,
      archiveForm,
      closeArchiveBtn,
      cancelArchiveBtn,
      archiveFolderInput,
      archiveTagsInput,
    } = elements;

    const VIEW_KEY = 'lan-share-journal-view-v3';
    const ENTRY_KEY = 'lan-share-journal-entry-v3';
    const MONTH_KEY = 'lan-share-journal-month-v3';
    const MODE_KEY = 'lan-share-journal-mode-v2';
    const templateLibrary = global.createLanShareJournalTemplates ? global.createLanShareJournalTemplates() : { list: () => [] };
    const markdown = global.LanShareJournalMarkdown || null;
    const state = {
      activeEntries: [],
      trashEntries: [],
      activeLoaded: false,
      trashLoaded: false,
      folders: [],
      tags: [],
      calendar: [],
      templates: [],
      templatesLoaded: false,
      approved: false,
      currentEntry: null,
      currentEntryId: readStorage(ENTRY_KEY, ''),
      currentView: readStorage(VIEW_KEY, 'today'),
      currentMode: readStorage(MODE_KEY, 'edit'),
      searchQuery: '',
      folderFilter: 'all',
      tagFilter: '',
      selectedMonth: readStorage(MONTH_KEY, ''),
      selectedCalendarDate: '',
      saveTimer: null,
      saveSeq: 0,
      archiveItem: null,
      archiveResolver: null,
      activeHeadingId: '',
    };
    let hydratingForm = false;

    function readStorage(key, fallback) {
      try {
        const value = global.localStorage.getItem(key);
        return value === null ? fallback : value;
      } catch (_error) {
        return fallback;
      }
    }

    function writeStorage(key, value) {
      try {
        global.localStorage.setItem(key, value);
      } catch (_error) {
        //
      }
    }

    function todayDate() {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }

    function parseTags(value) {
      return String(value || '').split(/[，,]/).map((tag) => tag.trim()).filter(Boolean).slice(0, 8);
    }

    function countWords(text) {
      const safe = String(text || '').trim();
      return safe ? safe.split(/\s+/).filter(Boolean).length : 0;
    }

    function setAutosaveStatus(text, tone = 'neutral') {
      if (!autosaveStatus) return;
      autosaveStatus.textContent = text;
      autosaveStatus.dataset.tone = tone;
    }

    function sortEntries(entries, byUpdated = false) {
      return [...entries].sort((left, right) => {
        const pinDelta = Number(Boolean(right.pinned)) - Number(Boolean(left.pinned));
        if (pinDelta !== 0) return pinDelta;
        const primary = byUpdated ? 'updatedAt' : 'entryDate';
        return String(right[primary] || '').localeCompare(String(left[primary] || ''))
          || String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''));
      });
    }

    function summarizeFolders(entries) {
      const counts = new Map();
      entries.forEach((entry) => {
        const key = entry.folderPath || 'Inbox';
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      return [...counts.entries()].map(([path, count]) => ({
        path,
        name: path.split('/').pop() || path,
        count,
      })).sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'));
    }

    function summarizeTags(entries) {
      const counts = new Map();
      entries.forEach((entry) => {
        (entry.tags || []).forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
      });
      return [...counts.entries()].map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-CN'))
        .slice(0, 30);
    }

    function summarizeCalendar(entries) {
      const counts = new Map();
      entries.forEach((entry) => counts.set(entry.entryDate, (counts.get(entry.entryDate) || 0) + 1));
      return [...counts.entries()].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date));
    }

    function currentMonthValue() {
      return state.selectedMonth || todayDate().slice(0, 7);
    }

    function getEntryTitle(entry) {
      return entry.title || `${entry.entryDate} 笔记`;
    }

    function getSourceEntries() {
      return state.currentView === 'trash' ? state.trashEntries : state.activeEntries;
    }

    function getVisibleEntries() {
      const search = state.searchQuery.trim().toLowerCase();
      const tagFilter = state.tagFilter.trim().toLowerCase();
      let entries = getSourceEntries().filter((entry) => {
        if (state.folderFilter !== 'all') {
          const folderPath = entry.folderPath || 'Inbox';
          if (!(folderPath === state.folderFilter || folderPath.startsWith(`${state.folderFilter}/`))) return false;
        }
        if (tagFilter && !(entry.tags || []).some((tag) => tag.toLowerCase().includes(tagFilter))) return false;
        if (!search) return true;
        return [entry.title, entry.content, entry.excerpt, entry.folderPath, ...(entry.tags || [])].join('\n').toLowerCase().includes(search);
      });
      if (state.currentView === 'today') entries = entries.filter((entry) => entry.entryDate === todayDate());
      if (state.currentView === 'recent') entries = sortEntries(entries, true).slice(0, 30);
      if (state.currentView === 'favorites') entries = entries.filter((entry) => entry.favorite);
      if (state.currentView === 'calendar') {
        entries = entries.filter((entry) => String(entry.entryDate || '').startsWith(currentMonthValue()));
        if (state.selectedCalendarDate) entries = entries.filter((entry) => entry.entryDate === state.selectedCalendarDate);
      }
      return sortEntries(entries, state.currentView === 'recent' || state.currentView === 'trash');
    }

    function renderTemplateOptions() {
      const context = { date: state.currentEntry?.entryDate || todayDate(), folderPath: state.currentEntry?.folderPath || 'Inbox' };
      const templates = [
        ...templateLibrary.list(context),
        ...state.templates.map((template) => ({
          ...template,
          titleTemplate: String(template.titleTemplate || '').replace(/\{date\}/g, context.date),
          content: String(template.content || '').replace(/\{date\}/g, context.date),
        })),
      ];
      state.mergedTemplates = templates;
      templateSelect.innerHTML = '<option value="">选择模板</option>';
      templates.forEach((template) => {
        const option = global.document.createElement('option');
        option.value = template.id;
        option.textContent = template.name;
        templateSelect.appendChild(option);
      });
    }

    function renderViewButtons() {
      const buttons = { today: viewTodayBtn, recent: viewRecentBtn, timeline: viewTimelineBtn, folders: viewFoldersBtn, favorites: viewFavoritesBtn, calendar: viewCalendarBtn, trash: viewTrashBtn };
      Object.entries(buttons).forEach(([view, button]) => button?.classList.toggle('is-active', state.currentView === view));
      folderToolbar.hidden = state.currentView !== 'folders';
      monthToolbar.hidden = state.currentView !== 'calendar';
      calendarGrid.hidden = state.currentView !== 'calendar';
      folderList.hidden = state.currentView !== 'folders';
    }

    function renderFolderControls() {
      folderFilterSelect.innerHTML = '<option value="all">全部文件夹</option>';
      folderSuggestions.innerHTML = '';
      state.folders.forEach((folder) => {
        const option = global.document.createElement('option');
        option.value = folder.path;
        option.textContent = `${folder.path}（${folder.count}）`;
        folderFilterSelect.appendChild(option);
        const dataOption = global.document.createElement('option');
        dataOption.value = folder.path;
        folderSuggestions.appendChild(dataOption);
      });
      folderFilterSelect.value = state.folders.some((folder) => folder.path === state.folderFilter) ? state.folderFilter : 'all';
    }

    function renderTags() {
      tagList.innerHTML = '';
      if (!state.tags.length) {
        tagList.innerHTML = '<p class="empty">还没有标签。</p>';
      } else {
        state.tags.forEach((tag) => {
          const button = global.document.createElement('button');
          button.type = 'button';
          button.className = `journal-tag-chip ${state.tagFilter === tag.tag ? 'is-active' : ''}`;
          button.innerHTML = `<span>${tag.tag}</span><em>${tag.count}</em>`;
          button.addEventListener('click', () => {
            state.tagFilter = state.tagFilter === tag.tag ? '' : tag.tag;
            tagFilterInput.value = state.tagFilter;
            renderAll();
          });
          tagList.appendChild(button);
        });
      }
      tagPanelHint.textContent = state.tagFilter ? `当前：${state.tagFilter}` : '点击即可筛选';
    }
    async function renameFolder(folderPath) {
      const nextPath = global.prompt('新的文件夹路径', folderPath);
      if (!nextPath || nextPath === folderPath) return;
      await fetchJson('/api/journal/folders/rename', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPath: folderPath, newPath: nextPath }),
      });
      await refresh({ keepCurrent: true });
    }

    async function moveFolderToInbox(folderPath) {
      const confirmed = global.confirm(`把“${folderPath}”里的笔记都移到收件箱？`);
      if (!confirmed) return;
      await fetchJson('/api/journal/folders/move-to-inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: folderPath }),
      });
      await refresh({ keepCurrent: true });
    }

    function renderFolders() {
      folderList.innerHTML = '';
      if (state.currentView !== 'folders') return;
      if (!state.folders.length) {
        folderList.innerHTML = '<p class="empty">还没有文件夹。</p>';
        return;
      }
      state.folders.forEach((folder) => {
        const card = global.document.createElement('article');
        card.className = `journal-folder-card ${state.folderFilter === folder.path ? 'is-active' : ''}`;
        card.innerHTML = `<strong>${folder.name}</strong><span>${folder.path}</span><em>${folder.count} 篇</em>`;
        card.addEventListener('click', () => {
          state.folderFilter = state.folderFilter === folder.path ? 'all' : folder.path;
          renderAll();
        });
        const actions = global.document.createElement('div');
        actions.className = 'journal-folder-card-actions';
        const renameBtn = global.document.createElement('button');
        renameBtn.type = 'button';
        renameBtn.className = 'secondary small-btn';
        renameBtn.textContent = '重命名';
        renameBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          renameFolder(folder.path).catch(showError);
        });
        actions.appendChild(renameBtn);
        if (folder.path !== 'Inbox') {
          const deleteBtn = global.document.createElement('button');
          deleteBtn.type = 'button';
          deleteBtn.className = 'secondary small-btn';
          deleteBtn.textContent = '移到收件箱';
          deleteBtn.addEventListener('click', (event) => {
            event.stopPropagation();
            moveFolderToInbox(folder.path).catch(showError);
          });
          actions.appendChild(deleteBtn);
        }
        card.appendChild(actions);
        folderList.appendChild(card);
      });
    }

    function renderCalendar() {
      calendarGrid.innerHTML = '';
      if (state.currentView !== 'calendar') return;
      const counts = new Map((state.calendar || []).map((item) => [item.date, item.count]));
      const [year, month] = currentMonthValue().split('-').map(Number);
      const firstDay = new Date(year, month - 1, 1);
      const startWeekday = firstDay.getDay();
      const lastDate = new Date(year, month, 0).getDate();
      const today = todayDate();
      const maxCount = Math.max(0, ...counts.values());
      monthLabel.textContent = `${year} 年 ${String(month).padStart(2, '0')} 月`;
      ['日', '一', '二', '三', '四', '五', '六'].forEach((weekday) => {
        const head = global.document.createElement('span');
        head.className = 'journal-calendar-head';
        head.textContent = weekday;
        calendarGrid.appendChild(head);
      });
      for (let i = 0; i < startWeekday; i += 1) {
        const blank = global.document.createElement('span');
        blank.className = 'journal-calendar-cell is-blank';
        calendarGrid.appendChild(blank);
      }
      for (let day = 1; day <= lastDate; day += 1) {
        const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const count = counts.get(date) || 0;
        const button = global.document.createElement('button');
        button.type = 'button';
        button.className = 'journal-calendar-cell';
        if (count) {
          const level = maxCount <= 1 ? 1 : Math.min(4, Math.ceil((count / maxCount) * 4));
          button.classList.add('has-entry', `heat-${level}`);
        }
        if (date === today) button.classList.add('is-today');
        if (date === state.selectedCalendarDate) button.classList.add('is-active');
        button.innerHTML = `<strong>${day}</strong><span>${count} 篇</span>`;
        button.addEventListener('click', () => {
          state.selectedCalendarDate = state.selectedCalendarDate === date ? '' : date;
          renderEntryList();
          renderCalendar();
        });
        calendarGrid.appendChild(button);
      }
    }

    function renderEntryList() {
      const entries = getVisibleEntries();
      entryList.innerHTML = '';
      if (!entries.length) {
        entryList.innerHTML = `<p class="empty">${state.currentView === 'trash' ? '回收站还是空的。' : '当前视图下还没有符合条件的笔记。'}</p>`;
        return;
      }
      entries.forEach((entry) => {
        const button = global.document.createElement('button');
        button.type = 'button';
        button.className = `journal-entry-card ${state.currentEntryId === entry.id ? 'is-active' : ''}`;
        button.innerHTML = `
          <div class="journal-entry-card-head"><strong>${getEntryTitle(entry)}</strong><em>${entry.entryDate}</em></div>
          <div class="journal-entry-card-meta"><span>${entry.folderPath || 'Inbox'}</span><span>${entry.attachmentCount || 0} 个附件</span>${entry.deletedAt ? '<span>回收站</span>' : ''}</div>
          <p>${entry.excerpt || '还没有正文摘要。'}</p>
          <div class="journal-entry-card-tags">${(entry.tags || []).slice(0, 3).map((tag) => `<span>${tag}</span>`).join('')}</div>
        `;
        button.addEventListener('click', () => selectEntry(entry.id).catch(showError));
        entryList.appendChild(button);
      });
    }

    function renderRevisions() {
      revisionsList.innerHTML = '';
      const revisions = state.currentEntry?.revisions || [];
      if (!revisions.length) {
        revisionsList.innerHTML = '<p class="empty">还没有版本记录。</p>';
        return;
      }
      revisions.forEach((revision, index) => {
        const card = global.document.createElement('article');
        card.className = 'journal-revision-card';
        card.innerHTML = `
          <div class="journal-revision-card-head"><strong>版本 ${revisions.length - index}</strong><span>${new Date(revision.createdAt).toLocaleString()}</span></div>
          <p>${revision.excerpt || '无摘要'}</p>
        `;
        const restoreBtn = global.document.createElement('button');
        restoreBtn.type = 'button';
        restoreBtn.className = 'secondary small-btn';
        restoreBtn.textContent = '恢复此版本';
        restoreBtn.addEventListener('click', async () => {
          if (!global.confirm('恢复后会覆盖当前内容，确定继续吗？')) return;
          const response = await fetchJson(`/api/journal/entries/${encodeURIComponent(state.currentEntry.id)}/revisions/${encodeURIComponent(revision.id)}/restore`, { method: 'POST' });
          mergeEntry(response.entry);
          state.currentEntry = response.entry;
          renderAll();
          applyEntryToForm(response.entry);
        });
        card.appendChild(restoreBtn);
        revisionsList.appendChild(card);
      });
    }

    function renderAttachments() {
      attachmentsList.innerHTML = '';
      const attachments = state.currentEntry?.attachments || [];
      if (!attachments.length) {
        attachmentsList.innerHTML = '<p class="empty">还没有附件。</p>';
        return;
      }
      attachments.forEach((attachment) => {
        const card = global.document.createElement('article');
        card.className = 'journal-attachment-card';
        const preview = global.document.createElement('div');
        preview.className = 'journal-attachment-preview';
        if ((attachment.mimeType || '').startsWith('image/')) {
          const image = global.document.createElement('img');
          image.src = attachment.url;
          image.alt = attachment.originalName;
          preview.appendChild(image);
        } else if ((attachment.mimeType || '').startsWith('audio/')) {
          const audio = global.document.createElement('audio');
          audio.controls = true;
          audio.src = attachment.url;
          preview.appendChild(audio);
        } else {
          preview.innerHTML = '<span>附件</span>';
        }
        const meta = global.document.createElement('div');
        meta.className = 'journal-attachment-meta';
        meta.innerHTML = `<strong>${attachment.originalName}</strong><span>${attachment.mimeType || '文件'}</span><a href="${attachment.url}" target="_blank" rel="noreferrer">打开</a>`;
        const removeBtn = global.document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'action-btn action-btn-danger';
        removeBtn.textContent = '移除';
        removeBtn.hidden = Boolean(state.currentEntry?.deletedAt);
        removeBtn.addEventListener('click', () => removeAttachment(attachment.id).catch(showError));
        card.appendChild(preview);
        card.appendChild(meta);
        card.appendChild(removeBtn);
        attachmentsList.appendChild(card);
      });
    }
    let scrollSyncLock = false;

    function activateHeading(headingId) {
      state.activeHeadingId = headingId || '';
      markdownToc?.querySelectorAll('.journal-markdown-toc-link').forEach((link) => {
        link.classList.toggle('is-active', link.dataset.headingId === state.activeHeadingId);
      });
      markdownPreview?.querySelectorAll('.journal-markdown-preview-heading').forEach((headingNode) => {
        headingNode.classList.toggle('is-active', (headingNode.dataset.headingId || headingNode.id) === state.activeHeadingId);
      });
    }

    function scrollEditorToLine(lineIndex) {
      if (!contentInput || contentInput.hidden) {
        return;
      }

      const lines = String(contentInput.value || '').split('\n');
      const boundedIndex = Math.max(0, Math.min(lineIndex, lines.length - 1));
      let charOffset = 0;
      for (let i = 0; i < boundedIndex; i += 1) {
        charOffset += lines[i].length + 1;
      }

      try {
        contentInput.focus({ preventScroll: true });
      } catch (_error) {
        contentInput.focus();
      }
      contentInput.setSelectionRange(charOffset, charOffset);

      const lineHeight = Number.parseFloat(global.getComputedStyle(contentInput).lineHeight) || 28;
      const targetScrollTop = Math.max(0, (boundedIndex * lineHeight) - (contentInput.clientHeight * 0.3));
      contentInput.scrollTop = targetScrollTop;
      syncScroll(contentInput, markdownPreview);
    }

    function scrollPreviewToHeading(headingId) {
      if (!markdownPreview || markdownPreview.hidden || !headingId) {
        return;
      }

      const target = markdownPreview.querySelector(`#${CSS.escape(headingId)}`);
      if (!target) {
        return;
      }

      const targetTop = Math.max(0, target.offsetTop - 12);
      if (typeof markdownPreview.scrollTo === 'function') {
        markdownPreview.scrollTo({
          top: targetTop,
          behavior: 'smooth',
        });
      } else {
        markdownPreview.scrollTop = targetTop;
      }
      global.requestAnimationFrame(() => {
        updateActiveHeadingFromPreview();
      });
    }

    function updateActiveHeadingFromPreview() {
      if (!markdownPreview || markdownPreview.hidden) {
        return;
      }

      const headings = [...markdownPreview.querySelectorAll('.journal-markdown-preview-heading')];
      if (!headings.length) {
        activateHeading('');
        return;
      }

      const previewTop = markdownPreview.getBoundingClientRect().top;
      let active = headings[0];

      headings.forEach((heading) => {
        if ((heading.getBoundingClientRect().top - previewTop) <= 36) {
          active = heading;
        }
      });

      activateHeading(active.dataset.headingId || active.id || '');
    }

    function renderPreviewHtml() {
      if (!markdownPreview) return;
      const rendered = markdown?.renderMarkdown(contentInput.value || '') || { html: '', headings: [] };
      markdownPreview.innerHTML = rendered.html || '';
      state.renderedHeadings = rendered.headings || [];

      if (markdownToc) {
        markdownToc.innerHTML = '';
        if (rendered.headings?.length) {
          markdownToc.hidden = false;
          const title = global.document.createElement('strong');
          title.className = 'journal-markdown-toc-title';
          title.textContent = '目录';
          markdownToc.appendChild(title);

          rendered.headings.forEach((heading) => {
            const link = global.document.createElement('a');
            link.href = `#${heading.id}`;
            link.className = `journal-markdown-toc-link level-${heading.level}`;
            link.dataset.headingId = heading.id;
            link.dataset.lineIndex = String(heading.lineIndex ?? 0);
            link.textContent = heading.text;
            link.addEventListener('click', (event) => {
              event.preventDefault();
              scrollPreviewToHeading(heading.id);
              activateHeading(heading.id);
              scrollEditorToLine(heading.lineIndex ?? 0);
            });
            markdownToc.appendChild(link);
          });
        } else {
          markdownToc.hidden = true;
        }
      }

      markdownPreview.querySelectorAll('.journal-markdown-preview-heading').forEach((headingNode) => {
        headingNode.addEventListener('click', () => {
          const headingId = headingNode.dataset.headingId || headingNode.id || '';
          const lineIndex = Number.parseInt(headingNode.dataset.lineIndex || '0', 10) || 0;
          activateHeading(headingId);
          scrollEditorToLine(lineIndex);
        });
      });

      activateHeading(rendered.headings?.[0]?.id || '');
    }

    function syncScroll(from, to) {
      if (!from || !to || scrollSyncLock || from.hidden || to.hidden) {
        return;
      }

      scrollSyncLock = true;
      global.requestAnimationFrame(() => {
        const maxFromScroll = Math.max(1, from.scrollHeight - from.clientHeight);
        const ratio = from.scrollTop / maxFromScroll;
        const maxToScroll = Math.max(0, to.scrollHeight - to.clientHeight);
        to.scrollTop = Math.round(maxToScroll * ratio);
        if (from === markdownPreview || to === markdownPreview) {
          updateActiveHeadingFromPreview();
        }
        scrollSyncLock = false;
      });
    }

    function renderMode() {
      const previewMode = state.currentMode === 'preview';
      const splitMode = state.currentMode === 'split';
      modeEditBtn.classList.toggle('is-active', state.currentMode === 'edit');
      modePreviewBtn.classList.toggle('is-active', previewMode);
      modeSplitBtn?.classList.toggle('is-active', splitMode);
      if (markdownStage) markdownStage.dataset.mode = state.currentMode;
      contentInput.hidden = previewMode;
      if (markdownPreviewPane) markdownPreviewPane.hidden = !(previewMode || splitMode);
      markdownPreview.hidden = false;
      if (previewMode || splitMode) {
        renderPreviewHtml();
        syncScroll(contentInput, markdownPreview);
        updateActiveHeadingFromPreview();
      }
    }

    function renderEmptyState() {
      const hasEntry = Boolean(state.currentEntry);
      emptyState.hidden = hasEntry;
      editorForm.hidden = !hasEntry;
    }

    function applyEntryToForm(entry) {
      hydratingForm = true;
      titleInput.value = entry.title || '';
      dateInput.value = entry.entryDate || todayDate();
      folderInput.value = entry.folderPath || 'Inbox';
      tagsInput.value = (entry.tags || []).join(', ');
      contentInput.value = entry.content || '';
      favoriteToggle.checked = Boolean(entry.favorite);
      pinnedToggle.checked = Boolean(entry.pinned);
      hydratingForm = false;
      wordCount.textContent = `${countWords(contentInput.value)} 字`;
      deleteEntryBtn.hidden = Boolean(entry.deletedAt);
      restoreEntryBtn.hidden = !entry.deletedAt;
      deleteForeverBtn.hidden = !entry.deletedAt;
      addAttachmentBtn.disabled = Boolean(entry.deletedAt);
      revisionsDetails.hidden = Boolean(entry.deletedAt);
      renderTemplateOptions();
      renderMode();
      renderAttachments();
      renderRevisions();
    }

    function mergeEntry(entry) {
      const target = entry.deletedAt ? state.trashEntries : state.activeEntries;
      const other = entry.deletedAt ? state.activeEntries : state.trashEntries;
      const summary = { ...entry, attachmentCount: Array.isArray(entry.attachments) ? entry.attachments.length : (entry.attachmentCount || 0) };
      const index = target.findIndex((item) => item.id === summary.id);
      if (index >= 0) target.splice(index, 1, summary);
      else target.unshift(summary);
      const otherIndex = other.findIndex((item) => item.id === summary.id);
      if (otherIndex >= 0) other.splice(otherIndex, 1);
      state.folders = summarizeFolders(state.activeEntries);
      state.tags = summarizeTags(state.activeEntries);
      state.calendar = summarizeCalendar(state.activeEntries);
    }

    function removeEntry(id) {
      state.activeEntries = state.activeEntries.filter((item) => item.id !== id);
      state.trashEntries = state.trashEntries.filter((item) => item.id !== id);
      state.folders = summarizeFolders(state.activeEntries);
      state.tags = summarizeTags(state.activeEntries);
      state.calendar = summarizeCalendar(state.activeEntries);
    }

    function showEditor(entry) {
      state.currentEntry = entry;
      state.currentEntryId = entry?.id || '';
      writeStorage(ENTRY_KEY, state.currentEntryId);
      renderEmptyState();
      if (entry) applyEntryToForm(entry);
      renderEntryList();
    }

    async function loadTemplates() {
      if (!state.approved || state.templatesLoaded) return;
      const response = await fetchJson('/api/journal/templates');
      state.templates = response.templates || [];
      state.templatesLoaded = true;
      renderTemplateOptions();
    }

    async function selectEntry(id) {
      if (!id) {
        showEditor(null);
        return;
      }
      const response = await fetchJson(`/api/journal/entries/${encodeURIComponent(id)}`);
      showEditor(response.entry);
    }

    function applyEntriesResponse(view, response = {}) {
      if (view === 'trash') {
        state.trashEntries = response.entries || [];
        state.trashLoaded = true;
        return;
      }

      state.activeEntries = response.entries || [];
      state.activeLoaded = true;
      state.folders = response.folders || [];
      state.tags = response.tags || [];
      state.calendar = response.calendar || [];
    }

    async function refresh({ selectId = '', keepCurrent = true, view = (state.currentView === 'trash' ? 'trash' : 'active') } = {}) {
      try {
        await ensureApprovedSession();
        state.approved = true;
        const response = await fetchJson(`/api/journal/entries?view=${encodeURIComponent(view)}`);
        applyEntriesResponse(view, response);
      } catch (error) {
        state.approved = false;
        entryList.innerHTML = `<p class="empty">${error.message || '当前设备尚未获准访问日记模块。'}</p>`;
        emptyState.hidden = false;
        editorForm.hidden = true;
        setAutosaveStatus('等待访问权限', 'warning');
        return;
      }

      renderAll();
      const visibleEntries = getVisibleEntries();
      const retainedId = keepCurrent && state.currentEntryId && visibleEntries.some((entry) => entry.id === state.currentEntryId)
        ? state.currentEntryId
        : '';
      const nextId = selectId || retainedId || visibleEntries[0]?.id || '';
      if (nextId) await selectEntry(nextId);
      else showEditor(null);
    }

    async function createEntry(prefill = {}) {
      const response = await fetchJson('/api/journal/entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prefill),
      });
      mergeEntry(response.entry);
      renderAll();
      showEditor(response.entry);
      setAutosaveStatus('新建完成', 'success');
      return response.entry;
    }

    function updateLocalEntry() {
      if (!state.currentEntry || hydratingForm) {
        wordCount.textContent = `${countWords(contentInput.value)} 字`;
        renderMode();
        return;
      }
      state.currentEntry = {
        ...state.currentEntry,
        title: titleInput.value.trim(),
        entryDate: dateInput.value || todayDate(),
        folderPath: folderInput.value.trim() || 'Inbox',
        tags: parseTags(tagsInput.value),
        content: contentInput.value,
        favorite: favoriteToggle.checked,
        pinned: pinnedToggle.checked,
        excerpt: String(contentInput.value || '').replace(/\s+/g, ' ').trim().slice(0, 160),
      };
      mergeEntry(state.currentEntry);
      renderAll();
      renderMode();
      wordCount.textContent = `${countWords(contentInput.value)} 字`;
    }

    function scheduleSave() {
      if (!state.currentEntry || state.currentEntry.deletedAt) return;
      global.clearTimeout(state.saveTimer);
      const seq = ++state.saveSeq;
      setAutosaveStatus('保存中…', 'info');
      state.saveTimer = global.setTimeout(async () => {
        try {
          const response = await fetchJson(`/api/journal/entries/${encodeURIComponent(state.currentEntry.id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: titleInput.value.trim(),
              entryDate: dateInput.value || todayDate(),
              folderPath: folderInput.value.trim() || 'Inbox',
              tags: parseTags(tagsInput.value),
              content: contentInput.value,
              favorite: favoriteToggle.checked,
              pinned: pinnedToggle.checked,
            }),
          });
          if (seq !== state.saveSeq) return;
          mergeEntry(response.entry);
          state.currentEntry = response.entry;
          renderAll();
          applyEntryToForm(response.entry);
          setAutosaveStatus(`已保存 · ${new Date(response.entry.updatedAt).toLocaleTimeString()}`, 'success');
        } catch (error) {
          setAutosaveStatus('保存失败', 'warning');
          showError(error);
        }
      }, 500);
    }

    async function ensureEntry() {
      return state.currentEntry && !state.currentEntry.deletedAt ? state.currentEntry : createEntry({ entryDate: todayDate() });
    }

    async function quickSave() {
      const text = String(quickNoteInput.value || '').trim();
      if (!text) {
        global.LanShareToasts?.warning?.('先输入一句内容。', { title: '快速笔记' });
        return;
      }
      const lines = text.split('\n').filter(Boolean);
      const entry = await createEntry({ title: lines[0].slice(0, 40), content: text, entryDate: todayDate() });
      quickNoteInput.value = '';
      await selectEntry(entry.id);
      global.LanShareToasts?.success?.('快速笔记已保存。', { title: '快速笔记' });
    }

    async function uploadAttachments(files) {
      if (!files.length) return;
      const entry = await ensureEntry();
      const form = new global.FormData();
      [...files].forEach((file) => form.append('files', file));
      const response = await global.fetch(`/api/journal/entries/${encodeURIComponent(entry.id)}/attachments`, { method: 'POST', body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '上传附件失败。');
      mergeEntry(data.entry);
      state.currentEntry = data.entry;
      renderAll();
      applyEntryToForm(data.entry);
    }

    async function removeAttachment(attachmentId) {
      const response = await fetchJson(`/api/journal/entries/${encodeURIComponent(state.currentEntry.id)}/attachments/${encodeURIComponent(attachmentId)}`, { method: 'DELETE' });
      mergeEntry(response.entry);
      state.currentEntry = response.entry;
      renderAll();
      applyEntryToForm(response.entry);
    }
    async function continueToday() {
      const existing = sortEntries(state.activeEntries, true).find((entry) => entry.entryDate === todayDate());
      if (existing) return selectEntry(existing.id);
      return createEntry({ entryDate: todayDate(), title: `${todayDate()} 笔记` });
    }

    async function moveToTrash() {
      if (!state.currentEntry) return;
      if (!global.confirm('确定把这篇笔记移到回收站吗？')) return;
      const response = await fetchJson(`/api/journal/entries/${encodeURIComponent(state.currentEntry.id)}`, { method: 'DELETE' });
      mergeEntry(response.entry);
      showEditor(null);
      renderAll();
    }

    async function restoreEntry() {
      const response = await fetchJson(`/api/journal/entries/${encodeURIComponent(state.currentEntry.id)}/restore`, { method: 'POST' });
      mergeEntry(response.entry);
      state.currentView = 'today';
      writeStorage(VIEW_KEY, state.currentView);
      if (!state.activeLoaded) {
        await refresh({ selectId: response.entry.id, keepCurrent: false, view: 'active' });
        return;
      }
      renderAll();
      await selectEntry(response.entry.id);
    }

    async function deleteForever() {
      if (!global.confirm('确定彻底删除这篇笔记吗？')) return;
      await fetchJson(`/api/journal/entries/${encodeURIComponent(state.currentEntry.id)}/forever`, { method: 'DELETE' });
      removeEntry(state.currentEntry.id);
      showEditor(null);
      renderAll();
    }

    async function createFolder() {
      const pathValue = global.prompt('新文件夹路径', '生活/新的文件夹');
      if (!pathValue) return;
      await createEntry({ entryDate: todayDate(), folderPath: pathValue });
    }

    function applyMode(mode) {
      state.currentMode = ['edit', 'preview', 'split'].includes(mode) ? mode : 'edit';
      writeStorage(MODE_KEY, state.currentMode);
      renderMode();
    }

    function applyMarkdownAction(type) {
      if (!markdown) return;
      if (type === 'heading') markdown.insertLinePrefix(contentInput, '## ', '小标题');
      if (type === 'bold') markdown.surroundSelection(contentInput, '**', '**', '重点');
      if (type === 'italic') markdown.surroundSelection(contentInput, '_', '_', '斜体');
      if (type === 'list') markdown.insertLinePrefix(contentInput, '- ', '列表项');
      if (type === 'task') markdown.insertLinePrefix(contentInput, '- [ ] ', '待办事项');
      if (type === 'quote') markdown.insertLinePrefix(contentInput, '> ', '引用');
      if (type === 'code') markdown.surroundSelection(contentInput, '```\n', '\n```', '代码片段');
      if (type === 'link') markdown.surroundSelection(contentInput, '[', '](https://example.com)', '链接文字');
      if (type === 'divider') markdown.insertText(contentInput, '\n---\n');
    }

    function openArchiveDialog(item) {
      state.archiveItem = item;
      archiveFolderInput.value = '归档/共享记录';
      archiveTagsInput.value = '';
      archiveDialog.showModal();
      return new Promise((resolve) => {
        state.archiveResolver = resolve;
      });
    }

    function closeArchiveDialog(resolved = false) {
      archiveDialog.close();
      state.archiveItem = null;
      const resolver = state.archiveResolver;
      state.archiveResolver = null;
      resolver?.(resolved);
    }

    async function confirmArchive() {
      const response = await fetchJson('/api/journal/archive-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: state.archiveItem.id,
          folderPath: archiveFolderInput.value.trim() || '归档/共享记录',
          tags: parseTags(archiveTagsInput.value),
        }),
      });
      mergeEntry(response.entry);
      closeArchiveDialog(true);
      renderAll();
      await selectEntry(response.entry.id);
      global.document.querySelector('.section-nav-btn[data-target="journalSection"]')?.click();
      global.LanShareToasts?.success?.('已归档到日记。', { title: '共享归档' });
    }

    async function archiveFromItem(item) {
      await openArchiveDialog(item);
    }

    function exportMarkdown() {
      if (!state.currentEntry) return;
      global.location.href = `/api/journal/entries/${encodeURIComponent(state.currentEntry.id)}/export.md`;
    }

    function exportZip() {
      const query = state.currentEntry
        ? `?entryId=${encodeURIComponent(state.currentEntry.id)}`
        : `?view=${encodeURIComponent(state.currentView === 'trash' ? 'trash' : 'active')}`;
      global.location.href = `/api/journal/entries/export.zip${query}`;
    }

    function jumpToRecords() {
      global.document.querySelector('.section-nav-btn[data-target="recordsSection"]')?.click();
    }

    function handleMarkdownShortcut(event) {
      if (!event || event.defaultPrevented) return;
      if (event.target !== contentInput) return;
      if (!(event.ctrlKey || event.metaKey)) return;

      const key = String(event.key || '').toLowerCase();
      if (key === 'b') {
        event.preventDefault();
        applyMarkdownAction('bold');
      } else if (key === 'i') {
        event.preventDefault();
        applyMarkdownAction('italic');
      } else if (key === 'k') {
        event.preventDefault();
        applyMarkdownAction('link');
      } else if (event.shiftKey && key === 'p') {
        event.preventDefault();
        applyMode('split');
      }
    }

    async function applySelectedTemplate() {
      await loadTemplates();
      const template = (state.mergedTemplates || []).find((item) => item.id === templateSelect.value);
      if (!template) {
        global.LanShareToasts?.warning?.('请先选择一个模板。', { title: '模板' });
        return;
      }
      await ensureEntry();
      if ((titleInput.value.trim() || contentInput.value.trim()) && !global.confirm('套用模板会覆盖当前标题和正文，确定继续吗？')) return;
      titleInput.value = template.titleTemplate || '';
      contentInput.value = template.content || '';
      updateLocalEntry();
      scheduleSave();
    }

    async function saveTemplate() {
      if (!state.currentEntry) {
        global.LanShareToasts?.warning?.('请先写一篇笔记。', { title: '模板' });
        return;
      }
      const name = global.prompt('模板名称', `${state.currentEntry.title || '我的模板'}`.slice(0, 40));
      if (!name) return;
      const response = await fetchJson('/api/journal/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, titleTemplate: titleInput.value.trim(), content: contentInput.value }),
      });
      state.templates.unshift(response.template);
      state.templatesLoaded = true;
      renderTemplateOptions();
    }

    function renderAll() {
      renderViewButtons();
      renderFolderControls();
      renderTags();
      renderFolders();
      renderCalendar();
      renderEntryList();
      renderMode();
      renderEmptyState();
    }

    function bind() {
      [newEntryBtn, emptyCreateBtn, fabBtn].forEach((button) => button?.addEventListener('click', () => {
        createEntry({ entryDate: todayDate(), title: `${todayDate()} 笔记` }).catch(showError);
      }));
      continueTodayBtn?.addEventListener('click', () => continueToday().catch(showError));
      quickNoteBtn?.addEventListener('click', () => quickSave().catch(showError));
      [['today', viewTodayBtn], ['recent', viewRecentBtn], ['timeline', viewTimelineBtn], ['folders', viewFoldersBtn], ['favorites', viewFavoritesBtn], ['calendar', viewCalendarBtn], ['trash', viewTrashBtn]].forEach(([view, button]) => button?.addEventListener('click', async () => {
        state.currentView = view;
        writeStorage(VIEW_KEY, view);
        if (view !== 'calendar') state.selectedCalendarDate = '';
        if (view === 'trash' && !state.trashLoaded) {
          await refresh({ keepCurrent: true, view: 'trash' });
          return;
        }
        if (view !== 'trash' && !state.activeLoaded) {
          await refresh({ keepCurrent: true, view: 'active' });
          return;
        }
        renderAll();
      }));
      createFolderBtn?.addEventListener('click', () => createFolder().catch(showError));
      searchInput?.addEventListener('input', () => { state.searchQuery = searchInput.value.trim(); renderEntryList(); });
      folderFilterSelect?.addEventListener('change', () => { state.folderFilter = folderFilterSelect.value; renderAll(); });
      tagFilterInput?.addEventListener('input', () => { state.tagFilter = tagFilterInput.value.trim(); renderTags(); renderEntryList(); });
      monthPrevBtn?.addEventListener('click', () => {
        const [year, month] = currentMonthValue().split('-').map(Number);
        const next = new Date(year, month - 2, 1);
        state.selectedMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
        writeStorage(MONTH_KEY, state.selectedMonth);
        renderCalendar(); renderEntryList();
      });
      monthNextBtn?.addEventListener('click', () => {
        const [year, month] = currentMonthValue().split('-').map(Number);
        const next = new Date(year, month, 1);
        state.selectedMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
        writeStorage(MONTH_KEY, state.selectedMonth);
        renderCalendar(); renderEntryList();
      });
      [titleInput, dateInput, folderInput, tagsInput, contentInput].forEach((input) => {
        input?.addEventListener('input', () => { updateLocalEntry(); scheduleSave(); });
        input?.addEventListener('change', () => { updateLocalEntry(); scheduleSave(); });
      });
      contentInput?.addEventListener('scroll', () => syncScroll(contentInput, markdownPreview), { passive: true });
      favoriteToggle?.addEventListener('change', () => { updateLocalEntry(); scheduleSave(); });
      pinnedToggle?.addEventListener('change', () => { updateLocalEntry(); scheduleSave(); });
      modeEditBtn?.addEventListener('click', () => applyMode('edit'));
      modePreviewBtn?.addEventListener('click', () => applyMode('preview'));
      modeSplitBtn?.addEventListener('click', () => applyMode('split'));
      mdHeadingBtn?.addEventListener('click', () => applyMarkdownAction('heading'));
      mdBoldBtn?.addEventListener('click', () => applyMarkdownAction('bold'));
      mdItalicBtn?.addEventListener('click', () => applyMarkdownAction('italic'));
      mdListBtn?.addEventListener('click', () => applyMarkdownAction('list'));
      mdTaskBtn?.addEventListener('click', () => applyMarkdownAction('task'));
      mdQuoteBtn?.addEventListener('click', () => applyMarkdownAction('quote'));
      mdCodeBtn?.addEventListener('click', () => applyMarkdownAction('code'));
      mdLinkBtn?.addEventListener('click', () => applyMarkdownAction('link'));
      mdDividerBtn?.addEventListener('click', () => applyMarkdownAction('divider'));
      contentInput?.addEventListener('keydown', handleMarkdownShortcut);
      addAttachmentBtn?.addEventListener('click', () => attachmentInput?.click());
      attachmentInput?.addEventListener('change', () => uploadAttachments(attachmentInput.files || []).catch(showError).finally(() => { attachmentInput.value = ''; }));
      deleteEntryBtn?.addEventListener('click', () => moveToTrash().catch(showError));
      restoreEntryBtn?.addEventListener('click', () => restoreEntry().catch(showError));
      deleteForeverBtn?.addEventListener('click', () => deleteForever().catch(showError));
      applyTemplateBtn?.addEventListener('click', () => applySelectedTemplate().catch(showError));
      templateSelect?.addEventListener('focus', () => loadTemplates().catch(() => {}));
      saveTemplateBtn?.addEventListener('click', () => saveTemplate().catch(showError));
      exportCurrentBtn?.addEventListener('click', exportMarkdown);
      exportZipBtn?.addEventListener('click', exportZip);
      archiveHintBtn?.addEventListener('click', jumpToRecords);
      closeArchiveBtn?.addEventListener('click', () => closeArchiveDialog(false));
      cancelArchiveBtn?.addEventListener('click', () => closeArchiveDialog(false));
      archiveForm?.addEventListener('submit', (event) => { event.preventDefault(); confirmArchive().catch(showError); });
      markdownPreview?.addEventListener('scroll', () => syncScroll(markdownPreview, contentInput), { passive: true });
    }

    return {
      bind,
      initialize: async () => {
        if (!state.selectedMonth) {
          state.selectedMonth = todayDate().slice(0, 7);
          writeStorage(MONTH_KEY, state.selectedMonth);
        }
        renderMode();
        await refresh({ keepCurrent: true, view: state.currentView === 'trash' ? 'trash' : 'active' });
      },
      refresh,
      archiveFromItem,
    };
  }

  global.createLanShareJournalManager = createLanShareJournalManager;
}(window));
