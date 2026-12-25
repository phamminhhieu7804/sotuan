import { useEffect, useState } from 'react';
import type { StudentPhotoItem } from '../types/report';
import {
  formatLibrarySyncError,
  subscribeStudentPhotos,
  syncBatchUpsertStudentPhotos,
  syncDeleteStudentWithReviews,
  syncUpsertStudentPhoto,
} from '../utils/firestoreLibrarySync';
import { downscaleDataUrl } from '../utils/imageLoader';
import { loadStudentPhotosCache, saveStudentPhotosCache } from '../utils/storage';
import {
  makeStudentId,
  mergePhotoRowsIntoLibrary,
  sortStudentPhotos,
} from '../utils/studentLibrary';
import { normalizeStudentKey, parseWordStudentPhotosWithMeta } from '../utils/wordParser';

export function useStudentPhotos(firebaseEnabled: boolean) {
  const [studentPhotos, setStudentPhotos] = useState<StudentPhotoItem[]>(() =>
    sortStudentPhotos(loadStudentPhotosCache()),
  );
  const [photoStatus, setPhotoStatus] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photosLoaded, setPhotosLoaded] = useState<boolean>(() => !firebaseEnabled);

  useEffect(() => {
    if (!firebaseEnabled) return;
    const unsub = subscribeStudentPhotos(
      (items) => {
        setStudentPhotos(items);
        saveStudentPhotosCache(items);
        setPhotosLoaded(true);
        setPhotoError((prev) => (prev?.includes('student_photos') ? null : prev));
      },
      (msg) => setPhotoError(formatLibrarySyncError(new Error(msg))),
    );
    return () => {
      unsub?.();
    };
  }, [firebaseEnabled]);

  const applyLocalPhotoUpsert = (itemsToUpsert: StudentPhotoItem[]) => {
    setStudentPhotos((prev) => {
      const byId = new Map(prev.map((i) => [i.id, i]));
      for (const item of itemsToUpsert) byId.set(item.id, item);
      const next = sortStudentPhotos(Array.from(byId.values()));
      saveStudentPhotosCache(next);
      return next;
    });
  };

  const applyLocalPhotoPatch = (
    id: string,
    patch: Partial<StudentPhotoItem>,
    fallback: StudentPhotoItem,
  ) => {
    setStudentPhotos((prev) => {
      const byId = new Map(prev.map((i) => [i.id, i]));
      const base = byId.get(id) ?? fallback;
      byId.set(id, { ...base, ...patch });
      const next = sortStudentPhotos(Array.from(byId.values()));
      saveStudentPhotosCache(next);
      return next;
    });
  };

  const handleAddStudentPhoto = async (name: string, avatar: string): Promise<boolean> => {
    setPhotoError(null);
    const cleanName = name.trim();
    const key = normalizeStudentKey(cleanName);
    if (!key) return false;
    if (studentPhotos.some((s) => (s.nameKey || normalizeStudentKey(s.name)) === key)) {
      setPhotoError(`Hồ sơ đã có học sinh "${cleanName}".`);
      return false;
    }

    const maxOrder = studentPhotos.reduce((m, s) => Math.max(m, s.sortOrder ?? 0), 0);
    const item: StudentPhotoItem = {
      id: makeStudentId(),
      name: cleanName,
      nameKey: key,
      avatar,
      sortOrder: maxOrder + 1,
      updatedAt: new Date().toISOString(),
    };
    applyLocalPhotoUpsert([item]);
    setPhotoStatus(`Đã thêm học sinh "${cleanName}".`);
    try {
      await syncUpsertStudentPhoto(item.id, item);
    } catch (err) {
      setPhotoError(formatLibrarySyncError(err));
    }
    return true;
  };

  const handleUpdateStudentName = async (item: StudentPhotoItem, nextName: string) => {
    setPhotoError(null);
    const cleanName = nextName.trim();
    const key = normalizeStudentKey(cleanName);
    if (!key) return;
    if (
      studentPhotos.some(
        (s) => s.id !== item.id && (s.nameKey || normalizeStudentKey(s.name)) === key,
      )
    ) {
      setPhotoError(`Không thể đổi tên: hồ sơ đã có bé "${cleanName}".`);
      return;
    }

    const patch: Partial<StudentPhotoItem> = {
      name: cleanName,
      nameKey: key,
      updatedAt: new Date().toISOString(),
    };
    applyLocalPhotoPatch(item.id, patch, item);
    try {
      await syncUpsertStudentPhoto(item.id, patch);
    } catch (err) {
      setPhotoError(formatLibrarySyncError(err));
    }
  };

  const handleUpdateStudentAvatar = async (item: StudentPhotoItem, avatar: string) => {
    setPhotoError(null);
    const patch: Partial<StudentPhotoItem> = {
      avatar,
      updatedAt: new Date().toISOString(),
    };
    applyLocalPhotoPatch(item.id, patch, item);
    setPhotoStatus(`Đã cập nhật ảnh của bé "${item.name}".`);
    try {
      await syncUpsertStudentPhoto(item.id, patch);
    } catch (err) {
      setPhotoError(formatLibrarySyncError(err));
    }
  };

  const handleRemoveStudentAvatar = async (item: StudentPhotoItem) => {
    await handleUpdateStudentAvatar(item, '');
  };

  const deleteStudentPhoto = async (
    item: StudentPhotoItem,
    removedReviewIds: string[],
  ) => {
    setPhotoError(null);
    setStudentPhotos((prev) => {
      const next = prev.filter((entry) => entry.id !== item.id);
      saveStudentPhotosCache(next);
      return next;
    });
    setPhotoStatus(
      removedReviewIds.length > 0
        ? `Đã xóa "${item.name}" khỏi hồ sơ và tuần hiện tại (lịch sử tuần cũ vẫn được giữ nguyên).`
        : `Đã xóa "${item.name}" khỏi hồ sơ.`,
    );
    try {
      await syncDeleteStudentWithReviews(item.id, removedReviewIds);
    } catch (err) {
      setPhotoError(formatLibrarySyncError(err));
    }
  };

  const handleImportWordPhotosToLibrary = async (file: File) => {
    setPhotoError(null);
    setPhotoStatus(null);
    try {
      const { rows, hasFloatingImages } = await parseWordStudentPhotosWithMeta(
        file,
        downscaleDataUrl,
      );
      const { upserted, updatedCount, addedCount } = mergePhotoRowsIntoLibrary(
        studentPhotos,
        rows,
      );
      if (upserted.length > 0) {
        applyLocalPhotoUpsert(upserted);
        await syncBatchUpsertStudentPhotos(upserted);
      }
      const notes = [
        `thêm mới ${addedCount}`,
        `cập nhật ảnh ${updatedCount}`,
        hasFloatingImages ? 'có ảnh nổi (wp:anchor), kiểm tra lại vị trí ảnh' : '',
      ].filter(Boolean);
      setPhotoStatus(`Đã gộp ${rows.length} dòng từ file Word (${notes.join(', ')}).`);
    } catch (err) {
      setPhotoError(formatLibrarySyncError(err));
    }
  };

  return {
    studentPhotos,
    photosLoaded,
    photoStatus,
    photoError,
    applyLocalPhotoUpsert,
    applyLocalPhotoPatch,
    handleAddStudentPhoto,
    handleUpdateStudentName,
    handleUpdateStudentAvatar,
    handleRemoveStudentAvatar,
    deleteStudentPhoto,
    handleImportWordPhotosToLibrary,
  };
}
