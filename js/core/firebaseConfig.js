export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAWh-oO5f08uAJCSAM5kI7b-U634EVlssk",
  authDomain: "classroom-hw-bot-e86a5.firebaseapp.com",
  projectId: "classroom-hw-bot-e86a5",
  storageBucket: "classroom-hw-bot-e86a5.firebasestorage.app",
  messagingSenderId: "141412865729",
  appId: "1:141412865729:web:aa17c393e05cfd94a8a640",
  measurementId: "G-RE5JHGLGQE"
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
