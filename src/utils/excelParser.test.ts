import { describe, expect, it } from 'vitest';
import { buildZaloUrl, normalizeZaloPhone, parseStudentRowsFromMatrix } from './excelParser';

describe('parseStudentRowsFromMatrix', () => {
  it('extracts studentName, parentName, and normalized phone from the Excel structure', () => {
    const matrix = [
      ['STT', 'Họ và tên học sinh', 'Ngày tháng năm sinh của trẻ', 'Họ và tên mẹ', 'Số điện thoại liên lạc của mẹ'],
      [1, 'Boone Juliana Linh', '17/07/2021', 'Hà Thị Như Thuỷ', '901991255'],
      [2, 'NGUYỄN MINH TRIẾT', '2021-02-02', 'Phạm Thị Hà An', '914016555'],
      ['', '', '', '', ''],
    ];

    const rows = parseStudentRowsFromMatrix(matrix);
    expect(rows).toEqual([
      { studentName: 'Boone Juliana Linh', parentName: 'Hà Thị Như Thuỷ', phone: '0901991255' },
      { studentName: 'NGUYỄN MINH TRIẾT', parentName: 'Phạm Thị Hà An', phone: '0914016555' },
    ]);
  });

  it('throws a clear error when required columns are missing', () => {
    const matrix = [
      ['STT', 'Ngày sinh'],
      [1, '01/01/2021'],
    ];
    expect(() => parseStudentRowsFromMatrix(matrix)).toThrow();
  });
});

describe('Zalo phone helpers', () => {
  it('prepends 0 to 9-digit Vietnamese mobile numbers and builds Zalo URL', () => {
    expect(normalizeZaloPhone('901991255')).toBe('0901991255');
    expect(normalizeZaloPhone('0901991255')).toBe('0901991255');
    expect(buildZaloUrl('901991255')).toBe('https://chat.zalo.me/0901991255');
  });
});
