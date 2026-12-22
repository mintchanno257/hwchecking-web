// Module quản lý trạng thái cấu hình, tách lớp theo tài khoản (owner_uid), nhãn riêng từng buổi, bảo vệ ô, dừng bảng phụ & cột né Mini Test (v3.4)

import { LEGACY_OWNER_UID } from './ownerConfig.js';
import { colLetterToIndex, indexToColLetter } from './urlParser.js';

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

export function normalizeMappingStatusLabels(rawLabels) {
  if (!rawLabels || typeof rawLabels !== 'object') return null;
  const cleaned = {};
  for (const key of ['ON_TIME', 'LATE', 'MISSING']) {
    const val = rawLabels[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      cleaned[key] = String(val);
    }
  }
  if (Object.prototype.hasOwnProperty.call(rawLabels, 'PENDING') && rawLabels.PENDING !== undefined && rawLabels.PENDING !== null) {
    cleaned.PENDING = String(rawLabels.PENDING);
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

export function normalizeColumnMapping(item) {
  const statusLabels = normalizeMappingStatusLabels(item?.status_labels);
  const out = {
    keyword: String(item?.keyword ?? ''),
    column: String(item?.column ?? '').toUpperCase(),
    label: String(item?.label ?? '')
  };
  if (statusLabels) {
    out.status_labels = statusLabels;
  }
  return out;
}

export function normalizeProtectedValues(raw) {
  let items = [];
  if (Array.isArray(raw)) {
    items = raw;
  } else if (typeof raw === 'string') {
    items = raw.split(',');
  }
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const trimmed = String(item ?? '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function normalizeExcludedCols(raw) {
  let tokens = [];
  if (Array.isArray(raw)) {
    tokens = raw.flatMap((x) => String(x ?? '').split(/[,;\s]+/));
  } else if (typeof raw === 'string') {
    tokens = raw.split(/[,;\s]+/);
  }

  const indexSet = new Set();
  const colRegex = /^[A-Z]{1,3}$/;
  const rangeRegex = /^([A-Z]{1,3})[-:]([A-Z]{1,3})$/;

  for (const rawTok of tokens) {
    const tok = String(rawTok || '').trim().toUpperCase();
    if (!tok) continue;

    const rangeMatch = tok.match(rangeRegex);
    if (rangeMatch) {
      const a = colLetterToIndex(rangeMatch[1]);
      const b = colLetterToIndex(rangeMatch[2]);
      const start = Math.min(a, b);
      const end = Math.max(a, b);
      if (end - start <= 200) {
        for (let i = start; i <= end; i++) {
          indexSet.add(i);
        }
      }
      continue;
    }

    if (colRegex.test(tok)) {
      indexSet.add(colLetterToIndex(tok));
    }
  }

  return Array.from(indexSet)
    .sort((a, b) => a - b)
    .map((idx) => indexToColLetter(idx));
}

export function createDefaultClass(ownerUid = '', ownerEmail = '') {
  return {
    id: 'cls_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    owner_uid: ownerUid || LEGACY_OWNER_UID,
    owner_email: ownerEmail || '',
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
      stop_row_marker: '',
      protected_values: [],
      excluded_cols: [],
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

  let migratedLegacyCount = 0;

  const classes = (raw?.classes || []).map((cls, idx) => {
    const base = createDefaultClass();
    const oldLabels = cls?.sheet_config?.status_labels;

    const rawOwnerUid = typeof cls?.owner_uid === 'string' ? cls.owner_uid.trim() : '';
    const resolvedOwnerUid = rawOwnerUid || LEGACY_OWNER_UID;
    if (!rawOwnerUid) {
      migratedLegacyCount += 1;
    }

    const customLabels = {
      ...defaultRules.status_labels,
      ...(oldLabels ? {
        ON_TIME: oldLabels.TURNED_IN || defaultRules.status_labels.ON_TIME,
        MISSING: oldLabels.MISSING || defaultRules.status_labels.MISSING
      } : {}),
      ...(cls?.custom_rules?.status_labels || {})
    };

    const headerRow = Number(cls?.sheet_config?.header_row || 1);
    const rawMappings = Array.isArray(cls?.sheet_config?.column_mappings) ? cls.sheet_config.column_mappings : [];

    return {
      ...base,
      ...cls,
      id: cls.id || `cls_migrated_${idx}_${Date.now()}`,
      owner_uid: resolvedOwnerUid,
      owner_email: typeof cls?.owner_email === 'string' ? cls.owner_email : '',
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
        stop_row_marker: String(cls?.sheet_config?.stop_row_marker ?? '').trim(),
        protected_values: normalizeProtectedValues(cls?.sheet_config?.protected_values),
        excluded_cols: normalizeExcludedCols(cls?.sheet_config?.excluded_cols),
        column_mappings: rawMappings.map(normalizeColumnMapping)
      }
    };
  });

  return {
    version: 2,
    updated_at: raw?.updated_at || '',
    updated_by: raw?.updated_by || '',
    updated_by_uid: raw?.updated_by_uid || '',
    timezone: raw?.timezone || 'Asia/Ho_Chi_Minh',
    default_rules: mergedDefaultRules,
    classes,
    _migratedLegacyCount: migratedLegacyCount
  };
}

export function filterClassesForOwner(allClasses, ownerUid) {
  if (!ownerUid || !Array.isArray(allClasses)) return [];
  return allClasses.filter((cls) => cls.owner_uid === ownerUid);
}

export function mergeClassesForOwner(latestAllClasses, myClasses, currentUser) {
  const myUid = currentUser?.uid || '';
  const myEmail = currentUser?.email || '';

  const otherClasses = (Array.isArray(latestAllClasses) ? latestAllClasses : [])
    .filter((cls) => cls.owner_uid !== myUid);

  const stampedMine = (Array.isArray(myClasses) ? myClasses : []).map((cls) => ({
    ...cls,
    owner_uid: myUid,
    owner_email: cls.owner_email || myEmail
  }));

  return [...otherClasses, ...stampedMine];
}

export function stripInternalFields(cfg) {
  const { _migratedLegacyCount, ...clean } = cfg || {};
  return clean;
}
