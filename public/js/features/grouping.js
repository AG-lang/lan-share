(function attachLanShareGrouping(global) {
  const PERIOD_LABELS = {
    day: '按日',
    week: '按周',
    month: '按月',
  };

  const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function createLocalDate(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function startOfWeek(date) {
    const localDate = createLocalDate(date);
    const day = localDate.getDay() || 7;
    localDate.setDate(localDate.getDate() - day + 1);
    return localDate;
  }

  function endOfWeek(date) {
    const next = new Date(date);
    next.setDate(next.getDate() + 6);
    return next;
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function toKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatShortDate(date, options = {}) {
    const includeYear = options.includeYear !== false;
    const yearPrefix = includeYear ? `${date.getFullYear()}年` : '';
    return `${yearPrefix}${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function formatDayLabel(date) {
    return `${formatShortDate(date)} · ${WEEKDAY_LABELS[date.getDay()]}`;
  }

  function formatWeekLabel(startDate) {
    const endDate = endOfWeek(startDate);
    const endOptions = {
      includeYear: startDate.getFullYear() !== endDate.getFullYear(),
    };

    return `${formatShortDate(startDate)} - ${formatShortDate(endDate, endOptions)}`;
  }

  function formatMonthLabel(date) {
    return `${date.getFullYear()}年${date.getMonth() + 1}月`;
  }

  function describePeriod(date, period) {
    if (period === 'month') {
      const startDate = startOfMonth(date);
      return {
        key: `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}`,
        label: formatMonthLabel(startDate),
        sortValue: startDate.getTime(),
      };
    }

    if (period === 'week') {
      const startDate = startOfWeek(date);
      return {
        key: `week-${toKey(startDate)}`,
        label: formatWeekLabel(startDate),
        sortValue: startDate.getTime(),
      };
    }

    const dayDate = createLocalDate(date);
    return {
      key: toKey(dayDate),
      label: formatDayLabel(dayDate),
      sortValue: dayDate.getTime(),
    };
  }

  function sortGroupItems(items) {
    return [...items].sort((left, right) => {
      if (Boolean(left.pinned) !== Boolean(right.pinned)) {
        return Number(Boolean(right.pinned)) - Number(Boolean(left.pinned));
      }

      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    });
  }

  function groupItems(items, period = 'day') {
    const groups = new Map();

    items.forEach((item) => {
      const createdAt = new Date(item.createdAt);
      const descriptor = describePeriod(createdAt, period);

      if (!groups.has(descriptor.key)) {
        groups.set(descriptor.key, {
          key: descriptor.key,
          label: descriptor.label,
          sortValue: descriptor.sortValue,
          items: [],
        });
      }

      groups.get(descriptor.key).items.push(item);
    });

    return [...groups.values()]
      .sort((left, right) => right.sortValue - left.sortValue)
      .map((group) => ({
        ...group,
        items: sortGroupItems(group.items),
      }));
  }

  function getPeriodLabel(period = 'day') {
    return PERIOD_LABELS[period] || PERIOD_LABELS.day;
  }

  global.LanShareGrouping = {
    groupItems,
    getPeriodLabel,
  };
}(window));
