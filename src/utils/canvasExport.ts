import {
  TEMPLATE_LAYOUT,
  type PhotoMap,
  type PhotoSlotConfig,
  type ReportFormData,
  type TextSlot,
} from '../types/report';
import { buildReportTexts } from './reportContent';
import { buildDownloadFilename, computeDynamicCardHeight, layoutDynamicCommentBlocks } from './textWrap';

const EXPORT_SCALE = 2;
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

function drawTextSlot(
  ctx: CanvasRenderingContext2D,
  text: string,
  slot: TextSlot,
): void {
  const value = text.trim();
  if (!value) return;
  ctx.font = `${slot.italic ? 'italic ' : ''}${slot.weight} ${slot.fontSize}px ${FONT_FAMILY}`;
  ctx.fillStyle = slot.color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = slot.align;
  ctx.fillText(value, slot.x, slot.y, slot.maxWidth);
  ctx.textAlign = 'left';
}

async function renderReportCanvas(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const layout = TEMPLATE_LAYOUT;
  const probeCanvas = document.createElement('canvas');
  const probeCtx = probeCanvas.getContext('2d');
  const box = layout.commentBox;
  const commentLayout = layoutDynamicCommentBlocks(
    form.comment ?? '',
    box.maxWidth,
    box.maxHeight,
    (fontSize, str) => {
      if (!probeCtx) return str.length * fontSize * 0.55;
      probeCtx.font = `${box.weight} ${fontSize}px ${FONT_FAMILY}`;
      return probeCtx.measureText(str).width;
    },
  );

  const cardHeight = computeDynamicCardHeight(
    commentLayout.lines,
    box.topY,
    layout.height,
    layout.minHeight,
  );
  const middleH = Math.max(0, cardHeight - layout.topSliceH - layout.bottomSliceH);

  const canvas = document.createElement('canvas');
  canvas.width = layout.width * EXPORT_SCALE;
  canvas.height = cardHeight * EXPORT_SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ xuất ảnh Canvas.');

  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);

  const bgImg = await loadHtmlImage(layout.templateUrl);
  if (cardHeight === layout.height) {
    ctx.drawImage(bgImg, 0, 0, layout.width, layout.height);
  } else {
    ctx.drawImage(
      bgImg,
      0,
      0,
      layout.width,
      layout.topSliceH,
      0,
      0,
      layout.width,
      layout.topSliceH,
    );
    if (middleH > 0) {
      ctx.drawImage(
        bgImg,
        0,
        layout.midSampleY,
        layout.width,
        layout.midSampleH,
        0,
        layout.topSliceH,
        layout.width,
        middleH,
      );
    }
    ctx.drawImage(
      bgImg,
      0,
      layout.bottomSliceY,
      layout.width,
      layout.bottomSliceH,
      0,
      layout.topSliceH + middleH,
      layout.width,
      layout.bottomSliceH,
    );
  }

  if (photos.avatar) {
    const photoImg = await loadHtmlImage(photos.avatar);
    drawRoundedCoverImage(ctx, photoImg, layout.avatarSlot);
  }

  const texts = buildReportTexts(form);
  drawTextSlot(ctx, texts.studentName, layout.studentName);
  drawTextSlot(ctx, texts.schoolYear, layout.schoolYear);
  drawTextSlot(ctx, texts.dateRange, layout.dateRange);
  drawTextSlot(ctx, texts.teachers, {
    ...layout.teachers,
    y: cardHeight - (layout.height - layout.teachers.y),
  });

  ctx.font = `${box.weight} ${commentLayout.fontSize}px ${FONT_FAMILY}`;
  ctx.textBaseline = 'alphabetic';
  for (const line of commentLayout.lines) {
    ctx.fillStyle = box.color;
    ctx.fillText(line.text, box.x, box.topY + line.y, box.maxWidth);
    if (line.dividerY !== undefined) {
      const yPos = box.topY + line.dividerY;
      ctx.strokeStyle = box.dividerColor;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(box.x, yPos);
      ctx.lineTo(box.x + box.maxWidth, yPos);
      ctx.stroke();
    }
  }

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

/**
 * Shares multiple report images via Web Share API (mobile) or downloads them sequentially (desktop).
 */
export async function shareMultipleReportImages(
  entries: Array<{ form: ReportFormData; photos: PhotoMap }>,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (entries.length === 0) return 'cancelled';

  // Render in small parallel batches so mobile share sheets stay fast.
  const files: File[] = [];
  for (let i = 0; i < entries.length; i += 4) {
    const batch = entries.slice(i, i + 4);
    const rendered = await Promise.all(
      batch.map(async (entry) => {
        const canvas = await renderReportCanvas(entry.form, entry.photos);
        const blob = await canvasToPngBlob(canvas);
        const filename = buildDownloadFilename(entry.form.studentName);
        return new File([blob], filename, { type: 'image/png' });
      }),
    );
    files.push(...rendered);
  }

  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({
        files,
        title: `Phiếu nhận xét cuối tuần (${files.length} bé)`,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  for (let i = 0; i < files.length; i++) {
    const url = URL.createObjectURL(files[i]);
    const link = document.createElement('a');
    link.href = url;
    link.download = files[i].name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    if (i < files.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    }
  }

  return 'downloaded';
}
