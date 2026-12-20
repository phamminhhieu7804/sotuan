import type { SavedStudentReport } from '../types/report';

export const MAX_SAVED_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a Date (or ISO string) into a local `YYYY-MM-DD` key.
 */
export function getLocalDateKey(input: Date | string = new Date()): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    return getLocalDateKey(new Date());
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Formats `YYYY-MM-DD` into `DD/MM/YYYY`.
 */
export function formatDateKeyDisplay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-');
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

/**
 * Formats `YYYY-MM-DD` into short `DD/MM` label.
 */
export function formatDateKeyShort(dateKey: string): string {
  const [, m, d] = dateKey.split('-');
  if (!m || !d) return dateKey;
  return `${d}/${m}`;
}

/**
 * Shifts a `YYYY-MM-DD` key by delta days in local time.
 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const date = parseDateKeyLocal(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return getLocalDateKey(date);
}

/**
 * Returns the report's local send date (`YYYY-MM-DD`), falling back to `savedAt`.
 */
export function getReportDateKey(item: Pick<SavedStudentReport, 'sentDate' | 'savedAt'>): string {
  if (item.sentDate && /^\d{4}-\d{2}-\d{2}$/.test(item.sentDate)) {
    return item.sentDate;
  }
  return getLocalDateKey(item.savedAt);
}

/**
 * Returns true if `dateKey` is within the last `maxDays` days (inclusive of `todayKey`).
 */
export function isWithinRetentionDays(
  dateKey: string,
  todayKey: string = getLocalDateKey(),
  maxDays: number = MAX_SAVED_DAYS,
): boolean {
  const today = parseDateKeyLocal(todayKey).getTime();
  const target = parseDateKeyLocal(dateKey).getTime();
  const diffDays = Math.round((today - target) / MS_PER_DAY);
  return diffDays >= 0 && diffDays < maxDays;
}

/**
 * Separates reports older than `maxDays` days from reports that should be kept.
 */
export function pruneExpiredReports(
  items: SavedStudentReport[],
  todayKey: string = getLocalDateKey(),
  maxDays: number = MAX_SAVED_DAYS,
): { kept: SavedStudentReport[]; expiredIds: string[] } {
  const kept: SavedStudentReport[] = [];
  const expiredIds: string[] = [];

  for (const item of items) {
    const key = getReportDateKey(item);
    if (isWithinRetentionDays(key, todayKey, maxDays)) {
      kept.push(item);
    } else {
      expiredIds.push(item.id);
    }
  }

  return { kept, expiredIds };
}

/**
 * Returns unique `YYYY-MM-DD` keys sorted newest first, always including `todayKey`.
 */
export function getAvailableDateKeys(
  items: SavedStudentReport[],
  todayKey: string = getLocalDateKey(),
): string[] {
  const set = new Set<string>([todayKey]);
  for (const item of items) {
    set.add(getReportDateKey(item));
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

/**
 * Filters saved reports belonging to a specific `YYYY-MM-DD` date key.
 */
export function filterReportsByDate(
  items: SavedStudentReport[],
  dateKey: string,
): SavedStudentReport[] {
  return items.filter((item) => getReportDateKey(item) === dateKey);
}
