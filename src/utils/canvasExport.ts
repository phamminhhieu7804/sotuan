import {
  TEMPLATE_LAYOUTS,
  type PhotoMap,
  type PhotoSlotConfig,
  type ReportFormData,
} from '../types/report';
import { buildDownloadFilename, toVietnameseTitleCase, wrapTextLines } from './textWrap';
import { splitDateParts } from './weekDates';

const EXPORT_SCALE = 2;
const TEXT_COLOR = '#3a2e28';
const FONT_FAMILY = "'Nunito', 'Quicksand', sans-serif";

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Không thể tải ảnh: ${src}`));
    img.src = src;
  });
}

function drawRoundedCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  slot: PhotoSlotConfig,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(slot.x, slot.y, slot.w, slot.h, slot.radius);
  ctx.clip();

  const imgRatio = img.width / img.height;
  const slotRatio = slot.w / slot.h;
  let drawW = slot.w;
  let drawH = slot.h;
  let offsetX = slot.x;
  let offsetY = slot.y;

  if (imgRatio > slotRatio) {
    drawW = slot.h * imgRatio;
    offsetX = slot.x - (drawW - slot.w) / 2;
  } else {
    drawH = slot.w / imgRatio;
    offsetY = slot.y - (drawH - slot.h) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

function drawFittedField(
  ctx: CanvasRenderingContext2D,
  text: string | undefined,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  bold = false,
  align: CanvasTextAlign = 'left',
): void {
  const value = (text ?? '').trim();
  if (!value) return;
  ctx.font = `${bold ? '700' : '600'} ${fontSize}px ${FONT_FAMILY}`;
  ctx.fillStyle = TEXT_COLOR;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = align;
  ctx.fillText(value, x, y, maxWidth);
  ctx.textAlign = 'left';
}

async function renderReportCanvas(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const layout = TEMPLATE_LAYOUTS[form.theme];
  const canvas = document.createElement('canvas');
  canvas.width = layout.width * EXPORT_SCALE;
  canvas.height = layout.height * EXPORT_SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xuất ảnh Canvas.');

  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);

  const templateUrl = `/templates/${form.theme}.jpg`;
  const bgImg = await loadHtmlImage(templateUrl);
  ctx.drawImage(bgImg, 0, 0, layout.width, layout.height);

  if (photos.avatar) {
    const photoImg = await loadHtmlImage(photos.avatar);
    drawRoundedCoverImage(ctx, photoImg, layout.avatarSlot);
  }

  const f = layout.fields;
  const legacyTeacher = (form as unknown as { teacherName?: string }).teacherName;
  drawFittedField(ctx, toVietnameseTitleCase(form.studentName ?? ''), f.studentName.x, f.studentName.y, f.studentName.maxWidth, f.studentName.fontSize, true, 'center');

  const dateParts = splitDateParts(form.fromDate ?? '', form.toDate ?? '');
  const ds = layout.dateSlots;
  drawFittedField(ctx, dateParts.fromDay, ds.fromDay.x, ds.fromDay.y, ds.fromDay.maxWidth, ds.fromDay.fontSize, true, 'center');
  drawFittedField(ctx, dateParts.toDay, ds.toDay.x, ds.toDay.y, ds.toDay.maxWidth, ds.toDay.fontSize, true, 'center');
  drawFittedField(ctx, dateParts.month, ds.month.x, ds.month.y, ds.month.maxWidth, ds.month.fontSize, true, 'center');
  drawFittedField(ctx, dateParts.year, ds.year.x, ds.year.y, ds.year.maxWidth, ds.year.fontSize, true, 'center');

  drawFittedField(ctx, toVietnameseTitleCase((form.teacher1 ?? legacyTeacher) ?? ''), f.teacher1.x, f.teacher1.y, f.teacher1.maxWidth, f.teacher1.fontSize);
  drawFittedField(ctx, toVietnameseTitleCase(form.teacher2 ?? ''), f.teacher2.x, f.teacher2.y, f.teacher2.maxWidth, f.teacher2.fontSize);
  drawFittedField(ctx, toVietnameseTitleCase(form.teacher3 ?? ''), f.teacher3.x, f.teacher3.y, f.teacher3.maxWidth, f.teacher3.fontSize);

  ctx.font = `600 ${layout.commentBox.fontSize}px ${FONT_FAMILY}`;
  ctx.fillStyle = TEXT_COLOR;
  const lines = wrapTextLines(
    form.comment ?? '',
    layout.commentBox.maxWidth,
    layout.ruledLinesY.length,
    (str) => ctx.measureText(str).width,
  );
  lines.forEach((line, idx) => {
    ctx.fillText(line, layout.commentBox.x, layout.ruledLinesY[idx] - 3, layout.commentBox.maxWidth);
  });

  return canvas;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Không thể tạo tệp ảnh PNG.'));
    }, 'image/png');
  });
}

/**
 * Renders and downloads a report card as PNG.
 */
export async function downloadReportPng(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<void> {
  const canvas = await renderReportCanvas(form, photos);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = buildDownloadFilename(form.studentName);
  link.click();
}

/**
 * Renders a report card to PNG bytes (used for Word document export).
 */
export async function renderReportPngBytes(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<Uint8Array> {
  const canvas = await renderReportCanvas(form, photos);
  const blob = await canvasToPngBlob(canvas);
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Copies the rendered report PNG to the clipboard so the user can paste into Zalo.
 */
export async function copyReportImageToClipboard(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<boolean> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    return false;
  }
  try {
    const canvas = await renderReportCanvas(form, photos);
    const blob = await canvasToPngBlob(canvas);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Shares the report image via Web Share API, or copies PNG to clipboard as fallback.
 */
export async function shareReportImage(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<'shared' | 'copied' | 'cancelled'> {
  const canvas = await renderReportCanvas(form, photos);
  const blob = await canvasToPngBlob(canvas);
  const filename = buildDownloadFilename(form.studentName);
  const file = new File([blob], filename, { type: 'image/png' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Phiếu nhận xét cuối tuần',
        text: form.studentName ? `Phiếu nhận xét của bé ${form.studentName}` : 'Phiếu nhận xét cuối tuần',
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return 'copied';
    } catch {
      // Clipboard blocked
    }
  }

  return 'cancelled';
}
