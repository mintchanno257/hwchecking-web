// Trang con 1: Quản trị danh sách lớp học (v2.4 - Hỗ trợ thu gọn / mở rộng thẻ lớp & lọc nhanh)

import { extractClassroomId, extractSheetId, escapeHtml } from '../../core/urlParser.js';
import { createDefaultClass } from '../../core/stateManager.js';

const DAYS = [
  { key: 'Monday', label: 'Thứ 2', short: 'T2' },
  { key: 'Tuesday', label: 'Thứ 3', short: 'T3' },
  { key: 'Wednesday', label: 'Thứ 4', short: 'T4' },
  { key: 'Thursday', label: 'Thứ 5', short: 'T5' },
  { key: 'Friday', label: 'Thứ 6', short: 'T6' },
  { key: 'Saturday', label: 'Thứ 7', short: 'T7' },
  { key: 'Sunday', label: 'CN', short: 'CN' }
];

const expandedIds = new Set();
let autoInitDone = false;
let searchQuery = '';

function formatScheduleSummary(schedule) {
  const days = Array.isArray(schedule?.days) ? schedule.days : [];
  const shortDays = DAYS.filter(d => days.includes(d.key)).map(d => d.short);
  const hourStr = `${String(Number(schedule?.hour ?? 21)).padStart(2, '0')}:00`;
  if (shortDays.length === 0) return `Chưa chọn lịch • ${hourStr}`;
  if (shortDays.length === 7) return `Hàng ngày • ${hourStr}`;
  return `${shortDays.join(', ')} • ${hourStr}`;
}

function buildMetaBadgesHtml(cls) {
  const scheduleText = formatScheduleSummary(cls.schedule);
  const tabName = (cls.sheet_config?.tab_name || '').trim();
  const missingLinks = !cls.classroom_id || !cls.sheet_config?.spreadsheet_id;

  let badges = `<span class="meta-chip">🗓 ${escapeHtml(scheduleText)}</span>`;
  if (tabName) {
    badges += `<span class="meta-chip">📄 ${escapeHtml(tabName)}</span>`;
  }
  if (!cls.enabled) {
    badges += `<span class="meta-chip meta-chip-muted">⏸ Tạm tắt</span>`;
  } else if (missingLinks) {
    badges += `<span class="meta-chip meta-chip-warn">⚠ Thiếu link</span>`;
  }
  return badges;
}

export function renderClassesPage(container, ctx) {
  const { config, markDirty, rerender, navigateTo } = ctx;

  // Lần đầu tải xong danh sách: nếu chỉ có 1 lớp thì mở sẵn, từ 2 lớp trở lên tự thu gọn cho gọn mắt
  if (!autoInitDone && config.classes.length > 0) {
    if (config.classes.length === 1) {
      expandedIds.add(config.classes[0].id);
    }
    autoInitDone = true;
  }

  let html = `
    <div class="section-bar classes-toolbar">
      <div class="toolbar-left">
        <strong>Tổng số lớp: ${config.classes.length}</strong>
        ${config.classes.length > 0 ? `
          <input type="text" id="classSearchInput" class="toolbar-search"
            value="${escapeHtml(searchQuery)}" placeholder="🔍 Tìm nhanh tên lớp hoặc tab..." />
        ` : ''}
      </div>
      <div class="toolbar-right">
        ${config.classes.length > 1 ? `
          <button class="btn-outline btn-sm" id="btnCollapseAll">Thu gọn tất cả</button>
          <button class="btn-outline btn-sm" id="btnExpandAll">Mở rộng tất cả</button>
        ` : ''}
        <button class="btn-primary" id="btnAddClass">+ Thêm lớp học mới</button>
      </div>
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
      const newCls = createDefaultClass();
      config.classes.push(newCls);
      expandedIds.add(newCls.id);
      autoInitDone = true;
      markDirty();
      rerender();
    };
    container.querySelector('#btnAddClass')?.addEventListener('click', addFn);
    container.querySelector('#btnAddClassEmpty')?.addEventListener('click', addFn);
    return;
  }

  html += `<div id="classesList">`;

  config.classes.forEach((cls, idx) => {
    const isExpanded = expandedIds.has(cls.id);
    const hourOptions = Array.from({ length: 24 }, (_, h) => {
      const label = `${String(h).padStart(2, '0')}:00 (Giờ VN)`;
      return `<option value="${h}" ${Number(cls.schedule.hour) === h ? 'selected' : ''}>${label}</option>`;
    }).join('');

    const daysHtml = DAYS.map(d => {
      const active = cls.schedule.days.includes(d.key) ? 'active' : '';
      return `<div class="day-chip ${active}" data-action="toggle-day" data-idx="${idx}" data-day="${d.key}">${d.label}</div>`;
    }).join('');

    const searchTarget = `${cls.class_name || ''} ${cls.sheet_config?.tab_name || ''}`.toLowerCase();
    const isHiddenBySearch = searchQuery.trim() && !searchTarget.includes(searchQuery.trim().toLowerCase());

    html += `
      <div class="card card-accent class-card ${cls.enabled ? '' : 'card-disabled'} ${isExpanded ? '' : 'is-collapsed'} ${isHiddenBySearch ? 'hidden' : ''}"
           data-card-id="${escapeHtml(cls.id)}" data-idx="${idx}">
        <div class="class-card-header" data-action="toggle-collapse" data-card-id="${escapeHtml(cls.id)}">
          <div class="class-header-main">
            <span class="collapse-chevron" title="Bấm để thu gọn / mở rộng">▾</span>
            <label class="toggle-row" title="Bật/tắt quét tự động cho lớp này" data-stop-toggle="true">
              <input type="checkbox" data-action="toggle-enabled" data-idx="${idx}" ${cls.enabled ? 'checked' : ''} />
            </label>
            <div class="class-title-wrap">
              <span class="class-name-text" id="title-cls-${idx}">Lớp #${idx + 1}${cls.class_name ? ` — ${escapeHtml(cls.class_name)}` : ' — Chưa đặt tên'}</span>
              <div class="class-meta-row" id="meta-cls-${idx}">
                ${buildMetaBadgesHtml(cls)}
              </div>
            </div>
          </div>

          <div class="class-header-actions" data-stop-toggle="true">
            <button class="btn-soft btn-sm" data-action="open-mapping" data-idx="${idx}">📊 Cột & buổi</button>
            <button class="btn-danger" data-action="remove-class" data-idx="${idx}">Xóa</button>
          </div>
        </div>

        <div class="class-card-body">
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
      </div>
    `;
  });

  html += `</div>`;
  container.innerHTML = html;

  // Lọc nhanh không làm mất con trỏ đang gõ
  container.querySelector('#classSearchInput')?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    const q = searchQuery.trim().toLowerCase();
    container.querySelectorAll('.class-card').forEach(cardEl => {
      const idx = Number(cardEl.dataset.idx);
      const cls = config.classes[idx];
      const hay = `${cls.class_name || ''} ${cls.sheet_config?.tab_name || ''}`.toLowerCase();
      cardEl.classList.toggle('hidden', Boolean(q && !hay.includes(q)));
    });
  });

  // Thu gọn tất cả / Mở rộng tất cả
  container.querySelector('#btnCollapseAll')?.addEventListener('click', () => {
    expandedIds.clear();
    container.querySelectorAll('.class-card').forEach(el => el.classList.add('is-collapsed'));
  });

  container.querySelector('#btnExpandAll')?.addEventListener('click', () => {
    config.classes.forEach(c => expandedIds.add(c.id));
    container.querySelectorAll('.class-card').forEach(el => el.classList.remove('is-collapsed'));
  });

  // Thêm lớp mới -> tự mở rộng ngay để nhập
  container.querySelector('#btnAddClass').addEventListener('click', () => {
    const newCls = createDefaultClass();
    config.classes.push(newCls);
    expandedIds.add(newCls.id);
    searchQuery = '';
    markDirty();
    rerender();
  });

  // Bấm vào thanh tiêu đề của thẻ để thu gọn / mở rộng (không làm giật trang)
  container.querySelectorAll('[data-action="toggle-collapse"]').forEach(headerEl => {
    headerEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-stop-toggle="true"]')) return;
      const cardId = headerEl.dataset.cardId;
      const cardEl = headerEl.closest('.class-card');
      if (expandedIds.has(cardId)) {
        expandedIds.delete(cardId);
        cardEl.classList.add('is-collapsed');
      } else {
        expandedIds.add(cardId);
        cardEl.classList.remove('is-collapsed');
      }
    });
  });

  // Cập nhật các ô nhập liệu + đồng bộ tức thì nhãn tóm tắt trên thanh tiêu đề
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
        if (titleEl) titleEl.textContent = `Lớp #${idx + 1}${val ? ` — ${val}` : ' — Chưa đặt tên'}`;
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

      const metaEl = container.querySelector(`#meta-cls-${idx}`);
      if (metaEl) metaEl.innerHTML = buildMetaBadgesHtml(cls);
      markDirty();
    });
  });

  // Bật/tắt quét lớp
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

  // Mở nhanh trang Cột & Ánh xạ buổi của đúng lớp đó
  container.querySelectorAll('[data-action="open-mapping"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      ctx.setSelectedClassIdx(idx);
      navigateTo('mapping', idx);
    });
  });

  // Xóa lớp
  container.querySelectorAll('[data-action="remove-class"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const cls = config.classes[idx];
      const clsName = cls.class_name || `Lớp #${idx + 1}`;
      if (!confirm(`Bạn có chắc muốn xóa "${clsName}"?`)) return;
      expandedIds.delete(cls.id);
      config.classes.splice(idx, 1);
      markDirty();
      rerender();
    });
  });
}
