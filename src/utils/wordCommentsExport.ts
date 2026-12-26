import JSZip from 'jszip';
import type { StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import { toVietnameseTitleCase } from './textWrap';
import { normalizeStudentKey } from './wordXmlUtils';

export interface WordExportRow {
  studentName: string;
  comment: string;
}

const CONTENT_TYPES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

const ROOT_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const DOCUMENT_RELS_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
        <w:lang w:val="vi-VN"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
</w:styles>`;

function stripInvalidXmlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const valid = code === 0x09 || code === 0x0a || code === 0x0d || code >= 0x20;
    if (valid) out += value[i];
  }
  return out;
}

function escapeXml(value: string): string {
  return stripInvalidXmlChars(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildParagraphsXml(text: string, bold = false): string {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const boldTag = bold ? '<w:b/><w:bCs/>' : '';
  return lines
    .map((line) => {
      const safe = escapeXml(line);
      return `<w:p><w:pPr><w:spacing w:before="40" w:after="40" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${boldTag}</w:rPr><w:t xml:space="preserve">${safe}</w:t></w:r></w:p>`;
    })
    .join('');
}

function buildCellXml(text: string, widthDxa: number, options?: { header?: boolean; bold?: boolean }): string {
  const shading = options?.header ? '<w:shd w:val="clear" w:color="auto" w:fill="EAF2FF"/>' : '';
  return `<w:tc><w:tcPr><w:tcW w:w="${widthDxa}" w:type="dxa"/>${shading}<w:tcMar><w:top w:w="100" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/><w:left w:w="140" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tcMar><w:vAlign w:val="top"/></w:tcPr>${buildParagraphsXml(text, options?.header || options?.bold)}</w:tc>`;
}

/**
 * Generates the OOXML `word/document.xml` containing strictly 2 columns: Tên & Nhận xét.
 */
export function buildCommentsDocumentXml(rows: WordExportRow[]): string {
  const nameWidth = 3000;
  const commentWidth = 6360;
  const totalWidth = nameWidth + commentWidth;

  const headerRow = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${buildCellXml('Tên', nameWidth, { header: true })}${buildCellXml('Nhận xét', commentWidth, { header: true })}</w:tr>`;
  const bodyRows = rows
    .map(
      (row) =>
        `<w:tr><w:trPr><w:cantSplit/></w:trPr>${buildCellXml(row.studentName, nameWidth, { bold: true })}${buildCellXml(row.comment, commentWidth)}</w:tr>`,
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="${totalWidth}" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
          <w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
          <w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
          <w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        </w:tblBorders>
        <w:tblLayout w:type="fixed"/>
      </w:tblPr>
      <w:tblGrid>
        <w:gridCol w:w="${nameWidth}"/>
        <w:gridCol w:w="${commentWidth}"/>
      </w:tblGrid>
      ${headerRow}
      ${bodyRows}
    </w:tbl>
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1000" w:right="1200" w:bottom="1000" w:left="1200"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

/**
 * Maps review rows to clean `Tên` + `Nhận xét` rows using the latest photo library names.
 */
export function buildWordExportRows(
  rows: WeeklyReviewRow[],
  library: StudentPhotoItem[],
): WordExportRow[] {
  const byId = new Map(library.map((item) => [item.id, item]));
  const byKey = new Map(library.map((item) => [item.nameKey || normalizeStudentKey(item.name), item]));
  return rows.map((row) => {
    const match = byId.get(row.studentId) ?? byKey.get(normalizeStudentKey(row.studentName));
    return {
      studentName: toVietnameseTitleCase((match?.name ?? row.studentName).trim()),
      comment: row.comment.trim(),
    };
  });
}

/**
 * Builds a valid `.docx` Blob with a 2-column table (`Tên` | `Nhận xét`).
 */
export async function buildCommentsDocxBlob(rows: WordExportRow[]): Promise<Blob> {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', CONTENT_TYPES_XML);
  zip.file('_rels/.rels', ROOT_RELS_XML);
  zip.file('word/_rels/document.xml.rels', DOCUMENT_RELS_XML);
  zip.file('word/styles.xml', STYLES_XML);
  zip.file('word/document.xml', buildCommentsDocumentXml(rows));
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

/**
 * Exports a week's review rows as a 2-column `.docx` file (`Tên` and `Nhận xét`).
 */
export async function downloadCommentsDocx(
  rows: WeeklyReviewRow[],
  library: StudentPhotoItem[],
  weekKey: string,
): Promise<number> {
  const exportRows = buildWordExportRows(rows, library);
  if (exportRows.length === 0) return 0;

  const blob = await buildCommentsDocxBlob(exportRows);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nhan-xet-tuan-${weekKey}.docx`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return exportRows.length;
}
