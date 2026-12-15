// =========================================================================
// MODULE CỐ ĐỊNH PRIVATE REPO CHỨA BOT
// Bạn chỉ cần sửa đúng dòng "repo" bên dưới thành tên Private Repo của bạn.
// LƯU Ý BẢO MẬT: TUYỆT ĐỐI KHÔNG dán GitHub Token (PAT) vào file này!
// =========================================================================

export const FIXED_REPO_SETTINGS = {
  // Đổi thành đúng tên Private Repo của bạn, ví dụ: 'mintchanno257/classroom-hw-bot'
  // Để rỗng '' nếu muốn tự nhập trên giao diện web
  repo: 'mintchanno257/TEN_PRIVATE_REPO_CUA_BAN',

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
