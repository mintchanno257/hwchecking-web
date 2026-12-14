// Module giao tiếp với GitHub REST API (Đọc/Ghi config.json & Kích hoạt Actions)

function utf8ToBase64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

function base64ToUtf8(str) {
  return decodeURIComponent(escape(atob(str)));
}

export async function fetchConfigFile({ repo, path, token }) {
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json'
    }
  });

  if (res.status === 404) {
    return { notFound: true, sha: null, data: null };
  }

  if (!res.ok) {
    throw new Error('Không thể kết nối GitHub API. Kiểm tra lại tên Repo hoặc Token.');
  }

  const json = await res.json();
  const decoded = JSON.parse(base64ToUtf8(json.content));
  return { notFound: false, sha: json.sha, data: decoded };
}

export async function pushConfigFile({ repo, path, token, sha, payload }) {
  const body = {
    message: 'Update classroom checker schedule & sheet mapping via Web UI',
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

  if (!res.ok) {
    throw new Error('Lưu thất bại. Kiểm tra lại quyền Contents (Read & Write) của Token!');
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
    throw new Error('Không kích hoạt được workflow (kiểm tra tên file .yml, nhánh main hoặc quyền Actions).');
  }
}
