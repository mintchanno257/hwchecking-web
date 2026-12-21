// Module giao tiếp với GitHub REST API (Đọc/Ghi config.json, chống ghi đè SHA & Kích hoạt Actions)

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export async function fetchConfigFile({ repo, path, token }) {
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}?_=${Date.now()}`, {
    cache: 'no-store',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json'
    }
  });

  if (res.status === 404) {
    return { notFound: true, sha: null, data: null };
  }

  if (!res.ok) {
    throw new Error('Không thể kết nối GitHub API. Kiểm tra lại tên Repo hoặc GitHub Token (PAT).');
  }

  const json = await res.json();
  const decoded = JSON.parse(base64ToUtf8(json.content));
  return { notFound: false, sha: json.sha, data: decoded };
}

export async function pushConfigFile({ repo, path, token, sha, payload, authorEmail = '' }) {
  const commitMsg = authorEmail
    ? `Update classroom HW bot config via Web Dashboard (${authorEmail})`
    : 'Update classroom HW bot config via Web Dashboard';

  const body = {
    message: commitMsg,
    content: utf8ToBase64(JSON.stringify(payload, null, 2))
  };
  if (sha) body.sha = sha;

  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (res.status === 409 || res.status === 422) {
    const err = new Error('Người kia vừa lưu bản mới hơn trên GitHub. Hãy tải lại bản mới nhất để tránh ghi đè!');
    err.code = 'SHA_CONFLICT';
    throw err;
  }

  if (!res.ok) {
    throw new Error('Lưu thất bại. Kiểm tra lại quyền Contents (Read and write) của Token!');
  }

  const resData = await res.json();
  return resData.content.sha;
}

export async function dispatchWorkflow({ repo, token, workflowFile = 'check_hw.yml', branch = 'main' }) {
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${workflowFile}/dispatches`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ ref: branch })
  });

  if (!res.ok) {
    throw new Error('Không kích hoạt được workflow (kiểm tra file check_hw.yml, nhánh main hoặc quyền Actions).');
  }
}
