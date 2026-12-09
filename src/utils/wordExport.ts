import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { SavedStudentReport } from '../types/report';
import { renderReportPngBytes } from './canvasExport';

const TABLE_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
  left: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
  right: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
};

function buildReviewBoxRow(label: string): TableRow {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: TABLE_BORDERS,
        margins: { top: 100, bottom: 120, left: 140, right: 140 },
        children: [
          new Paragraph({
            children: [new TextRun({ text: label, bold: true, size: 22 })],
          }),
          new Paragraph({
            children: [new TextRun({ text: '', size: 22 })],
          }),
          new Paragraph({
            children: [new TextRun({ text: '', size: 22 })],
          }),
        ],
      }),
    ],
  });
}

function buildReviewTable(): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      buildReviewBoxRow('Nhận xét:'),
      buildReviewBoxRow('Cần sửa:'),
    ],
  });
}

/**
 * Generates and downloads a Word (.docx) summary of all saved student reports
 * with manager review ("Nhận xét") and revision ("Cần sửa") boxes under each image.
 */
export async function exportSavedReportsToWord(
  items: SavedStudentReport[],
): Promise<void> {
  if (items.length === 0) return;

  const first = items[0].form;
  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      children: [
        new TextRun({
          text: 'TỔNG HỢP PHIẾU NHẬN XÉT CUỐI TUẦN',
          bold: true,
          size: 30,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: [
            first.className ? `Lớp: ${first.className}` : null,
            first.week ? `Tuần: ${first.week}` : null,
            first.fromDate && first.toDate ? `(${first.fromDate} - ${first.toDate})` : null,
            `Tổng số: ${items.length} bé`,
          ]
            .filter(Boolean)
            .join('  |  '),
          size: 22,
          color: '475569',
        }),
      ],
    }),
  ];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const pngBytes = await renderReportPngBytes(item.form, item.photos);

    children.push(
      new Paragraph({
        pageBreakBefore: i > 0,
        spacing: { before: 120, after: 100 },
        children: [
          new TextRun({
            text: `${i + 1}. Bé: ${item.studentName || '(Chưa nhập tên)'}`,
            bold: true,
            size: 24,
          }),
          ...(item.parentName
            ? [new TextRun({ text: `  —  Phụ huynh: ${item.parentName}`, size: 22, color: '475569' })]
            : []),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 140 },
        children: [
          new ImageRun({
            type: 'png',
            data: pngBytes,
            transformation: { width: 580, height: 410 },
          }),
        ],
      }),
      buildReviewTable(),
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tong-hop-nhan-xet-cuoi-tuan.docx`;
  link.click();
  URL.revokeObjectURL(url);
}
