// Bộ điều phối chính của Dashboard (Quản lý Router trang con, State và GitHub Sync)

import { fetchConfigFile, pushConfigFile, dispatchWorkflow } from './core/githubApi.js';
import { normalizeConfig, createDefaultClass } from './core/stateManager.js';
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
  repo: localStorage.getItem('hw_ghRepo') || '',
  path: localStorage.getItem('hw_ghPath') || 'config.json',
  token: localStorage.getItem('hw_ghToken') || ''
};

function saveCredentials(newCreds) {
  credentials = { ...newCreds };
  localStorage.setItem('hw_ghRepo', credentials.repo);
  localStorage.setItem('hw_ghPath', credentials.path);
  localStorage.setItem('hw_ghToken', credentials.token);
  updateConnStatus();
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
    textEl.textContent = 'Chưa kết nối Repo';
  } else {
    el.classList.remove('connected');
    textEl.textContent = 'Chờ đồng bộ GitHub';
  }
}

function markDirty(state = true) {
  isDirty = state;
  const pill = document.getElementById('unsavedPill');
  if (pill) pill.classList.toggle('hidden', !isDirty);
}

function navigateTo(pageKey) {
  if (!PAGE_META[pageKey]) return;
  currentPage = pageKey;

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === pageKey);
  });

  const meta = PAGE_META[pageKey];
  document.getElementById('pageTitle').textContent = meta.title;
  document.getElementById('pageSubtitle').textContent = meta.subtitle;

  renderCurrentPage();
}

function renderCurrentPage() {
  const container = document.getElementById('pageContent');
  const meta = PAGE_META[currentPage];
  meta.render(container, {
    config,
    credentials,
    selectedClassIdx,
    setSelectedClassIdx: (idx) => { selectedClassIdx = idx; },
    saveCredentials,
    markDirty,
    rerender: renderCurrentPage,
    navigateTo,
    onLoadConfig: loadConfigFromGitHub
  });
}

async function loadConfigFromGitHub() {
  if (!credentials.repo || !credentials.token) {
    showToast('Vui lòng nhập đủ Repo và GitHub Token ở mục Kết nối GitHub!', true);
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
      renderCurrentPage();
      return;
    }

    currentFileSha = result.sha;
    config = normalizeConfig(result.data);
    updateConnStatus(true);
    markDirty(false);
    showToast('Đã tải cấu hình mới nhất từ GitHub!');
    renderCurrentPage();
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
    if (isDirty) return; // Lưu thất bại thì dừng
  }

  try {
    await dispatchWorkflow({ repo: credentials.repo, token: credentials.token });
    showToast('Đã gửi lệnh Quét ngay cho Bot! Mở tab Actions trên GitHub để xem tiến độ.');
  } catch (err) {
    showToast(err.message, true);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.page));
  });

  document.getElementById('btnSaveConfig').addEventListener('click', saveConfigToGitHub);
  document.getElementById('btnRunNow').addEventListener('click', triggerRunNow);

  updateConnStatus();

  if (credentials.repo && credentials.token) {
    navigateTo('classes');
    loadConfigFromGitHub();
  } else {
    navigateTo('connection');
  }
});
