import { describe, expect, it } from 'vitest';
import { formatShortDateRange, getSchoolWeekDates, getSchoolYearLabel } from './weekDates';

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

  it('uses Asia/Ho_Chi_Minh timezone across UTC midnight boundary', () => {
    // 2026-12-20T18:00:00Z is Monday 2026-12-21 01:00 in Vietnam.
    const res = getSchoolWeekDates(new Date('2026-12-20T18:00:00Z'));
    expect(res).toEqual({ fromDate: '21/12/2026', toDate: '25/12/2026' });
  });
});

describe('report header helpers', () => {
  it('formats the week range as (DD/MM - DD/MM)', () => {
    expect(formatShortDateRange('07/12/2026', '11/12/2026')).toBe('(07/12 - 11/12)');
    expect(formatShortDateRange('', '11/12/2026')).toBe('');
  });

  it('derives the school year that starts in August', () => {
    expect(getSchoolYearLabel('07/12/2026')).toBe('2026 - 2027');
    expect(getSchoolYearLabel('12/03/2027')).toBe('2026 - 2027');
    expect(getSchoolYearLabel('')).toBe('');
  });
});
