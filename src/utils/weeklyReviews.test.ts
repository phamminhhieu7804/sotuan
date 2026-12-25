import { describe, expect, it } from 'vitest';
import type { SavedStudentReport, StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import { DEFAULT_FORM_DATA } from './storage';
import {
  buildReportsFromApprovedRows,
  buildWeekRowsFromLibrary,
  getRecentWeekKeys,
  getWeekDateRangeFromKey,
  getWeekKey,
  mergeWordCommentsIntoWeek,
  shiftWeekKey,
} from './weeklyReviews';

describe('weeklyReviews', () => {
  it('computes Monday week keys and Mon-Fri ranges', () => {
    // 2026-12-25 is Friday -> Monday is 2026-12-21
    const key = getWeekKey(new Date(2026, 11, 25));
    expect(key).toBe('2026-12-21');
    expect(getWeekDateRangeFromKey(key)).toEqual({
      fromDate: '21/12/2026',
      toDate: '25/12/2026',
      shortLabel: '21/12 - 25/12',
    });
    expect(shiftWeekKey(key, -1)).toBe('2026-12-14');
  });

  it('keeps up to 8 recent weeks including current week', () => {
    const cur = '2026-12-21';
    const keys = getRecentWeekKeys(cur, ['2026-12-14', '2026-11-02', '2026-10-19'], 8);
    expect(keys).toEqual(['2026-12-21', '2026-12-14', '2026-11-02']);
  });

  it('merges Word comments with photo library and builds reports only for approved rows', () => {
    const library: StudentPhotoItem[] = [
      {
        id: 's1',
        name: 'Nguyễn Minh Triết',
        nameKey: 'nguyen minh triet',
        avatar: 'data:image/jpeg;base64,triet',
        sortOrder: 1,
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
    ];
    const merged = mergeWordCommentsIntoWeek(
      [],
      [
        { studentName: 'NGUYEN MINH TRIET', comment: 'Con học tốt.' },
        { studentName: 'Bé Mới', comment: 'Con vui vẻ.' },
      ],
      library,
      '2026-12-21',
      '2026-12-25T06:00:00.000Z',
    );
    expect(merged.matchedPhotos).toBe(1);
    expect(merged.upserted).toHaveLength(2);

    const rows: WeeklyReviewRow[] = [
      { ...merged.upserted[0], status: 'approved' },
      { ...merged.upserted[1], status: 'needs_fix' },
    ];
    const existingToday: SavedStudentReport[] = [
      {
        id: 'keep-id',
        studentName: 'Nguyễn Minh Triết',
        done: true,
        savedAt: '2026-12-25T05:00:00.000Z',
        sentDate: '2026-12-25',
        form: { ...DEFAULT_FORM_DATA, studentName: 'Nguyễn Minh Triết' },
        photos: {},
      },
    ];
    const generated = buildReportsFromApprovedRows(
      rows,
      library,
      '2026-12-21',
      { ...DEFAULT_FORM_DATA, teacher1: 'Cô Hiền', zaloPhone: '0901234567' },
      '2026-12-25',
      existingToday,
      '2026-12-25T06:10:00.000Z',
    );
    expect(generated).toHaveLength(1);
    expect(generated[0].id).toBe('keep-id');
    expect(generated[0].studentName).toBe('Nguyễn Minh Triết');
    expect(generated[0].photos.avatar).toBe('data:image/jpeg;base64,triet');
    expect(generated[0].form.fromDate).toBe('21/12/2026');
    expect(generated[0].phone).toBe('0901234567');
  });

  it('converts lowercase student names to Vietnamese title case when generating reports', () => {
    const rows: WeeklyReviewRow[] = [
      {
        id: '2026-12-21__s1',
        weekKey: '2026-12-21',
        studentId: 's1',
        studentName: 'nguyễn hoàng thiện minh',
        comment: 'Bé học ngoan.',
        status: 'approved',
        managerNote: '',
        updatedAt: '2026-12-25T06:00:00.000Z',
      },
    ];
    const generated = buildReportsFromApprovedRows(
      rows,
      [],
      '2026-12-21',
      { ...DEFAULT_FORM_DATA },
      '2026-12-25',
      [],
    );
    expect(generated[0].studentName).toBe('Nguyễn Hoàng Thiện Minh');
    expect(generated[0].form.studentName).toBe('Nguyễn Hoàng Thiện Minh');
  });

  it('does not mark a normal pending row as revised when updated from Word', () => {
    const existing: WeeklyReviewRow[] = [
      {
        id: '2026-12-21__s1',
        weekKey: '2026-12-21',
        studentId: 's1',
        studentName: 'Bé A',
        comment: 'Nhận xét ban đầu.',
        status: 'pending',
        managerNote: '',
        updatedAt: '2026-12-25T05:00:00.000Z',
      },
    ];
    const merged = mergeWordCommentsIntoWeek(
      existing,
      [{ studentName: 'Bé A', comment: 'Sửa lại câu chữ.' }],
      [],
      '2026-12-21',
      '2026-12-25T06:00:00.000Z',
    );
    expect(merged.upserted[0].wasRevised).toBeUndefined();
    expect(merged.upserted[0].revisedAt).toBeUndefined();
  });

  it('builds blank pending rows from student photo library and skips duplicates', () => {
    const library: StudentPhotoItem[] = [
      {
        id: 's1',
        name: 'Nguyễn Minh Triết',
        nameKey: 'nguyen minh triet',
        avatar: 'data:image/jpeg;base64,a',
        sortOrder: 1,
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
      {
        id: 's2',
        name: 'nguyen minh triet',
        nameKey: 'nguyen minh triet',
        avatar: '',
        sortOrder: 2,
        updatedAt: '2026-12-21T00:00:00.000Z',
      },
      {
        id: 's3',
        name: 'Trần Nhật Vượng',
        nameKey: 'tran nhat vuong',
        avatar: '',
        sortOrder: 3,
        updatedAt: '2026-12-22T00:00:00.000Z',
      },
    ];

    const rows = buildWeekRowsFromLibrary(library, '2026-12-28', '2026-12-28T01:00:00.000Z');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      id: '2026-12-28__s1',
      weekKey: '2026-12-28',
      studentId: 's1',
      studentName: 'Nguyễn Minh Triết',
      comment: '',
      status: 'pending',
      managerNote: '',
      updatedAt: '2026-12-28T01:00:00.000Z',
    });
    expect(rows[1].id).toBe('2026-12-28__s3');
  });
});
