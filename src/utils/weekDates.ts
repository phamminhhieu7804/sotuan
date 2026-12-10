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

/**
 * Formats DD/MM/YYYY start and end dates into "DD - DD / MM / YYYY" for the Weekly Review pill.
 */
export function formatPillDateRange(fromDate: string, toDate: string): string {
  const from = fromDate.trim();
  const to = toDate.trim();
  if (!from && !to) return '';

  const mFrom = from.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const mTo = to.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mFrom && mTo) {
    if (mFrom[2] === mTo[2] && mFrom[3] === mTo[3]) {
      return `${mFrom[1].padStart(2, '0')} - ${mTo[1].padStart(2, '0')} / ${mFrom[2].padStart(2, '0')} / ${mFrom[3]}`;
    }
    return `${mFrom[1].padStart(2, '0')}/${mFrom[2].padStart(2, '0')} - ${mTo[1].padStart(2, '0')}/${mTo[2].padStart(2, '0')} / ${mTo[3]}`;
  }
  return [from, to].filter(Boolean).join(' - ');
}

/**
 * Extracts day1, day2, month, year parts from DD/MM/YYYY start/end dates
 * so each number can sit above its dotted segment.
 */
export function splitDateParts(
  fromDate: string,
  toDate: string,
): { fromDay: string; toDay: string; month: string; year: string } {
  const mFrom = fromDate.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const mTo = toDate.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!mFrom && !mTo) {
    return { fromDay: '', toDay: '', month: '', year: '' };
  }
  return {
    fromDay: mFrom ? mFrom[1].padStart(2, '0') : '',
    toDay: mTo ? mTo[1].padStart(2, '0') : '',
    month: (mTo?.[2] ?? mFrom?.[2] ?? '').padStart(2, '0'),
    year: mTo?.[3] ?? mFrom?.[3] ?? '',
  };
}
