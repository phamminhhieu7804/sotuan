import { useEffect, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { ReportPreview } from './components/ReportPreview';
import { SavedListPanel } from './components/SavedListPanel';
import { readFirebaseConfigFromEnv } from './lib/firebase';
import type {
  PhotoMap,
  PhotoSlotId,
  ReportFormData,
  SavedStudentReport,
  StudentRow,
} from './types/report';
import {
  copyReportImageToClipboard,
  downloadReportPng,
  shareMultipleReportImages,
  shareReportImage,
} from './utils/canvasExport';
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
import { downscaleDataUrl, readAndResizeImage } from './utils/imageLoader';
import {
  filterReportsByDate,
  formatDateKeyDisplay,
  getAvailableDateKeys,
  getLocalDateKey,
  getReportDateKey,
  MAX_SAVED_DAYS,
  pruneExpiredReports,
} from './utils/savedDateFilter';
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
  parseWordStudentPhotosWithMeta,
  type WordCommentRow,
  type WordPhotoRow,
} from './utils/wordParser';
import { buildZaloUrl, normalizeZaloPhone } from './utils/zalo';

type DraftMap = Record<string, { comment: string; avatar?: string }>;

export function App() {
  const [form, setForm] = useState<ReportFormData>(() => {
    const saved = loadSharedInfo();
    const weekDates = getSchoolWeekDates();
    const base: ReportFormData = {
      ...DEFAULT_FORM_DATA,
      fromDate: weekDates.fromDate,
      toDate: weekDates.toDate,
    };
    return saved ? applySharedToForm(base, saved) : base;
  });
  const [photos, setPhotos] = useState<PhotoMap>({});

  const [commentPool, setCommentPool] = useState<WordCommentRow[] | null>(null);
  const [photoPool, setPhotoPool] = useState<WordPhotoRow[]>([]);
  const [selectedStudentIdx, setSelectedStudentIdx] = useState<number | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [wordStatus, setWordStatus] = useState<string | null>(null);
  const [importedFlags, setImportedFlags] = useState({ comments: false, photos: false });
  const [studentDrafts, setStudentDrafts] = useState<DraftMap>({});
  const [savedReports, setSavedReports] = useState<SavedStudentReport[]>(() => {
    const initial = loadSavedReports();
    const { kept, expiredIds } = pruneExpiredReports(initial, getLocalDateKey(), MAX_SAVED_DAYS);
    if (expiredIds.length > 0) saveSavedReports(kept);
    return kept;
  });
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getLocalDateKey());
  const [editingSavedId, setEditingSavedId] = useState<string | null>(null);

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [isExporting, setIsExporting] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [firebaseSyncState, setFirebaseSyncState] = useState<FirebaseSyncState>(() =>
    readFirebaseConfigFromEnv() ? 'connecting' : 'disabled',
  );
  const [firebaseError, setFirebaseError] = useState<string | null>(null);
  const todayKeyRef = useRef(todayKey);
  useEffect(() => {
    todayKeyRef.current = todayKey;
  }, [todayKey]);

  // Roll over automatically to the new day when a tab stays open past midnight.
  useEffect(() => {
    const syncDay = () => {
      const nextToday = getLocalDateKey();
      const prevToday = todayKeyRef.current;
      if (nextToday === prevToday) return;
      todayKeyRef.current = nextToday;
      setTodayKey(nextToday);
      setSelectedDateKey((cur) => (cur === prevToday ? nextToday : cur));
      setSavedReports((prev) => {
        const { kept } = pruneExpiredReports(prev, nextToday, MAX_SAVED_DAYS);
        saveSavedReports(kept);
        return kept;
      });
    };

    const intervalId = window.setInterval(syncDay, 60_000);
    window.addEventListener('focus', syncDay);
    document.addEventListener('visibilitychange', syncDay);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncDay);
      document.removeEventListener('visibilitychange', syncDay);
    };
  }, []);

  useEffect(() => {
    if (!bootFirebaseServices()) return;

    const unsubReports = subscribeSavedReports(
      (remoteItems) => {
        // Filter locally by 30-day retention without auto-deleting Firestore docs
        // from a client clock that might be misconfigured.
        const { kept } = pruneExpiredReports(remoteItems, getLocalDateKey(), MAX_SAVED_DAYS);
        setSavedReports(kept);
        saveSavedReports(kept);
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

  const students = buildMatchedStudentList(commentPool, photoPool).students;
  const availableDateKeys = getAvailableDateKeys(savedReports, todayKey);
  const visibleSavedReports = filterReportsByDate(savedReports, selectedDateKey);
  const dateCounts: Record<string, number> = {};
  for (const item of savedReports) {
    const key = getReportDateKey(item);
    dateCounts[key] = (dateCounts[key] ?? 0) + 1;
  }
  const editingItem = editingSavedId
    ? savedReports.find((item) => item.id === editingSavedId) ?? null
    : null;

  const showShareNotice = (msg: string, durationMs = 4500) => {
    setShareMessage(msg);
    window.setTimeout(() => setShareMessage(null), durationMs);
  };

  const handleChangeField = <K extends keyof ReportFormData>(
    key: K,
    value: ReportFormData[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyStudentRow = (row: StudentRow | undefined, drafts: DraftMap = studentDrafts) => {
    if (!row) {
      setForm((prev) => ({ ...prev, studentName: '', comment: '' }));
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

  const removeDraftForStudent = (drafts: DraftMap, studentName: string): DraftMap => {
    const key = normalizeStudentKey(studentName);
    if (!key || !(key in drafts)) return drafts;
    const next = { ...drafts };
    delete next[key];
    return next;
  };

  const saveCurrentDraft = (drafts: DraftMap): DraftMap => {
    if (selectedStudentIdx === null || !students[selectedStudentIdx]) return drafts;
    const key = normalizeStudentKey(students[selectedStudentIdx].studentName);
    if (!key) return drafts;
    return { ...drafts, [key]: { comment: form.comment, avatar: photos.avatar } };
  };

  const handleImportWord = async (file: File) => {
    setImportError(null);
    setWordStatus(null);
    try {
      const wordRows = await parseWordFile(file);
      const result = buildMatchedStudentList(wordRows, photoPool);
      setCommentPool(wordRows);
      setStudentDrafts({});
      setEditingSavedId(null);
      setSelectedStudentIdx(result.students.length > 0 ? 0 : null);
      setImportedFlags((prev) => ({ ...prev, comments: true }));
      applyStudentRow(result.students[0], {});
      const extras = [
        photoPool.length > 0
          ? `khớp ảnh ${result.matchedPhotoCount}/${result.students.length}`
          : 'chưa nhập file ảnh',
        result.ambiguousCount > 0 ? `${result.ambiguousCount} tên trùng không dấu cần kiểm tra` : '',
        result.unmatchedPhotoNames.length > 0
          ? `${result.unmatchedPhotoNames.length} ảnh dư chưa có trong bảng nhận xét`
          : '',
      ].filter(Boolean);
      setWordStatus(`Đã nhập ${wordRows.length} bé từ file Nhận xét (${extras.join(', ')}).`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Không thể đọc file Word nhận xét.');
    }
  };

  const handleImportStudentPhotos = async (file: File) => {
    setImportError(null);
    setWordStatus(null);
    try {
      const { rows: photoRows, hasFloatingImages } = await parseWordStudentPhotosWithMeta(
        file,
        downscaleDataUrl,
      );
      const result = buildMatchedStudentList(commentPool, photoRows);
      setPhotoPool(photoRows);
      setStudentDrafts({});
      setEditingSavedId(null);
      setSelectedStudentIdx(result.students.length > 0 ? 0 : null);
      setImportedFlags((prev) => ({ ...prev, photos: true }));
      applyStudentRow(result.students[0], {});

      const notes = [
        commentPool !== null
          ? `khớp ${result.matchedPhotoCount}/${result.students.length} bé theo file Nhận xét`
          : `đã đọc ${photoRows.length} ảnh (hãy nhập thêm file Nhận xét để đối chiếu chính)`,
        result.missingPhotoCount > 0 && commentPool !== null
          ? `thiếu ảnh: ${result.missingPhotoCount}`
          : '',
        result.ambiguousCount > 0 ? `${result.ambiguousCount} tên trùng không dấu` : '',
        hasFloatingImages ? 'phát hiện ảnh nổi (wp:anchor), kiểm tra lại vị trí ảnh' : '',
      ].filter(Boolean);
      setWordStatus(`Đã nhập ${photoRows.length} ảnh bé (${notes.join(', ')}).`);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Không thể đọc file Word thông tin bé.');
    }
  };

  const handleSelectStudent = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= students.length) return;
    const nextDrafts = editingSavedId ? studentDrafts : saveCurrentDraft(studentDrafts);
    setStudentDrafts(nextDrafts);
    setEditingSavedId(null);
    setSelectedStudentIdx(nextIdx);
    applyStudentRow(students[nextIdx], nextDrafts);
  };

  const handleClearList = () => {
    setCommentPool(null);
    setPhotoPool([]);
    setSelectedStudentIdx(null);
    setStudentDrafts({});
    setEditingSavedId(null);
    setImportError(null);
    setWordStatus(null);
    setImportedFlags({ comments: false, photos: false });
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

  const advanceToNextStudent = (draftsAfterSave: DraftMap) => {
    if (selectedStudentIdx !== null && selectedStudentIdx + 1 < students.length) {
      const nextIdx = selectedStudentIdx + 1;
      setSelectedStudentIdx(nextIdx);
      applyStudentRow(students[nextIdx], draftsAfterSave);
      return;
    }
    applyStudentRow(undefined, draftsAfterSave);
  };

  const upsertSavedReport = (
    done: boolean,
    targetForm: ReportFormData = form,
    targetPhotos: PhotoMap = photos,
  ) => {
    const normalizedPhone = normalizeZaloPhone(targetForm.zaloPhone || form.zaloPhone);
    const existing = editingSavedId
      ? savedReports.find((item) => item.id === editingSavedId)
      : undefined;
    const currentToday = getLocalDateKey();
    const sentDate = existing ? getReportDateKey(existing) : currentToday;
    if (!existing && selectedDateKey !== currentToday) {
      setTodayKey(currentToday);
      setSelectedDateKey(currentToday);
    }
    const payload: Omit<SavedStudentReport, 'id'> = {
      studentName: targetForm.studentName.trim(),
      phone: normalizedPhone,
      done,
      savedAt: new Date().toISOString(),
      sentDate,
      form: { ...targetForm, zaloPhone: normalizedPhone },
      photos: { ...targetPhotos },
    };

    const targetId = editingSavedId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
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
    if (!wasEditing) advanceToNextStudent(nextDrafts);
    showShareNotice(
      wasEditing
        ? `Đã cập nhật phiếu của bé ${currentName || 'mới'}!`
        : `Đã lưu phiếu của bé ${currentName || 'mới'} vào danh sách!`,
      3000,
    );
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
    setForm((prev) => ({
      ...item.form,
      zaloPhone: prev.zaloPhone || item.form.zaloPhone || item.phone || '',
    }));
    setPhotos({ ...item.photos });

    const key = normalizeStudentKey(item.studentName);
    const matchIdx = students.findIndex((row) => normalizeStudentKey(row.studentName) === key);
    if (matchIdx !== -1) setSelectedStudentIdx(matchIdx);
    showShareNotice(`Đang sửa phiếu của bé ${item.studentName || 'này'} — bấm Lưu để cập nhật!`, 3500);
  };

  const handleCancelEdit = () => {
    setEditingSavedId(null);
    const currentRow = selectedStudentIdx !== null ? students[selectedStudentIdx] : undefined;
    applyStudentRow(currentRow, {});
  };

  const handleDeleteSavedItem = (id: string) => {
    const deletedItem = savedReports.find((item) => item.id === id);
    const deletedKey = deletedItem ? normalizeStudentKey(deletedItem.studentName) : '';
    if (deletedItem) {
      setStudentDrafts((prev) => removeDraftForStudent(prev, deletedItem.studentName));
    }

    const isCurrentStudent =
      deletedKey !== '' && normalizeStudentKey(form.studentName) === deletedKey;
    if (editingSavedId === id || isCurrentStudent) {
      setEditingSavedId(null);
      const cleanRow =
        selectedStudentIdx !== null &&
        students[selectedStudentIdx] &&
        normalizeStudentKey(students[selectedStudentIdx].studentName) === deletedKey
          ? students[selectedStudentIdx]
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
    const dateLabel = formatDateKeyDisplay(selectedDateKey);
    if (visibleSavedReports.length === 0) return;
    if (!window.confirm(`Bạn có chắc muốn xóa tất cả phiếu trong ngày ${dateLabel}?`)) return;
    const deleteIds = new Set(visibleSavedReports.map((item) => item.id));
    setEditingSavedId((prev) => (prev && deleteIds.has(prev) ? null : prev));
    setStudentDrafts({});
    setSavedReports((prev) => {
      const next = prev.filter((item) => !deleteIds.has(item.id));
      saveSavedReports(next);
      return next;
    });
    const currentRow = selectedStudentIdx !== null ? students[selectedStudentIdx] : undefined;
    applyStudentRow(currentRow, {});
    void syncClearAllSavedReports(Array.from(deleteIds)).catch(() => {});
  };

  const executeShare = async (targetForm: ReportFormData, targetPhotos: PhotoMap) => {
    const targetPhone = normalizeZaloPhone(form.zaloPhone || targetForm.zaloPhone || '');
    const zaloUrl = buildZaloUrl(targetPhone);
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    setIsExporting(true);
    try {
      if (isMobile) {
        const result = await shareReportImage(targetForm, targetPhotos);
        if (result === 'shared') {
          showShareNotice(`Đã chia sẻ phiếu của bé ${targetForm.studentName}!`, 5000);
          return;
        }
      }

      if (zaloUrl) {
        window.open(zaloUrl, '_blank', 'noopener,noreferrer');
        const copied = await copyReportImageToClipboard(targetForm, targetPhotos);
        if (!copied) await downloadReportPng(targetForm, targetPhotos);
        showShareNotice(
          copied
            ? `Đã mở chat Zalo (${targetPhone}) và sao chép ảnh phiếu — bấm Ctrl+V trong khung chat Zalo để gửi!`
            : `Đã mở chat Zalo (${targetPhone}) và tải ảnh phiếu về máy — kéo ảnh vào khung chat Zalo để gửi!`,
          6000,
        );
      } else {
        const result = await shareReportImage(targetForm, targetPhotos);
        if (result === 'copied') {
          showShareNotice('Đã sao chép ảnh phiếu! Bấm Ctrl+V vào Zalo để gửi.', 6000);
        } else {
          await downloadReportPng(targetForm, targetPhotos);
          showShareNotice('Đã tải ảnh phiếu về máy để bạn gửi qua Zalo.', 6000);
        }
      }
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
    if (!wasEditing) advanceToNextStudent(nextDrafts);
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

  const handleBulkShare = async (selectedItems: SavedStudentReport[]) => {
    const targetPhone = normalizeZaloPhone(form.zaloPhone);
    const zaloUrl = buildZaloUrl(targetPhone);
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    setIsExporting(true);
    try {
      if (!isMobile && zaloUrl) {
        window.open(zaloUrl, '_blank', 'noopener,noreferrer');
      }
      const result = await shareMultipleReportImages(
        selectedItems.map((item) => ({ form: item.form, photos: item.photos })),
      );
      if (result === 'cancelled') return;

      if (result === 'shared') {
        const idSet = new Set(selectedItems.map((item) => item.id));
        setSavedReports((prev) => {
          const next = prev.map((entry) => (idSet.has(entry.id) ? { ...entry, done: true } : entry));
          saveSavedReports(next);
          return next;
        });
        for (const item of selectedItems) {
          void syncToggleSavedReportDone(item.id, true).catch(() => {});
        }
        showShareNotice(`Đã chia sẻ hàng loạt ${selectedItems.length} phiếu!`, 5000);
      } else if (zaloUrl) {
        showShareNotice(
          `Đã mở chat Zalo (${targetPhone}) và tải ${selectedItems.length} ảnh phiếu — kéo vào khung chat Zalo rồi bấm "Đã gửi" cho các bé đã gửi xong!`,
          7000,
        );
      } else {
        showShareNotice(
          `Đã tải ${selectedItems.length} ảnh phiếu về máy — gửi qua Zalo rồi bấm "Đã gửi" khi hoàn tất.`,
          6000,
        );
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={`app-layout ${savedReports.length > 0 ? 'with-saved-panel' : ''}`}>
      <ControlPanel
        form={form}
        photos={photos}
        students={students}
        selectedStudentIdx={selectedStudentIdx}
        importError={importError}
        wordStatus={wordStatus}
        importedFlags={importedFlags}
        saveStatus={saveStatus}
        firebaseSyncState={firebaseSyncState}
        firebaseError={firebaseError}
        onChangeField={handleChangeField}
        onImportWord={handleImportWord}
        onImportStudentPhotos={handleImportStudentPhotos}
        onSelectStudent={handleSelectStudent}
        onClearList={handleClearList}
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
            items={visibleSavedReports}
            availableDateKeys={availableDateKeys}
            selectedDateKey={selectedDateKey}
            todayKey={todayKey}
            dateCounts={dateCounts}
            editingId={editingSavedId}
            senderZaloPhone={form.zaloPhone}
            isExporting={isExporting}
            onChangeDate={setSelectedDateKey}
            onToggleDone={handleToggleDone}
            onLoadItem={handleLoadSavedItem}
            onDeleteItem={handleDeleteSavedItem}
            onShareItem={handleShareSavedItem}
            onBulkShare={handleBulkShare}
            onClearAll={handleClearAllSaved}
          />
        </aside>
      )}
    </div>
  );
}

export default App;
