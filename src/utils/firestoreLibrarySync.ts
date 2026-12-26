import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseDb } from '../lib/firebase';
import type { StudentPhotoItem, WeeklyReviewRow } from '../types/report';
import { sortStudentPhotos } from './studentLibrary';

const STUDENT_PHOTOS_COLLECTION = 'student_photos';
const WEEKLY_REVIEWS_COLLECTION = 'weekly_reviews';
const WEEK_SEED_META_COLLECTION = 'week_seed_meta';

/**
 * Formats Firestore sync errors into user-friendly Vietnamese messages.
 */
export function formatLibrarySyncError(err: unknown): string {
  const msg = err instanceof Error ? err.message : 'Lỗi đồng bộ máy chủ';
  if (/insufficient permissions|permission-denied/i.test(msg)) {
    return 'Chưa cấp quyền Firestore cho student_photos / weekly_reviews (đang lưu tạm trên máy).';
  }
  return msg;
}

/**
 * Strips `undefined` values so Firestore `setDoc(..., { merge: true })` never rejects fields.
 */
function stripUndefined<T extends object>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k as keyof T] = v as T[keyof T];
    }
  }
  return out;
}

export function subscribeStudentPhotos(
  onData: (items: StudentPhotoItem[]) => void,
  onError?: (message: string) => void,
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;

  return onSnapshot(
    collection(db, STUDENT_PHOTOS_COLLECTION),
    (snap) => {
      const items = snap.docs.map((d) => d.data() as StudentPhotoItem);
      onData(sortStudentPhotos(items));
    },
    (err) => onError?.(err.message),
  );
}

export async function syncUpsertStudentPhoto(
  id: string,
  patch: Partial<StudentPhotoItem>,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, STUDENT_PHOTOS_COLLECTION, id), stripUndefined(patch), { merge: true });
}

export async function syncBatchUpsertStudentPhotos(items: StudentPhotoItem[]): Promise<void> {
  const db = getFirebaseDb();
  if (!db || items.length === 0) return;
  for (let i = 0; i < items.length; i += 200) {
    const batch = writeBatch(db);
    for (const item of items.slice(i, i + 200)) {
      batch.set(doc(db, STUDENT_PHOTOS_COLLECTION, item.id), stripUndefined(item), { merge: true });
    }
    await batch.commit();
  }
}

export async function syncDeleteStudentPhoto(id: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await deleteDoc(doc(db, STUDENT_PHOTOS_COLLECTION, id));
}

/**
 * Atomically deletes a student profile and their matching weekly review docs.
 */
export async function syncDeleteStudentWithReviews(
  photoId: string,
  reviewIds: string[],
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  if (reviewIds.length === 0) {
    await deleteDoc(doc(db, STUDENT_PHOTOS_COLLECTION, photoId));
    return;
  }

  const batch = writeBatch(db);
  batch.delete(doc(db, STUDENT_PHOTOS_COLLECTION, photoId));
  for (const reviewId of reviewIds.slice(0, 450)) {
    batch.delete(doc(db, WEEKLY_REVIEWS_COLLECTION, reviewId));
  }
  await batch.commit();
}

export function subscribeWeeklyReviews(
  onData: (items: WeeklyReviewRow[]) => void,
  onError?: (message: string) => void,
  minWeekKey?: string,
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;

  const source = minWeekKey
    ? query(collection(db, WEEKLY_REVIEWS_COLLECTION), where('weekKey', '>=', minWeekKey))
    : collection(db, WEEKLY_REVIEWS_COLLECTION);

  return onSnapshot(
    source,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as WeeklyReviewRow);
      onData(items);
    },
    (err) => onError?.(err.message),
  );
}

/**
 * Field-level merge update so concurrent edits on different fields do not overwrite each other.
 */
export async function syncPatchWeeklyReview(
  id: string,
  patch: Partial<WeeklyReviewRow>,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, WEEKLY_REVIEWS_COLLECTION, id), stripUndefined(patch), { merge: true });
}

export async function syncBatchUpsertWeeklyReviews(rows: WeeklyReviewRow[]): Promise<void> {
  const db = getFirebaseDb();
  if (!db || rows.length === 0) return;
  for (let i = 0; i < rows.length; i += 300) {
    const batch = writeBatch(db);
    for (const row of rows.slice(i, i + 300)) {
      batch.set(doc(db, WEEKLY_REVIEWS_COLLECTION, row.id), stripUndefined(row), { merge: true });
    }
    await batch.commit();
  }
}

export async function syncDeleteWeeklyReview(id: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await deleteDoc(doc(db, WEEKLY_REVIEWS_COLLECTION, id));
}

/**
 * Seeds rows for `weekKey` atomically using a marker document inside a Firestore
 * transaction so concurrent clients opening a new week never overwrite typed comments.
 */
export async function syncSeedWeekRowsIfEmpty(
  weekKey: string,
  rows: WeeklyReviewRow[],
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || rows.length === 0) return false;

  const existing = await getDocs(
    query(collection(db, WEEKLY_REVIEWS_COLLECTION), where('weekKey', '==', weekKey)),
  );
  if (!existing.empty) return false;

  const markerRef = doc(db, WEEK_SEED_META_COLLECTION, weekKey);
  const seededInTx = await runTransaction(db, async (tx) => {
    const markerSnap = await tx.get(markerRef);
    if (markerSnap.exists()) return false;
    tx.set(markerRef, { weekKey, seededAt: new Date().toISOString(), count: rows.length });
    for (const row of rows.slice(0, 450)) {
      tx.set(doc(db, WEEKLY_REVIEWS_COLLECTION, row.id), stripUndefined(row));
    }
    return true;
  });
  if (!seededInTx) return false;

  for (let i = 450; i < rows.length; i += 300) {
    const batch = writeBatch(db);
    for (const row of rows.slice(i, i + 300)) {
      batch.set(doc(db, WEEKLY_REVIEWS_COLLECTION, row.id), stripUndefined(row));
    }
    await batch.commit();
  }
  return true;
}
