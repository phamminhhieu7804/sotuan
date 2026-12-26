// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildCommentsDocumentXml, buildWordExportRows } from './wordCommentsExport';
import { parseWordCommentsFromXml } from './wordParser';
import type { StudentPhotoItem, WeeklyReviewRow } from '../types/report';

describe('wordCommentsExport', () => {
  it('generates a 2-column Tên | Nhận xét XML table that round-trips through parseWordCommentsFromXml', () => {
    const xml = buildCommentsDocumentXml([
      { studentName: 'Nguyễn Minh Triết', comment: 'Bé ngoan & chăm học.\nHợp tác tốt với cô.' },
      { studentName: 'Trần Nhật Vượng', comment: '' },
    ]);

    expect(xml).toContain('Tên');
    expect(xml).toContain('Nhận xét');
    expect(xml).toContain('&amp;');

    const parsed = parseWordCommentsFromXml(xml);
    expect(parsed).toEqual([
      { studentName: 'Nguyễn Minh Triết', comment: 'Bé ngoan & chăm học.\nHợp tác tốt với cô.' },
      { studentName: 'Trần Nhật Vượng', comment: '' },
    ]);
  });

  it('uses latest library name formatted in Vietnamese title case', () => {
    const library: StudentPhotoItem[] = [
      {
        id: 's1',
        name: 'nguyễn hoàng thiện minh',
        nameKey: 'nguyen hoang thien minh',
        avatar: '',
        sortOrder: 1,
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
    ];
    const rows: WeeklyReviewRow[] = [
      {
        id: '2026-12-21__s1',
        weekKey: '2026-12-21',
        studentId: 's1',
        studentName: 'ten cu',
        comment: '  Bé rất ngoan.  ',
        status: 'pending',
        managerNote: '',
        updatedAt: '2026-12-25T00:00:00.000Z',
      },
    ];

    expect(buildWordExportRows(rows, library)).toEqual([
      { studentName: 'Nguyễn Hoàng Thiện Minh', comment: 'Bé rất ngoan.' },
    ]);
  });
});
