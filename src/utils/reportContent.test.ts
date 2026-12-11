import { describe, expect, it } from 'vitest';
import { DEFAULT_FORM_DATA } from './storage';
import { buildReportTexts } from './reportContent';

describe('buildReportTexts', () => {
  it('builds the header, name and teachers lines for the report', () => {
    const texts = buildReportTexts({
      ...DEFAULT_FORM_DATA,
      studentName: 'NGUYỄN TRẦN PHƯƠNG LINH',
      fromDate: '07/12/2026',
      toDate: '11/12/2026',
    });

    expect(texts.studentName).toBe('Nguyễn Trần Phương Linh');
    expect(texts.schoolYear).toBe('School year: 2026 - 2027');
    expect(texts.dateRange).toBe('(07/12 - 11/12)');
    expect(texts.teachers).toBe('Teachers: Ms Hiền - Ms Linh - Ms Thúy');
  });

  it('leaves lines empty when data is missing', () => {
    const texts = buildReportTexts({
      ...DEFAULT_FORM_DATA,
      teacher1: '',
      teacher2: '',
      teacher3: '',
    });

    expect(texts.schoolYear).toBe('');
    expect(texts.dateRange).toBe('');
    expect(texts.teachers).toBe('');
  });
});
