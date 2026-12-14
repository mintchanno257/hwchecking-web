// Module bóc tách ID từ đường dẫn Google Classroom và Google Sheets

export function extractClassroomId(input) {
  if (!input) return '';
  const match = input.match(/classroom\.google\.com\/(?:u\/\d+\/)?c\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : input.trim();
}

export function extractSheetId(input) {
  if (!input) return '';
  const match = input.match(/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : input.trim();
}

export function colLetterToIndex(col) {
  const clean = String(col || 'A').trim().toUpperCase();
  let idx = 0;
  for (const ch of clean) {
    if (ch >= 'A' && ch <= 'Z') {
      idx = idx * 26 + (ch.charCodeAt(0) - 64);
    }
  }
  return Math.max(0, idx - 1);
}

export function indexToColLetter(idx) {
  let result = '';
  let n = idx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    n = Math.floor((n - 1) / 26);
    result = String.fromCharCode(65 + rem) + result;
  }
  return result || 'A';
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
