import JSZip from 'jszip';
import type { ExcelStudentRow } from '../types/report';

export interface WordCommentRow {
  studentName: string;
  comment: string;
}

export interface WordPhotoRow {
  studentName: string;
  avatar: string;
}

export interface MatchBuildResult {
  students: ExcelStudentRow[];
  matchedExcelCount: number;
  missingExcelCount: number;
}

function normalizeHeader(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeStudentKey(name: string): string {
  return normalizeHeader(name);
}

function normalizeNameExact(name: string): string {
  return name.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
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
  return parts.join('').replace(/\s+/g, ' ').trim();
}

function extractCellText(cell: Element): string {
  const paragraphs = getDirectChildrenByLocalName(cell, 'p');
  if (paragraphs.length === 0) {
    return (cell.textContent ?? '').replace(/\s+/g, ' ').trim();
  }
  return paragraphs.map(readParagraphText).filter(Boolean).join('\n').trim();
}

function findCol(headers: string[], candidates: string[], excludeIdx = -1): number {
  const normalized = headers.map(normalizeHeader);
  for (const candidate of candidates) {
    const exact = normalized.findIndex((h, i) => i !== excludeIdx && h === candidate);
    if (exact !== -1) return exact;
  }
  for (const candidate of candidates) {
    const partial = normalized.findIndex((h, i) => i !== excludeIdx && h.includes(candidate));
    if (partial !== -1) return partial;
  }
  return -1;
}

async function openDocxXml(file: File): Promise<{ zip: JSZip; xmlText: string }> {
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
  const parser = new DOMParser();
  const doc = parser.parseFromString(relsXml, 'text/xml');
  const map = new Map<string, string>();
  const rels = Array.from(doc.getElementsByTagName('Relationship'));
  for (const rel of rels) {
    const id = rel.getAttribute('Id');
    const target = rel.getAttribute('Target');
    if (id && target) {
      map.set(id, target.replace(/^(\.\.\/)+/, '').replace(/^\/+/, ''));
    }
  }
  return map;
}

function extractFirstImageRelId(cell: Element): string | null {
  const relNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const all = Array.from(cell.getElementsByTagName('*'));
  for (const el of all) {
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

function inferImageMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

const HEADER_NAME_TOKENS = new Set(['ho va ten', 'ho ten', 'ho va ten be', 'ho ten be', 'ten', 'ten be']);

function detectCommentHeader(
  rows: Element[],
  fallback: { nameIdx: number; commentIdx: number; colCount: number } | null,
): { nameIdx: number; commentIdx: number; startRow: number; colCount: number } | null {
  for (let r = 0; r < Math.min(rows.length, 5); r++) {
    const cells = getDirectChildrenByLocalName(rows[r], 'tc').map(extractCellText);
    if (cells.length < 2) continue;
    const cIdx = findCol(cells, ['nhan xet cua co', 'nhan xet']);
    const nIdx = findCol(cells, ['ho va ten', 'ho ten', 'ten be', 'hoc sinh', 'ten'], cIdx);
    if (nIdx !== -1 && cIdx !== -1 && nIdx !== cIdx) {
      return { nameIdx: nIdx, commentIdx: cIdx, startRow: r + 1, colCount: cells.length };
    }
  }
  if (fallback && rows.length > 0) {
    const firstCells = getDirectChildrenByLocalName(rows[0], 'tc');
    if (firstCells.length === fallback.colCount) {
      return { ...fallback, startRow: 0 };
    }
  }
  return null;
}

/**
 * Extracts student names and teacher comments from Word document.xml tables.
 */
export function parseWordCommentsFromXml(xmlText: string): WordCommentRow[] {
  const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
  const tables = getTables(doc);
  const results: WordCommentRow[] = [];
  let lastCols: { nameIdx: number; commentIdx: number; colCount: number } | null = null;

  for (const tbl of tables) {
    const rows = getDirectChildrenByLocalName(tbl, 'tr');
    const header = detectCommentHeader(rows, lastCols);
    if (!header) continue;
    lastCols = { nameIdx: header.nameIdx, commentIdx: header.commentIdx, colCount: header.colCount };

    for (let r = header.startRow; r < rows.length; r++) {
      const cells = getDirectChildrenByLocalName(rows[r], 'tc');
      if (cells.length <= Math.max(header.nameIdx, header.commentIdx)) continue;
      const studentName = extractCellText(cells[header.nameIdx]);
      const comment = extractCellText(cells[header.commentIdx]);
      if (!studentName && !comment) continue;
      if (HEADER_NAME_TOKENS.has(normalizeHeader(studentName))) continue;
      results.push({ studentName, comment });
    }
  }

  return results;
}

/**
 * Reads an uploaded .docx file and extracts weekly comments from its tables.
 */
export async function parseWordFile(file: File): Promise<WordCommentRow[]> {
  const { xmlText } = await openDocxXml(file);
  const rows = parseWordCommentsFromXml(xmlText);
  if (rows.length === 0) {
    throw new Error('Không tìm thấy bảng có cột "Họ và tên" và "Nhận xét" trong file Word.');
  }
  return rows;
}

function detectPhotoHeader(
  rows: Element[],
  fallback: { photoIdx: number; nameIdx: number; colCount: number } | null,
): { photoIdx: number; nameIdx: number; startRow: number; colCount: number } | null {
  for (let r = 0; r < Math.min(rows.length, 5); r++) {
    const cells = getDirectChildrenByLocalName(rows[r], 'tc').map(extractCellText);
    if (cells.length < 2) continue;
    const pIdx = findCol(cells, ['anh', 'hinh anh', 'hinh']);
    const nIdx = findCol(cells, ['ho va ten', 'ho ten', 'ten'], pIdx);
    if (pIdx !== -1 && nIdx !== -1 && pIdx !== nIdx) {
      return { photoIdx: pIdx, nameIdx: nIdx, startRow: r + 1, colCount: cells.length };
    }
  }
  if (fallback && rows.length > 0) {
    const firstCells = getDirectChildrenByLocalName(rows[0], 'tc');
    if (firstCells.length === fallback.colCount) {
      return { ...fallback, startRow: 0 };
    }
  }
  return null;
}

async function resolveCellAvatar(
  cell: Element,
  zip: JSZip,
  relsMap: Map<string, string>,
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
  return `data:${inferImageMime(mediaPath)};base64,${base64}`;
}

/**
 * Reads an uploaded .docx file containing student photos (STT | Ảnh | Tên).
 */
export async function parseWordStudentPhotosFile(file: File): Promise<WordPhotoRow[]> {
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
  const results: WordPhotoRow[] = [];
  let lastCols: { photoIdx: number; nameIdx: number; colCount: number } | null = null;

  for (const tbl of tables) {
    const rows = getDirectChildrenByLocalName(tbl, 'tr');
    const header = detectPhotoHeader(rows, lastCols);
    if (!header) continue;
    lastCols = { photoIdx: header.photoIdx, nameIdx: header.nameIdx, colCount: header.colCount };

    for (let r = header.startRow; r < rows.length; r++) {
      const cells = getDirectChildrenByLocalName(rows[r], 'tc');
      if (cells.length <= Math.max(header.photoIdx, header.nameIdx)) continue;
      const studentName = extractCellText(cells[header.nameIdx]);
      if (!studentName || HEADER_NAME_TOKENS.has(normalizeHeader(studentName))) continue;
      const avatar = await resolveCellAvatar(cells[header.photoIdx], zip, relsMap);
      results.push({ studentName, avatar });
    }
  }

  if (results.length === 0) {
    throw new Error('Không tìm thấy bảng có cột "Ảnh" và "Tên" trong file Word.');
  }
  return results;
}

function buildLookup<T extends { studentName: string }>(rows: T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const row of rows) {
    const exact = normalizeNameExact(row.studentName);
    const loose = normalizeStudentKey(row.studentName);
    if (exact && !map.has(`e:${exact}`)) map.set(`e:${exact}`, row);
    if (loose && !map.has(`l:${loose}`)) map.set(`l:${loose}`, row);
  }
  return map;
}

function findByName<T extends { studentName: string }>(
  lookup: Map<string, T>,
  name: string,
): T | undefined {
  return (
    lookup.get(`e:${normalizeNameExact(name)}`) ??
    lookup.get(`l:${normalizeStudentKey(name)}`)
  );
}

/**
 * Builds the active student list from the 3 independent sources:
 * - When `commentPool` is provided (from Weekly Comment Word), ONLY students in `commentPool`
 *   are returned in that file's order, enriched with parent/phone (Excel) and avatar (Photo Word).
 * - Otherwise returns `excelPool` enriched with `photoPool` (plus any extra students in `photoPool`).
 */
export function buildMatchedStudentList(
  excelPool: ExcelStudentRow[],
  photoPool: WordPhotoRow[],
  commentPool: WordCommentRow[] | null,
): MatchBuildResult {
  const excelLookup = buildLookup(excelPool);
  const photoLookup = buildLookup(photoPool);

  if (commentPool !== null) {
    let matchedExcelCount = 0;
    let missingExcelCount = 0;
    const students = commentPool.map((c) => {
      const ex = findByName(excelLookup, c.studentName);
      const ph = findByName(photoLookup, c.studentName);
      if (ex) matchedExcelCount++;
      else missingExcelCount++;
      return {
        studentName: c.studentName,
        parentName: ex?.parentName ?? '',
        phone: ex?.phone ?? '',
        avatar: ph?.avatar ?? ex?.avatar,
        comment: c.comment,
      };
    });
    return { students, matchedExcelCount, missingExcelCount };
  }

  const seenKeys = new Set<string>();
  const students: ExcelStudentRow[] = excelPool.map((ex) => {
    seenKeys.add(normalizeStudentKey(ex.studentName));
    const ph = findByName(photoLookup, ex.studentName);
    return { ...ex, avatar: ph?.avatar ?? ex.avatar };
  });

  let missingExcelCount = 0;
  for (const ph of photoPool) {
    const key = normalizeStudentKey(ph.studentName);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    missingExcelCount++;
    students.push({
      studentName: ph.studentName,
      parentName: '',
      phone: '',
      avatar: ph.avatar,
    });
  }

  return {
    students,
    matchedExcelCount: excelPool.length,
    missingExcelCount,
  };
}
