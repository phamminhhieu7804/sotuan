/**
 * Wraps multi-line Vietnamese text to fit within a fixed pixel width
 * across a maximum number of ruled lines.
 */
export function wrapTextLines(
  text: string,
  maxWidth: number,
  maxLines: number,
  measureWidth: (str: string) => number,
): string[] {
  if (!text.trim()) return [];

  const withPeriodBreaks = text.replace(/([^\d.])\.(?![.\d\r\n]|$)[ \t]*/g, '$1.\n');
  const paragraphs = withPeriodBreaks.split(/\r?\n/);
  const result: string[] = [];

  for (const paragraph of paragraphs) {
    if (result.length >= maxLines) break;
    if (!paragraph.trim()) {
      result.push('');
      continue;
    }

    const words = paragraph.trim().split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (measureWidth(candidate) <= maxWidth || !currentLine) {
        currentLine = candidate;
      } else {
        result.push(currentLine);
        currentLine = word;
        if (result.length >= maxLines) break;
      }
    }

    if (currentLine && result.length < maxLines) {
      result.push(currentLine);
    }
  }

  return result.slice(0, maxLines);
}

/**
 * Formats a Vietnamese full name in Title Case (first letter of each word capitalized).
 */
export function toVietnameseTitleCase(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLocaleLowerCase('vi-VN');
      return lower.charAt(0).toLocaleUpperCase('vi-VN') + lower.slice(1);
    })
    .join(' ');
}

/**
 * Converts a student name into a safe, clean filename slug.
 */
export function buildDownloadFilename(studentName: string): string {
  const cleaned = studentName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return cleaned ? `nhan-xet-${cleaned}.png` : 'nhan-xet-cuoi-tuan.png';
}
