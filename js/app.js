// File điều phối chính kết nối các module giao diện và GitHub API
import { extractClassroomId, extractSheetId } from './modules/urlParser.js';
import { fetchConfigFile, pushConfigFile, dispatchWorkflow } from './modules/githubApi.js';
import { showToast, renderClassCards } from './modules/uiRenderer.js';

let classesData = [];
let currentFileSha = null;

function createDefaultClass() {
  return {
    class_name: '',
    classroom_url: '',
    classroom_id: '',
    schedule: { days: ['Wednesday', 'Sunday'], hour: 21 },
    sheet_config: {
      sheet_url: '',
      spreadsheet_id: '',
      tab_name: 'Sheet1',
      header_row: 1,
      student_identifier_col: 'B',
      match_by: 'email',
      start_assignment_col: 'D',
      status_labels: {
        TURNED_IN: 'Đã nộp',
        RETURNED: 'Đã chấm',
        MISSING: 'Chưa nộp'
      }
    }
  };
}

function getCredentials() {
  const repo = document.getElementById('ghRepo').value.trim();
  const path = document.getElementById('ghPath').value.trim();
  const token = document.getElementById('ghToken').value.trim();
  localStorage.setItem('hw_ghRepo', repo);
  localStorage.setItem('hw_ghPath', path);
  localStorage.setItem('hw_ghToken', token);
  return { repo, path, token };
}

function refreshUI() {
  renderClassCards(classesData, {
    onFieldUpdate: handleFieldUpdate,
    onToggleDay: handleToggleDay,
    onRemoveClass: handleRemoveClass
  });
}

function handleFieldUpdate(index, path, value) {
  const keys = path.split('.');
  let obj = classesData[index];
  for (let i = 0; i < keys.length - 1; i++) {
    obj = obj[keys[i]];
  }
  obj[keys[keys.length - 1]] = value;

  if (path === 'classroom_url') {
    classesData[index].classroom_id = extractClassroomId(value);
    const idDisplay = document.getElementById(`cid-${index}`);
    if (idDisplay) idDisplay.textContent = `ID lớp: ${classesData[index].classroom_id || 'Chưa nhận diện'}`;
  }
  if (path === 'sheet_config.sheet_url') {
    classesData[index].sheet_config.spreadsheet_id = extractSheetId(value);
    const sidDisplay = document.getElementById(`sid-${index}`);
    if (sidDisplay) sidDisplay.textContent = `ID Sheet: ${classesData[index].sheet_config.spreadsheet_id || 'Chưa nhận diện'}`;
  }
}

function handleToggleDay(classIndex, dayKey) {
  const days = classesData[classIndex].schedule.days;
  const pos = days.indexOf(dayKey);
  if (pos > -1) days.splice(pos, 1);
  else days.push(dayKey);
  refreshUI();
}

function handleRemoveClass(index) {
  classesData.splice(index, 1);
  refreshUI();
}

function addClassCard() {
  classesData.push(createDefaultClass());
  refreshUI();
}

async function loadConfig() {
  const { repo, path, token } = getCredentials();
  if (!repo || !token) return showToast('Vui lòng nhập đủ Repo và GitHub Token!', true);

  try {
    const result = await fetchConfigFile({ repo, path, token });
    if (result.notFound) {
      currentFileSha = null;
      showToast('Chưa có file config.json trên repo, sẽ tạo mới khi lưu.');
      if (classesData.length === 0) addClassCard();
      return;
    }

    currentFileSha = result.sha;
    classesData = result.data.classes || [];
    if (classesData.length === 0) addClassCard();
    else refreshUI();
    showToast('Đã tải cấu hình mới nhất từ GitHub!');
  } catch (err) {
    showToast(err.message, true);
  }
}

async function saveConfig() {
  const { repo, path, token } = getCredentials();
  if (!repo || !token) return showToast('Thiếu thông tin Repo hoặc GitHub Token!', true);

  const payload = {
    updated_at: new Date().toISOString(),
    timezone: 'Asia/Ho_Chi_Minh',
    classes: classesData
  };

  try {
    currentFileSha = await pushConfigFile({
      repo,
      path,
      token,
      sha: currentFileSha,
      payload
    });
    showToast('Đã lưu cấu hình lên GitHub thành công!');
  } catch (err) {
    showToast(err.message, true);
  }
}

async function runNow() {
  const { repo, token } = getCredentials();
  if (!repo || !token) return showToast('Thiếu thông tin Repo hoặc GitHub Token!', true);

  try {
    await dispatchWorkflow({ repo, token });
    showToast('Đã gửi lệnh quét ngay lập tức cho Bot!');
  } catch (err) {
    showToast(err.message, true);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('ghRepo').value = localStorage.getItem('hw_ghRepo') || '';
  document.getElementById('ghPath').value = localStorage.getItem('hw_ghPath') || 'config.json';
  document.getElementById('ghToken').value = localStorage.getItem('hw_ghToken') || '';

  document.getElementById('btnLoadConfig').addEventListener('click', loadConfig);
  document.getElementById('btnSaveConfig').addEventListener('click', saveConfig);
  document.getElementById('btnRunNow').addEventListener('click', runNow);
  document.getElementById('btnAddClass').addEventListener('click', addClassCard);

  if (document.getElementById('ghRepo').value && document.getElementById('ghToken').value) {
    loadConfig();
  } else {
    addClassCard();
  }
});
