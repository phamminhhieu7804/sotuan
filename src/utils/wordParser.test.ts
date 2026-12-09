// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { mergeStudentRecords, parseWordCommentsFromXml } from './wordParser';

describe('wordParser', () => {
  it('parses STT / Họ và tên / Nhận xét table from document.xml', () => {
    const xml = `
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>STT</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Họ và tên</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Nhận xét</w:t></w:r></w:p></w:tc>
            </w:tr>
            <w:tr>
              <w:tc><w:p><w:r><w:t>1</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Boone Juliana Linh</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé vui vẻ, hoạt bát.</w:t></w:r></w:p></w:tc>
            </w:tr>
            <w:tr>
              <w:tc><w:p><w:r><w:t>24</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Lê Nguyễn Chiêu Dương</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé thân thiện.</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
        </w:body>
      </w:document>
    `;

    const rows = parseWordCommentsFromXml(xml);
    expect(rows).toEqual([
      { studentName: 'Boone Juliana Linh', comment: 'Bé vui vẻ, hoạt bát.' },
      { studentName: 'Lê Nguyễn Chiêu Dương', comment: 'Bé thân thiện.' },
    ]);
  });

  it('merges Excel + Word photos + Word comments across all 3 sources by name', () => {
    const excelRows = [
      { studentName: 'NGUYỄN MINH TRIẾT', parentName: 'Phạm Thị Hà An', phone: '0914016555' },
    ];
    const photoRows = [
      { studentName: 'Nguyễn Minh Triết', avatar: 'data:image/jpeg;base64,abc' },
      { studentName: 'Lê Nguyễn Chiêu Dương', avatar: 'data:image/jpeg;base64,xyz' },
    ];
    const commentRows = [
      { studentName: 'Nguyễn Minh Triết', comment: 'Bé tiếp thu tốt.' },
      { studentName: 'Lê Nguyễn Chiêu Dương', comment: 'Bé thân thiện.' },
    ];

    const step1 = mergeStudentRecords(photoRows, excelRows);
    const step2 = mergeStudentRecords(commentRows, step1.merged);

    expect(step2.matchedCount).toBe(2);
    expect(step2.merged).toEqual([
      {
        studentName: 'Nguyễn Minh Triết',
        parentName: 'Phạm Thị Hà An',
        phone: '0914016555',
        avatar: 'data:image/jpeg;base64,abc',
        comment: 'Bé tiếp thu tốt.',
      },
      {
        studentName: 'Lê Nguyễn Chiêu Dương',
        parentName: '',
        phone: '',
        avatar: 'data:image/jpeg;base64,xyz',
        comment: 'Bé thân thiện.',
      },
    ]);
  });
});
