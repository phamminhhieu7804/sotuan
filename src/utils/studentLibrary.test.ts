import { describe, expect, it } from 'vitest';
import type { StudentPhotoItem } from '../types/report';
import { formatEditedBadge, mergePhotoRowsIntoLibrary } from './studentLibrary';

describe('studentLibrary', () => {
  it('merges imported Word photos, updates existing matches, and appends new students', () => {
    const existing: StudentPhotoItem[] = [
      {
        id: 's1',
        name: 'Nguyễn Minh Triết',
        nameKey: 'nguyen minh triet',
        avatar: 'data:image/jpeg;base64,old',
        sortOrder: 1,
        updatedAt: '2026-12-20T08:00:00.000Z',
      },
    ];

    const incoming = [
      { studentName: 'NGUYEN MINH TRIET', avatar: 'data:image/jpeg;base64,new' },
      { studentName: 'Trần Nhật Vượng', avatar: 'data:image/jpeg;base64,vuong' },
    ];

    const res = mergePhotoRowsIntoLibrary(existing, incoming, '2026-12-25T06:05:00.000Z');
    expect(res.updatedCount).toBe(1);
    expect(res.addedCount).toBe(1);
    expect(res.upserted[0]).toMatchObject({
      id: 's1',
      avatar: 'data:image/jpeg;base64,new',
    });
    expect(res.upserted[1]).toMatchObject({
      name: 'Trần Nhật Vượng',
      nameKey: 'tran nhat vuong',
      sortOrder: 2,
    });
  });

  it('formats edited badge with local timestamp', () => {
    const badge = formatEditedBadge('2026-12-25T06:05:00.000Z');
    expect(badge).toContain('Đã sửa ·');
    expect(badge.split(' · ')).toHaveLength(2);
    expect(formatEditedBadge(undefined)).toBe('Đã sửa');
  });
});
