import { useEffect, useRef } from 'react';
import type { StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import {
  formatLibrarySyncError,
  syncSeedWeekRowsIfEmpty,
} from '../utils/firestoreLibrarySync';
import { buildWeekRowsFromLibrary } from '../utils/weeklyReviews';

interface UseAutoSeedNewWeekParams {
  firebaseEnabled: boolean;
  photosLoaded: boolean;
  reviewsLoaded: boolean;
  currentWeekKey: string;
  studentPhotos: StudentPhotoItem[];
  weeklyReviews: WeeklyReviewRow[];
  applyLocalReviewUpsert: (rows: WeeklyReviewRow[]) => void;
  setReviewStatus: (msg: string | null) => void;
  setReviewError: (msg: string | null) => void;
}

/**
 * Automatically populates blank review rows from `Hồ sơ` when a new week has no entries yet.
 * Checks Firestore before writing so multiple devices never overwrite each other's comments.
 */
export function useAutoSeedNewWeek({
  firebaseEnabled,
  photosLoaded,
  reviewsLoaded,
  currentWeekKey,
  studentPhotos,
  weeklyReviews,
  applyLocalReviewUpsert,
  setReviewStatus,
  setReviewError,
}: UseAutoSeedNewWeekParams) {
  const checkedWeeksRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!photosLoaded || !reviewsLoaded) return;
    if (studentPhotos.length === 0) return;
    if (checkedWeeksRef.current.has(currentWeekKey)) return;

    const hasCurrentWeekRows = weeklyReviews.some((r) => r.weekKey === currentWeekKey);
    if (hasCurrentWeekRows) {
      checkedWeeksRef.current.add(currentWeekKey);
      return;
    }

    checkedWeeksRef.current.add(currentWeekKey);
    const seedRows = buildWeekRowsFromLibrary(studentPhotos, currentWeekKey);
    if (seedRows.length === 0) return;

    if (!firebaseEnabled) {
      applyLocalReviewUpsert(seedRows);
      setReviewStatus(`Đã tự động lấy ${seedRows.length} bé từ Hồ sơ cho tuần mới.`);
      return;
    }

    let cancelled = false;
    void syncSeedWeekRowsIfEmpty(currentWeekKey, seedRows)
      .then((didSeed) => {
        if (cancelled || !didSeed) return;
        applyLocalReviewUpsert(seedRows);
        setReviewStatus(`Đã tự động lấy ${seedRows.length} bé từ Hồ sơ cho tuần mới.`);
      })
      .catch((err) => {
        if (cancelled) return;
        checkedWeeksRef.current.delete(currentWeekKey);
        setReviewError(formatLibrarySyncError(err));
      });

    return () => {
      cancelled = true;
    };
  }, [
    firebaseEnabled,
    photosLoaded,
    reviewsLoaded,
    currentWeekKey,
    studentPhotos,
    weeklyReviews,
    applyLocalReviewUpsert,
    setReviewStatus,
    setReviewError,
  ]);
}
