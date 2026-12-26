// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { normalizeStudentKey, parseWordCommentsFromXml } from './wordParser';

describe('wordParser', () => {
  it('parses 2-column evaluation tables (Tên | Nhận xét) and ignores merged titles', () => {
    const xml = `
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>BẢNG ĐÁNH GIÁ CUỐI TUẦN</w:t></w:r></w:p></w:tc>
            </w:tr>
            <w:tr>
              <w:tc><w:p><w:r><w:t>Tên</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Nhận xét</w:t></w:r></w:p></w:tc>
            </w:tr>
            <w:tr>
              <w:tc><w:p><w:r><w:t>Boone Juliana Linh</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé vui vẻ,</w:t><w:br/><w:t>hoạt bát.</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>Lê Nguyễn Chiêu Dương</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé thân thiện.</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
        </w:body>
      </w:document>
    `;

    expect(parseWordCommentsFromXml(xml)).toEqual([
      { studentName: 'Boone Juliana Linh', comment: 'Bé vui vẻ, hoạt bát.' },
      { studentName: 'Lê Nguyễn Chiêu Dương', comment: 'Bé thân thiện.' },
    ]);
  });

  it('parses headerless 2-column tables (Tên | Nhận xét)', () => {
    const xml = `
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>Nguyễn Minh Triết</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé học ngoan và chủ động.</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
        </w:body>
      </w:document>
    `;

    expect(parseWordCommentsFromXml(xml)).toEqual([
      { studentName: 'Nguyễn Minh Triết', comment: 'Bé học ngoan và chủ động.' },
    ]);
  });

  it('parses headerless 3-column tables (STT | Tên | Nhận xét) and 2-column gridSpan tables', () => {
    const xml = `
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>1</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Boone Juliana Linh</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé vui vẻ, tự tin.</w:t></w:r></w:p></w:tc>
            </w:tr>
            <w:tr>
              <w:tc><w:p><w:r><w:t>2</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Trần Nhật Vượng</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé nhanh nhẹn.</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>Handojo Thuỳ Chi</w:t></w:r></w:p></w:tc>
              <w:tc>
                <w:tcPr><w:gridSpan w:val="2"/></w:tcPr>
                <w:p><w:r><w:t>Bé điềm đạm, lắng nghe tốt.</w:t></w:r></w:p>
              </w:tc>
            </w:tr>
          </w:tbl>
        </w:body>
      </w:document>
    `;

    expect(parseWordCommentsFromXml(xml)).toEqual([
      { studentName: 'Boone Juliana Linh', comment: 'Bé vui vẻ, tự tin.' },
      { studentName: 'Trần Nhật Vượng', comment: 'Bé nhanh nhẹn.' },
      { studentName: 'Handojo Thuỳ Chi', comment: 'Bé điềm đạm, lắng nghe tốt.' },
    ]);
  });

  it('skips custom header rows on 2-column tables without standard keywords', () => {
    const xml = `
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>Bé</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Ghi chú tuần 1</w:t></w:r></w:p></w:tc>
            </w:tr>
            <w:tr>
              <w:tc><w:p><w:r><w:t>Ngô Bảo Vy</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé ngoan, tích cực tham gia hoạt động.</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
        </w:body>
      </w:document>
    `;

    expect(parseWordCommentsFromXml(xml)).toEqual([
      { studentName: 'Ngô Bảo Vy', comment: 'Bé ngoan, tích cực tham gia hoạt động.' },
    ]);
  });

  it('normalizes invisible chars, prefixes, punctuation, case, and Vietnamese diacritics', () => {
    expect(normalizeStudentKey('\u200B1. Bé Nguyễn\u00A0Minh Triết (Ben)')).toBe(
      'nguyen minh triet',
    );
    expect(normalizeStudentKey('NGUYEN MINH TRIET')).toBe('nguyen minh triet');
    expect(normalizeStudentKey('Đoàn Phúc Anh')).toBe('doan phuc anh');
  });

  it('throws a clear Vietnamese error for malformed XML', () => {
    expect(() => parseWordCommentsFromXml('<w:document><w:body>')).toThrow(/XML/);
  });
});
