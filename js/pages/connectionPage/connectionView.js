// Trang con 4: Cài đặt kết nối GitHub Private Repo & Token (PAT)

import { escapeHtml } from '../../core/urlParser.js';
import { FIXED_REPO_SETTINGS, hasFixedRepo } from '../../core/repoSettings.js';

export function renderConnectionPage(container, ctx) {
  const { credentials, saveCredentials, onLoadConfig, onClearToken } = ctx;
  const repoLocked = hasFixedRepo();

  container.innerHTML = `
    <div class="card card-accent">
      <div class="card-header">
        <span class="card-title">🔌 Kết nối Private Repo chứa Bot</span>
        <button class="btn-soft btn-sm" id="btnReloadFromGh">🔄 Tải lại cấu hình từ GitHub</button>
      </div>

      ${repoLocked ? `
        <div class="info-box" style="margin-top:0; margin-bottom:16px;">
          <strong>Đã khóa cố định Repo:</strong> <code>${escapeHtml(FIXED_REPO_SETTINGS.repo)}</code> (cài trong file <code>js/core/repoSettings.js</code>). Bạn chỉ cần dán mã PAT <strong>1 lần duy nhất</strong> trên trình duyệt này, những lần mở web sau sẽ tự động kết nối ngay.
        </div>
      ` : `
        <div class="warn-box" style="margin-top:0; margin-bottom:16px;">
          <strong>Mẹo nối cứng Repo:</strong> Mở file <code>js/core/repoSettings.js</code> trên Public Repo và thay <code>TEN_PRIVATE_REPO_CUA_BAN</code> bằng đúng tên Private Repo để không bao giờ phải gõ lại tên repo nữa.
        </div>
      `}

      <div class="grid-3">
        <div class="form-group">
          <label>GitHub Username / Private Repo ${repoLocked ? '(Đã cố định)' : ''}</label>
          <input type="text" id="ghRepo" value="${escapeHtml(credentials.repo)}"
            placeholder="vd: mintchanno257/classroom-hw-bot" ${repoLocked ? 'readonly' : ''} />
        </div>
        <div class="form-group">
          <label>Đường dẫn file Config</label>
          <input type="text" id="ghPath" value="${escapeHtml(credentials.path)}"
            placeholder="config.json" ${repoLocked ? 'readonly' : ''} />
        </div>
        <div class="form-group">
          <label>GitHub Fine-grained Token (PAT)</label>
          <input type="password" id="ghToken" value="${escapeHtml(credentials.token)}" placeholder="github_pat_xxxxxxxxxxxx" />
        </div>
      </div>

      <div style="margin-top: 16px; display:flex; gap:10px; flex-wrap:wrap;">
        <button class="btn-primary" id="btnSaveAndConnect">💾 Lưu Token & Tự động kết nối</button>
        ${credentials.token ? `<button class="btn-danger" id="btnClearToken">Xóa Token khỏi máy này</button>` : ''}
      </div>

      <div class="info-box">
        <strong>Tại sao Token không nối cứng trong code?</strong> Vì giao diện Web nằm trên <strong>Public Repo</strong> — nếu dán trực tiếp mã PAT vào code, hệ thống bảo mật của GitHub sẽ tự động khóa/hủy mã ngay lập tức để bảo vệ bạn. Khi lưu trên trình duyệt thường (không dùng tab Ẩn danh), web sẽ tự nhớ vĩnh viễn cho các lần mở sau.
      </div>
    </div>
  `;

  const syncCreds = () => {
    saveCredentials({
      repo: repoLocked ? FIXED_REPO_SETTINGS.repo : container.querySelector('#ghRepo').value.trim(),
      path: repoLocked ? FIXED_REPO_SETTINGS.path : (container.querySelector('#ghPath').value.trim() || 'config.json'),
      token: container.querySelector('#ghToken').value.trim()
    });
  };

  container.querySelector('#btnSaveAndConnect').addEventListener('click', () => {
    syncCreds();
    onLoadConfig(true);
  });

  container.querySelector('#btnReloadFromGh').addEventListener('click', () => {
    syncCreds();
    onLoadConfig(false);
  });

  container.querySelector('#btnClearToken')?.addEventListener('click', () => {
    if (!confirm('Xóa mã GitHub Token đã lưu khỏi trình duyệt này?')) return;
    onClearToken();
  });
}
