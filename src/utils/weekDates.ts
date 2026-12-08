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
