// Trang con 4: Cài đặt kết nối GitHub Private Repo & Token (PAT)

import { escapeHtml } from '../../core/urlParser.js';

export function renderConnectionPage(container, ctx) {
  const { credentials, saveCredentials, onLoadConfig } = ctx;

  container.innerHTML = `
    <div class="card card-accent">
      <div class="card-header">
        <span class="card-title">🔌 Kết nối Private Repo chứa Bot</span>
        <button class="btn-soft btn-sm" id="btnReloadFromGh">🔄 Tải cấu hình từ GitHub</button>
      </div>

      <div class="grid-3">
        <div class="form-group">
          <label>GitHub Username / Private Repo</label>
          <input type="text" id="ghRepo" value="${escapeHtml(credentials.repo)}" placeholder="vd: mintchanno257/classroom-hw-bot" />
        </div>
        <div class="form-group">
          <label>Đường dẫn file Config</label>
          <input type="text" id="ghPath" value="${escapeHtml(credentials.path)}" placeholder="config.json" />
        </div>
        <div class="form-group">
          <label>GitHub Fine-grained Token (PAT)</label>
          <input type="password" id="ghToken" value="${escapeHtml(credentials.token)}" placeholder="github_pat_xxxxxxxxxxxx" />
        </div>
      </div>

      <div style="margin-top: 16px; display:flex; gap:10px;">
        <button class="btn-primary" id="btnSaveAndConnect">Lưu kết nối & Tải dữ liệu</button>
      </div>

      <div class="info-box">
        <strong>Bảo mật:</strong> Mã Token của bạn chỉ được lưu cục bộ trên trình duyệt hiện tại (<code>localStorage</code>) để gọi trực tiếp GitHub API, tuyệt đối không gửi qua máy chủ trung gian nào. Token chỉ cần cấp 2 quyền trên Private Repo: <strong>Contents (Read & Write)</strong> và <strong>Actions (Read & Write)</strong>.
      </div>
    </div>
  `;

  const syncCreds = () => {
    saveCredentials({
      repo: container.querySelector('#ghRepo').value.trim(),
      path: container.querySelector('#ghPath').value.trim() || 'config.json',
      token: container.querySelector('#ghToken').value.trim()
    });
  };

  container.querySelector('#btnSaveAndConnect').addEventListener('click', () => {
    syncCreds();
    onLoadConfig();
  });

  container.querySelector('#btnReloadFromGh').addEventListener('click', () => {
    syncCreds();
    onLoadConfig();
  });
}
