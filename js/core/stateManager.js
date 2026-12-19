// Module quản lý trạng thái cấu hình và tự động nâng cấp config (hỗ trợ v2.3 - kiểm tra nộp trống)

export function createDefaultRules() {
  return {
    status_labels: {
      ON_TIME: 'Đủ',
      LATE: 'Muộn',
      MISSING: 'Thiếu',
      PENDING: ''
    },
    mark_missing_before_due: false,
    treat_empty_as_missing: true
  };
}

export function createDefaultClass() {
  return {
    id: 'cls_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    enabled: true,
    class_name: '',
    classroom_url: '',
    classroom_id: '',
    schedule: { days: ['Wednesday', 'Sunday'], hour: 21 },
    use_custom_rules: false,
    custom_rules: createDefaultRules(),
    sheet_config: {
      sheet_url: '',
      spreadsheet_id: '',
      tab_name: 'Sheet1',
      header_row: 1,
      student_start_row: 2,
      student_identifier_col: 'B',
      match_by: 'email',
      mapping_mode: 'hybrid',
      start_assignment_col: 'D',
      column_mappings: []
    }
  };
}

export function normalizeConfig(raw) {
  const defaultRules = createDefaultRules();
  const mergedDefaultRules = {
    status_labels: {
      ...defaultRules.status_labels,
      ...(raw?.default_rules?.status_labels || {})
    },
    mark_missing_before_due: Boolean(raw?.default_rules?.mark_missing_before_due ?? false),
    treat_empty_as_missing: Boolean(raw?.default_rules?.treat_empty_as_missing ?? true)
  };

  const classes = (raw?.classes || []).map((cls, idx) => {
    const base = createDefaultClass();
    const oldLabels = cls?.sheet_config?.status_labels;

    // Tương thích ngược nếu file cũ từng lưu status_labels trong sheet_config
    const customLabels = {
      ...defaultRules.status_labels,
      ...(oldLabels ? {
        ON_TIME: oldLabels.TURNED_IN || defaultRules.status_labels.ON_TIME,
        MISSING: oldLabels.MISSING || defaultRules.status_labels.MISSING
      } : {}),
      ...(cls?.custom_rules?.status_labels || {})
    };

    const headerRow = Number(cls?.sheet_config?.header_row || 1);

    return {
      ...base,
      ...cls,
      id: cls.id || `cls_migrated_${idx}_${Date.now()}`,
      enabled: cls.enabled !== false,
      schedule: {
        days: Array.isArray(cls?.schedule?.days) ? cls.schedule.days : ['Wednesday', 'Sunday'],
        hour: Number(cls?.schedule?.hour ?? 21)
      },
      use_custom_rules: Boolean(cls.use_custom_rules),
      custom_rules: {
        status_labels: customLabels,
        mark_missing_before_due: Boolean(cls?.custom_rules?.mark_missing_before_due ?? false),
        treat_empty_as_missing: Boolean(cls?.custom_rules?.treat_empty_as_missing ?? true)
      },
      sheet_config: {
        ...base.sheet_config,
        ...(cls.sheet_config || {}),
        header_row: headerRow,
        student_start_row: Number(cls?.sheet_config?.student_start_row || (headerRow + 1)),
        mapping_mode: cls?.sheet_config?.mapping_mode || 'hybrid',
        column_mappings: Array.isArray(cls?.sheet_config?.column_mappings) ? cls.sheet_config.column_mappings : []
      }
    };
  });

  return {
    version: 2,
    updated_at: raw?.updated_at || '',
    timezone: raw?.timezone || 'Asia/Ho_Chi_Minh',
    default_rules: mergedDefaultRules,
    classes
  };
}
