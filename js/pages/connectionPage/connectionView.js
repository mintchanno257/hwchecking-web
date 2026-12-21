// Trang con 4: Cấu hình kết nối GitHub dùng chung lưu trên Firebase Firestore (app_config/bot)

import { escapeHtml } from '../../core/urlParser.js';
import { FIXED_REPO_SETTINGS } from '../../core/repoSettings.js';
import { FIRESTORE_BOT_DOC } from '../../core/firebaseConfig.js';
import { showToast } from '../../core/toast.js';

export function renderConnectionPage(container, ctx) {
  const {
    credentials,
    currentUser,
    sharedMeta,
    onSaveSharedConnection,
    onReloadAll
  } = ctx;

  const updatedInfo = sharedMeta?.updated_at
    ? `Lần cập nhật gần nhất: ${new Date(sharedMeta.updated_at).toLocaleString('vi-VN')}${sharedMeta.updated_by ? ` bởi ${escapeHtml(sharedMeta.updated_by)}` : ''}`
    : 'Chưa lưu bản ghi nào lên Firestore.';

  container.innerHTML = `
    <div class="card card-accent">
      <div class="card-header">
        <span class="card-title">🔌 Kết nối Private Repo dùng chung (Lưu trên Firebase)</span>
        <button class="btn-soft btn-sm" id="btnReloadAll">🔄 Tải lại từ Firebase & GitHub</button>
      </div>

      <div class="info-box" style="margin-top:0; margin-bottom:16px;">
        <strong>Đồng bộ cho cả 2 người:</strong> Khi bạn lưu tại đây, tên Repo, đường dẫn config và mã GitHub Token (PAT) sẽ được lưu vào Firestore (<code>${escapeHtml(FIRESTORE_BOT_DOC.collection)}/${escapeHtml(FIRESTORE_BOT_DOC.docId)}</code>) đằng sau Security Rules. Người thứ 2 chỉ cần đăng nhập bằng Email/Mật khẩu là dùng ngay cùng 1 Bot.
      </div>

      <div class="grid-3">
        <div class="form-group">
          <label>GitHub Username / Private Repo</label>
          <input type="text" id="ghRepo" value="${escapeHtml(credentials.repo)}"
            placeholder="vd: mintchanno257/classroom-hw-bot" />
        </div>
        <div class="form-group">
          <label>Đường dẫn file Config</label>
          <input type="text" id="ghPath" value="${escapeHtml(credentials.path || 'config.json')}"
            placeholder="config.json" />
        </div>
        <div class="form-group">
          <label>GitHub Fine-grained Token (PAT)</label>
          <div class="password-wrap">
            <input type="password" id="ghToken" value="${escapeHtml(credentials.token)}"
              placeholder="github_pat_xxxxxxxxxxxx" />
            <button type="button" class="btn-eye" id="btnTogglePat">Hiện</button>
          </div>
        </div>
      </div>

      <p class="hint" style="margin-top: 10px;">
        Workflow: <code>${escapeHtml(FIXED_REPO_SETTINGS.workflowFile)}</code> • Nhánh: <code>${escapeHtml(FIXED_REPO_SETTINGS.branch)}</code> • ${updatedInfo}
      </p>

      <div style="margin-top: 16px; display:flex; gap:10px; flex-wrap:wrap;">
        <button class="btn-primary" id="btnSaveSharedConn">💾 Lưu kết nối chung lên Firebase & Tải lớp</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title">👤 Thông tin tài khoản đang đăng nhập</span>
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label>Email</label>
          <input type="text" value="${escapeHtml(currentUser?.email || '')}" readonly />
        </div>
        <div class="form-group">
          <label>User UID (dùng để điền vào Firestore Security Rules)</label>
          <div class="uid-row">
            <span class="uid-pill" id="myUidText">${escapeHtml(currentUser?.uid || '—')}</span>
            <button type="button" class="btn-soft btn-sm" id="btnCopyMyUid">Copy UID</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const tokenInput = container.querySelector('#ghToken');
  const toggleBtn = container.querySelector('#btnTogglePat');
  toggleBtn.addEventListener('click', () => {
    const isPwd = tokenInput.type === 'password';
    tokenInput.type = isPwd ? 'text' : 'password';
    toggleBtn.textContent = isPwd ? 'Ẩn' : 'Hiện';
  });

  container.querySelector('#btnCopyMyUid').addEventListener('click', async () => {
    const uid = currentUser?.uid || '';
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      showToast('Đã copy User UID!');
    } catch {
      showToast('Không copy tự động được — hãy bôi đen mã UID bên cạnh.');
    }
  });

  container.querySelector('#btnSaveSharedConn').addEventListener('click', async () => {
    const repo = container.querySelector('#ghRepo').value.trim();
    const path = container.querySelector('#ghPath').value.trim() || 'config.json';
    const token = tokenInput.value.trim();

    if (!repo || !token) {
      showToast('Vui lòng nhập đầy đủ tên Private Repo và GitHub Token (PAT)!', true);
      return;
    }

    const btn = container.querySelector('#btnSaveSharedConn');
    btn.disabled = true;
    btn.textContent = 'Đang lưu lên Firebase...';
    try {
      await onSaveSharedConnection({ repo, path, token });
    } finally {
      btn.disabled = false;
      btn.textContent = '💾 Lưu kết nối chung lên Firebase & Tải lớp';
    }
  });

  container.querySelector('#btnReloadAll').addEventListener('click', () => {
    onReloadAll();
  });
}
