// =========================================================================
// CẤU HÌNH PHÂN QUYỀN & GÁN CHỦ SỞ HỮU LỚP (HƯỚNG 1: CHUNG 1 BOT, TÁCH LỚP THEO UID)
// - Mọi lớp cũ trong config.json chưa có trường owner_uid (gồm IB0772...)
//   sẽ tự động được gán về LEGACY_OWNER_UID.
// - Chỉ UID nằm trong ADMIN_UIDS mới chỉnh được Quy tắc mặc định toàn hệ thống
//   và thông tin kết nối GitHub / PAT dùng chung trên Firestore.
// =========================================================================

export const LEGACY_OWNER_UID = 'UWSF8jA3r0fPZWElXBnlWadvkdg1';

export const ADMIN_UIDS = [
  'UWSF8jA3r0fPZWElXBnlWadvkdg1'
];

export function isAdminUid(uid) {
  return Boolean(uid && ADMIN_UIDS.includes(uid));
}
