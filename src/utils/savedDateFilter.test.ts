import { describe, expect, it } from 'vitest';
import type { SavedStudentReport } from '../types/report';
import { DEFAULT_FORM_DATA } from './storage';
import {
  filterReportsByDate,
  formatDateKeyDisplay,
  getAvailableDateKeys,
  isWithinRetentionDays,
  pruneExpiredReports,
  shiftDateKey,
} from './savedDateFilter';

function makeReport(id: string, sentDate: string): SavedStudentReport {
  return {
    id,
    studentName: `Bé ${id}`,
    done: true,
    savedAt: `${sentDate}T10:00:00`,
    sentDate,
    form: { ...DEFAULT_FORM_DATA, studentName: `Bé ${id}` },
    photos: {},
  };
}

describe('savedDateFilter', () => {
  it('formats and shifts date keys accurately', () => {
    expect(formatDateKeyDisplay('2026-12-21')).toBe('21/12/2026');
    expect(shiftDateKey('2026-12-21', -1)).toBe('2026-12-20');
    expect(shiftDateKey('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('keeps reports within 30 days and marks older ones expired', () => {
    const today = '2026-12-21';
    expect(isWithinRetentionDays('2026-12-21', today, 30)).toBe(true);
    expect(isWithinRetentionDays('2026-11-22', today, 30)).toBe(true); // 29 days ago -> day 30
    expect(isWithinRetentionDays('2026-11-21', today, 30)).toBe(false); // 30 days ago -> expired

    const items = [
      makeReport('today', '2026-12-21'),
      makeReport('day29', '2026-11-22'),
      makeReport('day30', '2026-11-21'),
      makeReport('old', '2026-10-01'),
    ];
    const { kept, expiredIds } = pruneExpiredReports(items, today, 30);
    expect(kept.map((i) => i.id)).toEqual(['today', 'day29']);
    expect(expiredIds).toEqual(['day30', 'old']);
  });

  it('always includes today key first and filters per day cleanly', () => {
    const today = '2026-12-21';
    const items = [makeReport('a', '2026-12-20'), makeReport('b', '2026-12-18')];
    expect(getAvailableDateKeys(items, today)).toEqual([
      '2026-12-21',
      '2026-12-20',
      '2026-12-18',
    ]);
    expect(filterReportsByDate(items, today)).toEqual([]);
    expect(filterReportsByDate(items, '2026-12-20').map((i) => i.id)).toEqual(['a']);
  });
});
