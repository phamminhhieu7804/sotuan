import JSZip from 'jszip';
import { stripVietnameseDiacritics } from './textWrap';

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

export const HEADER_NAME_TOKENS = new Set([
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

export function stripInvisible(value: string): string {
  return value.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00A0/g, ' ');
}

export function cleanNameForMatch(value: string): string {
  return stripInvisible(value)
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/^\s*\d+\s*[.):\-–—]\s*/, '')
    .replace(/^\s*(?:bé|be|em|học sinh|hoc sinh)\s+/i, '')
    .replace(/[.,;:!?'"`“”‘’\-–—_/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeHeader(value: string): string {
  return stripVietnameseDiacritics(stripInvisible(value))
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

export function normalizeNameExact(name: string): string {
  return cleanNameForMatch(name).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function getDirectChildrenByLocalName(parent: Element, localName: string): Element[] {
  const direct = Array.from(parent.children).filter(
    (el) => el.localName === localName || el.tagName === `w:${localName}` || el.tagName === localName,
  );
  if (direct.length > 0) return direct;
  const prefixed = Array.from(parent.getElementsByTagName(`w:${localName}`));
  return prefixed.length > 0 ? prefixed : Array.from(parent.getElementsByTagName(localName));
}

export function getTables(doc: Document): Element[] {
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

export function extractCellText(cell: Element | null): string {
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

export function expandRowCells(row: Element): Array<Element | null> {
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

export function matchesHeaderToken(normalizedHeader: string, candidate: string): boolean {
  if (normalizedHeader === candidate) return true;
  const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(normalizedHeader);
}

export function findCol(headers: string[], candidates: string[], excludeIdx = -1): number {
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

export function findAllColPairs(headers: string[]): Array<{ photoIdx: number; nameIdx: number }> {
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

import {
  findZipEntryByPath,
  MAX_XML_UNCOMPRESSED_BYTES,
  parseXmlOrThrow,
  readZipEntryBytesLimited,
} from './wordZipUtils';

export {
  bytesToBase64,
  findZipEntryByPath,
  MAX_IMAGE_UNCOMPRESSED_BYTES,
  MAX_XML_UNCOMPRESSED_BYTES,
  parseXmlOrThrow,
  readZipEntryBytesLimited,
} from './wordZipUtils';

const MAX_DOCX_BYTES = 25 * 1024 * 1024;

export async function openDocxXml(file: File): Promise<{ zip: JSZip; xmlText: string }> {
  if (file.size > MAX_DOCX_BYTES) {
    throw new Error('File Word quá lớn (giới hạn tối đa 25 MB).');
  }
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docFile = findZipEntryByPath(zip, 'word/document.xml');
  if (!docFile) {
    throw new Error('File Word không hợp lệ (không tìm thấy word/document.xml).');
  }
  const bytes = await readZipEntryBytesLimited(docFile, MAX_XML_UNCOMPRESSED_BYTES, 'Nội dung file Word');
  return { zip, xmlText: new TextDecoder('utf-8').decode(bytes) };
}

export function parseRelsMap(relsXml: string): Map<string, string> {
  const doc = parseXmlOrThrow(relsXml, 'File liên kết ảnh trong Word');
  const map = new Map<string, string>();
  for (const rel of Array.from(doc.getElementsByTagName('Relationship'))) {
    const id = rel.getAttribute('Id');
    const target = rel.getAttribute('Target');
    if (!id || !target) continue;
    const cleaned = target.replace(/\\/g, '/').replace(/^(\.\.\/)+/, '').replace(/^\/+/, '').replace(/\/+/g, '/');
    if (cleaned.split('/').includes('..')) continue;
    map.set(id, cleaned);
  }
  return map;
}

export function extractFirstImageRelId(cell: Element | null): string | null {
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

export function hasFloatingAnchor(root: Element): boolean {
  return Array.from(root.getElementsByTagName('*')).some(
    (el) => (el.localName || el.tagName.replace(/^.*:/, '')) === 'anchor',
  );
}

export function inferImageMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
