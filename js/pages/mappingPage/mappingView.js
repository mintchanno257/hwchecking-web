// Trang con 3: Cấu hình cấu trúc cột Sheet & Ánh xạ từng buổi học (v3.3 - Prep/HW chung 1 thẻ, bảo vệ ô BL/CL/A/-, dừng bảng phụ & mẫu 3 cụm PTD-E191026)

import { colLetterToIndex, indexToColLetter, escapeHtml } from '../../core/urlParser.js';
import { normalizeMappingStatusLabels, normalizeProtectedValues } from '../../core/stateManager.js';
import { showToast } from '../../core/toast.js';

let activeGenMode = 'pair'; // 'single' | 'pair'

const PTD_STOP_MARKER_DEFAULT = 'DANH SÁCH HỌC VIÊN DỪNG HỌC, CHUYỂN LỚP';
const PTD_PROTECTED_DEFAULT = ['BL', 'CL', 'A', '-'];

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

function buildPairRows({ startNum, count, startCol, step, prefix1, miss1, prefix2, miss2, onTime, late }) {
  const startIdx = colLetterToIndex(startCol);
  const rows = [];
  for (let i = 0; i < count; i++) {
    const num = startNum + i;
    const col1 = indexToColLetter(startIdx + i * step);
    const col2 = indexToColLetter(startIdx + i * step + 1);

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
  }
  return rows;
}

function buildPtd22Mappings({ prefix1 = 'Prep ', miss1 = 'x', prefix2 = 'HW ', miss2 = '0', onTime = 'v', late = 'v' } = {}) {
  const clusters = [
    { startNum: 1, count: 7, startCol: 'L', step: 3 },   // L/M .. AD/AE (né AF = Mock Test 1)
    { startNum: 8, count: 6, startCol: 'AH', step: 3 },  // AH/AI .. AW/AX (né AY = Mock Test 2)
    { startNum: 14, count: 9, startCol: 'BA', step: 3 }  // BA/BB .. BY/BZ (dừng trước CA = Final test)
  ];
  return clusters.flatMap((c) => buildPairRows({
    ...c,
    prefix1,
    miss1,
    prefix2,
    miss2,
    onTime,
    late
  }));
}

function buildPairPreviewText({ prefix1, miss1, prefix2, miss2, onTime, late, startNum, count, startCol, step }) {
  const baseIdx = colLetterToIndex(startCol || 'L');
  const shown = Math.min(2, count);
  const parts = [];
  for (let i = 0; i < shown; i++) {
    const n = startNum + i;
    const c1 = indexToColLetter(baseIdx + i * step);
    const c2 = indexToColLetter(baseIdx + i * step + 1);
    parts.push(`Buổi ${n}: <strong>${escapeHtml(prefix1)}${n}</strong>→<code>${c1}</code> (Thiếu: <code>${escapeHtml(miss1 || 'mặc định')}</code>), <strong>${escapeHtml(prefix2)}${n}</strong>→<code>${c2}</code> (Thiếu: <code>${escapeHtml(miss2 || 'mặc định')}</code>)`);
  }
  const doneHint = onTime || late
    ? ` • Đúng hạn: <code>${escapeHtml(onTime || 'mặc định')}</code>, Muộn: <code>${escapeHtml(late || 'mặc định')}</code>`
    : '';
  const suffix = count > shown ? ` • … đến buổi ${startNum + count - 1}` : '';
  return `${parts.join(' &nbsp;|&nbsp; ')}${suffix}${doneHint}`;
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

  const classOptions = config.classes.map((c, i) =>
    `<option value="${i}" ${i === safeIdx ? 'selected' : ''}>Lớp #${i + 1}: ${escapeHtml(c.class_name || 'Chưa đặt tên')} (Tab: ${escapeHtml(c.sheet_config.tab_name || 'Sheet1')})</option>`
  ).join('');

  const overrideCount = sc.column_mappings.filter(m => m.status_labels && Object.keys(m.status_labels).length > 0).length;

  const mappingRowsHtml = sc.column_mappings.length === 0
    ? `<tr><td colspan="7" style="text-align:center; padding: 18px; color: var(--text-muted); font-size:0.84rem; white-space: normal;">Chưa có quy tắc buổi nào. Bấm <strong>"+ Thêm buổi"</strong> hoặc dùng công cụ <strong>"Tạo nhanh"</strong> bên trên (không bắt buộc nếu dùng chế độ <em>Tự khớp tiêu đề sẵn trên Sheet</em>).</td></tr>`
    : sc.column_mappings.map((m, rIdx) => {
        const sl = m.status_labels || {};
        return `
          <tr>
            <td style="min-width: 170px;">
              <input type="text" value="${escapeHtml(m.keyword)}" placeholder="vd: Prep 1 hoặc HW 1"
                data-ridx="${rIdx}" data-mfield="keyword" />
            </td>
            <td style="width: 82px; min-width: 78px;">
              <input type="text" value="${escapeHtml(m.column)}" placeholder="vd: L"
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
        <span class="card-title">1. Vị trí danh sách học viên & vùng bảo vệ trên Sheet</span>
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
            <option value="hybrid" ${sc.mapping_mode === 'hybrid' ? 'selected' : ''}>Kết hợp (Ưu tiên buổi đã gán & tiêu đề Sheet, bài mới tự thêm ngang)</option>
            <option value="auto" ${sc.mapping_mode === 'auto' ? 'selected' : ''}>Tự động điền ngang hoàn toàn</option>
          </select>
        </div>
        <div class="form-group">
          <label>Cột bắt đầu vùng BTVN</label>
          <input type="text" id="scStartHwCol" value="${escapeHtml(sc.start_assignment_col)}" placeholder="vd: E hoặc L" />
          <span class="hint">Bot chỉ quét tiêu đề/điền từ cột này trở sang phải</span>
        </div>
      </div>

      <div class="grid-2 safety-grid">
        <div class="form-group">
          <label>Dừng quét khi gặp dòng chứa chữ (tùy chọn)</label>
          <input type="text" id="scStopMarker" value="${escapeHtml(sc.stop_row_marker || '')}"
            placeholder="vd: DANH SÁCH HỌC VIÊN DỪNG HỌC, CHUYỂN LỚP" />
          <span class="hint">Gặp dòng nào có chứa cụm chữ này, Bot sẽ dừng ngay (không điền xuống bảng phụ phía dưới). Để trống = quét hết trang.</span>
        </div>
        <div class="form-group">
          <label>Giữ nguyên ô đang có ký hiệu (cách nhau bằng dấu phẩy)</label>
          <input type="text" id="scProtectedValues" value="${escapeHtml(protectedText)}"
            placeholder="vd: BL, CL, A, -" />
          <span class="hint">Không phân biệt hoa/thường. Bot giữ nguyên ô có sẵn ký hiệu này; các nhãn <code>x</code>/<code>0</code>/<code>v</code> vẫn tự cập nhật bình thường khi học viên nộp bù.</span>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title">
          2. Ánh xạ Buổi học / Bài tập → Cột cụ thể trên Sheet
          ${overrideCount > 0 ? `<span class="badge-override">${overrideCount} dòng dùng nhãn riêng</span>` : ''}
        </span>
        <div style="display:flex; gap:8px;">
          <button class="btn-outline btn-sm" id="btnClearMaps">Xóa hết</button>
          <button class="btn-primary btn-sm" id="btnAddMap">+ Thêm buổi</button>
        </div>
      </div>

      <div class="quick-gen-box">
        <div class="quick-gen-title">⚡ Tạo nhanh bảng buổi hàng loạt</div>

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
              <input type="number" id="qgpCount" min="1" max="60" value="7" />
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
              <strong>Mẫu 1 chạm cho bảng PTD-E191026 (22 buổi, 3 cụm):</strong> tự đặt Header <code>14</code>, HV <code>15</code>, Email <code>F</code>, điền 44 dòng né cột <code>Mock Test</code> (<code>AF</code>, <code>AY</code>, <code>CA</code>), dừng tại <code>DANH SÁCH HỌC VIÊN DỪNG HỌC, CHUYỂN LỚP</code> và bảo vệ <code>BL, CL, A, -</code>.
            </div>
            <button type="button" class="btn-primary btn-sm" id="btnPresetPtd22">
              📋 Nạp mẫu PTD-E191026 (22 buổi)
            </button>
          </div>
        </div>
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
        <strong>Cách dùng nhanh cho 2 kiểu bảng phổ biến:</strong><br/>
        • <strong>Bảng 2 cột/buổi (<code>DD1 | Lesson 1 | DD2 | Lesson 2</code>):</strong> Chọn chế độ <strong>Tự khớp tiêu đề có sẵn trên Sheet</strong> là xong, không cần khai báo bảng bên trên.<br/>
        • <strong>Bảng 3 cột/buổi có Mock Test xen ngang (như <code>PTD-E191026</code>):</strong> Mở tab <strong>2 cột / buổi</strong> bên trên và bấm <strong>Nạp mẫu PTD-E191026 (22 buổi)</strong> (hoặc dùng tạo cụm + <strong>+ Nối thêm buổi</strong>). Bot tự điền cho mọi học viên có email phía trên bảng phụ dừng học, bảo vệ ô <code>BL</code> / <code>CL</code> / <code>A</code> / <code>-</code> và bỏ qua toàn bộ cột điểm danh &amp; Mock Test.
      </div>
    </div>
  `;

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

  // Live preview cho mẫu 2 cột
  const readPairForm = () => ({
    startNum: Math.max(1, Number(container.querySelector('#qgpStartNum').value) || 1),
    count: Math.min(60, Math.max(1, Number(container.querySelector('#qgpCount').value) || 7)),
    startCol: (container.querySelector('#qgpStartCol').value.trim().toUpperCase().replace(/[^A-Z]/g, '')) || 'L',
    step: Math.min(10, Math.max(2, Number(container.querySelector('#qgpStep').value) || 3)),
    prefix1: container.querySelector('#qgpPrefix1').value,
    miss1: container.querySelector('#qgpMiss1').value.trim(),
    prefix2: container.querySelector('#qgpPrefix2').value,
    miss2: container.querySelector('#qgpMiss2').value.trim(),
    onTime: container.querySelector('#qgpOnTime').value.trim(),
    late: container.querySelector('#qgpLate').value.trim()
  });

  const updatePairPreview = () => {
    const p = readPairForm();
    const el = container.querySelector('#qgpPreview');
    if (el) el.innerHTML = `Xem trước: ${buildPairPreviewText(p)}`;
  };
  ['#qgpStartNum', '#qgpCount', '#qgpStartCol', '#qgpStep', '#qgpPrefix1', '#qgpMiss1', '#qgpPrefix2', '#qgpMiss2', '#qgpOnTime', '#qgpLate'].forEach(sel => {
    container.querySelector(sel)?.addEventListener('input', (e) => {
      if (sel === '#qgpStartCol') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
      updatePairPreview();
    });
  });
  updatePairPreview();

  // Helper tạo danh sách dòng 1 cột
  const runSingleGen = (append) => {
    const prefix = container.querySelector('#qgPrefix').value;
    const startNum = Math.max(1, Number(container.querySelector('#qgStartNum').value) || 1);
    const count = Math.min(60, Math.max(1, Number(container.querySelector('#qgCount').value) || 10));
    const startCol = (container.querySelector('#qgStartCol').value.trim().toUpperCase().replace(/[^A-Z]/g, '')) || 'E';
    const step = Math.min(10, Math.max(1, Number(container.querySelector('#qgStep').value) || 1));
    const singleMiss = container.querySelector('#qgSingleMiss').value.trim();
    const startIdx = colLetterToIndex(startCol);

    const newRows = [];
    for (let i = 0; i < count; i++) {
      const row = {
        keyword: `${prefix}${startNum + i}`,
        column: indexToColLetter(startIdx + i * step),
        label: ''
      };
      if (singleMiss) {
        row.status_labels = { MISSING: singleMiss };
      }
      newRows.push(row);
    }

    if (append) {
      sc.column_mappings = [...sc.column_mappings, ...newRows];
      showToast(`Đã nối thêm ${newRows.length} buổi từ cột ${startCol}!`);
    } else {
      sc.column_mappings = newRows;
      showToast(`Đã tạo mới ${newRows.length} buổi từ cột ${startCol} (bước nhảy ${step})!`);
    }
    markDirty();
    rerender();
  };

  container.querySelector('#btnQuickGen').addEventListener('click', () => runSingleGen(false));
  container.querySelector('#btnQuickGenAppend').addEventListener('click', () => runSingleGen(true));

  // Helper tạo danh sách dòng 2 cột/buổi (Prep + HW)
  const runPairGen = (append) => {
    const p = readPairForm();
    const newRows = buildPairRows(p);

    if (append) {
      sc.column_mappings = [...sc.column_mappings, ...newRows];
      showToast(`Đã nối thêm ${p.count} buổi (${newRows.length} dòng ${p.prefix1.trim()} & ${p.prefix2.trim()})!`);
    } else {
      sc.column_mappings = newRows;
      sc.mapping_mode = 'manual';
      sc.start_assignment_col = p.startCol;
      showToast(`Đã tạo ${p.count} buổi (${newRows.length} dòng) và chuyển sang chế độ manual!`);
    }
    markDirty();
    rerender();
  };

  container.querySelector('#btnPairReplace').addEventListener('click', () => runPairGen(false));
  container.querySelector('#btnPairAppend').addEventListener('click', () => runPairGen(true));

  // Nạp mẫu 1 chạm PTD-E191026 (22 buổi, 3 cụm né AF, AY, CA + dừng bảng phụ + bảo vệ ô)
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
    sc.column_mappings = buildPtd22Mappings({
      prefix1: p.prefix1 || 'Prep ',
      miss1: p.miss1 || 'x',
      prefix2: p.prefix2 || 'HW ',
      miss2: p.miss2 || '0',
      onTime: p.onTime || 'v',
      late: p.late || 'v'
    });
    markDirty();
    rerender();
    showToast('Đã nạp mẫu PTD-E191026 (22 buổi, né Mock Test AF/AY/CA, dừng bảng phụ & bảo vệ BL/CL/A/-)!');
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
