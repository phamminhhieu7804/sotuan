// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  applySharedToForm,
  clearSharedInfo,
  DEFAULT_FORM_DATA,
  extractSharedData,
  loadSharedInfo,
  saveSharedInfo,
} from './storage';

describe('shared template storage', () => {
  beforeEach(() => {
    clearSharedInfo();
  });

  it('saves shared fields and preserves manual studentName when applied', () => {
    const form = {
      ...DEFAULT_FORM_DATA,
      theme: 'girl' as const,
      studentName: 'Bé Bông',
      className: 'Mầm 2',
      week: '15',
      fromDate: '01/12/2026',
      toDate: '05/12/2026',
      comment: 'Con ngoan, lễ phép',
      teacherName: 'Cô Hoa',
      parentName: 'Mẹ Lan',
    };

    const shared = extractSharedData(form, { avatar: 'data:avatar', act1: 'data:act1' }, true);
    expect(saveSharedInfo(shared)).toBe(true);

    const loaded = loadSharedInfo();
    expect(loaded).not.toBeNull();

    const nextForm = applySharedToForm(
      { ...DEFAULT_FORM_DATA, studentName: 'Bé Tự Nhập' },
      loaded!,
    );
    expect(nextForm.studentName).toBe('Bé Tự Nhập');
    expect(nextForm.className).toBe('Mầm 2');
    expect(nextForm.teacherName).toBe('Cô Hoa');
    expect(loaded?.sharedActivityPhotos?.act1).toBe('data:act1');
    expect((loaded?.sharedActivityPhotos as Record<string, string>)?.avatar).toBeUndefined();
  });
});
