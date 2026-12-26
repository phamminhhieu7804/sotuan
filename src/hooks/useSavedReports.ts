import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  PhotoMap,
  ReportFormData,
  SavedStudentReport,
  StudentPhotoItem,
  WeeklyReviewRow,
} from '../types/report';
import {
  bootFirebaseServices,
  subscribeSavedReports,
  subscribeSharedInfo,
  syncClearAllSavedReports,
  syncDeleteSavedReport,
  syncToggleSavedReportDone,
  syncUpsertSavedReport,
} from '../utils/firebaseSync';
import {
  filterReportsByDate,
  formatDateKeyDisplay,
  getAvailableDateKeys,
  getLocalDateKey,
  getReportDateKey,
  MAX_SAVED_DAYS,
  pruneExpiredReports,
} from '../utils/savedDateFilter';
import {
  applySharedToForm,
  loadSavedReports,
  saveSavedReports,
  saveSharedInfo,
} from '../utils/storage';
import { buildReportsFromApprovedRows } from '../utils/weeklyReviews';
import { normalizeStudentKey } from '../utils/wordParser';
import { normalizeZaloPhone } from '../utils/zalo';
import { useMidnightDayKey } from './useMidnightDayKey';
import { useSharedReportForm } from './useSharedReportForm';

export function useSavedReports(showNotice: (msg: string, durationMs?: number) => void) {
  const shared = useSharedReportForm();
  const { form, setForm, photos, setPhotos, clearStudentFields, setFirebaseSyncState, setFirebaseError } = shared;

  const [savedReports, setSavedReports] = useState<SavedStudentReport[]>(() => {
    const initial = loadSavedReports();
    const { kept, expiredIds } = pruneExpiredReports(initial, getLocalDateKey(), MAX_SAVED_DAYS);
    if (expiredIds.length > 0) saveSavedReports(kept);
    return kept;
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getLocalDateKey());
  const [editingSavedId, setEditingSavedId] = useState<string | null>(null);

  const { todayKey, setTodayKey } = useMidnightDayKey((prevToday, nextToday) => {
    setSelectedDateKey((cur) => (cur === prevToday ? nextToday : cur));
    setSavedReports((prev) => {
      const { kept } = pruneExpiredReports(prev, nextToday, MAX_SAVED_DAYS);
      saveSavedReports(kept);
      return kept;
    });
  });

  const prunedIdsRef = useRef<Set<string>>(new Set());
  const quotaWarnedRef = useRef(false);

  const reportSyncError = useCallback(
    (err: unknown, fallback: string) => {
      setFirebaseSyncState('error');
      setFirebaseError(err instanceof Error ? err.message : fallback);
    },
    [setFirebaseError, setFirebaseSyncState],
  );
  const persistSavedLocal = useCallback(
    (items: SavedStudentReport[]) => {
      if (!saveSavedReports(items) && !quotaWarnedRef.current) {
        quotaWarnedRef.current = true;
        showNotice('Bộ nhớ trình duyệt gần đầy; ảnh chỉ được lưu dự phòng trên Firebase.', 6000);
      }
    },
    [showNotice],
  );

  useEffect(() => {
    if (!bootFirebaseServices()) return;

    const unsubReports = subscribeSavedReports(
      (remoteItems) => {
        const { kept, expiredIds } = pruneExpiredReports(remoteItems, getLocalDateKey(), MAX_SAVED_DAYS);
        setSavedReports(kept);
        persistSavedLocal(kept);
        const toDelete = expiredIds.filter((id) => !prunedIdsRef.current.has(id));
        if (toDelete.length > 0) {
          toDelete.forEach((id) => prunedIdsRef.current.add(id));
          void syncClearAllSavedReports(toDelete).catch((err) => {
            toDelete.forEach((id) => prunedIdsRef.current.delete(id));
            reportSyncError(err, 'Lỗi dọn phiếu cũ trên Firebase');
          });
        }
      },
      (state, message) => {
        setFirebaseSyncState(state);
        setFirebaseError(message ?? null);
      },
    );

    const unsubShared = subscribeSharedInfo((nextShared) => {
      saveSharedInfo(nextShared);
      setForm((prev) => applySharedToForm(prev, nextShared));
    });

    return () => {
      unsubReports?.();
      unsubShared?.();
    };
  }, [persistSavedLocal, reportSyncError, setFirebaseError, setFirebaseSyncState, setForm]);

  const availableDateKeys = getAvailableDateKeys(savedReports, todayKey);
  const visibleSavedReports = filterReportsByDate(savedReports, selectedDateKey);
  const dateCounts: Record<string, number> = {};
  for (const item of savedReports) {
    const key = getReportDateKey(item);
    dateCounts[key] = (dateCounts[key] ?? 0) + 1;
  }
  const editingItem = editingSavedId
    ? (savedReports.find((item) => item.id === editingSavedId) ?? null)
    : null;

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
      persistSavedLocal(next);
      return next;
    });
    void syncUpsertSavedReport(targetItem).catch((err) => reportSyncError(err, 'Lỗi lưu Firebase'));
  };

  const markReportsDone = (ids: string[]) => {
    const idSet = new Set(ids);
    setSavedReports((prev) => {
      const next = prev.map((entry) => (idSet.has(entry.id) ? { ...entry, done: true } : entry));
      persistSavedLocal(next);
      return next;
    });
    for (const id of ids) {
      void syncToggleSavedReportDone(id, true).catch((err) => reportSyncError(err, 'Lỗi cập nhật trạng thái'));
    }
  };

  const handleSaveToList = () => {
    const currentName = form.studentName;
    const wasEditing = Boolean(editingSavedId);
    upsertSavedReport(false);
    setEditingSavedId(null);
    if (!wasEditing) clearStudentFields();
    showNotice(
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
      persistSavedLocal(next);
      return next;
    });
    if (toggledDone !== null) {
      void syncToggleSavedReportDone(id, toggledDone).catch((err) =>
        reportSyncError(err, 'Lỗi cập nhật trạng thái gửi'),
      );
    }
  };

  const handleLoadSavedItem = (item: SavedStudentReport) => {
    setEditingSavedId(item.id);
    setForm((prev) => ({
      ...item.form,
      zaloPhone: prev.zaloPhone || item.form.zaloPhone || item.phone || '',
    }));
    setPhotos({ ...item.photos });
    showNotice(`Đang sửa phiếu của bé ${item.studentName || 'này'} — bấm Lưu để cập nhật!`, 3500);
  };

  const handleCancelEdit = () => {
    setEditingSavedId(null);
    clearStudentFields();
  };

  const handleDeleteSavedItem = (id: string) => {
    const deletedItem = savedReports.find((item) => item.id === id);
    const deletedKey = deletedItem ? normalizeStudentKey(deletedItem.studentName) : '';
    if (editingSavedId === id || (deletedKey !== '' && normalizeStudentKey(form.studentName) === deletedKey)) {
      setEditingSavedId(null);
      clearStudentFields();
    }
    setSavedReports((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistSavedLocal(next);
      return next;
    });
    void syncDeleteSavedReport(id).catch((err) => reportSyncError(err, 'Lỗi xóa phiếu trên Firebase'));
  };

  const handleClearAllSaved = () => {
    const dateLabel = formatDateKeyDisplay(selectedDateKey);
    if (visibleSavedReports.length === 0) return;
    if (!window.confirm(`Bạn có chắc muốn xóa tất cả phiếu trong ngày ${dateLabel}?`)) return;
    const deleteIds = new Set(visibleSavedReports.map((item) => item.id));
    setEditingSavedId((prev) => (prev && deleteIds.has(prev) ? null : prev));
    setSavedReports((prev) => {
      const next = prev.filter((item) => !deleteIds.has(item.id));
      persistSavedLocal(next);
      return next;
    });
    clearStudentFields();
    void syncClearAllSavedReports(Array.from(deleteIds)).catch((err) =>
      reportSyncError(err, 'Lỗi xóa danh sách phiếu trên Firebase'),
    );
  };

  const generateFromApproved = (
    chosenRows: WeeklyReviewRow[],
    studentPhotos: StudentPhotoItem[],
    selectedWeekKey: string,
  ): number => {
    const currentToday = getLocalDateKey();
    const existingToday = filterReportsByDate(savedReports, currentToday);
    const generated = buildReportsFromApprovedRows(
      chosenRows,
      studentPhotos,
      selectedWeekKey,
      form,
      currentToday,
      existingToday,
    );
    if (generated.length === 0) return 0;

    const generatedById = new Map(generated.map((item) => [item.id, item]));
    setSavedReports((prev) => {
      const updated = prev.map((entry) => generatedById.get(entry.id) ?? entry);
      const existingIds = new Set(prev.map((entry) => entry.id));
      const added = generated.filter((entry) => !existingIds.has(entry.id));
      const next = [...added, ...updated];
      persistSavedLocal(next);
      return next;
    });
    for (const item of generated) {
      void syncUpsertSavedReport(item).catch((err) => reportSyncError(err, 'Lỗi tạo phiếu trên Firebase'));
    }
    setTodayKey(currentToday);
    setSelectedDateKey(currentToday);
    showNotice(
      `Đã tạo ${generated.length} phiếu nhận xét từ các dòng đã duyệt! Bạn có thể sửa lại, tải hoặc gửi hàng loạt.`,
      6000,
    );
    return generated.length;
  };

  return {
    ...shared,
    savedReports, availableDateKeys, visibleSavedReports, dateCounts, todayKey,
    selectedDateKey, setSelectedDateKey, editingSavedId, setEditingSavedId, editingItem,
    upsertSavedReport, markReportsDone, handleSaveToList, handleToggleDone,
    handleLoadSavedItem, handleCancelEdit, handleDeleteSavedItem, handleClearAllSaved,
    generateFromApproved,
  };
}
