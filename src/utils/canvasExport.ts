import type { PhotoMap, ReportFormData } from '../types/report';
import { canvasToPngBlob, releaseCanvas, renderReportCanvas } from './reportCanvasDraw';
import { buildDownloadFilename } from './textWrap';

async function renderToPngBlob(form: ReportFormData, photos: PhotoMap): Promise<Blob> {
  const canvas = await renderReportCanvas(form, photos);
  try {
    return await canvasToPngBlob(canvas);
  } finally {
    releaseCanvas(canvas);
  }
}

/**
 * Renders and downloads a report card as PNG via Object URL (avoids heavy base64 strings).
 */
export async function downloadReportPng(form: ReportFormData, photos: PhotoMap): Promise<void> {
  const blob = await renderToPngBlob(form, photos);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = buildDownloadFilename(form.studentName);
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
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
    const blob = await renderToPngBlob(form, photos);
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
  const blob = await renderToPngBlob(form, photos);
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
        const blob = await renderToPngBlob(entry.form, entry.photos);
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
