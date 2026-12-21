// Bộ điều phối chính của Dashboard (Firebase Auth Email/Pass + Shared Firestore Bot Config + Hash Routing)

import {
  subscribeAuthState,
  logoutCurrentUser,
  loadSharedBotConnection,
  saveSharedBotConnection
} from './core/authService.js';
import { fetchConfigFile, pushConfigFile, dispatchWorkflow } from './core/githubApi.js';
import { normalizeConfig, createDefaultClass } from './core/stateManager.js';
import { FIXED_REPO_SETTINGS, hasFixedRepo } from './core/repoSettings.js';
import { parseRouteFromHash, pushRoute, replaceRoute, listenRouteChanges } from './core/router.js';
import { showToast } from './core/toast.js';

import { renderLoginPage } from './pages/loginPage/loginView.js';
import { renderClassesPage, resetClassesViewState } from './pages/classesPage/classesView.js';
import { renderRulesPage } from './pages/rulesPage/rulesView.js';
import { renderMappingPage } from './pages/mappingPage/mappingView.js';
import { renderConnectionPage } from './pages/connectionPage/connectionView.js';

const PAGE_META = {
  classes: {
    title: 'Quản trị lớp học',
    subtitle: 'Quản lý danh sách lớp, link Google Classroom, link Sheet và lịch quét định kỳ',
    render: renderClassesPage
  },
  rules: {
    title: 'Quy tắc điền trạng thái',
    subtitle: 'Cài đặt chữ hiển thị cho Nộp đúng hạn (Đủ), Nộp muộn (Muộn) và Chưa nộp (Thiếu)',
    render: renderRulesPage
  },
  mapping: {
    title: 'Cột Sheet & Ánh xạ buổi học',
    subtitle: 'Thiết lập vị trí danh sách học viên và gán từng buổi học vào cột cụ thể trên Sheet',
    render: renderMappingPage
  },
  connection: {
    title: 'Kết nối GitHub',
    subtitle: 'Cấu hình chung Private Repo chứa Bot (đồng bộ qua Firebase Firestore cho cả 2 tài khoản)',
    render: renderConnectionPage
  }
};

let currentUser = null;
let authReady = false;
let currentPage = 'classes';
let selectedClassIdx = 0;
let config = normalizeConfig({});
let currentFileSha = null;
let isDirty = false;
let sharedMeta = { updated_at: '', updated_by: '' };

// Thông tin kết nối GitHub giữ trong bộ nhớ phiên làm việc (lấy từ Firestore sau khi đăng nhập)
let credentials = {
  repo: hasFixedRepo() ? FIXED_REPO_SETTINGS.repo : '',
  path: FIXED_REPO_SETTINGS.path || 'config.json',
  token: ''
};

function setViewMode(mode, { notConfigured = false } = {}) {
  const loadingEl = document.getElementById('authLoading');
  const loginRoot = document.getElementById('loginRoot');
  const appShell = document.getElementById('appShell');

  loadingEl.classList.toggle('hidden', mode !== 'loading');
  loginRoot.classList.toggle('hidden', mode !== 'login');
  appShell.classList.toggle('hidden', mode !== 'app');

  if (mode === 'login') {
    document.title = 'Đăng nhập — Classroom HW Bot';
    renderLoginPage(loginRoot, { notConfigured });
  }
}

function updateConnStatus(connected = null) {
  const el = document.getElementById('connStatus');
  if (!el) return;
  const textEl = el.querySelector('.status-text');
  const hasCreds = Boolean(credentials.repo && credentials.token);

  if (connected === true) {
    el.classList.add('connected');
    textEl.textContent = `Đã nối: ${credentials.repo.split('/')[1] || credentials.repo}`;
  } else if (!hasCreds) {
    el.classList.remove('connected');
    textEl.textContent = 'Cần lưu kết nối GitHub';
  } else {
    el.classList.remove('connected');
    textEl.textContent = 'Đang đồng bộ GitHub...';
  }
}

function updateLastSyncMeta() {
  const el = document.getElementById('lastSyncMeta');
  if (!el) return;
  if (!config.updated_at) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  const timeStr = new Date(config.updated_at).toLocaleString('vi-VN');
  const who = config.updated_by ? ` (${config.updated_by})` : '';
  el.textContent = `Lưu gần nhất: ${timeStr}${who}`;
  el.classList.remove('hidden');
}

function markDirty(state = true) {
  isDirty = state;
  const pill = document.getElementById('unsavedPill');
  if (pill) pill.classList.toggle('hidden', !isDirty);
}

function setConflictBanner(visible) {
  const el = document.getElementById('conflictBanner');
  if (el) el.classList.toggle('hidden', !visible);
}

function setPermissionBanner(visible, uid = '') {
  const el = document.getElementById('permissionBanner');
  const textEl = document.getElementById('permissionBannerText');
  if (!el) return;
  el.classList.toggle('hidden', !visible);
  if (visible && textEl) {
    textEl.textContent = `UID của bạn là: ${uid}. Hãy kiểm tra danh sách UID trong Firestore Security Rules (mục app_config/bot).`;
  }
}

function applyRoute({ page, param }) {
  if (!currentUser) {
    replaceRoute('login');
    return;
  }
  if (page === 'login' || !PAGE_META[page]) {
    page = 'classes';
    replaceRoute('classes');
  }

  currentPage = page;
  if (param !== null && param !== undefined) {
    selectedClassIdx = param;
  }

  document.querySelectorAll('.nav-item').forEach(link => {
    link.classList.toggle('active', link.dataset.page === page);
  });

  const meta = PAGE_META[page];
  document.getElementById('pageTitle').textContent = meta.title;
  document.getElementById('pageSubtitle').textContent = meta.subtitle;
  document.title = `${meta.title} — Classroom HW Bot`;

  renderCurrentPage();
}

function navigateTo(pageKey, param = null) {
  if (!PAGE_META[pageKey]) return;
  const targetParam = pageKey === 'mapping' ? (param !== null ? param : selectedClassIdx) : null;
  const beforeHash = window.location.hash;
  pushRoute(pageKey, targetParam);
  if (window.location.hash === beforeHash) {
    applyRoute({ page: pageKey, param: targetParam });
  }
}

function renderCurrentPage() {
  if (!currentUser) return;
  const container = document.getElementById('pageContent');
  const meta = PAGE_META[currentPage];
  meta.render(container, {
    config,
    credentials,
    currentUser,
    sharedMeta,
    selectedClassIdx,
    setSelectedClassIdx: (idx) => {
      selectedClassIdx = idx;
      if (currentPage === 'mapping') {
        replaceRoute('mapping', idx);
      }
    },
    markDirty,
    rerender: renderCurrentPage,
    navigateTo,
    onSaveSharedConnection: handleSaveSharedConnection,
    onReloadAll: bootstrapSharedState
  });
}

async function handleSaveSharedConnection({ repo, path, token }) {
  try {
    const saved = await saveSharedBotConnection({
      repo,
      path,
      pat: token,
      userEmail: currentUser?.email || ''
    });

    credentials = {
      repo: saved.repo,
      path: saved.path,
      token: saved.pat
    };
    sharedMeta = {
      updated_at: saved.updated_at,
      updated_by: saved.updated_by
    };

    setPermissionBanner(false);
    updateConnStatus();
    showToast('Đã lưu kết nối chung lên Firebase! Đang tải cấu hình lớp...');
    await loadConfigFromGitHub(true);
  } catch (err) {
    if (err?.code === 'permission-denied') {
      setPermissionBanner(true, currentUser?.uid || '');
      showToast('Không có quyền ghi lên Firestore. Kiểm tra lại UID trong Security Rules!', true);
    } else {
      showToast(err?.message || 'Lưu kết nối lên Firebase thất bại.', true);
    }
  }
}

async function loadConfigFromGitHub(redirectAfterSuccess = false) {
  if (!credentials.repo || !credentials.token) {
    updateConnStatus(false);
    showToast('Chưa có thông tin kết nối GitHub dùng chung. Hãy nhập 1 lần ở mục Kết nối GitHub.', true);
    navigateTo('connection');
    return;
  }

  try {
    const result = await fetchConfigFile(credentials);
    setConflictBanner(false);

    if (result.notFound) {
      currentFileSha = null;
      config = normalizeConfig({ classes: [createDefaultClass()] });
      updateConnStatus(true);
      updateLastSyncMeta();
      markDirty(true);
      showToast('Kết nối thành công! Chưa có file config.json, sẽ tạo mới khi bạn bấm Lưu.');
      if (redirectAfterSuccess) navigateTo('classes');
      else renderCurrentPage();
      return;
    }

    currentFileSha = result.sha;
    config = normalizeConfig(result.data);
    updateConnStatus(true);
    updateLastSyncMeta();
    markDirty(false);
    showToast('Đã đồng bộ cấu hình mới nhất từ GitHub!');
    if (redirectAfterSuccess) navigateTo('classes');
    else renderCurrentPage();
  } catch (err) {
    updateConnStatus(false);
    showToast(err.message, true);
    if (currentPage === 'connection') renderCurrentPage();
  }
}

async function saveConfigToGitHub() {
  if (!currentUser) return;
  if (!credentials.repo || !credentials.token) {
    showToast('Thiếu thông tin kết nối GitHub dùng chung!', true);
    navigateTo('connection');
    return;
  }

  config.updated_at = new Date().toISOString();
  config.updated_by = currentUser.email || '';
  config.version = 2;

  try {
    currentFileSha = await pushConfigFile({
      ...credentials,
      sha: currentFileSha,
      payload: config,
      authorEmail: currentUser.email || ''
    });
    setConflictBanner(false);
    updateConnStatus(true);
    updateLastSyncMeta();
    markDirty(false);
    showToast('Đã lưu toàn bộ cấu hình lên GitHub thành công!');
  } catch (err) {
    if (err?.code === 'SHA_CONFLICT') {
      setConflictBanner(true);
    }
    showToast(err.message, true);
  }
}

async function triggerRunNow() {
  if (!currentUser) return;
  if (!credentials.repo || !credentials.token) {
    showToast('Thiếu thông tin kết nối GitHub dùng chung!', true);
    navigateTo('connection');
    return;
  }

  if (isDirty) {
    showToast('Đang tự động lưu cấu hình trước khi quét...');
    await saveConfigToGitHub();
    if (isDirty) return;
  }

  try {
    await dispatchWorkflow({
      repo: credentials.repo,
      token: credentials.token,
      workflowFile: FIXED_REPO_SETTINGS.workflowFile,
      branch: FIXED_REPO_SETTINGS.branch
    });
    showToast('Đã gửi lệnh Quét ngay cho Bot! Mở tab Actions trên GitHub để xem tiến độ.');
  } catch (err) {
    showToast(err.message, true);
  }
}

async function bootstrapSharedState() {
  setPermissionBanner(false);
  updateConnStatus();

  try {
    const res = await loadSharedBotConnection();
    if (res.exists && res.data) {
      credentials = {
        repo: res.data.repo || (hasFixedRepo() ? FIXED_REPO_SETTINGS.repo : ''),
        path: res.data.path || FIXED_REPO_SETTINGS.path || 'config.json',
        token: res.data.pat || ''
      };
      sharedMeta = {
        updated_at: res.data.updated_at || '',
        updated_by: res.data.updated_by || ''
      };
    } else {
      credentials = {
        repo: hasFixedRepo() ? FIXED_REPO_SETTINGS.repo : '',
        path: FIXED_REPO_SETTINGS.path || 'config.json',
        token: ''
      };
      sharedMeta = { updated_at: '', updated_by: '' };
    }

    if (credentials.repo && credentials.token) {
      const route = parseRouteFromHash();
      const targetPage = route.page === 'login' ? 'classes' : route.page;
      if (route.page === 'login' || !window.location.hash) {
        replaceRoute(targetPage, route.param);
      }
      applyRoute({ page: targetPage, param: route.param });
      await loadConfigFromGitHub(false);
    } else {
      updateConnStatus(false);
      replaceRoute('connection');
      applyRoute({ page: 'connection', param: null });
      showToast('Đăng nhập thành công! Hãy lưu Repo & GitHub Token 1 lần lên Firebase để dùng chung.');
    }
  } catch (err) {
    if (err?.code === 'permission-denied') {
      setPermissionBanner(true, currentUser?.uid || '');
      replaceRoute('connection');
      applyRoute({ page: 'connection', param: null });
      showToast('Tài khoản chưa được cấp quyền trên Firestore Rules!', true);
    } else {
      showToast(err?.message || 'Không tải được dữ liệu từ Firebase Firestore.', true);
      replaceRoute('connection');
      applyRoute({ page: 'connection', param: null });
    }
  }
}

function clearSessionMemory() {
  currentUser = null;
  config = normalizeConfig({});
  currentFileSha = null;
  sharedMeta = { updated_at: '', updated_by: '' };
  credentials = {
    repo: hasFixedRepo() ? FIXED_REPO_SETTINGS.repo : '',
    path: FIXED_REPO_SETTINGS.path || 'config.json',
    token: ''
  };
  markDirty(false);
  setConflictBanner(false);
  setPermissionBanner(false);
  updateLastSyncMeta();
  updateConnStatus(false);
  resetClassesViewState();
}

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btnSaveConfig').addEventListener('click', saveConfigToGitHub);
  document.getElementById('btnRunNow').addEventListener('click', triggerRunNow);

  document.getElementById('btnLogout').addEventListener('click', async () => {
    if (isDirty && !confirm('Bạn có thay đổi chưa lưu lên GitHub. Vẫn đăng xuất?')) return;
    await logoutCurrentUser();
    showToast('Đã đăng xuất.');
  });

  document.getElementById('btnReloadLatest').addEventListener('click', () => {
    if (isDirty && !confirm('Tải bản mới nhất sẽ bỏ các thay đổi chưa lưu trên màn hình. Tiếp tục?')) return;
    loadConfigFromGitHub(false);
  });

  document.getElementById('btnDismissConflict').addEventListener('click', () => {
    setConflictBanner(false);
  });

  document.getElementById('btnCopyBlockedUid').addEventListener('click', async () => {
    const uid = currentUser?.uid || '';
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      showToast('Đã copy User UID!');
    } catch {
      showToast('Hãy vào mục Kết nối GitHub để copy mã UID.');
    }
  });

  listenRouteChanges((route) => {
    if (!authReady) return;
    if (!currentUser) {
      replaceRoute('login');
      return;
    }
    applyRoute(route);
  });

  subscribeAuthState(async (user, meta) => {
    authReady = true;

    if (meta?.notConfigured) {
      clearSessionMemory();
      replaceRoute('login');
      setViewMode('login', { notConfigured: true });
      return;
    }

    if (!user) {
      clearSessionMemory();
      replaceRoute('login');
      setViewMode('login', { notConfigured: false });
      return;
    }

    currentUser = user;
    document.getElementById('userEmail').textContent = user.email || user.uid;
    document.getElementById('userEmail').title = user.email || user.uid;
    setViewMode('app');
    await bootstrapSharedState();
  });
});
