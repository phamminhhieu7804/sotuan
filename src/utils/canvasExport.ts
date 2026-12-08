import {
  COMMENT_BOX,
  FIELD_POSITIONS,
  PHOTO_SLOTS,
  type PhotoMap,
  type PhotoSlotConfig,
  type ReportFormData,
  RULED_LINES_Y,
  TEMPLATE_HEIGHT,
  TEMPLATE_WIDTH,
} from '../types/report';
import { buildDownloadFilename, wrapTextLines } from './textWrap';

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
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  bold = false,
): void {
  const value = text.trim();
  if (!value) return;
  ctx.font = `${bold ? '700' : '600'} ${fontSize}px ${FONT_FAMILY}`;
  ctx.fillStyle = TEXT_COLOR;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y, maxWidth);
}

async function renderReportCanvas(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = TEMPLATE_WIDTH * EXPORT_SCALE;
  canvas.height = TEMPLATE_HEIGHT * EXPORT_SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xuất ảnh Canvas.');

  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);

  const templateUrl = `/templates/${form.theme}.jpg`;
  const bgImg = await loadHtmlImage(templateUrl);
  ctx.drawImage(bgImg, 0, 0, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);

  for (const slot of PHOTO_SLOTS) {
    const src = photos[slot.id];
    if (!src) continue;
    const photoImg = await loadHtmlImage(src);
    drawRoundedCoverImage(ctx, photoImg, slot);
  }

  drawFittedField(ctx, form.studentName, FIELD_POSITIONS.studentName.x, FIELD_POSITIONS.studentName.y, FIELD_POSITIONS.studentName.maxWidth, FIELD_POSITIONS.studentName.fontSize, true);
  drawFittedField(ctx, form.className, FIELD_POSITIONS.className.x, FIELD_POSITIONS.className.y, FIELD_POSITIONS.className.maxWidth, FIELD_POSITIONS.className.fontSize);
  drawFittedField(ctx, form.week, FIELD_POSITIONS.week.x, FIELD_POSITIONS.week.y, FIELD_POSITIONS.week.maxWidth, FIELD_POSITIONS.week.fontSize);
  drawFittedField(ctx, form.fromDate, FIELD_POSITIONS.fromDate.x, FIELD_POSITIONS.fromDate.y, FIELD_POSITIONS.fromDate.maxWidth, FIELD_POSITIONS.fromDate.fontSize);
  drawFittedField(ctx, form.toDate, FIELD_POSITIONS.toDate.x, FIELD_POSITIONS.toDate.y, FIELD_POSITIONS.toDate.maxWidth, FIELD_POSITIONS.toDate.fontSize);
  drawFittedField(ctx, form.teacherName, FIELD_POSITIONS.teacherName.x, FIELD_POSITIONS.teacherName.y, FIELD_POSITIONS.teacherName.maxWidth, FIELD_POSITIONS.teacherName.fontSize);
  drawFittedField(ctx, form.parentName, FIELD_POSITIONS.parentName.x, FIELD_POSITIONS.parentName.y, FIELD_POSITIONS.parentName.maxWidth, FIELD_POSITIONS.parentName.fontSize);

  ctx.font = `600 ${COMMENT_BOX.fontSize}px ${FONT_FAMILY}`;
  ctx.fillStyle = TEXT_COLOR;
  const lines = wrapTextLines(
    form.comment,
    COMMENT_BOX.maxWidth,
    RULED_LINES_Y.length,
    (str) => ctx.measureText(str).width,
  );
  lines.forEach((line, idx) => {
    ctx.fillText(line, COMMENT_BOX.x, RULED_LINES_Y[idx] - 3, COMMENT_BOX.maxWidth);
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
