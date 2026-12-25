import type { PhotoMap, ReportFormData } from '../types/report';
import { canvasToPngBlob, renderReportCanvas } from './reportCanvasDraw';
import { buildDownloadFilename } from './textWrap';

/**
 * Renders and downloads a report card as PNG.
 */
export async function downloadReportPng(form: ReportFormData, photos: PhotoMap): Promise<void> {
  const canvas = await renderReportCanvas(form, photos);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = buildDownloadFilename(form.studentName);
  link.click();
}

/**
 * Renders a report card to PNG bytes.
 */
export async function renderReportPngBytes(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<Uint8Array> {
  const canvas = await renderReportCanvas(form, photos);
  const blob = await canvasToPngBlob(canvas);
  return new Uint8Array(await blob.arrayBuffer());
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
 * Shares the report image via Web Share API, copies PNG to clipboard,
 * or returns `'fallback'` when neither succeeds (only `'cancelled'` on user abort).
 */
export async function shareReportImage(
  form: ReportFormData,
  photos: PhotoMap,
): Promise<'shared' | 'copied' | 'fallback' | 'cancelled'> {
  const canvas = await renderReportCanvas(form, photos);
  const blob = await canvasToPngBlob(canvas);
  const file = new File([blob], buildDownloadFilename(form.studentName), { type: 'image/png' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Phiếu nhận xét cuối tuần',
        text: form.studentName ? `Phiếu nhận xét của bé ${form.studentName}` : 'Phiếu nhận xét cuối tuần',
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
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

  return 'fallback';
}

/**
 * Shares multiple report images via Web Share API (mobile) or downloads them sequentially (desktop).
 */
export async function shareMultipleReportImages(
  entries: Array<{ form: ReportFormData; photos: PhotoMap }>,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (entries.length === 0) return 'cancelled';

  const files: File[] = [];
  for (let i = 0; i < entries.length; i += 4) {
    const batch = entries.slice(i, i + 4);
    const rendered = await Promise.all(
      batch.map(async (entry) => {
        const canvas = await renderReportCanvas(entry.form, entry.photos);
        const blob = await canvasToPngBlob(canvas);
        return new File([blob], buildDownloadFilename(entry.form.studentName), { type: 'image/png' });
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
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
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
