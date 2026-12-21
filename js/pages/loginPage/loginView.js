// Trang đăng nhập (#/login) bằng Firebase Authentication (Email / Mật khẩu)

import {
  loginWithEmail,
  requestPasswordReset,
  mapAuthErrorToMessage
} from '../../core/authService.js';

export function renderLoginPage(container, { notConfigured = false } = {}) {
  container.innerHTML = `
    <div class="login-card">
      <div class="login-brand">
        <div class="logo-dot"></div>
        <div>
          <h1>HW Bot</h1>
          <span>Classroom → Sheets</span>
        </div>
      </div>

      <p class="login-subtitle">
        Đăng nhập để quản lý lớp học, quy tắc chấm BTVN và lịch quét tự động.
      </p>

      ${notConfigured ? `
        <div class="warn-box" style="margin-top:0; margin-bottom:16px;">
          <strong>Chưa điền cấu hình Firebase:</strong> Mở file <code>js/core/firebaseConfig.js</code> trên Public Repo và dán thông tin <code>FIREBASE_CONFIG</code> từ Firebase Console, sau đó tải lại trang.
        </div>
      ` : ''}

      <form class="login-form" id="loginForm">
        <div class="form-group">
          <label for="loginEmail">Email</label>
          <input type="email" id="loginEmail" autocomplete="username"
            placeholder="vd: ban@gmail.com" required ${notConfigured ? 'disabled' : ''} />
        </div>

        <div class="form-group">
          <label for="loginPassword">Mật khẩu</label>
          <div class="password-wrap">
            <input type="password" id="loginPassword" autocomplete="current-password"
              placeholder="Nhập mật khẩu" required ${notConfigured ? 'disabled' : ''} />
            <button type="button" class="btn-eye" id="btnTogglePwd" title="Hiện/ẩn mật khẩu">Hiện</button>
          </div>
        </div>

        <div class="login-links">
          <button type="button" class="link-btn" id="btnForgotPwd" ${notConfigured ? 'disabled' : ''}>
            Quên mật khẩu?
          </button>
        </div>

        <div class="login-error hidden" id="loginError"></div>
        <div class="login-success hidden" id="loginSuccess"></div>

        <button type="submit" class="btn-primary btn-login-submit" id="btnLoginSubmit" ${notConfigured ? 'disabled' : ''}>
          Đăng nhập
        </button>
      </form>

      <div class="login-footnote">
        Hệ thống dùng chung cho các tài khoản đã được cấp quyền trên Firebase.
      </div>
    </div>
  `;

  if (notConfigured) return;

  const form = container.querySelector('#loginForm');
  const emailInput = container.querySelector('#loginEmail');
  const pwdInput = container.querySelector('#loginPassword');
  const btnTogglePwd = container.querySelector('#btnTogglePwd');
  const btnForgotPwd = container.querySelector('#btnForgotPwd');
  const btnSubmit = container.querySelector('#btnLoginSubmit');
  const errBox = container.querySelector('#loginError');
  const okBox = container.querySelector('#loginSuccess');

  const showError = (msg) => {
    okBox.classList.add('hidden');
    errBox.textContent = msg;
    errBox.classList.remove('hidden');
  };

  const showSuccess = (msg) => {
    errBox.classList.add('hidden');
    okBox.textContent = msg;
    okBox.classList.remove('hidden');
  };

  btnTogglePwd.addEventListener('click', () => {
    const isPwd = pwdInput.type === 'password';
    pwdInput.type = isPwd ? 'text' : 'password';
    btnTogglePwd.textContent = isPwd ? 'Ẩn' : 'Hiện';
  });

  btnForgotPwd.addEventListener('click', async () => {
    const email = emailInput.value.trim();
    if (!email) {
      showError('Hãy nhập email vào ô trên trước khi bấm Quên mật khẩu.');
      emailInput.focus();
      return;
    }
    btnForgotPwd.disabled = true;
    try {
      await requestPasswordReset(email);
      showSuccess('Đã gửi email đặt lại mật khẩu. Hãy kiểm tra hộp thư (kể cả mục Spam).');
    } catch (err) {
      showError(mapAuthErrorToMessage(err));
    } finally {
      btnForgotPwd.disabled = false;
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');
    okBox.classList.add('hidden');

    const email = emailInput.value.trim();
    const password = pwdInput.value;
    if (!email || !password) {
      showError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }

    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Đang đăng nhập...';

    try {
      await loginWithEmail(email, password);
      // onAuthStateChanged trong app.js sẽ tự chuyển sang trang quản trị
    } catch (err) {
      showError(mapAuthErrorToMessage(err));
      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Đăng nhập';
    }
  });
}
