import {
  TEMPLATE_LAYOUT,
  type PhotoMap,
  type PhotoSlotConfig,
  type ReportFormData,
  type TextSlot,
} from '../types/report';
import { buildReportTexts } from './reportContent';
import { computeDynamicCardHeight, layoutDynamicCommentBlocks } from './textWrap';

const EXPORT_SCALE = 2;
const FONT_FAMILY = "'Nunito', 'Quicksand', sans-serif";
const bgImageCache = new Map<string, Promise<HTMLImageElement>>();
let probeCtxCache: CanvasRenderingContext2D | null | undefined;

function getProbeCtx(): CanvasRenderingContext2D | null {
  if (probeCtxCache === undefined) {
    probeCtxCache = document.createElement('canvas').getContext('2d');
  }
  return probeCtxCache;
}

export function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.width <= 0 || img.height <= 0) {
        reject(new Error(`Ảnh rỗng hoặc lỗi kích thước: ${src}`));
        return;
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Không thể tải ảnh: ${src}`));
    img.src = src;
  });
}

function loadCachedBackground(url: string): Promise<HTMLImageElement> {
  let promise = bgImageCache.get(url);
  if (!promise) {
    promise = loadHtmlImage(url).catch((err) => {
      bgImageCache.delete(url);
      throw err;
    });
    bgImageCache.set(url, promise);
  }
  return promise;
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

function drawTextSlot(ctx: CanvasRenderingContext2D, text: string, slot: TextSlot): void {
  const value = text.trim();
  if (!value) return;
  ctx.font = `${slot.italic ? 'italic ' : ''}${slot.weight} ${slot.fontSize}px ${FONT_FAMILY}`;
  ctx.fillStyle = slot.color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = slot.align;
  ctx.fillText(value, slot.x, slot.y, slot.maxWidth);
  ctx.textAlign = 'left';
}

export async function renderReportCanvas(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const layout = TEMPLATE_LAYOUT;
  const probeCtx = getProbeCtx();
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

  const bgImg = await loadCachedBackground(layout.templateUrl);
  if (cardHeight === layout.height) {
    ctx.drawImage(bgImg, 0, 0, layout.width, layout.height);
  } else {
    ctx.drawImage(bgImg, 0, 0, layout.width, layout.topSliceH, 0, 0, layout.width, layout.topSliceH);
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
    try {
      const photoImg = await loadHtmlImage(photos.avatar);
      drawRoundedCoverImage(ctx, photoImg, layout.avatarSlot);
    } catch (err) {
      console.warn('Bỏ qua ảnh đại diện lỗi khi xuất phiếu:', err);
    }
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

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Không thể tạo tệp ảnh PNG.'));
    }, 'image/png');
  });
}
