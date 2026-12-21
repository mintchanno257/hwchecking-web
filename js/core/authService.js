// Module xử lý Firebase Authentication (Email/Mật khẩu) & đọc/ghi cấu hình Bot chung trên Cloud Firestore

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { FIREBASE_CONFIG, FIRESTORE_BOT_DOC, isFirebaseConfigured } from "./firebaseConfig.js";

let app = null;
let auth = null;
let db = null;

function ensureInitialized() {
  if (!isFirebaseConfigured()) {
    return false;
  }
  if (!app) {
    app = initializeApp(FIREBASE_CONFIG);
    auth = getAuth(app);
    db = getFirestore(app);
  }
  return true;
}

export function subscribeAuthState(callback) {
  if (!ensureInitialized()) {
    callback(null, { notConfigured: true });
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    callback(user, { notConfigured: false });
  });
}

export async function loginWithEmail(email, password) {
  if (!ensureInitialized()) {
    throw new Error("Chưa cấu hình firebaseConfig.js.");
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function logoutCurrentUser() {
  if (!ensureInitialized()) return;
  await signOut(auth);
}

export async function requestPasswordReset(email) {
  if (!ensureInitialized()) {
    throw new Error("Chưa cấu hình firebaseConfig.js.");
  }
  await sendPasswordResetEmail(auth, email.trim());
}

export function mapAuthErrorToMessage(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email hoặc mật khẩu chưa đúng.";
    case "auth/invalid-email":
      return "Định dạng email không hợp lệ.";
    case "auth/missing-password":
      return "Vui lòng nhập mật khẩu.";
    case "auth/user-disabled":
      return "Tài khoản này đã bị vô hiệu hóa.";
    case "auth/too-many-requests":
      return "Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.";
    case "auth/network-request-failed":
      return "Lỗi kết nối mạng. Vui lòng kiểm tra Internet rồi thử lại.";
    default:
      return err?.message || "Đăng nhập thất bại. Vui lòng thử lại.";
  }
}

export async function loadSharedBotConnection() {
  if (!ensureInitialized()) {
    return { notConfigured: true, data: null };
  }
  const docRef = doc(db, FIRESTORE_BOT_DOC.collection, FIRESTORE_BOT_DOC.docId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) {
    return { exists: false, data: null };
  }
  const raw = snap.data() || {};
  return {
    exists: true,
    data: {
      repo: String(raw.repo || "").trim(),
      path: String(raw.path || "config.json").trim() || "config.json",
      pat: String(raw.pat || "").trim(),
      updated_at: raw.updated_at || "",
      updated_by: raw.updated_by || ""
    }
  };
}

export async function saveSharedBotConnection({ repo, path, pat, userEmail }) {
  if (!ensureInitialized()) {
    throw new Error("Chưa cấu hình firebaseConfig.js.");
  }
  const docRef = doc(db, FIRESTORE_BOT_DOC.collection, FIRESTORE_BOT_DOC.docId);
  const payload = {
    repo: String(repo || "").trim(),
    path: String(path || "config.json").trim() || "config.json",
    pat: String(pat || "").trim(),
    updated_at: new Date().toISOString(),
    updated_by: userEmail || ""
  };
  await setDoc(docRef, payload, { merge: true });
  return payload;
}
