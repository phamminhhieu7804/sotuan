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

  const withPeriodBreaks = text.replace(/\.(?![.\d\r\n]|$)[ \t]*/g, '.\n');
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

export interface CommentLineLayout {
  text: string;
  y: number;
  dividerY?: number;
}

export interface DynamicCommentLayout {
  fontSize: number;
  lines: CommentLineLayout[];
}

function wrapSingleParagraph(
  paragraph: string,
  maxWidth: number,
  measureWidth: (str: string) => number,
): string[] {
  const words = paragraph.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureWidth(candidate) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Dynamically sizes and wraps comment sentences so each sentence/paragraph
 * gets its own horizontal divider line underneath without overflowing maxHeight.
 */
export function layoutDynamicCommentBlocks(
  text: string,
  maxWidth: number,
  maxHeight: number,
  measureWidthForFontSize: (fontSize: number, str: string) => number,
  maxBlocks = 10,
): DynamicCommentLayout {
  if (!text.trim()) return { fontSize: 23, lines: [] };

  const withPeriodBreaks = text.replace(/\.(?![.\d\r\n]|$)[ \t]*/g, '.\n');
  const paragraphs = withPeriodBreaks
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, maxBlocks);

  const candidateSizes = [23, 21, 19, 17, 15];
  let fallback: DynamicCommentLayout = { fontSize: 15, lines: [] };

  for (const fontSize of candidateSizes) {
    const lineStep = Math.round(fontSize * 1.42);
    const dividerOffset = Math.round(fontSize * 0.45);
    const paragraphGap = Math.round(fontSize * 0.55);
    const lines: CommentLineLayout[] = [];
    let currentY = fontSize;

    for (const para of paragraphs) {
      const wrapped = wrapSingleParagraph(para, maxWidth, (s) =>
        measureWidthForFontSize(fontSize, s),
      );
      wrapped.forEach((lineText, idx) => {
        const isLast = idx === wrapped.length - 1;
        lines.push({
          text: lineText,
          y: currentY,
          ...(isLast ? { dividerY: currentY + dividerOffset } : {}),
        });
        currentY += isLast ? lineStep + paragraphGap : lineStep;
      });
    }

    const lastDivider = lines[lines.length - 1]?.dividerY ?? currentY;
    fallback = { fontSize, lines };
    if (lastDivider <= maxHeight) {
      return fallback;
    }
  }

  return fallback;
}

/**
 * Computes dynamic card height so bottom white padding always matches the top
 * padding (~54px), dynamically adjusting up to 10 lines.
 */
export function computeDynamicCardHeight(
  lines: CommentLineLayout[],
  topY: number,
  fullHeight: number,
  minHeight: number,
): number {
  if (lines.length === 0) return minHeight;

  const last = lines[lines.length - 1];
  const lastContentBottom = topY + (last.dividerY ?? last.y + 8);
  const desired = Math.round(lastContentBottom + 54 + 57);
  const dividerCount = lines.filter((line) => line.dividerY !== undefined).length;

  if (dividerCount > 10) {
    return Math.max(fullHeight, desired);
  }
  return Math.max(minHeight, desired);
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
