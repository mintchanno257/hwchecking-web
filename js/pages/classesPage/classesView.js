// Trang con 1: Quản trị danh sách lớp học, link Classroom, link Sheet & lịch quét

import { extractClassroomId, extractSheetId, escapeHtml } from '../../core/urlParser.js';
import { createDefaultClass } from '../../core/stateManager.js';

const DAYS = [
  { key: 'Monday', label: 'Thứ 2' },
  { key: 'Tuesday', label: 'Thứ 3' },
  { key: 'Wednesday', label: 'Thứ 4' },
  { key: 'Thursday', label: 'Thứ 5' },
  { key: 'Friday', label: 'Thứ 6' },
  { key: 'Saturday', label: 'Thứ 7' },
  { key: 'Sunday', label: 'CN' }
];

export function renderClassesPage(container, ctx) {
  const { config, markDirty, rerender, navigateTo } = ctx;

  let html = `
    <div class="section-bar">
      <div>
        <strong>Tổng số lớp: ${config.classes.length}</strong>
        <span class="hint" style="margin-left: 10px;">(Bấm "Cấu hình cột & buổi" trên mỗi lớp để thiết lập bảng Sheet)</span>
      </div>
      <button class="btn-primary" id="btnAddClass">+ Thêm lớp học mới</button>
    </div>
  `;

  if (config.classes.length === 0) {
    html += `
      <div class="empty-state">
        <p>Chưa có lớp học nào được thêm. Hãy tạo lớp đầu tiên để bắt đầu quét BTVN tự động.</p>
        <button class="btn-primary" id="btnAddClassEmpty">+ Thêm lớp đầu tiên</button>
      </div>
    `;
    container.innerHTML = html;
    const addFn = () => {
      config.classes.push(createDefaultClass());
      markDirty();
      rerender();
    };
    container.querySelector('#btnAddClass')?.addEventListener('click', addFn);
    container.querySelector('#btnAddClassEmpty')?.addEventListener('click', addFn);
    return;
  }

  config.classes.forEach((cls, idx) => {
    const hourOptions = Array.from({ length: 24 }, (_, h) => {
      const label = `${String(h).padStart(2, '0')}:00 (Giờ VN)`;
      return `<option value="${h}" ${Number(cls.schedule.hour) === h ? 'selected' : ''}>${label}</option>`;
    }).join('');

    const daysHtml = DAYS.map(d => {
      const active = cls.schedule.days.includes(d.key) ? 'active' : '';
      return `<div class="day-chip ${active}" data-action="toggle-day" data-idx="${idx}" data-day="${d.key}">${d.label}</div>`;
    }).join('');

    html += `
      <div class="card card-accent ${cls.enabled ? '' : 'card-disabled'}">
        <div class="card-header">
          <div class="card-title">
            <label class="toggle-row" title="Bật/tắt quét tự động cho lớp này">
              <input type="checkbox" data-action="toggle-enabled" data-idx="${idx}" ${cls.enabled ? 'checked' : ''} />
              <span id="title-cls-${idx}">Lớp #${idx + 1}${cls.class_name ? ` — ${escapeHtml(cls.class_name)}` : ''}</span>
            </label>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn-soft btn-sm" data-action="open-mapping" data-idx="${idx}">📊 Cấu hình cột & buổi</button>
            <button class="btn-danger" data-action="remove-class" data-idx="${idx}">Xóa lớp</button>
          </div>
        </div>

        <div class="grid-3">
          <div class="form-group">
            <label>Tên lớp học (Gợi nhớ)</label>
            <input type="text" value="${escapeHtml(cls.class_name)}" placeholder="vd: IELTS Foundation K12"
              data-idx="${idx}" data-field="class_name" />
          </div>
          <div class="form-group">
            <label>Link Google Classroom</label>
            <input type="text" value="${escapeHtml(cls.classroom_url || cls.classroom_id)}" placeholder="Dán link lớp trên Classroom..."
              data-idx="${idx}" data-field="classroom_url" />
            <span class="hint" id="cid-${idx}">ID lớp: ${escapeHtml(cls.classroom_id || 'Chưa nhận diện')}</span>
          </div>
          <div class="form-group">
            <label>Link Google Sheet của lớp</label>
            <input type="text" value="${escapeHtml(cls.sheet_config.sheet_url || cls.sheet_config.spreadsheet_id)}" placeholder="Dán link file Google Sheet..."
              data-idx="${idx}" data-field="sheet_url" />
            <span class="hint" id="sid-${idx}">ID Sheet: ${escapeHtml(cls.sheet_config.spreadsheet_id || 'Chưa nhận diện')}</span>
          </div>
        </div>

        <div class="sub-title">Lịch quét tự động & Tab Sheet</div>
        <div class="grid-3">
          <div class="form-group">
            <label>Các ngày quét trong tuần</label>
            <div class="days-selector">${daysHtml}</div>
          </div>
          <div class="form-group">
            <label>Khung giờ quét</label>
            <select data-idx="${idx}" data-field="hour">
              ${hourOptions}
            </select>
          </div>
          <div class="form-group">
            <label>Tên Tab (Trang tính dưới cùng)</label>
            <input type="text" value="${escapeHtml(cls.sheet_config.tab_name)}" placeholder="vd: BTVN Tháng 12"
              data-idx="${idx}" data-field="tab_name" />
          </div>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;

  // Sự kiện thêm lớp
  container.querySelector('#btnAddClass').addEventListener('click', () => {
    config.classes.push(createDefaultClass());
    markDirty();
    rerender();
  });

  // Sự kiện nhập liệu (không rerender toàn trang để giữ con trỏ chuột mượt mà)
  container.querySelectorAll('input[data-field], select[data-field]').forEach(el => {
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, (e) => {
      const idx = Number(e.target.dataset.idx);
      const field = e.target.dataset.field;
      const val = e.target.value;
      const cls = config.classes[idx];

      if (field === 'class_name') {
        cls.class_name = val;
        const titleEl = container.querySelector(`#title-cls-${idx}`);
        if (titleEl) titleEl.textContent = `Lớp #${idx + 1}${val ? ` — ${val}` : ''}`;
      } else if (field === 'classroom_url') {
        cls.classroom_url = val;
        cls.classroom_id = extractClassroomId(val);
        const elId = container.querySelector(`#cid-${idx}`);
        if (elId) elId.textContent = `ID lớp: ${cls.classroom_id || 'Chưa nhận diện'}`;
      } else if (field === 'sheet_url') {
        cls.sheet_config.sheet_url = val;
        cls.sheet_config.spreadsheet_id = extractSheetId(val);
        const elId = container.querySelector(`#sid-${idx}`);
        if (elId) elId.textContent = `ID Sheet: ${cls.sheet_config.spreadsheet_id || 'Chưa nhận diện'}`;
      } else if (field === 'hour') {
        cls.schedule.hour = Number(val);
      } else if (field === 'tab_name') {
        cls.sheet_config.tab_name = val;
      }
      markDirty();
    });
  });

  // Bật/tắt lớp
  container.querySelectorAll('[data-action="toggle-enabled"]').forEach(cb => {
    cb.addEventListener('change', (e) => {
      const idx = Number(e.target.dataset.idx);
      config.classes[idx].enabled = e.target.checked;
      markDirty();
      rerender();
    });
  });

  // Chọn ngày trong tuần
  container.querySelectorAll('[data-action="toggle-day"]').forEach(chip => {
    chip.addEventListener('click', () => {
      const idx = Number(chip.dataset.idx);
      const day = chip.dataset.day;
      const days = config.classes[idx].schedule.days;
      const pos = days.indexOf(day);
      if (pos > -1) days.splice(pos, 1);
      else days.push(day);
      markDirty();
      rerender();
    });
  });

  // Nhảy nhanh sang trang cấu hình cột của đúng lớp đó
  container.querySelectorAll('[data-action="open-mapping"]').forEach(btn => {
    btn.addEventListener('click', () => {
      ctx.setSelectedClassIdx(Number(btn.dataset.idx));
      navigateTo('mapping');
    });
  });

  // Xóa lớp
  container.querySelectorAll('[data-action="remove-class"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const clsName = config.classes[idx].class_name || `Lớp #${idx + 1}`;
      if (!confirm(`Bạn có chắc muốn xóa "${clsName}"?`)) return;
      config.classes.splice(idx, 1);
      markDirty();
      rerender();
    });
  });
}
