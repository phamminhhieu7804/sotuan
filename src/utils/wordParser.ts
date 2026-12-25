import {
  extractCellText,
  findCol,
  getDirectChildrenByLocalName,
  getTables,
  HEADER_NAME_TOKENS,
  normalizeHeader,
  openDocxXml,
  type WordCommentRow,
} from './wordXmlUtils';

export {
  buildMatchedStudentList,
  parseWordStudentPhotosFile,
  parseWordStudentPhotosWithMeta,
} from './wordPhotoParser';
export {
  normalizeStudentKey,
  type MatchBuildResult,
  type PhotoParseResult,
  type WordCommentRow,
  type WordPhotoRow,
} from './wordXmlUtils';

const HEADER_COMMENT_TOKENS = new Set([
  'nhan xet',
  'nhan xet cua co',
  'danh gia',
  'noi dung',
  'noi dung nhan xet',
  'ghi chu',
  'feedback',
  'comment',
  'comments',
]);

const HEADER_STT_TOKENS = new Set(['stt', 'tt', 'so tt', 'no', 'no.', '#']);

function isPureNumber(value: string): boolean {
  return /^\d+[.):]?$/.test(value.trim());
}

function isLikelyCommentHeaderRow(name: string, comment: string): boolean {
  const n = normalizeHeader(name);
  const c = normalizeHeader(comment);
  return HEADER_NAME_TOKENS.has(n) || HEADER_STT_TOKENS.has(n) || HEADER_COMMENT_TOKENS.has(c);
}

interface CommentHeaderInfo {
  nameIdx: number;
  commentIdx: number;
  startRow: number;
  colCount: number;
}

function inferCommentHeaderFromRow(cells: string[], rowIndex: number): CommentHeaderInfo | null {
  const nonEmpty = cells
    .map((text, idx) => ({ idx, text: text.trim() }))
    .filter((entry) => entry.text.length > 0);
  if (nonEmpty.length < 2) return null;

  const first = nonEmpty[0];
  const second = nonEmpty[1];
  const firstNorm = normalizeHeader(first.text);
  const startsWithStt = HEADER_STT_TOKENS.has(firstNorm) || isPureNumber(first.text);

  if (startsWithStt && nonEmpty.length >= 3) {
    const nameEntry = nonEmpty[1];
    const commentEntry = nonEmpty.slice(2).reduce((best, cur) =>
      cur.text.length > best.text.length ? cur : best,
    );
    return {
      nameIdx: nameEntry.idx,
      commentIdx: commentEntry.idx,
      startRow: HEADER_STT_TOKENS.has(firstNorm) ? rowIndex + 1 : rowIndex,
      colCount: cells.length,
    };
  }
  if (startsWithStt && nonEmpty.length === 2) return null;

  const commentEntry =
    nonEmpty.length === 2
      ? second
      : nonEmpty.slice(1).reduce((best, cur) => (cur.text.length > best.text.length ? cur : best));
  const isHeader = isLikelyCommentHeaderRow(first.text, commentEntry.text);
  return {
    nameIdx: first.idx,
    commentIdx: commentEntry.idx,
    startRow: isHeader ? rowIndex + 1 : rowIndex,
    colCount: cells.length,
  };
}

function readCommentRowCells(row: Element): string[] {
  // Use direct table cells so gridSpan doesn't shift a 2-column visual table into 3+ slots.
  return getDirectChildrenByLocalName(row, 'tc').map(extractCellText);
}

function detectCommentHeader(
  rows: Element[],
  fallback: Omit<CommentHeaderInfo, 'startRow'> | null,
): CommentHeaderInfo | null {
  for (let r = 0; r < Math.min(rows.length, 5); r++) {
    const cells = readCommentRowCells(rows[r]);
    if (cells.length < 2) continue;
    const cIdx = findCol(cells, [
      'nhan xet cua co',
      'nhan xet',
      'danh gia',
      'noi dung',
      'ghi chu',
      'feedback',
      'comment',
    ]);
    const nIdx = findCol(
      cells,
      [
        'ho va ten hoc sinh',
        'ho ten hoc sinh',
        'ho va ten be',
        'ho ten be',
        'ten hoc sinh',
        'ten be',
        'ho va ten',
        'ho ten',
        'hoc sinh',
        'ten',
        'student name',
        'student',
        'name',
      ],
      cIdx,
    );
    if (nIdx !== -1 && cIdx !== -1 && nIdx !== cIdx) {
      return { nameIdx: nIdx, commentIdx: cIdx, startRow: r + 1, colCount: cells.length };
    }
  }

  if (fallback && rows.length > 0 && readCommentRowCells(rows[0]).length === fallback.colCount) {
    return { ...fallback, startRow: 0 };
  }

  for (let r = 0; r < rows.length; r++) {
    const inferred = inferCommentHeaderFromRow(readCommentRowCells(rows[r]), r);
    if (inferred) return inferred;
  }
  return null;
}

/**
 * Extracts student names and teacher comments from Word document.xml tables.
 * Works with or without header rows, supporting 2-column (Tên | Nhận xét) and STT+Tên+Nhận xét tables.
 */
export function parseWordCommentsFromXml(xmlText: string): WordCommentRow[] {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  const tables = getTables(doc);
  const results: WordCommentRow[] = [];
  let lastCols: Omit<CommentHeaderInfo, 'startRow'> | null = null;

  for (const tbl of tables) {
    const rows = getDirectChildrenByLocalName(tbl, 'tr');
    const header = detectCommentHeader(rows, lastCols);
    if (!header) continue;
    lastCols = { nameIdx: header.nameIdx, commentIdx: header.commentIdx, colCount: header.colCount };

    for (let r = header.startRow; r < rows.length; r++) {
      const cells = readCommentRowCells(rows[r]);
      if (cells.length <= Math.max(header.nameIdx, header.commentIdx)) continue;
      const studentName = cells[header.nameIdx] ?? '';
      const comment = cells[header.commentIdx] ?? '';
      if (!studentName && !comment) continue;
      if (isPureNumber(studentName) || isLikelyCommentHeaderRow(studentName, comment)) continue;
      results.push({ studentName, comment });
    }
  }
  return results;
}

/**
 * Reads an uploaded .docx evaluation file and extracts student names and comments.
 */
export async function parseWordFile(file: File): Promise<WordCommentRow[]> {
  const { xmlText } = await openDocxXml(file);
  const rows = parseWordCommentsFromXml(xmlText);
  if (rows.length === 0) {
    throw new Error('Không tìm thấy dữ liệu bảng gồm tên bé và nhận xét trong file Word.');
  }
  return rows;
}
