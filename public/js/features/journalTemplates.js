(function attachLanShareJournalTemplates(global) {
  const BUILTIN_TEMPLATES = [
    {
      id: 'builtin-morning',
      name: '晨间记录',
      titleTemplate: '{date} 晨间记录',
      content: [
        '### 今天想专注的 3 件事',
        '- ',
        '- ',
        '- ',
        '',
        '### 当前状态',
        '- 精力：',
        '- 心情：',
        '- 阻碍：',
        '',
        '### 一句提醒',
        '',
      ].join('\n'),
    },
    {
      id: 'builtin-review',
      name: '晚间复盘',
      titleTemplate: '{date} 复盘',
      content: [
        '### 今天完成了什么',
        '- ',
        '',
        '### 没做好什么',
        '- ',
        '',
        '### 明天最重要的一件事',
        '- ',
        '',
        '### 随手记',
        '',
      ].join('\n'),
    },
    {
      id: 'builtin-weekly',
      name: '周总结',
      titleTemplate: '{date} 周总结',
      content: [
        '### 这一周的收获',
        '- ',
        '',
        '### 这一周的遗憾',
        '- ',
        '',
        '### 下周想调整的点',
        '- ',
        '',
      ].join('\n'),
    },
  ];

  function applyPlaceholders(text, context = {}) {
    return String(text || '')
      .replace(/\{date\}/g, context.date || '')
      .replace(/\{folder\}/g, context.folderPath || '');
  }

  function hydrateTemplate(template, context = {}) {
    return {
      ...template,
      titleTemplate: applyPlaceholders(template.titleTemplate, context),
      content: applyPlaceholders(template.content, context),
    };
  }

  global.createLanShareJournalTemplates = function createLanShareJournalTemplates() {
    return {
      list(context = {}) {
        return BUILTIN_TEMPLATES.map((template) => hydrateTemplate(template, context));
      },
    };
  };
}(window));
