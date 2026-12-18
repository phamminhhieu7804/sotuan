import { useEffect, useRef, useState } from 'react';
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
import { readFirebaseConfigFromEnv } from './lib/firebase';
import {
  bootFirebaseServices,
  subscribeSavedReports,
  subscribeSharedInfo,
  syncClearAllSavedReports,
  syncDeleteSavedReport,
  syncSaveSharedInfo,
  syncToggleSavedReportDone,
  syncUpsertSavedReport,
  type FirebaseSyncState,
} from './utils/firebaseSync';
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
  buildMatchedStudentList,
  normalizeStudentKey,
  parseWordFile,
  parseWordStudentPhotosFile,
  type WordCommentRow,
  type WordPhotoRow,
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

  const [excelPool, setExcelPool] = useState<ExcelStudentRow[]>(DEFAULT_CLASS_STUDENTS);
  const [photoPool, setPhotoPool] = useState<WordPhotoRow[]>([]);
  const [commentPool, setCommentPool] = useState<WordCommentRow[] | null>(null);

  const [selectedStudentIdx, setSelectedStudentIdx] = useState<number | null>(0);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [wordStatus, setWordStatus] = useState<string | null>(null);
  const [importedFlags, setImportedFlags] = useState({
    excel: true,
    photos: false,
    comments: false,
  });
  const [studentDrafts, setStudentDrafts] = useState<
    Record<string, { comment: string; avatar?: string }>
  >({});
  const [savedReports, setSavedReports] = useState<SavedStudentReport[]>(() => loadSavedReports());
  const [editingSavedId, setEditingSavedId] = useState<string | null>(null);

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [isExporting, setIsExporting] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [firebaseSyncState, setFirebaseSyncState] = useState<FirebaseSyncState>(() =>
    readFirebaseConfigFromEnv() ? 'connecting' : 'disabled',
  );
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const migratedLocalRef = useRef(false);

  useEffect(() => {
    const enabled = bootFirebaseServices();
    if (!enabled) return;

    const unsubReports = subscribeSavedReports(
      (remoteItems) => {
        if (!migratedLocalRef.current) {
          migratedLocalRef.current = true;
          const localItems = loadSavedReports();
          if (remoteItems.length === 0 && localItems.length > 0) {
            for (const item of localItems) {
              void syncUpsertSavedReport(item).catch(() => {});
            }
            return;
          }
        }
        setSavedReports(remoteItems);
        saveSavedReports(remoteItems);
      },
      (state, message) => {
        setFirebaseSyncState(state);
        setFirebaseError(message ?? null);
      },
    );

    const unsubShared = subscribeSharedInfo((shared) => {
      saveSharedInfo(shared);
      setForm((prev) => applySharedToForm(prev, shared));
    });

    return () => {
      unsubReports?.();
      unsubShared?.();
    };
  }, []);

  const excelStudents = buildMatchedStudentList(excelPool, photoPool, commentPool).students;
  const editingItem = editingSavedId
    ? savedReports.find((item) => item.id === editingSavedId) ?? null
    : null;

  const handleChangeField = <K extends keyof ReportFormData>(
    key: K,
    value: ReportFormData[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyStudentRow = (
    row: ExcelStudentRow | undefined,
    drafts: Record<string, { comment: string; avatar?: string }> = studentDrafts,
  ) => {
    if (!row) {
      setForm((prev) => ({ ...prev, studentName: '', parentName: '', phone: '', comment: '' }));
      setPhotos((prev) => {
        const next = { ...prev };
        delete next.avatar;
        return next;
      });
      return;
    }

    const draft = drafts[normalizeStudentKey(row.studentName)];
    setForm((prev) => ({
      ...prev,
      studentName: row.studentName,
      parentName: row.parentName,
      phone: row.phone ?? '',
      comment: draft?.comment ?? row.comment ?? '',
    }));
    setPhotos((prev) => {
      const next = { ...prev };
      const nextAvatar = draft?.avatar ?? row.avatar;
      if (nextAvatar) next.avatar = nextAvatar;
      else delete next.avatar;
      return next;
    });
  };

  const removeDraftForStudent = (
    drafts: Record<string, { comment: string; avatar?: string }>,
    studentName: string,
  ): Record<string, { comment: string; avatar?: string }> => {
    const key = normalizeStudentKey(studentName);
    if (!key || !(key in drafts)) return drafts;
    const next = { ...drafts };
    delete next[key];
    return next;
  };

  const saveCurrentDraft = (
    drafts: Record<string, { comment: string; avatar?: string }>,
  ): Record<string, { comment: string; avatar?: string }> => {
    if (selectedStudentIdx === null || !excelStudents[selectedStudentIdx]) return drafts;
    const key = normalizeStudentKey(excelStudents[selectedStudentIdx].studentName);
    if (!key) return drafts;
    return {
      ...drafts,
      [key]: { comment: form.comment, avatar: photos.avatar },
    };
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
      const { students, matchedExcelCount, missingExcelCount } = buildMatchedStudentList(
        rows,
        photoPool,
        commentPool,
      );
      setExcelPool(rows);
      setStudentDrafts({});
      setEditingSavedId(null);
      setSelectedStudentIdx(students.length > 0 ? 0 : null);
      setImportedFlags((prev) => ({ ...prev, excel: true }));
      applyStudentRow(students[0], {});
      setWordStatus(
        commentPool !== null
          ? `Đã nhập ${rows.length} bé từ Excel — giữ nguyên ${students.length} bé trong file Nhận xét tuần (khớp ${matchedExcelCount}, thiếu mẹ/SĐT: ${missingExcelCount}).`
          : `Đã nhập ${rows.length} bé từ Excel và đồng bộ danh sách!`,
      );
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : 'Không thể đọc file Excel.');
    }
  };

  const handleImportStudentPhotos = async (file: File) => {
    setExcelError(null);
    setWordStatus(null);
    try {
      const photoRows = await parseWordStudentPhotosFile(file);
      const { students, matchedExcelCount, missingExcelCount } = buildMatchedStudentList(
        excelPool,
        photoRows,
        commentPool,
      );
      setPhotoPool(photoRows);
      setStudentDrafts({});
      setEditingSavedId(null);
      setSelectedStudentIdx(students.length > 0 ? 0 : null);
      setImportedFlags((prev) => ({ ...prev, photos: true }));
      applyStudentRow(students[0], {});
      setWordStatus(
        commentPool !== null
          ? `Đã nhập ${photoRows.length} ảnh bé — giữ nguyên ${students.length} bé trong file Nhận xét tuần (khớp ảnh: ${students.filter((s) => s.avatar).length}/${students.length}).`
          : missingExcelCount > 0
            ? `Đã nhập ${photoRows.length} ảnh bé (khớp ${matchedExcelCount} bé, ${missingExcelCount} bé thiếu tên mẹ/SĐT cần bổ sung sau).`
            : `Đã nhập ${photoRows.length} ảnh bé và khớp đủ ${matchedExcelCount} bé!`,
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
      const { students, matchedExcelCount, missingExcelCount } = buildMatchedStudentList(
        excelPool,
        photoPool,
        wordRows,
      );
      setCommentPool(wordRows);
      setStudentDrafts({});
      setEditingSavedId(null);
      setSelectedStudentIdx(students.length > 0 ? 0 : null);
      setImportedFlags((prev) => ({ ...prev, comments: true }));
      applyStudentRow(students[0], {});
      setWordStatus(
        missingExcelCount > 0
          ? `Đã nhập ${wordRows.length} bé từ Nhận xét tuần (khớp ${matchedExcelCount} bé từ Excel, ${missingExcelCount} bé thiếu tên mẹ/SĐT cần bổ sung sau).`
          : `Đã nhập ${wordRows.length} bé từ Nhận xét tuần và khớp đủ ${matchedExcelCount} bé từ Excel!`,
      );
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : 'Không thể đọc file Word nhận xét.');
    }
  };

  const handleSelectExcelStudent = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= excelStudents.length) return;
    const nextDrafts = editingSavedId ? studentDrafts : saveCurrentDraft(studentDrafts);
    setStudentDrafts(nextDrafts);
    setEditingSavedId(null);
    setSelectedStudentIdx(nextIdx);
    applyStudentRow(excelStudents[nextIdx], nextDrafts);
  };

  const handleClearExcel = () => {
    setExcelPool([]);
    setPhotoPool([]);
    setCommentPool(null);
    setSelectedStudentIdx(null);
    setStudentDrafts({});
    setEditingSavedId(null);
    setExcelError(null);
    setWordStatus(null);
    setImportedFlags({ excel: false, photos: false, comments: false });
    applyStudentRow(undefined, {});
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
    void syncSaveSharedInfo(payload).catch((err) => {
      setFirebaseSyncState('error');
      setFirebaseError(err instanceof Error ? err.message : 'Lỗi đồng bộ Firebase');
    });
    window.setTimeout(() => setSaveStatus('idle'), 2500);
  };

  const advanceToNextStudent = (
    draftsAfterSave: Record<string, { comment: string; avatar?: string }>,
  ) => {
    if (selectedStudentIdx !== null && selectedStudentIdx + 1 < excelStudents.length) {
      const nextIdx = selectedStudentIdx + 1;
      setSelectedStudentIdx(nextIdx);
      applyStudentRow(excelStudents[nextIdx], draftsAfterSave);
      return;
    }

    setForm((prev) => ({ ...prev, studentName: '', parentName: '', phone: '', comment: '' }));
    setPhotos((prev) => {
      const next = { ...prev };
      delete next.avatar;
      return next;
    });
  };

  const upsertSavedReport = (
    done: boolean,
    targetForm: ReportFormData = form,
    targetPhotos: PhotoMap = photos,
  ) => {
    const payload: Omit<SavedStudentReport, 'id'> = {
      studentName: targetForm.studentName.trim(),
      parentName: targetForm.parentName.trim(),
      phone: targetForm.phone.trim(),
      done,
      savedAt: new Date().toISOString(),
      form: { ...targetForm },
      photos: { ...targetPhotos },
    };

    const targetId =
      editingSavedId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const targetItem: SavedStudentReport = { id: targetId, ...payload };

    setSavedReports((prev) => {
      const next = editingSavedId
        ? prev.map((item) => (item.id === editingSavedId ? { ...item, ...payload } : item))
        : [targetItem, ...prev];
      saveSavedReports(next);
      return next;
    });

    void syncUpsertSavedReport(targetItem).catch((err) => {
      setFirebaseSyncState('error');
      setFirebaseError(err instanceof Error ? err.message : 'Lỗi lưu Firebase');
    });
  };

  const handleSaveToList = () => {
    const currentName = form.studentName;
    const wasEditing = Boolean(editingSavedId);
    const nextDrafts = removeDraftForStudent(studentDrafts, currentName);
    setStudentDrafts(nextDrafts);
    upsertSavedReport(false);
    setEditingSavedId(null);
    if (!wasEditing) {
      advanceToNextStudent(nextDrafts);
    }
    setShareMessage(
      wasEditing
        ? `Đã cập nhật phiếu của bé ${currentName || 'mới'}!`
        : `Đã lưu phiếu của bé ${currentName || 'mới'} vào danh sách!`,
    );
    window.setTimeout(() => setShareMessage(null), 3000);
  };

  const handleToggleDone = (id: string) => {
    let toggledDone: boolean | null = null;
    setSavedReports((prev) => {
      const next = prev.map((item) => {
        if (item.id !== id) return item;
        toggledDone = !item.done;
        return { ...item, done: toggledDone };
      });
      saveSavedReports(next);
      return next;
    });
    if (toggledDone !== null) {
      void syncToggleSavedReportDone(id, toggledDone).catch(() => {});
    }
  };

  const handleLoadSavedItem = (item: SavedStudentReport) => {
    setEditingSavedId(item.id);
    setForm({ ...item.form });
    setPhotos({ ...item.photos });

    const key = normalizeStudentKey(item.studentName);
    const matchIdx = excelStudents.findIndex((row) => normalizeStudentKey(row.studentName) === key);
    if (matchIdx !== -1) {
      setSelectedStudentIdx(matchIdx);
    }
    setShareMessage(`Đang sửa phiếu của bé ${item.studentName || 'này'} — bấm Lưu để cập nhật!`);
    window.setTimeout(() => setShareMessage(null), 3500);
  };

  const handleCancelEdit = () => {
    setEditingSavedId(null);
    const currentRow =
      selectedStudentIdx !== null ? excelStudents[selectedStudentIdx] : undefined;
    applyStudentRow(currentRow, {});
  };

  const handleDeleteSavedItem = (id: string) => {
    const deletedItem = savedReports.find((item) => item.id === id);
    const deletedKey = deletedItem ? normalizeStudentKey(deletedItem.studentName) : '';
    const nextDrafts = deletedItem
      ? removeDraftForStudent(studentDrafts, deletedItem.studentName)
      : studentDrafts;
    setStudentDrafts(nextDrafts);

    const isCurrentStudent =
      deletedKey !== '' && normalizeStudentKey(form.studentName) === deletedKey;
    if (editingSavedId === id || isCurrentStudent) {
      setEditingSavedId(null);
      const cleanRow =
        selectedStudentIdx !== null &&
        excelStudents[selectedStudentIdx] &&
        normalizeStudentKey(excelStudents[selectedStudentIdx].studentName) === deletedKey
          ? excelStudents[selectedStudentIdx]
          : undefined;
      applyStudentRow(cleanRow, {});
    }

    setSavedReports((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveSavedReports(next);
      return next;
    });
    void syncDeleteSavedReport(id).catch(() => {});
  };

  const handleClearAllSaved = () => {
    if (!window.confirm('Bạn có chắc muốn xóa tất cả phiếu trong danh sách đã lưu?')) return;
    const ids = savedReports.map((item) => item.id);
    setEditingSavedId(null);
    setStudentDrafts({});
    setSavedReports([]);
    saveSavedReports([]);
    const currentRow =
      selectedStudentIdx !== null ? excelStudents[selectedStudentIdx] : undefined;
    applyStudentRow(currentRow, {});
    void syncClearAllSavedReports(ids).catch(() => {});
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
    const wasEditing = Boolean(editingSavedId);
    const nextDrafts = removeDraftForStudent(studentDrafts, currentForm.studentName);
    setStudentDrafts(nextDrafts);
    await executeShare(currentForm, currentPhotos);
    upsertSavedReport(true, currentForm, currentPhotos);
    setEditingSavedId(null);
    if (!wasEditing) {
      advanceToNextStudent(nextDrafts);
    }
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
    void syncToggleSavedReportDone(item.id, true).catch(() => {});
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
        firebaseSyncState={firebaseSyncState}
        firebaseError={firebaseError}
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
        editingName={editingItem?.studentName ?? null}
        onCancelEdit={handleCancelEdit}
        onSelectPhoto={handleSelectPhoto}
        onShare={handleShare}
        onSaveToList={handleSaveToList}
      />
      {savedReports.length > 0 && (
        <aside className="saved-panel">
          <SavedListPanel
            items={savedReports}
            editingId={editingSavedId}
            onToggleDone={handleToggleDone}
            onLoadItem={handleLoadSavedItem}
            onDeleteItem={handleDeleteSavedItem}
            onShareItem={handleShareSavedItem}
            onClearAll={handleClearAllSaved}
          />
        </aside>
      )}
    </div>
  );
}

export default App;
