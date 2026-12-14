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
