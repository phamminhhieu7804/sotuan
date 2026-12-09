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

function normalizeNameExact(name: string): string {
  return name.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function normalizeNameLoose(name: string): string {
  return normalizeHeader(name);
}

function getElementsByTag(parent: Element | Document, localName: string): Element[] {
  const withPrefix = Array.from(parent.getElementsByTagName(`w:${localName}`));
  if (withPrefix.length > 0) return withPrefix;
  return Array.from(parent.getElementsByTagName(localName));
}

function extractCellText(cell: Element): string {
  const paragraphs = getElementsByTag(cell, 'p');
  if (paragraphs.length === 0) {
    return (cell.textContent ?? '').replace(/\s+/g, ' ').trim();
  }
  const lines = paragraphs
    .map((p) =>
      getElementsByTag(p, 't')
        .map((t) => t.textContent ?? '')
        .join('')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean);
  return lines.join('\n').trim();
}

function findCol(headers: string[], candidates: string[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const candidate of candidates) {
    const idx = normalized.findIndex((h) => h === candidate || h.includes(candidate));
    if (idx !== -1) return idx;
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
      map.set(id, target.replace(/^\/+/, ''));
    }
  }
  return map;
}

function extractFirstImageRelId(cell: Element): string | null {
  const all = Array.from(cell.getElementsByTagName('*'));
  for (const el of all) {
    const embed =
      el.getAttribute('r:embed') ??
      el.getAttribute('r:id') ??
      el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') ??
      el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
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

/**
 * Extracts student names and teacher comments from Word document.xml tables.
 */
export function parseWordCommentsFromXml(xmlText: string): WordCommentRow[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  const tables = getElementsByTag(doc, 'tbl');
  const results: WordCommentRow[] = [];

  for (const tbl of tables) {
    const rows = getElementsByTag(tbl, 'tr');
    let nameIdx = -1;
    let commentIdx = -1;
    let startRow = 0;

    for (let r = 0; r < Math.min(rows.length, 5); r++) {
      const cells = getElementsByTag(rows[r], 'tc').map(extractCellText);
      const nIdx = findCol(cells, ['ho va ten', 'ho ten', 'ten be', 'hoc sinh', 'ten']);
      const cIdx = findCol(cells, ['nhan xet cua co', 'nhan xet']);
      if (nIdx !== -1 && cIdx !== -1) {
        nameIdx = nIdx;
        commentIdx = cIdx;
        startRow = r + 1;
        break;
      }
    }

    if (nameIdx === -1 || commentIdx === -1) continue;

    for (let r = startRow; r < rows.length; r++) {
      const cells = getElementsByTag(rows[r], 'tc');
      if (cells.length <= Math.max(nameIdx, commentIdx)) continue;
      const studentName = extractCellText(cells[nameIdx]);
      const comment = extractCellText(cells[commentIdx]);
      if (!studentName && !comment) continue;
      if (normalizeHeader(studentName) === 'ho va ten') continue;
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
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  const tables = getElementsByTag(doc, 'tbl');
  const results: WordPhotoRow[] = [];

  for (const tbl of tables) {
    const rows = getElementsByTag(tbl, 'tr');
    let photoIdx = -1;
    let nameIdx = -1;
    let startRow = 0;

    for (let r = 0; r < Math.min(rows.length, 5); r++) {
      const cells = getElementsByTag(rows[r], 'tc').map(extractCellText);
      const pIdx = findCol(cells, ['anh', 'hinh anh', 'hinh']);
      const nIdx = findCol(cells, ['ho va ten', 'ho ten', 'ten']);
      if (pIdx !== -1 && nIdx !== -1) {
        photoIdx = pIdx;
        nameIdx = nIdx;
        startRow = r + 1;
        break;
      }
    }

    if (photoIdx === -1 || nameIdx === -1) continue;

    for (let r = startRow; r < rows.length; r++) {
      const cells = getElementsByTag(rows[r], 'tc');
      if (cells.length <= Math.max(photoIdx, nameIdx)) continue;
      const studentName = extractCellText(cells[nameIdx]);
      if (!studentName || normalizeHeader(studentName) === 'ten') continue;

      const relId = extractFirstImageRelId(cells[photoIdx]);
      const target = relId ? relsMap.get(relId) : undefined;
      let avatar = '';
      if (target) {
        const mediaPath = target.startsWith('word/') ? target : `word/${target}`;
        const mediaFile =
          zip.file(mediaPath) ??
          zip.file(mediaPath.replace(/\//g, '\\')) ??
          zip.file(new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'))[0];
        if (mediaFile) {
          const base64 = await mediaFile.async('base64');
          avatar = `data:${inferImageMime(mediaPath)};base64,${base64}`;
        }
      }
      results.push({ studentName, avatar });
    }
  }

  if (results.length === 0) {
    throw new Error('Không tìm thấy bảng có cột "Ảnh" và "Tên" trong file Word.');
  }
  return results;
}

/**
 * Merges incoming student data (from Excel, Word photos, or Word comments)
 * into the existing student list by matching student names.
 */
export function mergeStudentRecords(
  incoming: Partial<ExcelStudentRow>[],
  existing: ExcelStudentRow[],
): { merged: ExcelStudentRow[]; matchedCount: number; missingCount: number } {
  const exactMap = new Map<string, { index: number; row: ExcelStudentRow }>();
  const looseMap = new Map<string, { index: number; row: ExcelStudentRow }>();

  existing.forEach((row, index) => {
    exactMap.set(normalizeNameExact(row.studentName), { index, row });
    looseMap.set(normalizeNameLoose(row.studentName), { index, row });
  });

  const usedIndices = new Set<number>();
  const merged: ExcelStudentRow[] = [];
  let matchedCount = 0;
  let missingCount = 0;

  for (const item of incoming) {
    const name = (item.studentName ?? '').trim();
    if (!name) continue;
    const match =
      exactMap.get(normalizeNameExact(name)) ??
      looseMap.get(normalizeNameLoose(name));

    if (match) {
      usedIndices.add(match.index);
      matchedCount++;
      merged.push({
        studentName: name || match.row.studentName,
        parentName: item.parentName ?? match.row.parentName ?? '',
        phone: item.phone ?? match.row.phone ?? '',
        comment: item.comment ?? match.row.comment,
        avatar: item.avatar ?? match.row.avatar,
      });
    } else {
      missingCount++;
      merged.push({
        studentName: name,
        parentName: item.parentName ?? '',
        phone: item.phone ?? '',
        comment: item.comment,
        avatar: item.avatar,
      });
    }
  }

  existing.forEach((row, index) => {
    if (!usedIndices.has(index)) {
      merged.push({ ...row });
    }
  });

  return { merged, matchedCount, missingCount };
}
