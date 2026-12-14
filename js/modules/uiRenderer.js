// Module hiển thị thông báo Toast và Render danh sách thẻ lớp học

const DAYS = [
  { key: 'Monday', label: 'Thứ 2' },
  { key: 'Tuesday', label: 'Thứ 3' },
  { key: 'Wednesday', label: 'Thứ 4' },
  { key: 'Thursday', label: 'Thứ 5' },
  { key: 'Friday', label: 'Thứ 6' },
  { key: 'Saturday', label: 'Thứ 7' },
  { key: 'Sunday', label: 'CN' }
];

export function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.style.background = isError ? '#9F1239' : '#162A35';
  toast.style.borderLeftColor = isError ? '#FB7185' : '#39A1C8';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3500);
}

export function renderClassCards(classesData, callbacks) {
  const container = document.getElementById('classesContainer');
  container.innerHTML = '';

  classesData.forEach((cls, idx) => {
    const hourOptions = Array.from({ length: 24 }, (_, h) => {
      const label = `${String(h).padStart(2, '0')}:00 (Giờ VN)`;
      return `<option value="${h}" ${Number(cls.schedule.hour) === h ? 'selected' : ''}>${label}</option>`;
    }).join('');

    const daysHtml = DAYS.map(d => {
      const active = cls.schedule.days.includes(d.key) ? 'active' : '';
      return `<div class="day-chip ${active}" data-action="toggle-day" data-idx="${idx}" data-day="${d.key}">${d.label}</div>`;
    }).join('');

    const card = document.createElement('div');
    card.className = 'class-item';
    card.innerHTML = `
      <div class="class-item-top">
        <span class="class-badge">Lớp #${idx + 1} ${cls.class_name ? `— ${cls.class_name}` : ''}</span>
        <button class="btn-danger" data-action="remove-class" data-idx="${idx}">Xóa lớp</button>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label>Tên lớp học (Gợi nhớ)</label>
          <input type="text" value="${cls.class_name || ''}" placeholder="vd: IELTS Foundation K12"
            data-idx="${idx}" data-path="class_name" />
        </div>
        <div class="form-group">
          <label>Link Google Classroom</label>
          <input type="text" value="${cls.classroom_url || cls.classroom_id || ''}" placeholder="Dán link lớp học trên Classroom..."
            data-idx="${idx}" data-path="classroom_url" />
          <span class="hint" id="cid-${idx}">ID lớp: ${cls.classroom_id || 'Chưa nhận diện'}</span>
        </div>
      </div>

      <div class="sub-section">
        <div class="sub-title">Lịch quét tự động</div>
        <div class="grid-2">
          <div class="form-group">
            <label>Các ngày quét trong tuần</label>
            <div class="days-selector">${daysHtml}</div>
          </div>
          <div class="form-group">
            <label>Khung giờ quét</label>
            <select data-idx="${idx}" data-path="schedule.hour" data-type="number">
              ${hourOptions}
            </select>
          </div>
        </div>
      </div>

      <div class="sub-section">
        <div class="sub-title">Cấu hình điền Google Sheet</div>
        <div class="grid-2" style="margin-bottom: 12px;">
          <div class="form-group">
            <label>Link Google Sheet của lớp</label>
            <input type="text" value="${cls.sheet_config.sheet_url || cls.sheet_config.spreadsheet_id || ''}" placeholder="Dán link file Google Sheet..."
              data-idx="${idx}" data-path="sheet_config.sheet_url" />
            <span class="hint" id="sid-${idx}">ID Sheet: ${cls.sheet_config.spreadsheet_id || 'Chưa nhận diện'}</span>
          </div>
          <div class="form-group">
            <label>Tên Tab (Trang tính dưới cùng)</label>
            <input type="text" value="${cls.sheet_config.tab_name || ''}" placeholder="vd: BTVN Tháng 12"
              data-idx="${idx}" data-path="sheet_config.tab_name" />
          </div>
        </div>

        <div class="grid-3" style="margin-bottom: 12px;">
          <div class="form-group">
            <label>Dòng tiêu đề bài tập (Số dòng)</label>
            <input type="number" min="1" value="${cls.sheet_config.header_row || 1}"
              data-idx="${idx}" data-path="sheet_config.header_row" data-type="number" />
          </div>
          <div class="form-group">
            <label>Cột chứa Email / Tên học viên</label>
            <input type="text" value="${cls.sheet_config.student_identifier_col || 'B'}" placeholder="vd: B"
              data-idx="${idx}" data-path="sheet_config.student_identifier_col" data-transform="upper" />
          </div>
          <div class="form-group">
            <label>Đối chiếu học viên theo</label>
            <select data-idx="${idx}" data-path="sheet_config.match_by">
              <option value="email" ${cls.sheet_config.match_by === 'email' ? 'selected' : ''}>Email (Chính xác nhất)</option>
              <option value="name" ${cls.sheet_config.match_by === 'name' ? 'selected' : ''}>Họ và tên</option>
            </select>
          </div>
        </div>

        <div class="grid-3">
          <div class="form-group">
            <label>Cột bắt đầu điền BTVN</label>
            <input type="text" value="${cls.sheet_config.start_assignment_col || 'D'}" placeholder="vd: D"
              data-idx="${idx}" data-path="sheet_config.start_assignment_col" data-transform="upper" />
          </div>
          <div class="form-group">
            <label>Chữ điền khi Đã nộp</label>
            <input type="text" value="${cls.sheet_config.status_labels.TURNED_IN || ''}" placeholder="vd: Đã nộp hoặc x"
              data-idx="${idx}" data-path="sheet_config.status_labels.TURNED_IN" />
          </div>
          <div class="form-group">
            <label>Chữ điền khi Chưa nộp</label>
            <input type="text" value="${cls.sheet_config.status_labels.MISSING || ''}" placeholder="vd: Chưa nộp hoặc bỏ trống"
              data-idx="${idx}" data-path="sheet_config.status_labels.MISSING" />
          </div>
        </div>
      </div>
    `;
    container.appendChild(card);
  });

  container.querySelectorAll('input, select').forEach(el => {
    const eventName = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(eventName, (e) => {
      const idx = Number(e.target.dataset.idx);
      const path = e.target.dataset.path;
      let val = e.target.value;
      if (e.target.dataset.type === 'number') val = Number(val);
      if (e.target.dataset.transform === 'upper') {
        val = val.toUpperCase();
        e.target.value = val;
      }
      callbacks.onFieldUpdate(idx, path, val);
    });
  });

  container.querySelectorAll('[data-action="toggle-day"]').forEach(chip => {
    chip.addEventListener('click', () => {
      callbacks.onToggleDay(Number(chip.dataset.idx), chip.dataset.day);
    });
  });

  container.querySelectorAll('[data-action="remove-class"]').forEach(btn => {
    btn.addEventListener('click', () => {
      callbacks.onRemoveClass(Number(btn.dataset.idx));
    });
  });
}
