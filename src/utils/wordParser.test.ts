// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildMatchedStudentList, parseWordCommentsFromXml } from './wordParser';

describe('wordParser', () => {
  it('ignores merged title rows and multi-page tables without repeated headers', () => {
    const xml = `
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>BẢNG TỔNG HỢP NHẬN XÉT HỌC SINH</w:t></w:r></w:p></w:tc>
            </w:tr>
            <w:tr>
              <w:tc><w:p><w:r><w:t>STT</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Họ và tên</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Nhận xét</w:t></w:r></w:p></w:tc>
            </w:tr>
            <w:tr>
              <w:tc><w:p><w:r><w:t>1</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Boone Juliana Linh</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>Bé vui vẻ,</w:t><w:br/><w:t>hoạt bát.</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
          <w:tbl>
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

  it('shows ONLY students from the weekly comment Word file, matched with Excel and Photo Word', () => {
    const excelPool = [
      { studentName: 'Boone Juliana Linh', parentName: 'Hà Thị Như Thuỷ', phone: '0901991255' },
      { studentName: 'NGUYỄN MINH TRIẾT', parentName: 'Phạm Thị Hà An', phone: '0914016555' },
      { studentName: 'NGUYỄN HẠ LINH', parentName: 'NGUYỄN THỊ HÀ GIANG', phone: '0935664114' },
    ];
    const photoPool = [
      { studentName: 'Nguyễn Minh Triết', avatar: 'data:image/jpeg;base64,triet' },
      { studentName: 'Lê Nguyễn Chiêu Dương', avatar: 'data:image/jpeg;base64,duong' },
    ];
    const commentPool = [
      { studentName: 'Nguyễn Minh Triết', comment: 'Bé tiếp thu tốt.' },
      { studentName: 'Lê Nguyễn Chiêu Dương', comment: 'Bé thân thiện.' },
    ];

    const res = buildMatchedStudentList(excelPool, photoPool, commentPool);
    expect(res.matchedExcelCount).toBe(1);
    expect(res.missingExcelCount).toBe(1);
    expect(res.students).toEqual([
      {
        studentName: 'Nguyễn Minh Triết',
        parentName: 'Phạm Thị Hà An',
        phone: '0914016555',
        avatar: 'data:image/jpeg;base64,triet',
        comment: 'Bé tiếp thu tốt.',
      },
      {
        studentName: 'Lê Nguyễn Chiêu Dương',
        parentName: '',
        phone: '',
        avatar: 'data:image/jpeg;base64,duong',
        comment: 'Bé thân thiện.',
      },
    ]);
  });
});
