// Module hiển thị thông báo nổi (Toast)

let timerId = null;

export function showToast(msg, isError = false) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.style.background = isError ? '#9F1239' : '#162A35';
  toast.style.borderLeftColor = isError ? '#FB7185' : '#39A1C8';
  toast.classList.add('show');
  clearTimeout(timerId);
  timerId = setTimeout(() => toast.classList.remove('show'), 3600);
}
