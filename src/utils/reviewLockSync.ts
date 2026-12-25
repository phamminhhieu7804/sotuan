import { deleteField, doc, runTransaction, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../lib/firebase';
import type { ReviewLock, WeeklyReviewRow } from '../types/report';

const WEEKLY_REVIEWS_COLLECTION = 'weekly_reviews';
const CLIENT_ID_SESSION_KEY = 'so_tuan_client_tab_id_v1';

export const LOCK_TTL_MS = 20_000;
export const LOCK_HEARTBEAT_MS = 8_000;
export const LOCK_RELEASE_DELAY_MS = 2_000;

/**
 * Generates or reuses a per-tab client ID stored in sessionStorage (no login required).
 */
export function getOrCreateClientId(): string {
  try {
    const existing = sessionStorage.getItem(CLIENT_ID_SESSION_KEY);
    if (existing) return existing;
    const created = `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(CLIENT_ID_SESSION_KEY, created);
    return created;
  } catch {
    return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function isLockActive(lock: ReviewLock | undefined, now: number = Date.now()): boolean {
  return Boolean(lock && typeof lock.expiresAt === 'number' && lock.expiresAt > now);
}

export function isLockHeldByOther(
  lock: ReviewLock | undefined,
  clientId: string,
  now: number = Date.now(),
): boolean {
  return isLockActive(lock, now) && lock!.holderId !== clientId;
}

/**
 * Keeps only the most recently acquired active lock per `holderId` so a single
 * teacher rapidly clicking multiple boxes can never lock the entire table.
 */
export function keepNewestLockPerHolder(
  locks: Record<string, ReviewLock>,
  now: number = Date.now(),
): Record<string, ReviewLock> {
  const newestByHolder = new Map<string, ReviewLock>();
  for (const lock of Object.values(locks)) {
    if (!isLockActive(lock, now)) continue;
    const prev = newestByHolder.get(lock.holderId);
    if (!prev || lock.acquiredAt >= prev.acquiredAt) {
      newestByHolder.set(lock.holderId, lock);
    }
  }
  const result: Record<string, ReviewLock> = {};
  for (const lock of newestByHolder.values()) {
    result[lock.rowId] = lock;
  }
  return result;
}

/**
 * Claims `editingLock` in a single Firestore round-trip (`setDoc` merge, no pre-read `batchGet`)
 * so other devices lock in ~1x RTT instead of 2x–3x RTT.
 * Simultaneous taps converge cleanly via Firestore's serialized write order (`onSnapshot`).
 */
export async function claimReviewLockFast(
  rowId: string,
  clientId: string,
): Promise<ReviewLock> {
  const now = Date.now();
  const next: ReviewLock = {
    rowId,
    holderId: clientId,
    acquiredAt: now,
    expiresAt: now + LOCK_TTL_MS,
  };
  const db = getFirebaseDb();
  if (!db) return next;

  await setDoc(
    doc(db, WEEKLY_REVIEWS_COLLECTION, rowId),
    { editingLock: next },
    { merge: true },
  );
  return next;
}

/**
 * Persists the comment text in a single Firestore merge write without touching
 * `status`, `wasRevised`, or `updatedAt`, so live typing saves immediately
 * without prematurely clearing `Cần sửa` / `Đã duyệt` state before blur.
 */
export async function syncLiveCommentFast(rowId: string, comment: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, WEEKLY_REVIEWS_COLLECTION, rowId), { comment }, { merge: true });
}

export async function renewReviewLock(rowId: string, clientId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return true;
  const now = Date.now();
  const rowRef = doc(db, WEEKLY_REVIEWS_COLLECTION, rowId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(rowRef);
    if (!snap.exists()) return false;
    const current = (snap.data() as WeeklyReviewRow).editingLock;
    if (!current || current.holderId !== clientId) return false;
    tx.set(rowRef, { editingLock: { ...current, expiresAt: now + LOCK_TTL_MS } }, { merge: true });
    return true;
  });
}

export async function releaseReviewLock(rowId: string, clientId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const rowRef = doc(db, WEEKLY_REVIEWS_COLLECTION, rowId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(rowRef);
    if (!snap.exists()) return;
    const current = (snap.data() as WeeklyReviewRow).editingLock;
    // Only clear if this tab still owns the lock (never clear another teacher's lock).
    if (current?.holderId === clientId) {
      tx.update(rowRef, { editingLock: deleteField() });
    }
  });
}
