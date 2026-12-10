import { useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { ReportPreview } from './components/ReportPreview';
import { SavedListPanel } from './components/SavedListPanel';
import { DEFAULT_CLASS_STUDENTS } from './data/defaultStudents';
import type {
  ExcelStudentRow,
  PhotoMap,
  PhotoSlotId,
  ReportFormData,
  SavedStudentReport,
} from './types/report';
import { copyReportImageToClipboard, downloadReportPng, shareReportImage } from './utils/canvasExport';
import { buildZaloUrl, parseExcelFile } from './utils/excelParser';
import { readAndResizeImage } from './utils/imageLoader';
import {
  applySharedToForm,
  DEFAULT_FORM_DATA,
  extractSharedData,
  loadSavedReports,
  loadSharedInfo,
  saveSavedReports,
  saveSharedInfo,
} from './utils/storage';
import { getSchoolWeekDates } from './utils/weekDates';
import {
  mergeStudentRecords,
  parseWordFile,
  parseWordStudentPhotosFile,
} from './utils/wordParser';

export function App() {
  const [form, setForm] = useState<ReportFormData>(() => {
    const saved = loadSharedInfo();
    const weekDates = getSchoolWeekDates();
    const base: ReportFormData = {
      ...DEFAULT_FORM_DATA,
      fromDate: weekDates.fromDate,
      toDate: weekDates.toDate,
    };
    const merged = saved ? applySharedToForm(base, saved) : base;
    const first = DEFAULT_CLASS_STUDENTS[0];
    return {
      ...merged,
      studentName: first.studentName,
      parentName: first.parentName,
      phone: first.phone ?? '',
    };
  });
  const [photos, setPhotos] = useState<PhotoMap>({});
  const [excelStudents, setExcelStudents] = useState<ExcelStudentRow[]>(DEFAULT_CLASS_STUDENTS);
  const [selectedStudentIdx, setSelectedStudentIdx] = useState<number | null>(0);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [wordStatus, setWordStatus] = useState<string | null>(null);
  const [importedFlags, setImportedFlags] = useState({
    excel: true,
    photos: false,
    comments: false,
  });
  const [studentDrafts, setStudentDrafts] = useState<
    Record<number, { comment: string; avatar?: string }>
  >({});
  const [savedReports, setSavedReports] = useState<SavedStudentReport[]>(() => loadSavedReports());

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [isExporting, setIsExporting] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  const handleChangeField = <K extends keyof ReportFormData>(
    key: K,
    value: ReportFormData[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyStudentRow = (row: ExcelStudentRow, draft?: { comment: string; avatar?: string }) => {
    setForm((prev) => ({
      ...prev,
      studentName: row.studentName,
      parentName: row.parentName,
      phone: row.phone ?? '',
      comment: draft?.comment ?? row.comment ?? prev.comment,
    }));
    setPhotos((prev) => {
      const next = { ...prev };
      const nextAvatar = draft?.avatar ?? row.avatar;
      if (nextAvatar) next.avatar = nextAvatar;
      else delete next.avatar;
      return next;
    });
  };

  const handleImportExcel = async (file: File) => {
    setExcelError(null);
    setWordStatus(null);
    try {
      const rows = await parseExcelFile(file);
      if (rows.length === 0) {
        setExcelError('File Excel không có dữ liệu học sinh.');
        return;
      }
      const { merged } = mergeStudentRecords(rows, excelStudents);
      setExcelStudents(merged);
      setStudentDrafts({});
      setSelectedStudentIdx(0);
      setImportedFlags((prev) => ({ ...prev, excel: true }));
      applyStudentRow(merged[0]);
      setWordStatus(`Đã nhập ${rows.length} bé từ Excel và đồng bộ danh sách!`);
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : 'Không thể đọc file Excel.');
    }
  };

  const handleImportStudentPhotos = async (file: File) => {
    setExcelError(null);
    setWordStatus(null);
    try {
      const photoRows = await parseWordStudentPhotosFile(file);
      const { merged, matchedCount, missingCount } = mergeStudentRecords(
        photoRows,
        excelStudents,
      );
      setExcelStudents(merged);
      setStudentDrafts({});
      setSelectedStudentIdx(0);
      setImportedFlags((prev) => ({ ...prev, photos: true }));
      applyStudentRow(merged[0]);
      setWordStatus(
        missingCount > 0
          ? `Đã nhập ${photoRows.length} ảnh bé (khớp ${matchedCount} bé, ${missingCount} bé thiếu tên mẹ/SĐT cần bổ sung sau).`
          : `Đã nhập ${photoRows.length} ảnh bé và khớp đủ ${matchedCount} bé!`,
      );
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : 'Không thể đọc file Word thông tin bé.');
    }
  };

  const handleImportWord = async (file: File) => {
    setExcelError(null);
    setWordStatus(null);
    try {
      const wordRows = await parseWordFile(file);
      const { merged, matchedCount, missingCount } = mergeStudentRecords(
        wordRows,
        excelStudents,
      );
      setExcelStudents(merged);
      setStudentDrafts({});
      setSelectedStudentIdx(0);
      setImportedFlags((prev) => ({ ...prev, comments: true }));
      applyStudentRow(merged[0]);
      setWordStatus(
        missingCount > 0
          ? `Đã nhập ${wordRows.length} nhận xét tuần (khớp ${matchedCount} bé, ${missingCount} bé thiếu tên mẹ/SĐT cần bổ sung sau).`
          : `Đã nhập ${wordRows.length} nhận xét tuần và khớp đủ ${matchedCount} bé!`,
      );
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : 'Không thể đọc file Word nhận xét.');
    }
  };

  const handleSelectExcelStudent = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= excelStudents.length) return;
    if (selectedStudentIdx !== null) {
      setStudentDrafts((prev) => ({
        ...prev,
        [selectedStudentIdx]: { comment: form.comment, avatar: photos.avatar },
      }));
    }

    const row = excelStudents[nextIdx];
    const savedDraft = studentDrafts[nextIdx];
    setSelectedStudentIdx(nextIdx);
    applyStudentRow(row, savedDraft);
  };

  const handleClearExcel = () => {
    setExcelStudents([]);
    setSelectedStudentIdx(null);
    setStudentDrafts({});
    setExcelError(null);
    setWordStatus(null);
    setImportedFlags({ excel: false, photos: false, comments: false });
  };

  const handleSelectPhoto = async (slotId: PhotoSlotId, file: File) => {
    const dataUrl = await readAndResizeImage(file);
    setPhotos((prev) => ({ ...prev, [slotId]: dataUrl }));
  };

  const handleRemovePhoto = (slotId: PhotoSlotId) => {
    setPhotos((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  const handleSaveShared = () => {
    const payload = extractSharedData(form);
    const ok = saveSharedInfo(payload);
    setSaveStatus(ok ? 'saved' : 'error');
    window.setTimeout(() => setSaveStatus('idle'), 2500);
  };

  const advanceToNextStudent = (currentComment: string) => {
    if (selectedStudentIdx !== null && selectedStudentIdx + 1 < excelStudents.length) {
      const nextIdx = selectedStudentIdx + 1;
      setStudentDrafts((prev) => ({
        ...prev,
        [selectedStudentIdx]: { comment: currentComment, avatar: photos.avatar },
      }));
      const row = excelStudents[nextIdx];
      const savedDraft = studentDrafts[nextIdx];
      setSelectedStudentIdx(nextIdx);
      applyStudentRow(row, savedDraft);
      return;
    }

    setForm((prev) => ({ ...prev, studentName: '', parentName: '', phone: '' }));
    setPhotos((prev) => {
      const next = { ...prev };
      delete next.avatar;
      return next;
    });
  };

  const upsertSavedReport = (done: boolean) => {
    const newItem: SavedStudentReport = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      studentName: form.studentName.trim(),
      parentName: form.parentName.trim(),
      phone: form.phone.trim(),
      done,
      savedAt: new Date().toISOString(),
      form: { ...form },
      photos: { ...photos },
    };
    setSavedReports((prev) => {
      const next = [newItem, ...prev];
      saveSavedReports(next);
      return next;
    });
  };

  const handleSaveToList = () => {
    const currentName = form.studentName;
    upsertSavedReport(false);
    advanceToNextStudent(form.comment);
    setShareMessage(`Đã lưu phiếu của bé ${currentName || 'mới'} vào danh sách!`);
    window.setTimeout(() => setShareMessage(null), 3000);
  };

  const handleToggleDone = (id: string) => {
    setSavedReports((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item));
      saveSavedReports(next);
      return next;
    });
  };

  const handleLoadSavedItem = (item: SavedStudentReport) => {
    setForm({ ...item.form });
    setPhotos({ ...item.photos });
  };

  const handleDeleteSavedItem = (id: string) => {
    setSavedReports((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveSavedReports(next);
      return next;
    });
  };

  const executeShare = async (
    targetForm: ReportFormData,
    targetPhotos: PhotoMap,
  ): Promise<boolean> => {
    const zaloUrl = buildZaloUrl(targetForm.phone);
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    setIsExporting(true);
    try {
      if (isMobile) {
        const result = await shareReportImage(targetForm, targetPhotos);
        if (result === 'shared') {
          setShareMessage(`Đã chia sẻ phiếu của bé ${targetForm.studentName}!`);
          window.setTimeout(() => setShareMessage(null), 5000);
          return true;
        }
      }

      if (zaloUrl) {
        window.open(zaloUrl, '_blank', 'noopener,noreferrer');
        const copied = await copyReportImageToClipboard(targetForm, targetPhotos);
        if (!copied) {
          await downloadReportPng(targetForm, targetPhotos);
        }
        setShareMessage(
          copied
            ? `Đã mở chat Zalo (${targetForm.phone}) và sao chép ảnh phiếu — bấm Ctrl+V trong khung chat Zalo để gửi!`
            : `Đã mở chat Zalo (${targetForm.phone}) và tải ảnh phiếu về máy — kéo ảnh vào khung chat Zalo để gửi!`,
        );
      } else {
        const result = await shareReportImage(targetForm, targetPhotos);
        if (result === 'copied') {
          setShareMessage('Đã sao chép ảnh phiếu! Bấm Ctrl+V vào Zalo để gửi.');
        } else {
          await downloadReportPng(targetForm, targetPhotos);
          setShareMessage('Đã tải ảnh phiếu về máy để bạn gửi qua Zalo.');
        }
      }
      window.setTimeout(() => setShareMessage(null), 6000);
      return true;
    } finally {
      setIsExporting(false);
    }
  };

  const handleShare = async () => {
    const currentForm = { ...form };
    const currentPhotos = { ...photos };
    await executeShare(currentForm, currentPhotos);
    upsertSavedReport(true);
    advanceToNextStudent(currentForm.comment);
  };

  const handleShareSavedItem = async (item: SavedStudentReport) => {
    await executeShare(item.form, item.photos);
    setSavedReports((prev) => {
      const next = prev.map((entry) =>
        entry.id === item.id ? { ...entry, done: true } : entry,
      );
      saveSavedReports(next);
      return next;
    });
  };

  return (
    <div className={`app-layout ${savedReports.length > 0 ? 'with-saved-panel' : ''}`}>
      <ControlPanel
        form={form}
        photos={photos}
        excelStudents={excelStudents}
        selectedStudentIdx={selectedStudentIdx}
        excelError={excelError}
        wordStatus={wordStatus}
        importedFlags={importedFlags}
        saveStatus={saveStatus}
        onChangeField={handleChangeField}
        onImportExcel={handleImportExcel}
        onImportStudentPhotos={handleImportStudentPhotos}
        onImportWord={handleImportWord}
        onSelectExcelStudent={handleSelectExcelStudent}
        onClearExcel={handleClearExcel}
        onSaveShared={handleSaveShared}
        onSelectPhoto={handleSelectPhoto}
        onRemovePhoto={handleRemovePhoto}
      />
      <ReportPreview
        form={form}
        photos={photos}
        isExporting={isExporting}
        shareMessage={shareMessage}
        onSelectPhoto={handleSelectPhoto}
        onShare={handleShare}
        onSaveToList={handleSaveToList}
      />
      {savedReports.length > 0 && (
        <aside className="saved-panel">
          <SavedListPanel
            items={savedReports}
            onToggleDone={handleToggleDone}
            onLoadItem={handleLoadSavedItem}
            onDeleteItem={handleDeleteSavedItem}
            onShareItem={handleShareSavedItem}
          />
        </aside>
      )}
    </div>
  );
}

export default App;
