// =========================================================================
// CẤU HÌNH MẶC ĐỊNH CHO PRIVATE REPO CHỨA BOT
// Khi đã lưu vào Firebase Firestore (app_config/bot), Web sẽ ưu tiên dùng
// dữ liệu từ Firebase để cả 2 người cùng đồng bộ 1 Repo & 1 Bot.
// LƯU Ý BẢO MẬT: TUYỆT ĐỐI KHÔNG dán GitHub Token (PAT) vào file này!
// =========================================================================

export const FIXED_REPO_SETTINGS = {
  // Có thể điền sẵn tên Private Repo làm mặc định (vd: 'mintchanno257/classroom-hw-bot')
  repo: '',

  // Đường dẫn file cấu hình trong Private Repo
  path: 'config.json',

  // Tên file workflow GitHub Actions và nhánh chính
  workflowFile: 'check_hw.yml',
  branch: 'main'
};

export function hasFixedRepo() {
  const r = (FIXED_REPO_SETTINGS.repo || '').trim();
  return Boolean(r && !r.includes('TEN_PRIVATE_REPO_CUA_BAN'));
}
