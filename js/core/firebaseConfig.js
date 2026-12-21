// =========================================================================
// CẤU HÌNH KẾT NỐI FIREBASE (Authentication + Cloud Firestore)
// Dán đúng đối tượng firebaseConfig lấy từ:
//   Firebase Console -> Project settings -> Your apps (Web)
//
// LƯU Ý BẢO MẬT:
// - apiKey của Firebase được thiết kế để công khai trên trình duyệt.
// - Bảo mật thật nằm ở Firestore Security Rules (khóa đúng 2 User UID)
//   và việc tắt tự đăng ký tài khoản mới trong Authentication.
// - TUYỆT ĐỐI KHÔNG dán GitHub PAT (github_pat_...) vào file này!
// =========================================================================

export const FIREBASE_CONFIG = {
  apiKey: "DAN_API_KEY_CUA_BAN",
  authDomain: "DAN_PROJECT_ID.firebaseapp.com",
  projectId: "DAN_PROJECT_ID",
  storageBucket: "DAN_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "DAN_MESSAGING_SENDER_ID",
  appId: "DAN_APP_ID"
};

// Đường dẫn document lưu thông tin kết nối Bot dùng chung cho 2 người
export const FIRESTORE_BOT_DOC = {
  collection: "app_config",
  docId: "bot"
};

export function isFirebaseConfigured() {
  const apiKey = (FIREBASE_CONFIG.apiKey || "").trim();
  const projectId = (FIREBASE_CONFIG.projectId || "").trim();
  return Boolean(
    apiKey &&
    projectId &&
    !apiKey.includes("DAN_API_KEY") &&
    !projectId.includes("DAN_PROJECT_ID")
  );
}
