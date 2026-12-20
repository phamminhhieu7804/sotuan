// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  buildMatchedStudentList,
  normalizeStudentKey,
  parseWordCommentsFromXml,
} from './wordParser';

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

  it('uses evaluation Word as primary source and matches photos case/diacritic-insensitively', () => {
    const commentPool = [
      { studentName: 'Nguyễn Minh Triết', comment: 'Bé tiếp thu tốt.' },
      { studentName: 'Handojo Thuỳ Chi', comment: 'Bé điềm đạm.' },
      { studentName: 'Đoàn Phúc Anh', comment: 'Bé vui vẻ.' },
    ];
    const photoPool = [
      { studentName: 'NGUYEN MINH TRIET', avatar: 'data:image/jpeg;base64,triet' },
      { studentName: 'handojo thùy chi\u200B', avatar: 'data:image/jpeg;base64,chi' },
      { studentName: 'Lê Nguyễn Chiêu Dương', avatar: 'data:image/jpeg;base64,duong' },
    ];

    const res = buildMatchedStudentList(commentPool, photoPool);
    expect(res.matchedPhotoCount).toBe(2);
    expect(res.missingPhotoCount).toBe(1);
    expect(res.ambiguousCount).toBe(0);
    expect(res.unmatchedPhotoNames).toEqual(['Lê Nguyễn Chiêu Dương']);
    expect(res.students).toEqual([
      {
        studentName: 'Nguyễn Minh Triết',
        comment: 'Bé tiếp thu tốt.',
        avatar: 'data:image/jpeg;base64,triet',
      },
      {
        studentName: 'Handojo Thuỳ Chi',
        comment: 'Bé điềm đạm.',
        avatar: 'data:image/jpeg;base64,chi',
      },
      {
        studentName: 'Đoàn Phúc Anh',
        comment: 'Bé vui vẻ.',
      },
    ]);
  });

  it('does not blindly match ambiguous diacritic-only duplicate names', () => {
    const commentPool = [{ studentName: 'Nguyen An', comment: 'Tốt' }];
    const photoPool = [
      { studentName: 'Nguyễn An', avatar: 'data:image/jpeg;base64,a1' },
      { studentName: 'Nguyễn Ấn', avatar: 'data:image/jpeg;base64,a2' },
    ];

    const res = buildMatchedStudentList(commentPool, photoPool);
    expect(res.ambiguousCount).toBe(1);
    expect(res.missingPhotoCount).toBe(1);
    expect(res.students[0].avatar).toBeUndefined();
  });
});
