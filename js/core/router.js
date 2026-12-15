// Module điều hướng Hash Routing (#/classes, #/rules, #/mapping/0, #/connection)
// Giúp mỗi trang con có 1 đường link riêng và dùng được nút Back/Forward của trình duyệt.

const VALID_PAGES = ['classes', 'rules', 'mapping', 'connection'];

export function parseRouteFromHash() {
  const rawHash = (window.location.hash || '').replace(/^#\/?/, '');
  const parts = rawHash.split('/').filter(Boolean);

  const page = VALID_PAGES.includes(parts[0]) ? parts[0] : 'classes';
  const param = parts[1] !== undefined && /^\d+$/.test(parts[1]) ? Number(parts[1]) : null;

  return { page, param };
}

export function buildHash(page, param = null) {
  if (param !== null && param !== undefined && page === 'mapping') {
    return `#/${page}/${param}`;
  }
  return `#/${page}`;
}

export function pushRoute(page, param = null) {
  const targetHash = buildHash(page, param);
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
}

export function replaceRoute(page, param = null) {
  const targetHash = buildHash(page, param);
  if (window.location.hash !== targetHash) {
    history.replaceState(null, '', targetHash);
  }
}

export function listenRouteChanges(callback) {
  window.addEventListener('hashchange', () => {
    callback(parseRouteFromHash());
  });
}
