function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateVi(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/**
 * Returns the Monday (fromDate) and Friday (toDate) of the 5-day school week
 * containing the given reference date, formatted as DD/MM/YYYY.
 */
export function getSchoolWeekDates(referenceDate: Date = new Date()): {
  fromDate: string;
  toDate: string;
} {
  const day = referenceDate.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(referenceDate);
  monday.setDate(referenceDate.getDate() + diffToMonday);

  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);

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
