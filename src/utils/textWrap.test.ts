import { describe, expect, it } from 'vitest';
import {
  buildDownloadFilename,
  computeDynamicCardHeight,
  layoutDynamicCommentBlocks,
  toVietnameseTitleCase,
} from './textWrap';

describe('layoutDynamicCommentBlocks', () => {
  const measure = (fontSize: number, str: string) => str.length * (fontSize * 0.52);

  it('places a divider line only after the last wrapped line of each sentence', () => {
    const text =
      'Bé rất ngoan. Trong tiết tạo hình về chủ đề Noel, bé sáng tạo bức tranh ông già tuyết mang cá tính riêng.';
    const res = layoutDynamicCommentBlocks(text, 350, 324, measure);
    expect(res.lines.length).toBeGreaterThanOrEqual(3);
    expect(res.lines[0].dividerY).toBeDefined();
    expect(res.lines[1].dividerY).toBeUndefined();
    expect(res.lines[res.lines.length - 1].dividerY).toBeDefined();
  });

  it('renders up to 10 divider blocks even when sentences wrap onto multiple lines', () => {
    const tenLongSentences = Array.from(
      { length: 10 },
      (_, i) => `Trong hoạt động học tập thứ ${i + 1}, bé rất tích cực và hoàn thành tốt nhiệm vụ được giao.`,
    ).join(' ');
    const res = layoutDynamicCommentBlocks(tenLongSentences, 450, 420, measure, 10);
    const dividerCount = res.lines.filter((l) => l.dividerY !== undefined).length;
    expect(dividerCount).toBe(10);
    expect(res.lines.length).toBeGreaterThan(10);
  });

  it('adjusts card height dynamically up to 10 lines and expands cleanly past 10', () => {
    const shortRes = layoutDynamicCommentBlocks('Bé ngoan. Bé học tốt.', 500, 380, measure);
    expect(computeDynamicCardHeight(shortRes.lines, 330, 726, 531)).toBe(531);

    const fiveLineMock = [
      { text: '1', y: 23, dividerY: 33 },
      { text: '2', y: 78 },
      { text: '3', y: 111, dividerY: 121 },
      { text: '4', y: 166 },
      { text: '5', y: 199, dividerY: 209 },
    ];
    expect(computeDynamicCardHeight(fiveLineMock, 330, 726, 531)).toBe(650);

    const tenLineMock = Array.from({ length: 10 }, (_, i) => ({
      text: `${i}`,
      y: 23 + i * 31,
      dividerY: 33 + i * 31,
    }));
    expect(computeDynamicCardHeight(tenLineMock, 330, 726, 531)).toBe(753);

    const elevenLineMock = Array.from({ length: 11 }, (_, i) => ({
      text: `${i}`,
      y: 23 + i * 31,
      dividerY: 33 + i * 31,
    }));
    expect(computeDynamicCardHeight(elevenLineMock, 330, 726, 531)).toBe(784);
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
