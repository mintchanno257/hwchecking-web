// Bộ điều phối chính của Dashboard (Hỗ trợ Hash Routing + Tự động kết nối Private Repo cố định)

import { fetchConfigFile, pushConfigFile, dispatchWorkflow } from './core/githubApi.js';
import { normalizeConfig, createDefaultClass } from './core/stateManager.js';
import { FIXED_REPO_SETTINGS, hasFixedRepo } from './core/repoSettings.js';
import { parseRouteFromHash, pushRoute, replaceRoute, listenRouteChanges } from './core/router.js';
import { showToast } from './core/toast.js';

import { renderClassesPage } from './pages/classesPage/classesView.js';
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
    subtitle: 'Thiết lập liên kết tới Private Repo chứa Bot để lưu cấu hình và kích hoạt quét',
    render: renderConnectionPage
  }
};

let currentPage = 'classes';
let selectedClassIdx = 0;
let config = normalizeConfig({});
let currentFileSha = null;
let isDirty = false;

let credentials = {
  repo: hasFixedRepo() ? FIXED_REPO_SETTINGS.repo : (localStorage.getItem('hw_ghRepo') || ''),
  path: hasFixedRepo() ? FIXED_REPO_SETTINGS.path : (localStorage.getItem('hw_ghPath') || 'config.json'),
  token: localStorage.getItem('hw_ghToken') || ''
};

function saveCredentials(newCreds) {
  credentials = {
    repo: hasFixedRepo() ? FIXED_REPO_SETTINGS.repo : newCreds.repo,
    path: hasFixedRepo() ? FIXED_REPO_SETTINGS.path : (newCreds.path || 'config.json'),
    token: newCreds.token
  };
  localStorage.setItem('hw_ghRepo', credentials.repo);
  localStorage.setItem('hw_ghPath', credentials.path);
  localStorage.setItem('hw_ghToken', credentials.token);
  updateConnStatus();
}

function clearToken() {
  credentials.token = '';
  localStorage.removeItem('hw_ghToken');
  updateConnStatus(false);
  showToast('Đã xóa Token khỏi trình duyệt này.');
  renderCurrentPage();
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
    textEl.textContent = hasFixedRepo() ? 'Cần nhập PAT 1 lần' : 'Chưa kết nối Repo';
  } else {
    el.classList.remove('connected');
    textEl.textContent = 'Đang đồng bộ GitHub...';
  }
}

function markDirty(state = true) {
  isDirty = state;
  const pill = document.getElementById('unsavedPill');
  if (pill) pill.classList.toggle('hidden', !isDirty);
}

function applyRoute({ page, param }) {
  if (!PAGE_META[page]) page = 'classes';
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
  // Nếu hash không đổi (bấm vào đúng trang hiện tại), render lại trực tiếp
  if (window.location.hash === beforeHash) {
    applyRoute({ page: pageKey, param: targetParam });
  }
}

function renderCurrentPage() {
  const container = document.getElementById('pageContent');
  const meta = PAGE_META[currentPage];
  meta.render(container, {
    config,
    credentials,
    selectedClassIdx,
    setSelectedClassIdx: (idx) => {
      selectedClassIdx = idx;
      if (currentPage === 'mapping') {
        replaceRoute('mapping', idx);
      }
    },
    saveCredentials,
    markDirty,
    rerender: renderCurrentPage,
    navigateTo,
    onLoadConfig: loadConfigFromGitHub,
    onClearToken: clearToken
  });
}

async function loadConfigFromGitHub(redirectAfterSuccess = false) {
  if (!credentials.repo || !credentials.token) {
    showToast('Vui lòng dán mã GitHub Token (PAT) 1 lần để tự động kết nối!', true);
    navigateTo('connection');
    return;
  }

  try {
    const result = await fetchConfigFile(credentials);
    if (result.notFound) {
      currentFileSha = null;
      config = normalizeConfig({ classes: [createDefaultClass()] });
      updateConnStatus(true);
      markDirty(true);
      showToast('Kết nối thành công! Chưa có file config.json, sẽ tạo mới khi bạn bấm Lưu.');
      if (redirectAfterSuccess) navigateTo('classes');
      else renderCurrentPage();
      return;
    }

    currentFileSha = result.sha;
    config = normalizeConfig(result.data);
    updateConnStatus(true);
    markDirty(false);
    showToast('Đã tự động tải cấu hình từ GitHub!');
    if (redirectAfterSuccess) navigateTo('classes');
    else renderCurrentPage();
  } catch (err) {
    updateConnStatus(false);
    showToast(err.message, true);
  }
}

async function saveConfigToGitHub() {
  if (!credentials.repo || !credentials.token) {
    showToast('Thiếu thông tin kết nối GitHub!', true);
    navigateTo('connection');
    return;
  }

  config.updated_at = new Date().toISOString();
  config.version = 2;

  try {
    currentFileSha = await pushConfigFile({
      ...credentials,
      sha: currentFileSha,
      payload: config
    });
    updateConnStatus(true);
    markDirty(false);
    showToast('Đã lưu toàn bộ cấu hình lên GitHub thành công!');
  } catch (err) {
    showToast(err.message, true);
  }
}

async function triggerRunNow() {
  if (!credentials.repo || !credentials.token) {
    showToast('Thiếu thông tin kết nối GitHub!', true);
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

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btnSaveConfig').addEventListener('click', saveConfigToGitHub);
  document.getElementById('btnRunNow').addEventListener('click', triggerRunNow);

  listenRouteChanges((route) => {
    applyRoute(route);
  });

  updateConnStatus();

  if (credentials.repo && credentials.token) {
    if (!window.location.hash) {
      replaceRoute('classes');
    }
    applyRoute(parseRouteFromHash());
    loadConfigFromGitHub(false);
  } else {
    replaceRoute('connection');
    applyRoute({ page: 'connection', param: null });
  }
});
