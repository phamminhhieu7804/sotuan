import { describe, expect, it } from 'vitest';
import { formatPillDateRange, getSchoolWeekDates, splitDateParts } from './weekDates';

describe('getSchoolWeekDates', () => {
  it('calculates Monday to Friday for a mid-week date', () => {
    // Wednesday 2026-12-09
    const res = getSchoolWeekDates(new Date(2026, 11, 9));
    expect(res).toEqual({ fromDate: '07/12/2026', toDate: '11/12/2026' });
  });

  it('automatically moves to the new week on Monday', () => {
    // Monday 2026-12-14
    const res = getSchoolWeekDates(new Date(2026, 11, 14));
    expect(res).toEqual({ fromDate: '14/12/2026', toDate: '18/12/2026' });
  });

  it('keeps the finished Monday-Friday range on Sunday and handles month rollover', () => {
    // Sunday 2027-01-03 -> Monday was 28/12/2026, Friday was 01/01/2027
    const res = getSchoolWeekDates(new Date(2027, 0, 3));
    expect(res).toEqual({ fromDate: '28/12/2026', toDate: '01/01/2027' });
  });

  it('formats same-month date range into Weekly Review pill format', () => {
    expect(formatPillDateRange('07/12/2026', '11/12/2026')).toBe('07 - 11 / 12 / 2026');
  });

  it('splits DD/MM/YYYY dates into 4 parts for dotted segments', () => {
    expect(splitDateParts('07/12/2026', '11/12/2026')).toEqual({
      fromDay: '07',
      toDay: '11',
      month: '12',
      year: '2026',
    });
  });
});
