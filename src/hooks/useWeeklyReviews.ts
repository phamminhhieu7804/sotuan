import { useEffect, useState } from 'react';
import type { StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import {
  formatLibrarySyncError,
  subscribeWeeklyReviews,
  syncBatchUpsertWeeklyReviews,
  syncPatchWeeklyReview,
  syncUpsertStudentPhoto,
} from '../utils/firestoreLibrarySync';
import { loadWeeklyReviewsCache, saveWeeklyReviewsCache } from '../utils/storage';
import { makeStudentId } from '../utils/studentLibrary';
import {
  buildCommentSavePatch,
  buildResetWeekRows,
  getRecentWeekKeys,
  getWeekKey,
  makeReviewDocId,
  MAX_REVIEW_WEEKS,
  mergeWordCommentsIntoWeek,
  shiftWeekKey,
  sortWeekRowsByLibrary,
} from '../utils/weeklyReviews';
import { normalizeStudentKey, parseWordFile } from '../utils/wordParser';
import { downloadCommentsDocx } from '../utils/wordCommentsExport';

interface UseWeeklyReviewsParams {
  firebaseEnabled: boolean;
  studentPhotos: StudentPhotoItem[];
  applyLocalPhotoUpsert: (items: StudentPhotoItem[]) => void;
  applyLocalPhotoPatch: (id: string, patch: Partial<StudentPhotoItem>, fallback: StudentPhotoItem) => void;
}

export function useWeeklyReviews({
  firebaseEnabled,
  studentPhotos,
  applyLocalPhotoUpsert,
  applyLocalPhotoPatch,
}: UseWeeklyReviewsParams) {
  const [weeklyReviews, setWeeklyReviews] = useState<WeeklyReviewRow[]>(() =>
    loadWeeklyReviewsCache(),
  );
  const [currentWeekKey, setCurrentWeekKey] = useState<string>(() => getWeekKey());
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(() => getWeekKey());
  const [reviewStatus, setReviewStatus] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewsLoaded, setReviewsLoaded] = useState<boolean>(() => !firebaseEnabled);

  useEffect(() => {
    if (!firebaseEnabled) return;
    const minWeekKey = shiftWeekKey(currentWeekKey, -(MAX_REVIEW_WEEKS - 1));
    const unsub = subscribeWeeklyReviews(
      (items) => {
        setWeeklyReviews(items);
        saveWeeklyReviewsCache(items);
        setReviewsLoaded(true);
        setReviewError((prev) => (prev?.includes('weekly_reviews') ? null : prev));
      },
      (msg) => setReviewError(formatLibrarySyncError(new Error(msg))),
      minWeekKey,
    );
    return () => {
      unsub?.();
    };
  }, [firebaseEnabled, currentWeekKey]);

  useEffect(() => {
    const syncWeek = () => {
      const nextWeek = getWeekKey();
      setCurrentWeekKey((prev) => {
        if (prev !== nextWeek) {
          setSelectedWeekKey((cur) => (cur === prev ? nextWeek : cur));
        }
        return nextWeek;
      });
    };
    const id = window.setInterval(syncWeek, 60_000);
    window.addEventListener('focus', syncWeek);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', syncWeek);
    };
  }, []);

  const applyLocalReviewUpsert = (rowsToUpsert: WeeklyReviewRow[]) => {
    setWeeklyReviews((prev) => {
      const byId = new Map(prev.map((r) => [r.id, r]));
      for (const row of rowsToUpsert) byId.set(row.id, row);
      const next = Array.from(byId.values());
      saveWeeklyReviewsCache(next);
      return next;
    });
  };

  const applyLocalReviewPatch = (
    id: string,
    patch: Partial<WeeklyReviewRow>,
    fallback: WeeklyReviewRow,
  ) => {
    setWeeklyReviews((prev) => {
      const byId = new Map(prev.map((r) => [r.id, r]));
      const base = byId.get(id) ?? fallback;
      byId.set(id, { ...base, ...patch });
      const next = Array.from(byId.values());
      saveWeeklyReviewsCache(next);
      return next;
    });
  };

  const removeCurrentWeekReviewsForStudent = (item: StudentPhotoItem): string[] => {
    const key = item.nameKey || normalizeStudentKey(item.name);
    // Only remove reviews from the current week so historical weeks remain intact.
    const removedIds = weeklyReviews
      .filter(
        (r) =>
          r.weekKey === currentWeekKey &&
          (r.studentId === item.id || normalizeStudentKey(r.studentName) === key),
      )
      .map((r) => r.id);
    if (removedIds.length > 0) {
      const idSet = new Set(removedIds);
      setWeeklyReviews((prev) => {
        const next = prev.filter((r) => !idSet.has(r.id));
        saveWeeklyReviewsCache(next);
        return next;
      });
    }
    return removedIds;
  };

  const weekRows = sortWeekRowsByLibrary(
    weeklyReviews.filter((r) => r.weekKey === selectedWeekKey),
    studentPhotos,
  );

  const availableWeekKeys = getRecentWeekKeys(
    currentWeekKey,
    weeklyReviews.map((r) => r.weekKey),
  );

  const handleAddReviewStudent = async (rawName: string) => {
    const cleanName = rawName.trim();
    const key = normalizeStudentKey(cleanName);
    if (!key) return;
    setReviewError(null);
    setReviewStatus(null);

    if (weekRows.some((r) => normalizeStudentKey(r.studentName) === key)) {
      setReviewError(`Bé "${cleanName}" đã có trong bảng tuần này.`);
      return;
    }

    const libMatch = studentPhotos.find(
      (item) => (item.nameKey || normalizeStudentKey(item.name)) === key,
    );
    const studentId = libMatch?.id ?? makeStudentId();
    const displayName = libMatch?.name ?? cleanName;
    const newRow: WeeklyReviewRow = {
      id: makeReviewDocId(selectedWeekKey, studentId),
      weekKey: selectedWeekKey,
      studentId,
      studentName: displayName,
      comment: '',
      status: 'pending',
      managerNote: '',
      updatedAt: new Date().toISOString(),
    };
    applyLocalReviewUpsert([newRow]);
    setReviewStatus(
      libMatch?.avatar
        ? `Đã thêm bé "${displayName}" và tự động gắn ảnh từ hồ sơ.`
        : `Đã thêm bé "${displayName}" (bấm vào khung ảnh để bổ sung ảnh vào hồ sơ).`,
    );
    try {
      await syncBatchUpsertWeeklyReviews([newRow]);
    } catch (err) {
      setReviewError(formatLibrarySyncError(err));
    }
  };

  const handleAttachPhotoFromReview = async (row: WeeklyReviewRow, avatar: string) => {
    setReviewError(null);
    const key = normalizeStudentKey(row.studentName);
    const existing = studentPhotos.find(
      (item) => item.id === row.studentId || (item.nameKey || normalizeStudentKey(item.name)) === key,
    );
    const now = new Date().toISOString();

    if (existing) {
      const patch: Partial<StudentPhotoItem> = { avatar, updatedAt: now };
      applyLocalPhotoPatch(existing.id, patch, existing);
      setReviewStatus(`Đã cập nhật ảnh của bé "${existing.name}" vào hồ sơ.`);
      try {
        await syncUpsertStudentPhoto(existing.id, patch);
      } catch (err) {
        setReviewError(formatLibrarySyncError(err));
      }
      return;
    }

    const maxOrder = studentPhotos.reduce((m, s) => Math.max(m, s.sortOrder ?? 0), 0);
    const created: StudentPhotoItem = {
      id: makeStudentId(),
      name: row.studentName.trim(),
      nameKey: key,
      avatar,
      sortOrder: maxOrder + 1,
      updatedAt: now,
    };
    applyLocalPhotoUpsert([created]);
    applyLocalReviewPatch(row.id, { studentId: created.id, updatedAt: now }, row);
    setReviewStatus(`Đã thêm ảnh bé "${created.name}" vào hồ sơ.`);
    try {
      await syncUpsertStudentPhoto(created.id, created);
      await syncPatchWeeklyReview(row.id, { studentId: created.id, updatedAt: now });
    } catch (err) {
      setReviewError(formatLibrarySyncError(err));
    }
  };

  const handleImportWordCommentsToWeek = async (file: File) => {
    setReviewError(null);
    setReviewStatus(null);
    try {
      const wordRows = await parseWordFile(file);
      const { upserted, matchedPhotos } = mergeWordCommentsIntoWeek(
        weekRows,
        wordRows,
        studentPhotos,
        selectedWeekKey,
      );
      if (upserted.length > 0) {
        applyLocalReviewUpsert(upserted);
        await syncBatchUpsertWeeklyReviews(upserted);
      }
      setReviewStatus(
        `Đã nhập ${wordRows.length} nhận xét vào bảng tuần (tự khớp ảnh: ${matchedPhotos}/${wordRows.length}).`,
      );
    } catch (err) {
      setReviewError(formatLibrarySyncError(err));
    }
  };

  const patchReview = async (row: WeeklyReviewRow, patch: Partial<WeeklyReviewRow>) => {
    applyLocalReviewPatch(row.id, patch, row);
    try {
      await syncPatchWeeklyReview(row.id, patch);
    } catch (err) {
      setReviewError(formatLibrarySyncError(err));
    }
  };

  const handleSaveReviewComment = (row: WeeklyReviewRow, nextComment: string) =>
    patchReview(row, buildCommentSavePatch(row, nextComment));

  const handleExportWordComments = async () => {
    setReviewError(null);
    setReviewStatus(null);
    if (weekRows.length === 0) {
      setReviewError('Tuần này chưa có học sinh nào để xuất file Word.');
      return;
    }
    try {
      const count = await downloadCommentsDocx(weekRows, studentPhotos, selectedWeekKey);
      const commented = weekRows.filter((r) => r.comment.trim().length > 0).length;
      setReviewStatus(`Đã xuất file Word gồm ${count} bé (${commented}/${count} bé có nhận xét).`);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Không thể xuất file Word.');
    }
  };

  const handleResetWeekComments = async () => {
    if (weekRows.length === 0) return;
    const cleared = buildResetWeekRows(weekRows);
    applyLocalReviewUpsert(cleared);
    setReviewStatus(`Đã xóa toàn bộ nhận xét của ${cleared.length} bé tuần này.`);
    try {
      await syncBatchUpsertWeeklyReviews(cleared);
    } catch (err) {
      setReviewError(formatLibrarySyncError(err));
    }
  };

  return {
    weeklyReviews, reviewsLoaded, weekRows, currentWeekKey, selectedWeekKey,
    setSelectedWeekKey, availableWeekKeys, reviewStatus, reviewError, setReviewStatus,
    setReviewError, applyLocalReviewUpsert, removeCurrentWeekReviewsForStudent,
    handleAddReviewStudent, handleAttachPhotoFromReview, handleImportWordCommentsToWeek,
    handleExportWordComments, handleSaveReviewComment, handleResetWeekComments,
  };
}
