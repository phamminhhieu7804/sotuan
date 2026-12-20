import JSZip from 'jszip';
import type { StudentRow } from '../types/report';

export interface WordCommentRow {
  studentName: string;
  comment: string;
}

export interface WordPhotoRow {
  studentName: string;
  avatar: string;
}

export interface PhotoParseResult {
  rows: WordPhotoRow[];
  hasFloatingImages: boolean;
}

export interface MatchBuildResult {
  students: StudentRow[];
  matchedPhotoCount: number;
  missingPhotoCount: number;
  unmatchedPhotoNames: string[];
  ambiguousCount: number;
}

function stripInvisible(value: string): string {
  return value.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00A0/g, ' ');
}

function cleanNameForMatch(value: string): string {
  return stripInvisible(value)
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/^\s*\d+\s*[.):\-–—]\s*/, '')
    .replace(/^\s*(?:bé|be|em|học sinh|hoc sinh)\s+/i, '')
    .replace(/[.,;:!?'"`“”‘’\-–—_/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeHeader(value: string): string {
  return stripInvisible(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Case-insensitive, diacritic-insensitive key for matching student names across files.
 */
export function normalizeStudentKey(name: string): string {
  return normalizeHeader(cleanNameForMatch(name));
}

function normalizeNameExact(name: string): string {
  return cleanNameForMatch(name).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function getDirectChildrenByLocalName(parent: Element, localName: string): Element[] {
  const direct = Array.from(parent.children).filter(
    (el) => el.localName === localName || el.tagName === `w:${localName}` || el.tagName === localName,
  );
  if (direct.length > 0) return direct;
  const prefixed = Array.from(parent.getElementsByTagName(`w:${localName}`));
  return prefixed.length > 0 ? prefixed : Array.from(parent.getElementsByTagName(localName));
}

function getTables(doc: Document): Element[] {
  const prefixed = Array.from(doc.getElementsByTagName('w:tbl'));
  return prefixed.length > 0 ? prefixed : Array.from(doc.getElementsByTagName('tbl'));
}

function readParagraphText(p: Element): string {
  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const name = el.localName || el.tagName.replace(/^w:/, '');
    if (name === 't' || name === 'delText') {
      if (name === 't') parts.push(el.textContent ?? '');
      return;
    }
    if (name === 'br' || name === 'cr' || name === 'tab') {
      parts.push(' ');
      return;
    }
    Array.from(el.childNodes).forEach(walk);
  };
  walk(p);
  return stripInvisible(parts.join('')).replace(/\s+/g, ' ').trim();
}

function extractCellText(cell: Element | null): string {
  if (!cell) return '';
  const paragraphs = getDirectChildrenByLocalName(cell, 'p');
  if (paragraphs.length === 0) {
    return stripInvisible(cell.textContent ?? '').replace(/\s+/g, ' ').trim();
  }
  return paragraphs.map(readParagraphText).filter(Boolean).join('\n').trim();
}

function getCellGridSpan(cell: Element): number {
  const tcPr = getDirectChildrenByLocalName(cell, 'tcPr')[0];
  if (!tcPr) return 1;
  const spanEl = getDirectChildrenByLocalName(tcPr, 'gridSpan')[0];
  const raw = spanEl?.getAttribute('w:val') ?? spanEl?.getAttribute('val');
  const parsed = raw ? Number.parseInt(raw, 10) : 1;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function isVerticalMergeContinue(cell: Element): boolean {
  const tcPr = getDirectChildrenByLocalName(cell, 'tcPr')[0];
  if (!tcPr) return false;
  const vm = getDirectChildrenByLocalName(tcPr, 'vMerge')[0];
  if (!vm) return false;
  const val = vm.getAttribute('w:val') ?? vm.getAttribute('val') ?? '';
  return val !== 'restart';
}

function expandRowCells(row: Element): Array<Element | null> {
  const expanded: Array<Element | null> = [];
  for (const tc of getDirectChildrenByLocalName(row, 'tc')) {
    const span = getCellGridSpan(tc);
    const continued = isVerticalMergeContinue(tc);
    for (let i = 0; i < span; i++) {
      expanded.push(i === 0 && !continued ? tc : null);
    }
  }
  return expanded;
}

function matchesHeaderToken(normalizedHeader: string, candidate: string): boolean {
  if (normalizedHeader === candidate) return true;
  const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(normalizedHeader);
}

function findCol(headers: string[], candidates: string[], excludeIdx = -1): number {
  const normalized = headers.map(normalizeHeader);
  for (const candidate of candidates) {
    const exact = normalized.findIndex((h, i) => i !== excludeIdx && h === candidate);
    if (exact !== -1) return exact;
  }
  for (const candidate of candidates) {
    const token = normalized.findIndex((h, i) => i !== excludeIdx && matchesHeaderToken(h, candidate));
    if (token !== -1) return token;
  }
  return -1;
}

function findAllColPairs(headers: string[]): Array<{ photoIdx: number; nameIdx: number }> {
  const normalized = headers.map(normalizeHeader);
  const photoCols: number[] = [];
  const nameCols: number[] = [];

  for (let i = 0; i < normalized.length; i++) {
    const h = normalized[i];
    if (['hinh anh', 'anh', 'hinh'].some((c) => matchesHeaderToken(h, c))) {
      photoCols.push(i);
    } else if (
      ['ho va ten hoc sinh', 'ho ten hoc sinh', 'ho va ten be', 'ho ten be', 'ten hoc sinh', 'ten be', 'ho va ten', 'ho ten', 'ten'].some(
        (c) => matchesHeaderToken(h, c),
      )
    ) {
      nameCols.push(i);
    }
  }

  const count = Math.min(photoCols.length, nameCols.length);
  const pairs: Array<{ photoIdx: number; nameIdx: number }> = [];
  for (let i = 0; i < count; i++) {
    pairs.push({ photoIdx: photoCols[i], nameIdx: nameCols[i] });
  }
  return pairs;
}

const MAX_DOCX_BYTES = 25 * 1024 * 1024;
const MAX_PHOTO_ENTRIES = 100;

async function openDocxXml(file: File): Promise<{ zip: JSZip; xmlText: string }> {
  if (file.size > MAX_DOCX_BYTES) {
    throw new Error('File Word quá lớn (giới hạn tối đa 25 MB).');
  }
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docFile =
    zip.file('word/document.xml') ??
    zip.file('word\\document.xml') ??
    zip.file(/word[\\/]document\.xml$/i)[0];
  if (!docFile) {
    throw new Error('File Word không hợp lệ (không tìm thấy word/document.xml).');
  }
  return { zip, xmlText: await docFile.async('text') };
}

function parseRelsMap(relsXml: string): Map<string, string> {
  const doc = new DOMParser().parseFromString(relsXml, 'text/xml');
  const map = new Map<string, string>();
  for (const rel of Array.from(doc.getElementsByTagName('Relationship'))) {
    const id = rel.getAttribute('Id');
    const target = rel.getAttribute('Target');
    if (id && target) {
      map.set(id, target.replace(/^(\.\.\/)+/, '').replace(/^\/+/, ''));
    }
  }
  return map;
}

function extractFirstImageRelId(cell: Element | null): string | null {
  if (!cell) return null;
  const relNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  for (const el of Array.from(cell.getElementsByTagName('*'))) {
    const tag = el.localName || el.tagName.replace(/^.*:/, '');
    if (tag !== 'blip' && tag !== 'imagedata') continue;
    const embed =
      el.getAttribute('r:embed') ??
      el.getAttribute('r:id') ??
      el.getAttributeNS(relNs, 'embed') ??
      el.getAttributeNS(relNs, 'id');
    if (embed) return embed;
  }
  return null;
}

function hasFloatingAnchor(root: Element): boolean {
  return Array.from(root.getElementsByTagName('*')).some(
    (el) => (el.localName || el.tagName.replace(/^.*:/, '')) === 'anchor',
  );
}

function inferImageMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

const HEADER_NAME_TOKENS = new Set([
  'ho va ten',
  'ho ten',
  'ho va ten be',
  'ho ten be',
  'ho va ten hoc sinh',
  'ho ten hoc sinh',
  'ten hoc sinh',
  'hoc sinh',
  'ten',
  'ten be',
  'be',
  'name',
  'student',
  'student name',
]);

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
  if (HEADER_NAME_TOKENS.has(n) || HEADER_STT_TOKENS.has(n)) return true;
  if (HEADER_COMMENT_TOKENS.has(c)) return true;
  return false;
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

  if (startsWithStt && nonEmpty.length === 2) {
    return null;
  }

  const commentEntry =
    nonEmpty.length === 2
      ? second
      : nonEmpty.slice(1).reduce((best, cur) =>
          cur.text.length > best.text.length ? cur : best,
        );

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
  const direct = getDirectChildrenByLocalName(row, 'tc');
  return direct.map(extractCellText);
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

  if (fallback && rows.length > 0) {
    const firstCells = readCommentRowCells(rows[0]);
    if (firstCells.length === fallback.colCount) {
      return { ...fallback, startRow: 0 };
    }
  }

  // Generic fallback: accept 2-column or 3-column (with STT) tables even without header labels.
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
      if (isPureNumber(studentName)) continue;
      if (isLikelyCommentHeaderRow(studentName, comment)) continue;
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

interface PhotoHeaderInfo {
  pairs: Array<{ photoIdx: number; nameIdx: number }>;
  startRow: number;
  colCount: number;
}

function detectPhotoHeader(
  rows: Element[],
  fallback: Omit<PhotoHeaderInfo, 'startRow'> | null,
): PhotoHeaderInfo | null {
  for (let r = 0; r < Math.min(rows.length, 5); r++) {
    const cells = expandRowCells(rows[r]).map(extractCellText);
    if (cells.length < 2) continue;
    const pairs = findAllColPairs(cells);
    if (pairs.length > 0) {
      return { pairs, startRow: r + 1, colCount: cells.length };
    }
  }
  if (fallback && rows.length > 0) {
    const firstCells = expandRowCells(rows[0]);
    if (firstCells.length === fallback.colCount) {
      return { ...fallback, startRow: 0 };
    }
  }
  return null;
}

async function resolveCellAvatar(
  cell: Element | null,
  zip: JSZip,
  relsMap: Map<string, string>,
  compressImage?: (dataUrl: string) => Promise<string>,
): Promise<string> {
  const relId = extractFirstImageRelId(cell);
  const target = relId ? relsMap.get(relId) : undefined;
  if (!target) return '';

  const mediaPath = target.startsWith('word/') ? target : `word/${target}`;
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const mediaFile =
    zip.file(mediaPath) ??
    zip.file(mediaPath.replace(/\//g, '\\')) ??
    zip.file(new RegExp(`${escaped}$`, 'i'))[0];
  if (!mediaFile) return '';

  const base64 = await mediaFile.async('base64');
  const rawUrl = `data:${inferImageMime(mediaPath)};base64,${base64}`;
  if (!compressImage) return rawUrl;
  try {
    return await compressImage(rawUrl);
  } catch {
    return rawUrl;
  }
}

/**
 * Parses a student photos .docx file and reports whether floating anchors were detected.
 */
export async function parseWordStudentPhotosWithMeta(
  file: File,
  compressImage?: (dataUrl: string) => Promise<string>,
): Promise<PhotoParseResult> {
  const { zip, xmlText } = await openDocxXml(file);
  const relsFile =
    zip.file('word/_rels/document.xml.rels') ??
    zip.file('word\\_rels\\document.xml.rels') ??
    zip.file(/word[\\/]_rels[\\/]document\.xml\.rels$/i)[0];
  if (!relsFile) {
    throw new Error('Không tìm thấy liên kết hình ảnh trong file Word.');
  }

  const relsMap = parseRelsMap(await relsFile.async('text'));
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  const tables = getTables(doc);
  const rowsOut: WordPhotoRow[] = [];
  let hasFloatingImages = false;
  let lastHeader: Omit<PhotoHeaderInfo, 'startRow'> | null = null;

  for (const tbl of tables) {
    if (hasFloatingAnchor(tbl)) hasFloatingImages = true;
    const rows = getDirectChildrenByLocalName(tbl, 'tr');
    const header = detectPhotoHeader(rows, lastHeader);
    if (!header) continue;
    lastHeader = { pairs: header.pairs, colCount: header.colCount };

    const pendingAvatarByCol = new Map<number, string>();
    for (let r = header.startRow; r < rows.length; r++) {
      if (rowsOut.length >= MAX_PHOTO_ENTRIES) break;
      const cells = expandRowCells(rows[r]);
      for (const pair of header.pairs) {
        if (rowsOut.length >= MAX_PHOTO_ENTRIES) break;
        if (cells.length <= Math.max(pair.photoIdx, pair.nameIdx)) continue;
        const studentName = extractCellText(cells[pair.nameIdx]);
        const cellAvatar = await resolveCellAvatar(
          cells[pair.photoIdx],
          zip,
          relsMap,
          compressImage,
        );

        if (!studentName) {
          if (cellAvatar) pendingAvatarByCol.set(pair.photoIdx, cellAvatar);
          continue;
        }
        if (HEADER_NAME_TOKENS.has(normalizeHeader(studentName))) continue;

        const avatar = cellAvatar || pendingAvatarByCol.get(pair.photoIdx) || '';
        pendingAvatarByCol.delete(pair.photoIdx);
        rowsOut.push({ studentName, avatar });
      }
    }
  }

  if (rowsOut.length === 0) {
    throw new Error('Không tìm thấy bảng có cột "Ảnh" và "Tên" trong file Word.');
  }
  return { rows: rowsOut, hasFloatingImages };
}

/**
 * Reads an uploaded .docx file containing student photos (Ảnh | Tên or STT | Ảnh | Tên).
 */
export async function parseWordStudentPhotosFile(file: File): Promise<WordPhotoRow[]> {
  const { rows } = await parseWordStudentPhotosWithMeta(file);
  return rows;
}

interface LookupMaps<T extends { studentName: string }> {
  exact: Map<string, T>;
  loose: Map<string, T>;
  ambiguousLoose: Set<string>;
}

function buildLookup<T extends { studentName: string }>(rows: T[]): LookupMaps<T> {
  const exact = new Map<string, T>();
  const loose = new Map<string, T>();
  const ambiguousLoose = new Set<string>();

  for (const row of rows) {
    const eKey = normalizeNameExact(row.studentName);
    const lKey = normalizeStudentKey(row.studentName);
    if (eKey && !exact.has(eKey)) exact.set(eKey, row);
    if (!lKey) continue;
    const existing = loose.get(lKey);
    if (!existing) {
      loose.set(lKey, row);
    } else if (normalizeNameExact(existing.studentName) !== eKey) {
      ambiguousLoose.add(lKey);
    }
  }
  return { exact, loose, ambiguousLoose };
}

function findPhotoMatch(
  lookup: LookupMaps<WordPhotoRow>,
  name: string,
): { row?: WordPhotoRow; ambiguous: boolean } {
  const eKey = normalizeNameExact(name);
  const exactHit = lookup.exact.get(eKey);
  if (exactHit) return { row: exactHit, ambiguous: false };

  const lKey = normalizeStudentKey(name);
  if (!lKey) return { ambiguous: false };
  if (lookup.ambiguousLoose.has(lKey)) return { ambiguous: true };
  return { row: lookup.loose.get(lKey), ambiguous: false };
}

/**
 * Builds the active student list using the evaluation Word file (`commentPool`) as the primary source.
 * Matches photos from `photoPool` case-insensitively and diacritic-insensitively.
 */
export function buildMatchedStudentList(
  commentPool: WordCommentRow[] | null,
  photoPool: WordPhotoRow[],
): MatchBuildResult {
  if (commentPool === null) {
    const withPhoto = photoPool.filter((p) => Boolean(p.avatar)).length;
    return {
      students: photoPool.map((p) => ({
        studentName: p.studentName,
        ...(p.avatar ? { avatar: p.avatar } : {}),
      })),
      matchedPhotoCount: withPhoto,
      missingPhotoCount: photoPool.length - withPhoto,
      unmatchedPhotoNames: [],
      ambiguousCount: 0,
    };
  }

  const lookup = buildLookup(photoPool);
  const usedKeys = new Set<string>();
  let matchedPhotoCount = 0;
  let missingPhotoCount = 0;
  let ambiguousCount = 0;

  const students: StudentRow[] = commentPool.map((c) => {
    const match = findPhotoMatch(lookup, c.studentName);
    if (match.ambiguous) ambiguousCount++;
    const avatar = match.row?.avatar || '';
    if (match.row) {
      usedKeys.add(normalizeNameExact(match.row.studentName));
      usedKeys.add(normalizeStudentKey(match.row.studentName));
    }
    if (avatar) matchedPhotoCount++;
    else missingPhotoCount++;

    return {
      studentName: c.studentName,
      comment: c.comment,
      ...(avatar ? { avatar } : {}),
    };
  });

  const unmatchedPhotoNames = photoPool
    .filter(
      (p) =>
        !usedKeys.has(normalizeNameExact(p.studentName)) &&
        !usedKeys.has(normalizeStudentKey(p.studentName)),
    )
    .map((p) => p.studentName);

  return {
    students,
    matchedPhotoCount,
    missingPhotoCount,
    unmatchedPhotoNames,
    ambiguousCount,
  };
}
