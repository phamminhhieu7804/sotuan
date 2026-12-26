export const VIETNAM_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const VN_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: VIETNAM_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
});

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export interface VietnamDateParts {
  year: number;
  month: number;
  day: number;
  weekday: number;
}

/**
 * Extracts year, month, day, and JS weekday (0=Sun..6=Sat) in `Asia/Ho_Chi_Minh` time.
 */
export function getVietnamDateParts(date: Date = new Date()): VietnamDateParts {
  const parts = VN_FORMATTER.formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    year: Number(pick('year')),
    month: Number(pick('month')),
    day: Number(pick('day')),
    weekday: WEEKDAY_MAP[pick('weekday')] ?? 0,
  };
}

/**
 * Formats a Date (or ISO string) into a `YYYY-MM-DD` key in `Asia/Ho_Chi_Minh` time.
 */
export function getLocalDateKey(input: Date | string = new Date()): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    return getLocalDateKey(new Date());
  }
  const { year, month, day } = getVietnamDateParts(date);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Parses a `YYYY-MM-DD` key into a UTC-noon Date so day/week arithmetic never drifts across time zones.
 */
export function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function formatDateVi(date: Date): string {
  const { year, month, day } = getVietnamDateParts(date);
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/**
 * Returns the Monday (fromDate) and Friday (toDate) of the 5-day school week
 * containing the given reference date, formatted as DD/MM/YYYY in Vietnam time.
 */
export function getSchoolWeekDates(referenceDate: Date = new Date()): {
  fromDate: string;
  toDate: string;
} {
  const { year, month, day, weekday } = getVietnamDateParts(referenceDate);
  const diffToMonday = weekday === 0 ? -6 : 1 - weekday;
  const monday = new Date(Date.UTC(year, month - 1, day + diffToMonday, 12, 0, 0));
  const friday = new Date(monday.getTime() + 4 * 24 * 60 * 60 * 1000);

  return {
    fromDate: formatDateVi(monday),
    toDate: formatDateVi(friday),
  };
}

function parseDateVi(value: string): { day: string; month: string; year: number } | null {
  const m = (value ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return { day: m[1].padStart(2, '0'), month: m[2].padStart(2, '0'), year: Number(m[3]) };
}

/**
 * Formats the week range as "(07/12 - 11/12)" for the report header.
 */
export function formatShortDateRange(fromDate: string, toDate: string): string {
  const from = parseDateVi(fromDate);
  const to = parseDateVi(toDate);
  if (!from || !to) return '';
  return `(${from.day}/${from.month} - ${to.day}/${to.month})`;
}

/**
 * Returns the school year label ("2026 - 2027") that contains the given DD/MM/YYYY date.
 * The school year starts in August.
 */
export function getSchoolYearLabel(fromDate: string): string {
  const from = parseDateVi(fromDate);
  if (!from) return '';
  const startYear = Number(from.month) >= 8 ? from.year : from.year - 1;
  return `${startYear} - ${startYear + 1}`;
}
