import type JSZip from 'jszip';
import type { StudentRow } from '../types/report';
import {
  expandRowCells,
  extractCellText,
  extractFirstImageRelId,
  findAllColPairs,
  getDirectChildrenByLocalName,
  getTables,
  hasFloatingAnchor,
  HEADER_NAME_TOKENS,
  inferImageMime,
  normalizeHeader,
  normalizeNameExact,
  normalizeStudentKey,
  openDocxXml,
  parseRelsMap,
  type MatchBuildResult,
  type PhotoParseResult,
  type WordCommentRow,
  type WordPhotoRow,
} from './wordXmlUtils';

const MAX_PHOTO_ENTRIES = 100;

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
        const cellAvatar = await resolveCellAvatar(cells[pair.photoIdx], zip, relsMap, compressImage);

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
    if (!existing) loose.set(lKey, row);
    else if (normalizeNameExact(existing.studentName) !== eKey) ambiguousLoose.add(lKey);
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
