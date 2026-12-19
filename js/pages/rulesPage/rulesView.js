// Trang con 2: Quy tắc điền trạng thái (Đủ / Muộn / Thiếu / Nộp trống / Chưa đến hạn)

import { escapeHtml } from '../../core/urlParser.js';

export function renderRulesPage(container, ctx) {
  const { config, selectedClassIdx, setSelectedClassIdx, markDirty, rerender } = ctx;
  const def = config.default_rules;

  const safeIdx = Math.min(selectedClassIdx, Math.max(0, config.classes.length - 1));
  const currentClass = config.classes[safeIdx] || null;

  const classOptions = config.classes.map((c, i) =>
    `<option value="${i}" ${i === safeIdx ? 'selected' : ''}>Lớp #${i + 1}: ${escapeHtml(c.class_name || 'Chưa đặt tên')}</option>`
  ).join('');

  container.innerHTML = `
    <!-- Quy tắc mặc định toàn hệ thống -->
    <div class="card card-accent">
      <div class="card-header">
        <span class="card-title">🌐 Quy tắc mặc định (Áp dụng cho tất cả các lớp)</span>
      </div>

      <div class="grid-4">
        <div class="form-group">
          <label>Nộp đúng hạn (ON_TIME)</label>
          <input type="text" id="defOnTime" value="${escapeHtml(def.status_labels.ON_TIME)}" placeholder="vd: Đủ" />
        </div>
        <div class="form-group">
          <label>Nộp muộn (LATE)</label>
          <input type="text" id="defLate" value="${escapeHtml(def.status_labels.LATE)}" placeholder="vd: Muộn" />
        </div>
        <div class="form-group">
          <label>Chưa nộp / Quá hạn (MISSING)</label>
          <input type="text" id="defMissing" value="${escapeHtml(def.status_labels.MISSING)}" placeholder="vd: Thiếu" />
        </div>
        <div class="form-group">
          <label>Chưa đến hạn nộp (PENDING)</label>
          <input type="text" id="defPending" value="${escapeHtml(def.status_labels.PENDING)}" placeholder="Để trống = không điền" />
        </div>
      </div>

      <div style="margin-top: 16px; display: flex; flex-direction: column; gap: 12px;">
        <div>
          <label class="toggle-row">
            <input type="checkbox" id="defTreatEmpty" ${def.treat_empty_as_missing ? 'checked' : ''} />
            <span>Bắt lỗi nộp bài trống: Bấm <strong>"Nộp / Đánh dấu hoàn thành"</strong> nhưng <em>không đính kèm file, ảnh, link hay câu trả lời</em> → tính là <strong>"${escapeHtml(def.status_labels.MISSING || 'Thiếu')}"</strong></span>
          </label>
          <p class="hint" style="margin-left: 28px; margin-top: 4px;">
            Lưu ý: Bỏ tích riêng cho lớp nào thường xuyên làm bài qua link ngoài / Google Form mà học sinh không cần đính kèm file lên Classroom.
          </p>
        </div>

        <div>
          <label class="toggle-row">
            <input type="checkbox" id="defMarkBeforeDue" ${def.mark_missing_before_due ? 'checked' : ''} />
            <span>Vẫn điền <strong>"${escapeHtml(def.status_labels.MISSING || 'Thiếu')}"</strong> ngay cả khi bài tập <em>chưa đến hạn nộp</em> trên Classroom</span>
          </label>
          <p class="hint" style="margin-left: 28px; margin-top: 4px;">
            Nếu bỏ tích: Bot chỉ đánh dấu "Thiếu" khi bài tập đã quá hạn nộp (hoặc bài tập không cài hạn). Bài chưa đến hạn sẽ giữ nguyên ô trống (hoặc điền chữ ở ô PENDING).
          </p>
        </div>
      </div>

      <div class="status-preview-box">
        <span>Xem nhanh kết quả điền:</span>
        <span class="pill pill-ontime">Đúng giờ → ${escapeHtml(def.status_labels.ON_TIME || '(trống)')}</span>
        <span class="pill pill-late">Nộp muộn → ${escapeHtml(def.status_labels.LATE || '(trống)')}</span>
        <span class="pill pill-missing">Chưa nộp → ${escapeHtml(def.status_labels.MISSING || '(trống)')}</span>
        ${def.treat_empty_as_missing ? `<span class="pill pill-missing">Nộp trống → ${escapeHtml(def.status_labels.MISSING || '(trống)')}</span>` : ''}
      </div>
    </div>

    <!-- Quy tắc ghi đè riêng từng lớp -->
    <div class="card">
      <div class="card-header">
        <span class="card-title">🎯 Tùy chỉnh quy tắc riêng cho từng lớp (Không bắt buộc)</span>
        ${config.classes.length > 0 ? `<select id="ruleClassSelect" style="width:auto; min-width: 220px;">${classOptions}</select>` : ''}
      </div>

      ${!currentClass ? `
        <p class="hint">Bạn chưa thêm lớp học nào. Hãy sang mục <strong>Quản trị lớp</strong> để thêm lớp trước.</p>
      ` : `
        <div style="margin-bottom: 16px;">
          <label class="toggle-row">
            <input type="checkbox" id="clsUseCustom" ${currentClass.use_custom_rules ? 'checked' : ''} />
            <span>Dùng quy tắc điền riêng cho lớp <strong>${escapeHtml(currentClass.class_name || `Lớp #${safeIdx + 1}`)}</strong> (bỏ qua quy tắc mặc định ở trên)</span>
          </label>
        </div>

        <div id="customRuleFields" class="${currentClass.use_custom_rules ? '' : 'hidden'}">
          <div class="grid-4">
            <div class="form-group">
              <label>Nộp đúng hạn</label>
              <input type="text" id="clsOnTime" value="${escapeHtml(currentClass.custom_rules.status_labels.ON_TIME)}" />
            </div>
            <div class="form-group">
              <label>Nộp muộn</label>
              <input type="text" id="clsLate" value="${escapeHtml(currentClass.custom_rules.status_labels.LATE)}" />
            </div>
            <div class="form-group">
              <label>Chưa nộp</label>
              <input type="text" id="clsMissing" value="${escapeHtml(currentClass.custom_rules.status_labels.MISSING)}" />
            </div>
            <div class="form-group">
              <label>Chưa đến hạn</label>
              <input type="text" id="clsPending" value="${escapeHtml(currentClass.custom_rules.status_labels.PENDING)}" placeholder="Để trống = bỏ qua" />
            </div>
          </div>
          <div style="margin-top: 14px; display: flex; flex-direction: column; gap: 10px;">
            <label class="toggle-row">
              <input type="checkbox" id="clsTreatEmpty" ${currentClass.custom_rules.treat_empty_as_missing ? 'checked' : ''} />
              <span>Bắt lỗi nộp bài trống (không đính kèm file/câu trả lời → tính là Chưa nộp)</span>
            </label>
            <label class="toggle-row">
              <input type="checkbox" id="clsMarkBeforeDue" ${currentClass.custom_rules.mark_missing_before_due ? 'checked' : ''} />
              <span>Đánh dấu chưa nộp ngay cả khi chưa đến hạn</span>
            </label>
          </div>
        </div>
      `}
    </div>
  `;

  // Gắn sự kiện quy tắc mặc định
  const bindDef = (id, key) => {
    container.querySelector(`#${id}`)?.addEventListener('input', (e) => {
      def.status_labels[key] = e.target.value;
      markDirty();
    });
  };
  bindDef('defOnTime', 'ON_TIME');
  bindDef('defLate', 'LATE');
  bindDef('defMissing', 'MISSING');
  bindDef('defPending', 'PENDING');

  container.querySelector('#defTreatEmpty')?.addEventListener('change', (e) => {
    def.treat_empty_as_missing = e.target.checked;
    markDirty();
    rerender();
  });

  container.querySelector('#defMarkBeforeDue')?.addEventListener('change', (e) => {
    def.mark_missing_before_due = e.target.checked;
    markDirty();
  });

  // Sự kiện chọn lớp & quy tắc riêng
  container.querySelector('#ruleClassSelect')?.addEventListener('change', (e) => {
    setSelectedClassIdx(Number(e.target.value));
    rerender();
  });

  if (currentClass) {
    container.querySelector('#clsUseCustom')?.addEventListener('change', (e) => {
      currentClass.use_custom_rules = e.target.checked;
      markDirty();
      rerender();
    });

    const bindCls = (id, key) => {
      container.querySelector(`#${id}`)?.addEventListener('input', (e) => {
        currentClass.custom_rules.status_labels[key] = e.target.value;
        markDirty();
      });
    };
    bindCls('clsOnTime', 'ON_TIME');
    bindCls('clsLate', 'LATE');
    bindCls('clsMissing', 'MISSING');
    bindCls('clsPending', 'PENDING');

    container.querySelector('#clsTreatEmpty')?.addEventListener('change', (e) => {
      currentClass.custom_rules.treat_empty_as_missing = e.target.checked;
      markDirty();
    });

    container.querySelector('#clsMarkBeforeDue')?.addEventListener('change', (e) => {
      currentClass.custom_rules.mark_missing_before_due = e.target.checked;
      markDirty();
    });
  }
}
