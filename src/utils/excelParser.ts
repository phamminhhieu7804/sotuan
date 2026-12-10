import * as XLSX from 'xlsx';
import type { ExcelStudentRow } from '../types/report';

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

function findColumnIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const candidate of candidates) {
    const idx = normalized.findIndex((h) => h === candidate || h.includes(candidate));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Normalizes a Vietnamese phone number (adds leading 0 if Excel stripped it).
 */
export function normalizeZaloPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 9 && /^[35789]/.test(digits)) {
    return `0${digits}`;
  }
  if (digits.startsWith('84') && digits.length >= 11) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function buildZaloUrl(phone: string): string {
  const normalized = normalizeZaloPhone(phone);
  return normalized ? `https://chat.zalo.me/${normalized}` : '';
}

/**
 * Extracts student name, mother/parent name, phone (plus optional comment)
 * from a 2D sheet matrix.
 */
export function parseStudentRowsFromMatrix(rows: unknown[][]): ExcelStudentRow[] {
  if (rows.length < 2) return [];

  let headerRowIdx = -1;
  let studentIdx = -1;
  let motherIdx = -1;
  let phoneIdx = -1;
  let commentIdx = -1;

  const maxScan = Math.min(rows.length, 10);
  for (let r = 0; r < maxScan; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const headers = row.map((cell) => String(cell ?? ''));
    const sIdx = findColumnIndex(headers, [
      'ho va ten hoc sinh',
      'ho ten hoc sinh',
      'ho va ten be',
      'ho ten be',
      'ten be',
      'hoc sinh',
    ]);
    const mIdx = findColumnIndex(headers, [
      'ho va ten me',
      'ho ten me',
      'ten me',
      'phu huynh',
    ]);
    if (sIdx !== -1 || mIdx !== -1) {
      headerRowIdx = r;
      studentIdx = sIdx;
      motherIdx = mIdx;
      phoneIdx = findColumnIndex(headers, ['so dien thoai', 'dien thoai', 'sdt', 'zalo']);
      commentIdx = findColumnIndex(headers, ['nhan xet cua co', 'nhan xet']);
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error('Không tìm thấy cột "Họ và tên học sinh" hoặc "Họ và tên mẹ" trong file.');
  }

  const result: ExcelStudentRow[] = [];
  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;
    const studentName = studentIdx !== -1 ? String(row[studentIdx] ?? '').trim() : '';
    const parentName = motherIdx !== -1 ? String(row[motherIdx] ?? '').trim() : '';
    const phone = phoneIdx !== -1 ? normalizeZaloPhone(String(row[phoneIdx] ?? '')) : undefined;
    const comment = commentIdx !== -1 ? String(row[commentIdx] ?? '').trim() : undefined;

    if (!studentName && !parentName) continue;
    result.push({
      studentName,
      parentName,
      ...(phone ? { phone } : {}),
      ...(comment ? { comment } : {}),
    });
  }

  return result;
}

/**
 * Reads an uploaded Excel (.xlsx/.xls) or UTF-8 CSV file and extracts student & mother names.
 */
export async function parseExcelFile(file: File): Promise<ExcelStudentRow[]> {
  const isCsv = file.name.toLowerCase().endsWith('.csv');
  const workbook = isCsv
    ? XLSX.read(await file.text(), { type: 'string' })
    : XLSX.read(await file.arrayBuffer(), { type: 'array' });

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  return parseStudentRowsFromMatrix(matrix);
}
