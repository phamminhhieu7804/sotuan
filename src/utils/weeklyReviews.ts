import type {
  ReportFormData,
  SavedStudentReport,
  StudentPhotoItem,
  WeeklyReviewRow,
} from '../types/report';
import { getLocalDateKey } from './savedDateFilter';
import { toVietnameseTitleCase } from './textWrap';
import { formatDateVi } from './weekDates';
import { normalizeStudentKey, type WordCommentRow } from './wordParser';
import { normalizeZaloPhone } from './zalo';

export const MAX_REVIEW_WEEKS = 8;

function isValidDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parseDateKeyLocal(dateKey: string): Date {
  if (!isValidDateKey(dateKey)) return new Date();
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Returns the Monday `YYYY-MM-DD` key for the school week containing `reference`.
 */
export function getWeekKey(reference: Date = new Date()): string {
  const day = reference.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate() + diffToMonday);
  return getLocalDateKey(monday);
}

/**
 * Shifts a Monday weekKey by `deltaWeeks` weeks.
 */
export function shiftWeekKey(weekKey: string, deltaWeeks: number): string {
  const monday = parseDateKeyLocal(weekKey);
  monday.setDate(monday.getDate() + deltaWeeks * 7);
  return getLocalDateKey(monday);
}

/**
 * Returns Monday/Friday formatted strings for a Monday `weekKey`.
 */
export function getWeekDateRangeFromKey(weekKey: string): {
  fromDate: string;
  toDate: string;
  shortLabel: string;
} {
  const monday = parseDateKeyLocal(weekKey);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  const fromDate = formatDateVi(monday);
  const toDate = formatDateVi(friday);
  return {
    fromDate,
    toDate,
    shortLabel: `${fromDate.slice(0, 5)} - ${toDate.slice(0, 5)}`,
  };
}

/**
 * True when `weekKey` is within the last `maxWeeks` weeks relative to `currentWeekKey`.
 */
export function isWithinWeekRetention(
  weekKey: string,
  currentWeekKey: string = getWeekKey(),
  maxWeeks: number = MAX_REVIEW_WEEKS,
): boolean {
  if (!isValidDateKey(weekKey) || !isValidDateKey(currentWeekKey)) return false;
  const cur = parseDateKeyLocal(currentWeekKey).getTime();
  const target = parseDateKeyLocal(weekKey).getTime();
  const diffWeeks = Math.round((cur - target) / (7 * 24 * 60 * 60 * 1000));
  return diffWeeks >= 0 && diffWeeks < maxWeeks;
}

/**
 * Returns sorted descending list of week keys within retention, always including `currentWeekKey`.
 */
export function getRecentWeekKeys(
  currentWeekKey: string,
  existingWeekKeys: Array<string | undefined | null>,
  maxWeeks: number = MAX_REVIEW_WEEKS,
): string[] {
  const set = new Set<string>([currentWeekKey]);
  for (const key of existingWeekKeys) {
    if (isValidDateKey(key) && isWithinWeekRetention(key, currentWeekKey, maxWeeks)) {
      set.add(key);
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function makeReviewDocId(weekKey: string, studentId: string): string {
  return `${weekKey}__${studentId}`;
}

/**
 * Builds blank pending review rows from the student photo library for a new week.
 */
export function buildWeekRowsFromLibrary(
  library: StudentPhotoItem[],
  weekKey: string,
  nowIso: string = new Date().toISOString(),
): WeeklyReviewRow[] {
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  const rows: WeeklyReviewRow[] = [];

  for (const student of library) {
    const nameKey = student.nameKey || normalizeStudentKey(student.name);
    if (!nameKey || seenIds.has(student.id) || seenKeys.has(nameKey)) continue;
    seenIds.add(student.id);
    seenKeys.add(nameKey);
    rows.push({
      id: makeReviewDocId(weekKey, student.id),
      weekKey,
      studentId: student.id,
      studentName: student.name,
      comment: '',
      status: 'pending',
      managerNote: '',
      updatedAt: nowIso,
    });
  }
  return rows;
}

/**
 * Clears comments, status flags, and revision badges across a week's review rows.
 */
export function buildResetWeekRows(
  rows: WeeklyReviewRow[],
  nowIso: string = new Date().toISOString(),
): WeeklyReviewRow[] {
  return rows.map((r) => ({
    ...r,
    comment: '',
    status: 'pending',
    managerNote: '',
    wasRevised: false,
    revisedAt: '',
    updatedAt: nowIso,
  }));
}

/**
 * Computes the field patch when saving an edited comment, marking `wasRevised`
 * only when replacing a `needs_fix` row with non-empty text.
 */
export function buildCommentSavePatch(
  row: WeeklyReviewRow,
  nextComment: string,
  nowIso: string = new Date().toISOString(),
): Partial<WeeklyReviewRow> {
  const hasText = nextComment.trim().length > 0;
  const changed = row.comment.trim() !== nextComment.trim();
  const wasNeedsFix = row.status === 'needs_fix';
  const wasApproved = row.status === 'approved';
  return {
    comment: nextComment,
    updatedAt: nowIso,
    ...(changed && wasApproved ? { status: 'pending', managerNote: '' } : {}),
    ...(changed && wasNeedsFix
      ? hasText
        ? { status: 'pending', managerNote: '', wasRevised: true, revisedAt: nowIso }
        : { status: 'pending', managerNote: '', wasRevised: false, revisedAt: '' }
      : !hasText
        ? { wasRevised: false, revisedAt: '' }
        : {}),
  };
}

/**
 * Sorts a week's review rows to match the photo library order, then Vietnamese name.
 */
export function sortWeekRowsByLibrary(
  rows: WeeklyReviewRow[],
  library: StudentPhotoItem[],
): WeeklyReviewRow[] {
  return [...rows].sort((a, b) => {
    const idxA = library.findIndex((p) => p.id === a.studentId);
    const idxB = library.findIndex((p) => p.id === b.studentId);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.studentName.localeCompare(b.studentName, 'vi');
  });
}

/**
 * Merges imported Word comments into a week's review rows, linking to the photo library by name.
 */
export function mergeWordCommentsIntoWeek(
  existingWeekRows: WeeklyReviewRow[],
  wordRows: WordCommentRow[],
  library: StudentPhotoItem[],
  weekKey: string,
  nowIso: string = new Date().toISOString(),
): { upserted: WeeklyReviewRow[]; matchedPhotos: number } {
  const libByKey = new Map(library.map((item) => [item.nameKey || normalizeStudentKey(item.name), item]));
  const existingByKey = new Map(
    existingWeekRows.map((row) => [normalizeStudentKey(row.studentName), row]),
  );
  const upserted: WeeklyReviewRow[] = [];
  let matchedPhotos = 0;

  for (const w of wordRows) {
    const cleanName = w.studentName.trim();
    const key = normalizeStudentKey(cleanName);
    if (!key) continue;

    const libMatch = libByKey.get(key);
    if (libMatch?.avatar) matchedPhotos++;
    const existing = existingByKey.get(key);
    const studentId = existing?.studentId ?? libMatch?.id ?? `word-${key.replace(/\s+/g, '-')}`;
    const docId = existing?.id ?? makeReviewDocId(weekKey, studentId);

    const isRevisionFromFlag = Boolean(
      existing && existing.status === 'needs_fix' && existing.comment.trim() !== w.comment.trim(),
    );
    upserted.push({
      id: docId,
      weekKey,
      studentId,
      studentName: libMatch?.name ?? cleanName,
      comment: w.comment.trim(),
      status: isRevisionFromFlag ? 'pending' : (existing?.status ?? 'pending'),
      managerNote: isRevisionFromFlag ? '' : (existing?.managerNote ?? ''),
      updatedAt: nowIso,
      ...(existing?.wasRevised || isRevisionFromFlag
        ? { wasRevised: true, revisedAt: existing?.revisedAt ?? nowIso }
        : {}),
    });
  }

  return { upserted, matchedPhotos };
}

/**
 * Generates `SavedStudentReport` records from approved review rows with non-empty comments.
 * Reuses an existing report ID if the student already has a card saved for `todayKey`.
 */
export function buildReportsFromApprovedRows(
  rows: WeeklyReviewRow[],
  library: StudentPhotoItem[],
  weekKey: string,
  sharedForm: ReportFormData,
  todayKey: string,
  existingSavedToday: SavedStudentReport[],
  nowIso: string = new Date().toISOString(),
): SavedStudentReport[] {
  const libById = new Map(library.map((item) => [item.id, item]));
  const libByKey = new Map(library.map((item) => [item.nameKey || normalizeStudentKey(item.name), item]));
  const existingByKey = new Map(
    existingSavedToday.map((item) => [normalizeStudentKey(item.studentName), item]),
  );
  const { fromDate, toDate } = getWeekDateRangeFromKey(weekKey);
  const normalizedPhone = normalizeZaloPhone(sharedForm.zaloPhone);

  return rows
    .filter((row) => row.status === 'approved' && row.comment.trim().length > 0)
    .map((row) => {
      const nameKey = normalizeStudentKey(row.studentName);
      const photoItem = libById.get(row.studentId) ?? libByKey.get(nameKey);
      const displayName = toVietnameseTitleCase(photoItem?.name ?? row.studentName);
      const existing = existingByKey.get(nameKey);
      const avatar = photoItem?.avatar || existing?.photos.avatar;

      const form: ReportFormData = {
        ...sharedForm,
        studentName: displayName,
        fromDate,
        toDate,
        comment: row.comment.trim(),
        zaloPhone: normalizedPhone,
      };

      return {
        id: existing?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        studentName: displayName,
        phone: normalizedPhone,
        done: existing?.done ?? false,
        savedAt: nowIso,
        sentDate: todayKey,
        form,
        photos: avatar ? { avatar } : {},
      };
    });
}
