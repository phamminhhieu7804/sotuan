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
      studentName: 'Bé Bông',
      className: 'Mầm 2',
      week: '15',
      fromDate: '01/12/2026',
      toDate: '05/12/2026',
      comment: 'Con ngoan, lễ phép',
      teacher1: 'Cô Hoa',
      teacher2: 'Cô Lan',
      teacher3: 'Cô Mai',
      zaloPhone: '0901234567',
    };

    const shared = extractSharedData(form);
    expect(saveSharedInfo(shared)).toBe(true);

    const loaded = loadSharedInfo();
    expect(loaded).not.toBeNull();

    const nextForm = applySharedToForm(
      { ...DEFAULT_FORM_DATA, studentName: 'Bé Tự Nhập', comment: 'Nhận xét đang soạn' },
      loaded!,
    );
    expect(nextForm.studentName).toBe('Bé Tự Nhập');
    expect(nextForm.comment).toBe('Nhận xét đang soạn');
    expect(nextForm.className).toBe('Mầm 2');
    expect(nextForm.teacher1).toBe('Cô Hoa');
    expect(nextForm.teacher2).toBe('Cô Lan');
    expect(nextForm.teacher3).toBe('Cô Mai');
    expect(nextForm.zaloPhone).toBe('0901234567');
  });
});
