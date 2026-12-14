// Trang con 3: Cấu hình cấu trúc cột Sheet & Ánh xạ từng buổi học với cột cụ thể

import { colLetterToIndex, indexToColLetter, escapeHtml } from '../../core/urlParser.js';
import { showToast } from '../../core/toast.js';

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

  const classOptions = config.classes.map((c, i) =>
    `<option value="${i}" ${i === safeIdx ? 'selected' : ''}>Lớp #${i + 1}: ${escapeHtml(c.class_name || 'Chưa đặt tên')} (Tab: ${escapeHtml(c.sheet_config.tab_name || 'Sheet1')})</option>`
  ).join('');

  const mappingRowsHtml = sc.column_mappings.length === 0
    ? `<tr><td colspan="4" style="text-align:center; padding: 18px; color: var(--text-muted); font-size:0.84rem;">Chưa có quy tắc buổi nào. Bấm <strong>"+ Thêm buổi"</strong> hoặc dùng công cụ <strong>"Tạo nhanh"</strong> bên trên.</td></tr>`
    : sc.column_mappings.map((m, rIdx) => `
        <tr>
          <td>
            <input type="text" value="${escapeHtml(m.keyword)}" placeholder="vd: Buổi 1 hoặc Unit 1"
              data-ridx="${rIdx}" data-mfield="keyword" />
          </td>
          <td style="width: 110px;">
            <input type="text" value="${escapeHtml(m.column)}" placeholder="vd: D"
              data-ridx="${rIdx}" data-mfield="column" style="text-transform:uppercase; font-weight:600;" />
          </td>
          <td>
            <input type="text" value="${escapeHtml(m.label || '')}" placeholder="Giữ trống = dùng tên bài trên Classroom"
              data-ridx="${rIdx}" data-mfield="label" />
          </td>
          <td style="width: 70px; text-align:right;">
            <button class="btn-danger" data-action="del-map" data-ridx="${rIdx}">Xóa</button>
          </td>
        </tr>
      `).join('');

  container.innerHTML = `
    <!-- Chọn lớp đang cấu hình -->
    <div class="card" style="padding: 16px 20px;">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
        <label style="font-size:0.88rem; font-weight:600; color:var(--text-main);">Đang cấu hình bảng Sheet cho lớp:</label>
        <select id="mapClassSelect" style="max-width: 420px;">
          ${classOptions}
        </select>
      </div>
    </div>

    <!-- Khối 1: Vị trí danh sách học viên -->
    <div class="card card-accent">
      <div class="card-header">
        <span class="card-title">1. Vị trí danh sách học viên trên Sheet</span>
      </div>
      <div class="grid-4">
        <div class="form-group">
          <label>Tên Tab (Trang tính)</label>
          <input type="text" id="scTabName" value="${escapeHtml(sc.tab_name)}" placeholder="vd: BTVN Tháng 12" />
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
          <input type="text" id="scStudentCol" value="${escapeHtml(sc.student_identifier_col)}" placeholder="vd: B" />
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
            <option value="hybrid" ${sc.mapping_mode === 'hybrid' ? 'selected' : ''}>Kết hợp (Ưu tiên buổi đã gán, bài mới tự thêm ngang)</option>
            <option value="manual" ${sc.mapping_mode === 'manual' ? 'selected' : ''}>Chỉ điền đúng các buổi đã khai báo bên dưới</option>
            <option value="auto" ${sc.mapping_mode === 'auto' ? 'selected' : ''}>Tự động điền ngang hoàn toàn (không cần gán buổi)</option>
          </select>
        </div>
        <div class="form-group">
          <label>Cột bắt đầu điền tự động</label>
          <input type="text" id="scStartHwCol" value="${escapeHtml(sc.start_assignment_col)}" placeholder="vd: D" />
          <span class="hint">Dùng cho chế độ Tự động hoặc Kết hợp</span>
        </div>
      </div>
    </div>

    <!-- Khối 2: Bảng ánh xạ Buổi học -> Cột Sheet -->
    <div class="card">
      <div class="card-header">
        <span class="card-title">2. Ánh xạ Buổi học / Bài tập → Cột cụ thể trên Sheet</span>
        <div style="display:flex; gap:8px;">
          <button class="btn-outline btn-sm" id="btnClearMaps">Xóa hết</button>
          <button class="btn-primary btn-sm" id="btnAddMap">+ Thêm buổi</button>
        </div>
      </div>

      <!-- Công cụ tạo nhanh hàng loạt -->
      <div class="quick-gen-box">
        <div class="quick-gen-title">⚡ Tạo nhanh danh sách buổi hàng loạt (khỏi nhập từng dòng)</div>
        <div class="grid-4" style="align-items:end;">
          <div class="form-group">
            <label>Từ khóa tiền tố</label>
            <input type="text" id="qgPrefix" value="Buổi " placeholder="vd: Buổi  hoặc HW " />
          </div>
          <div class="form-group">
            <label>Số lượng buổi</label>
            <input type="number" id="qgCount" min="1" max="50" value="10" />
          </div>
          <div class="form-group">
            <label>Bắt đầu từ cột</label>
            <input type="text" id="qgStartCol" value="${escapeHtml(sc.start_assignment_col || 'D')}" placeholder="vd: D" />
          </div>
          <div class="form-group">
            <button class="btn-soft" id="btnQuickGen">Tạo nhanh bảng buổi</button>
          </div>
        </div>
      </div>

      <table class="mapping-table">
        <thead>
          <tr>
            <th>Từ khóa trong tên bài tập trên Classroom</th>
            <th>Cột Sheet</th>
            <th>Tiêu đề ghi ở dòng Header (nếu ô đang trống)</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${mappingRowsHtml}
        </tbody>
      </table>

      <div class="info-box">
        <strong>Cách Bot khớp buổi thông minh:</strong> Nếu bạn cài từ khóa <code>Buổi 1</code> → Cột <code>D</code>, thì bất kỳ bài tập nào trên Classroom có tiêu đề chứa <em>"Buổi 1"</em> (ví dụ: <code>[BTVN] Buổi 1 - Listening</code>) sẽ tự động điền đúng vào cột <strong>D</strong>. Bot tự phân biệt <code>Buổi 1</code> và <code>Buổi 10</code>, đồng thời không ghi đè tiêu đề nếu dòng Header của bạn đã viết sẵn chữ.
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

  // Thêm 1 dòng buổi mới
  container.querySelector('#btnAddMap').addEventListener('click', () => {
    const nextNum = sc.column_mappings.length + 1;
    let nextCol = sc.start_assignment_col || 'D';
    if (sc.column_mappings.length > 0) {
      const lastCol = sc.column_mappings[sc.column_mappings.length - 1].column || 'D';
      nextCol = indexToColLetter(colLetterToIndex(lastCol) + 1);
    }
    sc.column_mappings.push({ keyword: `Buổi ${nextNum}`, column: nextCol, label: `Buổi ${nextNum}` });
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

  // Tạo nhanh hàng loạt
  container.querySelector('#btnQuickGen').addEventListener('click', () => {
    const prefix = container.querySelector('#qgPrefix').value;
    const count = Math.min(50, Math.max(1, Number(container.querySelector('#qgCount').value) || 10));
    const startCol = container.querySelector('#qgStartCol').value.trim().toUpperCase() || 'D';
    const startIdx = colLetterToIndex(startCol);

    const newMappings = [];
    for (let i = 0; i < count; i++) {
      const label = `${prefix}${i + 1}`;
      newMappings.push({
        keyword: label,
        column: indexToColLetter(startIdx + i),
        label
      });
    }
    sc.column_mappings = newMappings;
    markDirty();
    rerender();
    showToast(`Đã tạo nhanh ${count} buổi từ cột ${startCol}!`);
  });

  // Sửa từng ô trong bảng ánh xạ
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

  // Xóa 1 dòng ánh xạ
  container.querySelectorAll('[data-action="del-map"]').forEach(btn => {
    btn.addEventListener('click', () => {
      sc.column_mappings.splice(Number(btn.dataset.ridx), 1);
      markDirty();
      rerender();
    });
  });
}
