import type { StudentPhotoItem } from '../types/report';
import { normalizeStudentKey, type WordPhotoRow } from './wordParser';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Generates a compact, URL-safe ID for a new student photo entry.
 */
export function makeStudentId(): string {
  return `stu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Formats an ISO timestamp into `HH:mm DD/MM/YYYY` in local time.
 */
export function formatAuditTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())} ${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/**
 * Formats an edited badge string with local timestamp.
 */
export function formatEditedBadge(iso?: string): string {
  const timeText = formatAuditTime(iso);
  return timeText ? `Đã sửa · ${timeText}` : 'Đã sửa';
}

/**
 * Sorts student photo entries stably by sortOrder then Vietnamese name.
 */
export function sortStudentPhotos(items: StudentPhotoItem[]): StudentPhotoItem[] {
  return [...items].sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return a.name.localeCompare(b.name, 'vi');
  });
}

/**
 * Merges imported Word photo rows into the existing library:
 * - Updates avatar for matching names (case/diacritic-insensitive).
 * - Appends unmatched students to the end.
 */
export function mergePhotoRowsIntoLibrary(
  existing: StudentPhotoItem[],
  incoming: WordPhotoRow[],
  nowIso: string = new Date().toISOString(),
): { upserted: StudentPhotoItem[]; updatedCount: number; addedCount: number } {
  const byKey = new Map<string, StudentPhotoItem>();
  let maxOrder = 0;

  for (const item of existing) {
    const key = item.nameKey || normalizeStudentKey(item.name);
    if (key && !byKey.has(key)) byKey.set(key, item);
    if (item.sortOrder > maxOrder) maxOrder = item.sortOrder;
  }

  const upserted: StudentPhotoItem[] = [];
  let updatedCount = 0;
  let addedCount = 0;

  for (const row of incoming) {
    const cleanName = row.studentName.trim();
    const key = normalizeStudentKey(cleanName);
    if (!key) continue;

    const current = byKey.get(key);
    if (current) {
      if (!row.avatar || row.avatar === current.avatar) continue;
      const updated: StudentPhotoItem = {
        ...current,
        avatar: row.avatar,
        updatedAt: nowIso,
      };
      byKey.set(key, updated);
      upserted.push(updated);
      updatedCount++;
      continue;
    }

    maxOrder += 1;
    const created: StudentPhotoItem = {
      id: makeStudentId(),
      name: cleanName,
      nameKey: key,
      avatar: row.avatar,
      sortOrder: maxOrder,
      updatedAt: nowIso,
    };
    byKey.set(key, created);
    upserted.push(created);
    addedCount++;
  }

  return { upserted, updatedCount, addedCount };
}
