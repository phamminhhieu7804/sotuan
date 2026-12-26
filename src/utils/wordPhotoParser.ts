import type JSZip from 'jszip';
import {
  bytesToBase64,
  expandRowCells,
  extractCellText,
  extractFirstImageRelId,
  findAllColPairs,
  findZipEntryByPath,
  getDirectChildrenByLocalName,
  getTables,
  hasFloatingAnchor,
  HEADER_NAME_TOKENS,
  inferImageMime,
  MAX_IMAGE_UNCOMPRESSED_BYTES,
  MAX_XML_UNCOMPRESSED_BYTES,
  normalizeHeader,
  openDocxXml,
  parseRelsMap,
  parseXmlOrThrow,
  readZipEntryBytesLimited,
  type PhotoParseResult,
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
  const mediaFile = findZipEntryByPath(zip, mediaPath) ?? findZipEntryByPath(zip, target);
  if (!mediaFile) return '';

  const bytes = await readZipEntryBytesLimited(mediaFile, MAX_IMAGE_UNCOMPRESSED_BYTES, 'Ảnh trong file Word');
  const rawUrl = `data:${inferImageMime(mediaPath)};base64,${bytesToBase64(bytes)}`;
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
  const relsFile = findZipEntryByPath(zip, 'word/_rels/document.xml.rels');
  if (!relsFile) {
    throw new Error('Không tìm thấy liên kết hình ảnh trong file Word.');
  }

  const relsBytes = await readZipEntryBytesLimited(relsFile, MAX_XML_UNCOMPRESSED_BYTES, 'File liên kết ảnh trong Word');
  const relsMap = parseRelsMap(new TextDecoder('utf-8').decode(relsBytes));
  const doc = parseXmlOrThrow(xmlText, 'File Word ảnh');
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
