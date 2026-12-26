import { useState } from 'react';
import type { PhotoMap, ReportFormData, SavedStudentReport } from '../types/report';
import {
  copyReportImageToClipboard,
  downloadReportPng,
  shareMultipleReportImages,
  shareReportImage,
} from '../utils/canvasExport';
import { normalizeZaloPhone, ZALO_WEB_INBOX_URL } from '../utils/zalo';

interface UseReportSharingParams {
  form: ReportFormData;
  photos: PhotoMap;
  editingSavedId: string | null;
  setEditingSavedId: (id: string | null) => void;
  clearStudentFields: () => void;
  upsertSavedReport: (done: boolean, targetForm: ReportFormData, targetPhotos: PhotoMap) => void;
  markReportsDone: (ids: string[]) => void;
  showNotice: (msg: string, durationMs?: number) => void;
}

export function useReportSharing({
  form,
  photos,
  editingSavedId,
  setEditingSavedId,
  clearStudentFields,
  upsertSavedReport,
  markReportsDone,
  showNotice,
}: UseReportSharingParams) {
  const [isExporting, setIsExporting] = useState(false);

  const executeShare = async (
    targetForm: ReportFormData,
    targetPhotos: PhotoMap,
    targetUrl: string = ZALO_WEB_INBOX_URL,
  ): Promise<'shared' | 'copied' | 'downloaded' | 'cancelled'> => {
    const targetPhone = normalizeZaloPhone(form.zaloPhone || targetForm.zaloPhone || '');
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const isDirectPhone = targetUrl.includes('zalo.me/') && !targetUrl.startsWith(ZALO_WEB_INBOX_URL);
    const chatHint = targetPhone ? `cuộc trò chuyện ${targetPhone}` : 'khung chat';

    setIsExporting(true);
    try {
      if (isMobile) {
        const result = await shareReportImage(targetForm, targetPhotos);
        if (result === 'shared') {
          showNotice(`Đã chia sẻ phiếu của bé ${targetForm.studentName}!`, 5000);
          return 'shared';
        }
        if (result === 'cancelled') return 'cancelled';
        if (result === 'copied') {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
          showNotice(
            isDirectPhone
              ? `Đã mở Zalo ${targetPhone} và sao chép ảnh phiếu — dán ảnh để gửi!`
              : `Đã chuyển sang Zalo Tin nhắn và sao chép ảnh phiếu — mở ${chatHint} rồi dán ảnh để gửi!`,
            6500,
          );
          return 'copied';
        }
      }

      // Open Zalo synchronously before awaiting clipboard/canvas work so popup isn't blocked.
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      const copied = await copyReportImageToClipboard(targetForm, targetPhotos);
      if (!copied) await downloadReportPng(targetForm, targetPhotos);
      showNotice(
        copied
          ? isDirectPhone
            ? `Đã mở Zalo ${targetPhone} và sao chép ảnh phiếu — bấm Ctrl+V để gửi!`
            : `Đã chuyển sang Zalo Tin nhắn và sao chép ảnh phiếu — mở ${chatHint} rồi bấm Ctrl+V để gửi!`
          : `Đã mở Zalo và tải ảnh phiếu về máy — kéo ảnh vào ${chatHint} để gửi!`,
        6500,
      );
      return copied ? 'copied' : 'downloaded';
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    const currentForm = { ...form };
    const currentPhotos = { ...photos };
    const wasEditing = Boolean(editingSavedId);
    const result = await executeShare(currentForm, currentPhotos);
    if (result === 'cancelled') return;

    upsertSavedReport(result === 'shared', currentForm, currentPhotos);
    setEditingSavedId(null);
    if (!wasEditing) clearStudentFields();
  };

  const handleShareSavedItem = async (item: SavedStudentReport, targetUrl?: string) => {
    const result = await executeShare(item.form, item.photos, targetUrl);
    if (result !== 'shared') return;
    markReportsDone([item.id]);
  };

  const handleBulkShare = async (selectedItems: SavedStudentReport[]) => {
    const targetPhone = normalizeZaloPhone(form.zaloPhone);
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const chatHint = targetPhone ? `cuộc trò chuyện ${targetPhone}` : 'khung chat';

    setIsExporting(true);
    try {
      if (!isMobile) {
        window.open(ZALO_WEB_INBOX_URL, '_blank', 'noopener,noreferrer');
      }
      const result = await shareMultipleReportImages(
        selectedItems.map((item) => ({ form: item.form, photos: item.photos })),
      );
      if (result === 'cancelled') return;

      if (result === 'shared') {
        markReportsDone(selectedItems.map((item) => item.id));
        showNotice(`Đã chia sẻ hàng loạt ${selectedItems.length} phiếu!`, 5000);
      } else {
        showNotice(
          `Đã mở Zalo Tin nhắn và tải ${selectedItems.length} ảnh phiếu — kéo vào ${chatHint} rồi bấm "Đã gửi" cho các bé đã gửi xong!`,
          7000,
        );
      }
    } finally {
      setIsExporting(false);
    }
  };

  return {
    isExporting,
    handleShare,
    handleShareSavedItem,
    handleBulkShare,
  };
}
