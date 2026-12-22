// Trang con 3: Cấu hình cấu trúc cột Sheet & Ánh xạ từng buổi học (v3.4 - Thêm ô điền các cột né Mini Test/Mock Test, tự né khi tạo nhanh & chặn cứng trong Bot)

import { colLetterToIndex, indexToColLetter, escapeHtml } from '../../core/urlParser.js';
import {
  normalizeMappingStatusLabels,
  normalizeProtectedValues,
  normalizeExcludedCols
} from '../../core/stateManager.js';
import { showToast } from '../../core/toast.js';

let activeGenMode = 'pair'; // 'single' | 'pair'

const PTD_STOP_MARKER_DEFAULT = 'DANH SÁCH HỌC VIÊN DỪNG HỌC, CHUYỂN LỚP';
const PTD_PROTECTED_DEFAULT = ['BL', 'CL', 'A', '-'];
const PTD_EXCLUDED_COLS_DEFAULT = ['AF', 'AY', 'CA'];

function getEffectiveClassLabels(config, cls) {
  if (cls?.use_custom_rules && cls?.custom_rules?.status_labels) {
    return cls.custom_rules.status_labels;
  }
  return config?.default_rules?.status_labels || {
    ON_TIME: 'Đủ',
    LATE: 'Muộn',
    MISSING: 'Thiếu',
    PENDING: ''
  };
}

function getExcludedIndexSet(excludedCols) {
  return new Set(normalizeExcludedCols(excludedCols).map((col) => colLetterToIndex(col)));
}

// Tìm vị trí bắt đầu cụm buổi tiếp theo không chạm vào bất kỳ cột nào trong excludedSet
function findNextCleanBlockStart(cursorIdx, leadCols, blockWidth, excludedSet, skippedSet) {
  let pos = cursorIdx;
  let guard = 0;
  while (guard < 500) {
    guard += 1;
    let maxExcl = -1;
    const winStart = Math.max(0, pos - leadCols);
    const winEnd = pos + blockWidth - 1;
    for (let k = winStart; k <= winEnd; k++) {
      if (excludedSet.has(k)) {
        skippedSet.add(indexToColLetter(k));
        if (k > maxExcl) maxExcl = k;
      }
    }
    if (maxExcl === -1) return pos;
    pos = maxExcl + 1 + leadCols;
  }
  return pos;
}

function buildSingleRows({ prefix, startNum, count, startCol, step, singleMiss, excludedCols }) {
  const excludedSet = getExcludedIndexSet(excludedCols);
  const skippedSet = new Set();
  const leadCols = Math.max(0, step - 1);
  let cursor = colLetterToIndex(startCol || 'E');
  const rows = [];

  for (let i = 0; i < count; i++) {
    cursor = findNextCleanBlockStart(cursor, leadCols, 1, excludedSet, skippedSet);
    const row = {
      keyword: `${prefix}${startNum + i}`,
      column: indexToColLetter(cursor),
      label: ''
    };
    if (singleMiss) {
      row.status_labels = { MISSING: singleMiss };
    }
    rows.push(row);
    cursor += step;
  }

  return { rows, skipped: Array.from(skippedSet) };
}

function buildPairRows({ startNum, count, startCol, step, prefix1, miss1, prefix2, miss2, onTime, late, excludedCols }) {
  const excludedSet = getExcludedIndexSet(excludedCols);
  const skippedSet = new Set();
  const leadCols = Math.max(0, step - 2);
  let cursor = colLetterToIndex(startCol || 'L');
  const rows = [];

  for (let i = 0; i < count; i++) {
    cursor = findNextCleanBlockStart(cursor, leadCols, 2, excludedSet, skippedSet);
    const num = startNum + i;
    const col1 = indexToColLetter(cursor);
    const col2 = indexToColLetter(cursor + 1);

    const sl1 = normalizeMappingStatusLabels({
      ON_TIME: onTime,
      LATE: late,
      MISSING: miss1
    });
    const sl2 = normalizeMappingStatusLabels({
      ON_TIME: onTime,
      LATE: late,
      MISSING: miss2
    });

    const r1 = { keyword: `${prefix1}${num}`, column: col1, label: '' };
    if (sl1) r1.status_labels = sl1;

    const r2 = { keyword: `${prefix2}${num}`, column: col2, label: '' };
    if (sl2) r2.status_labels = sl2;

    rows.push(r1, r2);
    cursor += step;
  }

  return { rows, skipped: Array.from(skippedSet) };
}

function buildSinglePreviewText(params) {
  const { rows, skipped } = buildSingleRows(params);
  if (rows.length === 0) return '';
  const sampleHead = rows.slice(0, 3).map((r) => `<strong>${escapeHtml(r.keyword)}</strong>→<code>${r.column}</code>`).join(', ');
  const tail = rows.length > 3 ? ` … <strong>${escapeHtml(rows[rows.length - 1].keyword)}</strong>→<code>${rows[rows.length - 1].column}</code>` : '';
  const skipNote = skipped.length > 0
    ? ` &nbsp;|&nbsp; <strong style="color:var(--success);">Đã tự né:</strong> <code>${escapeHtml(skipped.join(', '))}</code>`
    : '';
  return `${sampleHead}${tail}${skipNote}`;
}

function buildPairPreviewText(params) {
  const { rows, skipped } = buildPairRows(params);
  const totalLessons = Math.floor(rows.length / 2);
  if (totalLessons === 0) return '';

  const formatLesson = (idx) => {
    const r1 = rows[idx * 2];
    const r2 = rows[idx * 2 + 1];
    return `<strong>${escapeHtml(r1.keyword)}</strong>→<code>${r1.column}</code> / <strong>${escapeHtml(r2.keyword)}</strong>→<code>${r2.column}</code>`;
  };

  let text = formatLesson(0);
  if (totalLessons > 1) text += ` &nbsp;|&nbsp; ${formatLesson(1)}`;
  if (totalLessons > 2) text += ` &nbsp;|&nbsp; … &nbsp;|&nbsp; ${formatLesson(totalLessons - 1)}`;

  const miss1 = params.miss1 || 'mặc định';
  const miss2 = params.miss2 || 'mặc định';
  text += ` &nbsp;(Thiếu: <code>${escapeHtml(miss1)}</code> / <code>${escapeHtml(miss2)}</code>)`;

  if (skipped.length > 0) {
    text += `<br/><strong style="color:var(--success);">Đã tự né cột Mini Test / bỏ qua:</strong> <code>${escapeHtml(skipped.join(', '))}</code>`;
  }
  return text;
}

function setRowStatusLabel(row, key, rawVal) {
  const next = { ...(row.status_labels || {}) };
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
    delete next[key];
  } else {
    next[key] = String(rawVal);
  }
  const cleaned = normalizeMappingStatusLabels(next);
  if (cleaned) {
    row.status_labels = cleaned;
  } else {
    delete row.status_labels;
  }
}

export function renderMappingPage(container, ctx) {
  const { config, selectedClassIdx, setSelectedClassIdx, markDirty, rerender, navigateTo } = ctx;

  if (config.classes.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>Bạn chưa có lớp học nào để cấu hình cột Google Sheet.</p>
        <button class="btn-primary" id="btnGoClasses">Đi tới Quản trị lớp</button>
      </div>
    `;
    container.querySelector('#btnGoClasses')?.addEventListener('click', () => navigateTo('classes'));
    return;
  }

  const safeIdx = Math.min(selectedClassIdx, config.classes.length - 1);
  const cls = config.classes[safeIdx];
  const sc = cls.sheet_config;
  const classLabels = getEffectiveClassLabels(config, cls);
  const protectedText = normalizeProtectedValues(sc.protected_values).join(', ');
  const excludedColsList = normalizeExcludedCols(sc.excluded_cols);
  const excludedColsText = excludedColsList.join(', ');
  const excludedSet = new Set(excludedColsList);

  const classOptions = config.classes.map((c, i) =>
    `<option value="${i}" ${i === safeIdx ? 'selected' : ''}>Lớp #${i + 1}: ${escapeHtml(c.class_name || 'Chưa đặt tên')} (Tab: ${escapeHtml(c.sheet_config.tab_name || 'Sheet1')})</option>`
  ).join('');

  const overrideCount = sc.column_mappings.filter(m => m.status_labels && Object.keys(m.status_labels).length > 0).length;
  const conflictIndices = sc.column_mappings
    .map((m, i) => (excludedSet.has(String(m.column || '').trim().toUpperCase()) ? i : -1))
    .filter((i) => i >= 0);

  const mappingRowsHtml = sc.column_mappings.length === 0
    ? `<tr><td colspan="7" style="text-align:center; padding: 18px; color: var(--text-muted); font-size:0.84rem; white-space: normal;">Chưa có quy tắc buổi nào. Bấm <strong>"+ Thêm buổi"</strong> hoặc dùng công cụ <strong>"Tạo nhanh"</strong> bên trên (không bắt buộc nếu dùng chế độ <em>Tự khớp tiêu đề sẵn trên Sheet</em>).</td></tr>`
    : sc.column_mappings.map((m, rIdx) => {
        const sl = m.status_labels || {};
        const colUpper = String(m.column || '').trim().toUpperCase();
        const isConflict = colUpper && excludedSet.has(colUpper);
        return `
          <tr class="${isConflict ? 'row-excluded-conflict' : ''}" data-row-idx="${rIdx}">
            <td style="min-width: 170px;">
              <input type="text" value="${escapeHtml(m.keyword)}" placeholder="vd: Prep 1 hoặc HW 1"
                data-ridx="${rIdx}" data-mfield="keyword" />
            </td>
            <td style="width: 86px; min-width: 82px;">
              <input type="text" value="${escapeHtml(m.column)}" placeholder="vd: L"
                title="${isConflict ? 'Cột này đang nằm trong danh sách cột né — Bot sẽ bỏ qua!' : ''}"
                data-ridx="${rIdx}" data-mfield="column" style="text-transform:uppercase; font-weight:600; text-align:center;" />
            </td>
            <td style="min-width: 165px;">
              <input type="text" value="${escapeHtml(m.label || '')}" placeholder="Trống = giữ header Sheet"
                data-ridx="${rIdx}" data-mfield="label" />
            </td>
            <td class="col-rule">
              <input type="text" value="${escapeHtml(sl.ON_TIME ?? '')}" placeholder="${escapeHtml(classLabels.ON_TIME || 'Đủ')}"
                title="Để trống = theo quy tắc lớp (${escapeHtml(classLabels.ON_TIME || '')})"
                data-ridx="${rIdx}" data-sfield="ON_TIME" />
            </td>
            <td class="col-rule">
              <input type="text" value="${escapeHtml(sl.LATE ?? '')}" placeholder="${escapeHtml(classLabels.LATE || 'Muộn')}"
                title="Để trống = theo quy tắc lớp (${escapeHtml(classLabels.LATE || '')})"
                data-ridx="${rIdx}" data-sfield="LATE" />
            </td>
            <td class="col-rule">
              <input type="text" value="${escapeHtml(sl.MISSING ?? '')}" placeholder="${escapeHtml(classLabels.MISSING || 'Thiếu')}"
                title="Để trống = theo quy tắc lớp (${escapeHtml(classLabels.MISSING || '')})"
                data-ridx="${rIdx}" data-sfield="MISSING" />
            </td>
            <td style="width: 66px; text-align:right;">
              <button class="btn-danger" data-action="del-map" data-ridx="${rIdx}">Xóa</button>
            </td>
          </tr>
        `;
      }).join('');

  const defaultPairStartCol = sc.start_assignment_col && sc.start_assignment_col !== 'D'
    ? sc.start_assignment_col
    : 'L';

  container.innerHTML = `
    <div class="card" style="padding: 16px 20px;">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
        <label style="font-size:0.88rem; font-weight:600; color:var(--text-main);">Đang cấu hình bảng Sheet cho lớp:</label>
        <select id="mapClassSelect" style="max-width: 420px;">
          ${classOptions}
        </select>
      </div>
    </div>

    <div class="card card-accent">
      <div class="card-header">
        <span class="card-title">1. Vị trí danh sách học viên &amp; vùng bảo vệ trên Sheet</span>
      </div>
      <div class="grid-4">
        <div class="form-group">
          <label>Tên Tab (Trang tính)</label>
          <input type="text" id="scTabName" value="${escapeHtml(sc.tab_name)}" placeholder="vd: Sheet1" />
        </div>
        <div class="form-group">
          <label>Dòng tiêu đề cột (Header)</label>
          <input type="number" min="1" id="scHeaderRow" value="${sc.header_row}" />
        </div>
        <div class="form-group">
          <label>Dòng bắt đầu học viên đầu tiên</label>
          <input type="number" min="1" id="scStartRow" value="${sc.student_start_row}" />
        </div>
        <div class="form-group">
          <label>Cột chứa Email / Tên học viên</label>
          <input type="text" id="scStudentCol" value="${escapeHtml(sc.student_identifier_col)}" placeholder="vd: C hoặc F" />
        </div>
      </div>

      <div class="grid-3" style="margin-top: 14px;">
        <div class="form-group">
          <label>Đối chiếu học viên theo</label>
          <select id="scMatchBy">
            <option value="email" ${sc.match_by === 'email' ? 'selected' : ''}>Email (Chính xác tuyệt đối)</option>
            <option value="name" ${sc.match_by === 'name' ? 'selected' : ''}>Họ và tên</option>
          </select>
        </div>
        <div class="form-group">
          <label>Chế độ chọn cột điền BTVN</label>
          <select id="scMappingMode">
            <option value="sheet_header" ${sc.mapping_mode === 'sheet_header' ? 'selected' : ''}>Tự khớp tiêu đề có sẵn trên Sheet (vd: Lesson 1 — né cột DD)</option>
            <option value="manual" ${sc.mapping_mode === 'manual' ? 'selected' : ''}>Chỉ điền đúng các buổi đã khai báo bên dưới (Prep / HW)</option>
            <option value="hybrid" ${sc.mapping_mode === 'hybrid' ? 'selected' : ''}>Kết hợp (Ưu tiên buổi đã gán &amp; tiêu đề Sheet, bài mới tự thêm ngang)</option>
            <option value="auto" ${sc.mapping_mode === 'auto' ? 'selected' : ''}>Tự động điền ngang hoàn toàn</option>
          </select>
        </div>
        <div class="form-group">
          <label>Cột bắt đầu vùng BTVN</label>
          <input type="text" id="scStartHwCol" value="${escapeHtml(sc.start_assignment_col)}" placeholder="vd: E hoặc L" />
          <span class="hint">Bot chỉ quét tiêu đề/điền từ cột này trở sang phải</span>
        </div>
      </div>

      <div class="grid-3 safety-grid">
        <div class="form-group">
          <label>Các cột né / bỏ qua (Mini Test, Mock Test, Final Test...)</label>
          <input type="text" id="scExcludedCols" value="${escapeHtml(excludedColsText)}"
            placeholder="vd: AF, AY, CA (hoặc dải CA-DC)" style="text-transform:uppercase;" />
          <span class="hint">Nhập chữ cái cột cách nhau bằng dấu phẩy. Bot chặn cứng không ghi vào các cột này, đồng thời công cụ <strong>Tạo nhanh</strong> bên dưới sẽ tự nhảy né qua chúng.</span>
        </div>
        <div class="form-group">
          <label>Dừng quét khi gặp dòng chứa chữ (tùy chọn)</label>
          <input type="text" id="scStopMarker" value="${escapeHtml(sc.stop_row_marker || '')}"
            placeholder="vd: DANH SÁCH HỌC VIÊN DỪNG HỌC, CHUYỂN LỚP" />
          <span class="hint">Gặp dòng chứa cụm chữ này, Bot dừng ngay (không điền xuống bảng phụ phía dưới). Để trống = quét hết trang.</span>
        </div>
        <div class="form-group">
          <label>Giữ nguyên ô đang có ký hiệu (tùy chọn)</label>
          <input type="text" id="scProtectedValues" value="${escapeHtml(protectedText)}"
            placeholder="vd: BL, CL, A, -" />
          <span class="hint">Không phân biệt hoa/thường. Bot giữ nguyên ô có sẵn ký hiệu này; các nhãn <code>x</code>/<code>0</code>/<code>v</code> vẫn tự cập nhật khi nộp bù.</span>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title">
          2. Ánh xạ Buổi học / Bài tập → Cột cụ thể trên Sheet
          ${overrideCount > 0 ? `<span class="badge-override">${overrideCount} dòng dùng nhãn riêng</span>` : ''}
          ${conflictIndices.length > 0 ? `<span class="conflict-chip" id="conflictCountBadge">${conflictIndices.length} dòng dính cột né</span>` : `<span class="conflict-chip hidden" id="conflictCountBadge"></span>`}
        </span>
        <div style="display:flex; gap:8px;">
          <button class="btn-outline btn-sm" id="btnClearMaps">Xóa hết</button>
          <button class="btn-primary btn-sm" id="btnAddMap">+ Thêm buổi</button>
        </div>
      </div>

      <div class="quick-gen-box">
        <div class="quick-gen-title">⚡ Tạo nhanh bảng buổi hàng loạt (tự động né các cột Mini Test đã nhập ở mục 1)</div>

        <div class="quick-gen-tabs">
          <button type="button" class="qg-tab ${activeGenMode === 'single' ? 'active' : ''}" data-qgtab="single">
            1 cột / buổi (vd: DD | Lesson)
          </button>
          <button type="button" class="qg-tab ${activeGenMode === 'pair' ? 'active' : ''}" data-qgtab="pair">
            2 cột / buổi (vd: DD | CB Prep | VN HW)
          </button>
        </div>

        <!-- Chế độ 1 cột/buổi -->
        <div id="qgPanelSingle" class="${activeGenMode === 'single' ? '' : 'hidden'}">
          <div class="grid-4" style="align-items:end;">
            <div class="form-group">
              <label>Từ khóa tiền tố</label>
              <input type="text" id="qgPrefix" value="Lesson " placeholder="vd: Lesson  hoặc Buổi " />
            </div>
            <div class="form-group">
              <label>Từ buổi số</label>
              <input type="number" id="qgStartNum" min="1" max="100" value="1" />
            </div>
            <div class="form-group">
              <label>Số lượng buổi</label>
              <input type="number" id="qgCount" min="1" max="60" value="10" />
            </div>
            <div class="form-group">
              <label>Bắt đầu từ cột</label>
              <input type="text" id="qgStartCol" value="${escapeHtml(sc.start_assignment_col || 'E')}" placeholder="vd: E" />
            </div>
          </div>
          <div class="grid-4" style="align-items:end; margin-top: 10px;">
            <div class="form-group">
              <label>Bước nhảy cột (Cách cột)</label>
              <input type="number" id="qgStep" min="1" max="10" value="2" title="1 = liền nhau; 2 = cách 1 cột DD (E, G, I)" />
            </div>
            <div class="form-group">
              <label>Nhãn Thiếu riêng (tùy chọn)</label>
              <input type="text" id="qgSingleMiss" value="" placeholder="Trống = ${escapeHtml(classLabels.MISSING || 'Thiếu')}" />
            </div>
            <div class="form-group" style="grid-column: span 2; justify-content: flex-end;">
              <div class="qg-actions" style="justify-content: flex-end;">
                <button type="button" class="btn-outline btn-sm" id="btnQuickGenAppend">+ Nối thêm</button>
                <button type="button" class="btn-soft btn-sm" id="btnQuickGen">⚡ Tạo mới (ghi đè)</button>
              </div>
            </div>
          </div>
          <div class="qg-preview" id="qgsPreview"></div>
        </div>

        <!-- Chế độ 2 cột/buổi (Prep + HW chung 1 thẻ) -->
        <div id="qgPanelPair" class="${activeGenMode === 'pair' ? '' : 'hidden'}">
          <div class="grid-4" style="align-items:end;">
            <div class="form-group">
              <label>Từ buổi số</label>
              <input type="number" id="qgpStartNum" min="1" max="100" value="1" />
            </div>
            <div class="form-group">
              <label>Số lượng buổi</label>
              <input type="number" id="qgpCount" min="1" max="60" value="22" />
            </div>
            <div class="form-group">
              <label>Cột bài 1 đầu (vd: CB)</label>
              <input type="text" id="qgpStartCol" value="${escapeHtml(defaultPairStartCol)}" placeholder="vd: L" style="text-transform:uppercase;" />
            </div>
            <div class="form-group">
              <label>Bước nhảy giữa 2 buổi</label>
              <input type="number" id="qgpStep" min="2" max="10" value="3" title="3 = né 1 cột DD (DD=K, CB=L, VN=M → buổi sau O, P)" />
            </div>
          </div>

          <div class="grid-4" style="align-items:end; margin-top: 10px;">
            <div class="form-group">
              <label>Tiền tố cột 1 (CB)</label>
              <input type="text" id="qgpPrefix1" value="Prep " placeholder="vd: Prep " />
            </div>
            <div class="form-group">
              <label>Thiếu cột 1 (vd: x)</label>
              <input type="text" id="qgpMiss1" value="x" placeholder="vd: x" />
            </div>
            <div class="form-group">
              <label>Tiền tố cột 2 (VN)</label>
              <input type="text" id="qgpPrefix2" value="HW " placeholder="vd: HW " />
            </div>
            <div class="form-group">
              <label>Thiếu cột 2 (vd: 0)</label>
              <input type="text" id="qgpMiss2" value="0" placeholder="vd: 0" />
            </div>
          </div>

          <div class="grid-4" style="align-items:end; margin-top: 10px;">
            <div class="form-group">
              <label>Nhãn Đủ chung</label>
              <input type="text" id="qgpOnTime" value="v" placeholder="vd: v" />
            </div>
            <div class="form-group">
              <label>Nhãn Muộn chung</label>
              <input type="text" id="qgpLate" value="v" placeholder="vd: v" />
            </div>
            <div class="form-group" style="grid-column: span 2;">
              <div class="qg-actions" style="justify-content: flex-end;">
                <button type="button" class="btn-outline btn-sm" id="btnPairAppend">+ Nối thêm buổi</button>
                <button type="button" class="btn-soft btn-sm" id="btnPairReplace">⚡ Tạo mới mẫu 2 cột (ghi đè)</button>
              </div>
            </div>
          </div>

          <div class="qg-preview" id="qgpPreview"></div>

          <div class="preset-bar">
            <div class="preset-bar-text">
              <strong>Mẫu 1 chạm cho bảng PTD-E191026 (22 buổi):</strong> tự đặt Header <code>14</code>, HV <code>15</code>, Email <code>F</code>, điền cột né <code>AF, AY, CA</code> (tự sinh 44 dòng <code>L/M → BY/BZ</code> nhảy qua Mini Test), dừng tại <code>DANH SÁCH HỌC VIÊN DỪNG HỌC, CHUYỂN LỚP</code> và bảo vệ <code>BL, CL, A, -</code>.
            </div>
            <button type="button" class="btn-primary btn-sm" id="btnPresetPtd22">
              📋 Nạp mẫu PTD-E191026 (22 buổi)
            </button>
          </div>
        </div>
      </div>

      <div class="excluded-conflict-bar ${conflictIndices.length > 0 ? '' : 'hidden'}" id="excludedConflictBar">
        <span id="excludedConflictText">Phát hiện <strong>${conflictIndices.length} dòng</strong> đang trỏ vào cột né Mini Test (tô đỏ bên dưới). Hãy bấm <strong>Tạo mới mẫu 2 cột</strong> để tự dời lại vị trí, hoặc gỡ các dòng trùng này.</span>
        <button type="button" class="btn-danger" id="btnRemoveExcludedRows">Gỡ dòng dính cột né</button>
      </div>

      <div class="mapping-table-wrap">
        <table class="mapping-table">
          <thead>
            <tr>
              <th>Từ khóa bài trên Classroom</th>
              <th style="text-align:center;">Cột</th>
              <th>Tiêu đề Header (nếu trống)</th>
              <th class="col-rule" title="Để trống để dùng nhãn chung của lớp">Đủ</th>
              <th class="col-rule" title="Để trống để dùng nhãn chung của lớp">Muộn</th>
              <th class="col-rule" title="Để trống để dùng nhãn chung của lớp">Thiếu</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${mappingRowsHtml}
          </tbody>
        </table>
      </div>

      <div class="info-box">
        <strong>Mẹo khi Sheet có cột Mini Test / Mock Test xen ngang:</strong><br/>
        • Nhập chính xác chữ cái cột Mini Test trên thanh tiêu đề Google Sheets (vd: <code>AF, AY, CA</code>) vào ô <strong>Các cột né / bỏ qua</strong> ở mục 1.<br/>
        • Sang tab <strong>2 cột / buổi</strong> bên trên, nhập <code>Từ buổi số = 1</code>, <code>Số lượng = 22</code>, <code>Cột bài 1 đầu = L</code>, <code>Bước nhảy = 3</code> rồi bấm <strong>Tạo mới mẫu 2 cột (ghi đè)</strong> — Web sẽ tự nhảy qua tất cả cột Mini Test vừa điền, khỏi cần tự chia cụm bằng tay. Cuối cùng bấm <strong>Lưu cấu hình</strong>.
      </div>
    </div>
  `;

  // Helper đọc form tạo nhanh
  const readSingleForm = () => ({
    prefix: container.querySelector('#qgPrefix').value,
    startNum: Math.max(1, Number(container.querySelector('#qgStartNum').value) || 1),
    count: Math.min(60, Math.max(1, Number(container.querySelector('#qgCount').value) || 10)),
    startCol: (container.querySelector('#qgStartCol').value.trim().toUpperCase().replace(/[^A-Z]/g, '')) || 'E',
    step: Math.min(10, Math.max(1, Number(container.querySelector('#qgStep').value) || 1)),
    singleMiss: container.querySelector('#qgSingleMiss').value.trim(),
    excludedCols: sc.excluded_cols || []
  });

  const readPairForm = () => ({
    startNum: Math.max(1, Number(container.querySelector('#qgpStartNum').value) || 1),
    count: Math.min(60, Math.max(1, Number(container.querySelector('#qgpCount').value) || 22)),
    startCol: (container.querySelector('#qgpStartCol').value.trim().toUpperCase().replace(/[^A-Z]/g, '')) || 'L',
    step: Math.min(10, Math.max(2, Number(container.querySelector('#qgpStep').value) || 3)),
    prefix1: container.querySelector('#qgpPrefix1').value,
    miss1: container.querySelector('#qgpMiss1').value.trim(),
    prefix2: container.querySelector('#qgpPrefix2').value,
    miss2: container.querySelector('#qgpMiss2').value.trim(),
    onTime: container.querySelector('#qgpOnTime').value.trim(),
    late: container.querySelector('#qgpLate').value.trim(),
    excludedCols: sc.excluded_cols || []
  });

  const updatePreviewsAndConflicts = () => {
    const pSingle = readSingleForm();
    const elSingle = container.querySelector('#qgsPreview');
    if (elSingle) elSingle.innerHTML = `Xem trước: ${buildSinglePreviewText(pSingle)}`;

    const pPair = readPairForm();
    const elPair = container.querySelector('#qgpPreview');
    if (elPair) elPair.innerHTML = `Xem trước: ${buildPairPreviewText(pPair)}`;

    const exSet = new Set(normalizeExcludedCols(sc.excluded_cols));
    let countConflicts = 0;
    container.querySelectorAll('tr[data-row-idx]').forEach((tr) => {
      const idx = Number(tr.dataset.rowIdx);
      const colVal = String(sc.column_mappings[idx]?.column || '').trim().toUpperCase();
      const hit = Boolean(colVal && exSet.has(colVal));
      tr.classList.toggle('row-excluded-conflict', hit);
      if (hit) countConflicts += 1;
    });

    const badge = container.querySelector('#conflictCountBadge');
    if (badge) {
      badge.textContent = `${countConflicts} dòng dính cột né`;
      badge.classList.toggle('hidden', countConflicts === 0);
    }
    const bar = container.querySelector('#excludedConflictBar');
    const barText = container.querySelector('#excludedConflictText');
    if (bar && barText) {
      bar.classList.toggle('hidden', countConflicts === 0);
      barText.innerHTML = `Phát hiện <strong>${countConflicts} dòng</strong> đang trỏ vào cột né Mini Test (tô đỏ bên dưới). Hãy bấm <strong>Tạo mới mẫu 2 cột</strong> để tự dời lại vị trí, hoặc gỡ các dòng trùng này.`;
    }
  };

  // Chọn lớp
  container.querySelector('#mapClassSelect').addEventListener('change', (e) => {
    setSelectedClassIdx(Number(e.target.value));
    rerender();
  });

  // Cấu hình chung của Sheet
  container.querySelector('#scTabName').addEventListener('input', (e) => { sc.tab_name = e.target.value; markDirty(); });
  container.querySelector('#scHeaderRow').addEventListener('input', (e) => { sc.header_row = Number(e.target.value) || 1; markDirty(); });
  container.querySelector('#scStartRow').addEventListener('input', (e) => { sc.student_start_row = Number(e.target.value) || 2; markDirty(); });
  container.querySelector('#scStudentCol').addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase();
    sc.student_identifier_col = e.target.value;
    markDirty();
  });
  container.querySelector('#scStartHwCol').addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase();
    sc.start_assignment_col = e.target.value;
    markDirty();
  });
  container.querySelector('#scMatchBy').addEventListener('change', (e) => { sc.match_by = e.target.value; markDirty(); });
  container.querySelector('#scMappingMode').addEventListener('change', (e) => { sc.mapping_mode = e.target.value; markDirty(); });

  const exInput = container.querySelector('#scExcludedCols');
  exInput.addEventListener('input', (e) => {
    sc.excluded_cols = normalizeExcludedCols(e.target.value);
    markDirty();
    updatePreviewsAndConflicts();
  });
  exInput.addEventListener('blur', (e) => {
    sc.excluded_cols = normalizeExcludedCols(e.target.value);
    e.target.value = sc.excluded_cols.join(', ');
    updatePreviewsAndConflicts();
  });

  container.querySelector('#scStopMarker').addEventListener('input', (e) => {
    sc.stop_row_marker = e.target.value.trim();
    markDirty();
  });
  container.querySelector('#scProtectedValues').addEventListener('input', (e) => {
    sc.protected_values = normalizeProtectedValues(e.target.value);
    markDirty();
  });

  // Chuyển tab quick-gen
  container.querySelectorAll('[data-qgtab]').forEach(tabBtn => {
    tabBtn.addEventListener('click', () => {
      activeGenMode = tabBtn.dataset.qgtab;
      container.querySelectorAll('[data-qgtab]').forEach(b => b.classList.toggle('active', b.dataset.qgtab === activeGenMode));
      container.querySelector('#qgPanelSingle').classList.toggle('hidden', activeGenMode !== 'single');
      container.querySelector('#qgPanelPair').classList.toggle('hidden', activeGenMode !== 'pair');
    });
  });

  ['#qgPrefix', '#qgStartNum', '#qgCount', '#qgStartCol', '#qgStep', '#qgSingleMiss',
   '#qgpStartNum', '#qgpCount', '#qgpStartCol', '#qgpStep', '#qgpPrefix1', '#qgpMiss1', '#qgpPrefix2', '#qgpMiss2', '#qgpOnTime', '#qgpLate'].forEach(sel => {
    container.querySelector(sel)?.addEventListener('input', (e) => {
      if (sel === '#qgpStartCol' || sel === '#qgStartCol') {
        e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
      }
      updatePreviewsAndConflicts();
    });
  });
  updatePreviewsAndConflicts();

  // Helper tạo danh sách dòng 1 cột
  const runSingleGen = (append) => {
    const p = readSingleForm();
    const { rows: newRows, skipped } = buildSingleRows(p);
    const skipMsg = skipped.length > 0 ? ` (đã né: ${skipped.join(', ')})` : '';

    if (append) {
      sc.column_mappings = [...sc.column_mappings, ...newRows];
      showToast(`Đã nối thêm ${newRows.length} buổi từ cột ${p.startCol}${skipMsg}!`);
    } else {
      sc.column_mappings = newRows;
      showToast(`Đã tạo mới ${newRows.length} buổi từ cột ${p.startCol}${skipMsg}!`);
    }
    markDirty();
    rerender();
  };

  container.querySelector('#btnQuickGen').addEventListener('click', () => runSingleGen(false));
  container.querySelector('#btnQuickGenAppend').addEventListener('click', () => runSingleGen(true));

  // Helper tạo danh sách dòng 2 cột/buổi (Prep + HW)
  const runPairGen = (append) => {
    const p = readPairForm();
    const { rows: newRows, skipped } = buildPairRows(p);
    const skipMsg = skipped.length > 0 ? ` — đã tự né: ${skipped.join(', ')}` : '';

    if (append) {
      sc.column_mappings = [...sc.column_mappings, ...newRows];
      showToast(`Đã nối thêm ${p.count} buổi (${newRows.length} dòng)${skipMsg}!`);
    } else {
      sc.column_mappings = newRows;
      sc.mapping_mode = 'manual';
      sc.start_assignment_col = p.startCol;
      showToast(`Đã tạo ${p.count} buổi (${newRows.length} dòng, chế độ manual)${skipMsg}!`);
    }
    markDirty();
    rerender();
  };

  container.querySelector('#btnPairReplace').addEventListener('click', () => runPairGen(false));
  container.querySelector('#btnPairAppend').addEventListener('click', () => runPairGen(true));

  // Nạp mẫu 1 chạm PTD-E191026 (22 buổi, tự né AF, AY, CA + dừng bảng phụ + bảo vệ ô)
  container.querySelector('#btnPresetPtd22').addEventListener('click', () => {
    if (sc.column_mappings.length > 0) {
      if (!confirm('Nạp mẫu PTD-E191026 sẽ ghi đè cấu hình cột và bảng ánh xạ hiện tại của lớp này. Tiếp tục?')) {
        return;
      }
    }
    const p = readPairForm();
    sc.header_row = 14;
    sc.student_start_row = 15;
    sc.student_identifier_col = 'F';
    sc.match_by = 'email';
    sc.mapping_mode = 'manual';
    sc.start_assignment_col = 'L';
    sc.stop_row_marker = PTD_STOP_MARKER_DEFAULT;
    sc.protected_values = [...PTD_PROTECTED_DEFAULT];
    sc.excluded_cols = [...PTD_EXCLUDED_COLS_DEFAULT];

    const { rows } = buildPairRows({
      startNum: 1,
      count: 22,
      startCol: 'L',
      step: 3,
      prefix1: p.prefix1 || 'Prep ',
      miss1: p.miss1 || 'x',
      prefix2: p.prefix2 || 'HW ',
      miss2: p.miss2 || '0',
      onTime: p.onTime || 'v',
      late: p.late || 'v',
      excludedCols: sc.excluded_cols
    });
    sc.column_mappings = rows;
    markDirty();
    rerender();
    showToast('Đã nạp mẫu PTD-E191026 (22 buổi, cột né AF/AY/CA, dừng bảng phụ & bảo vệ BL/CL/A/-)!');
  });

  // Gỡ toàn bộ dòng đang trùng cột né
  container.querySelector('#btnRemoveExcludedRows')?.addEventListener('click', () => {
    const exSet = new Set(normalizeExcludedCols(sc.excluded_cols));
    const before = sc.column_mappings.length;
    sc.column_mappings = sc.column_mappings.filter((m) => !exSet.has(String(m.column || '').trim().toUpperCase()));
    const removed = before - sc.column_mappings.length;
    if (removed > 0) {
      markDirty();
      rerender();
      showToast(`Đã gỡ ${removed} dòng đang trỏ vào cột né!`);
    }
  });

  // Thêm 1 dòng thủ công
  container.querySelector('#btnAddMap').addEventListener('click', () => {
    const nextNum = sc.column_mappings.length + 1;
    let nextCol = sc.start_assignment_col || 'E';
    if (sc.column_mappings.length >= 2) {
      const prev1 = colLetterToIndex(sc.column_mappings[sc.column_mappings.length - 1].column || 'E');
      const prev2 = colLetterToIndex(sc.column_mappings[sc.column_mappings.length - 2].column || 'C');
      const inferredStep = Math.max(1, prev1 - prev2);
      nextCol = indexToColLetter(prev1 + inferredStep);
    } else if (sc.column_mappings.length === 1) {
      const lastCol = sc.column_mappings[0].column || 'E';
      nextCol = indexToColLetter(colLetterToIndex(lastCol) + 1);
    }
    sc.column_mappings.push({ keyword: `Lesson ${nextNum}`, column: nextCol, label: '' });
    markDirty();
    rerender();
  });

  // Xóa hết bảng ánh xạ
  container.querySelector('#btnClearMaps').addEventListener('click', () => {
    if (sc.column_mappings.length === 0) return;
    if (!confirm('Xóa toàn bộ bảng ánh xạ buổi của lớp này?')) return;
    sc.column_mappings = [];
    markDirty();
    rerender();
  });

  // Sửa keyword / column / label
  container.querySelectorAll('input[data-mfield]').forEach(inp => {
    inp.addEventListener('input', (e) => {
      const rIdx = Number(e.target.dataset.ridx);
      const field = e.target.dataset.mfield;
      let val = e.target.value;
      if (field === 'column') {
        val = val.toUpperCase().replace(/[^A-Z]/g, '');
        e.target.value = val;
      }
      sc.column_mappings[rIdx][field] = val;
      markDirty();
      if (field === 'column') updatePreviewsAndConflicts();
    });
  });

  // Sửa nhãn trạng thái riêng của từng dòng (Đủ / Muộn / Thiếu)
  container.querySelectorAll('input[data-sfield]').forEach(inp => {
    inp.addEventListener('input', (e) => {
      const rIdx = Number(e.target.dataset.ridx);
      const key = e.target.dataset.sfield;
      setRowStatusLabel(sc.column_mappings[rIdx], key, e.target.value);
      markDirty();
    });
  });

  // Xóa 1 dòng
  container.querySelectorAll('[data-action="del-map"]').forEach(btn => {
    btn.addEventListener('click', () => {
      sc.column_mappings.splice(Number(btn.dataset.ridx), 1);
      markDirty();
      rerender();
    });
  });
}
