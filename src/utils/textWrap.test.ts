import { describe, expect, it } from 'vitest';
import { buildDownloadFilename, toVietnameseTitleCase, wrapTextLines } from './textWrap';

describe('wrapTextLines', () => {
  const fixedCharWidth = (s: string) => s.length * 10;

  it('wraps text cleanly within maxWidth and maxLines', () => {
    const text = 'Tuần này bé đi học rất ngoan và ăn ngủ đúng giờ';
    const lines = wrapTextLines(text, 150, 9, fixedCharWidth);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(fixedCharWidth(line)).toBeLessThanOrEqual(150);
    }
  });

  it('preserves explicit line breaks and caps at maxLines', () => {
    const text = 'Dòng 1\nDòng 2\nDòng 3\nDòng 4';
    const lines = wrapTextLines(text, 200, 2, fixedCharWidth);
    expect(lines).toEqual(['Dòng 1', 'Dòng 2']);
  });

  it('starts a new line automatically after a sentence period', () => {
    const text = 'Bé học tập tích cực. Bé tự tin giao tiếp. Bé ăn hết suất.';
    const lines = wrapTextLines(text, 500, 7, fixedCharWidth);
    expect(lines).toEqual([
      'Bé học tập tích cực.',
      'Bé tự tin giao tiếp.',
      'Bé ăn hết suất.',
    ]);
  });
});

describe('buildDownloadFilename', () => {
  it('slugifies Vietnamese student names cleanly', () => {
    expect(buildDownloadFilename('Nguyễn Minh Anh')).toBe('nhan-xet-nguyen-minh-anh.png');
    expect(buildDownloadFilename('Đỗ Gia Bảo')).toBe('nhan-xet-do-gia-bao.png');
  });

  it('falls back when student name is empty', () => {
    expect(buildDownloadFilename('   ')).toBe('nhan-xet-cuoi-tuan.png');
  });
});

describe('toVietnameseTitleCase', () => {
  it('converts uppercase and lowercase Vietnamese names to Title Case', () => {
    expect(toVietnameseTitleCase('NGUYỄN MINH TRIẾT')).toBe('Nguyễn Minh Triết');
    expect(toVietnameseTitleCase('Nguyễn thị Phương Thúy')).toBe('Nguyễn Thị Phương Thúy');
    expect(toVietnameseTitleCase('  đoàn phúc anh  ')).toBe('Đoàn Phúc Anh');
  });
});
