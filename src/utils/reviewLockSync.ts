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
 * Returns true only when `current` is owned by `clientId` and matches the exact
 * `expectedAcquiredAt` fencing token (so a late release from a previous exit
 * never deletes a newer re-acquired lock from the same tab).
 */
export function shouldReleaseLock(
  current: ReviewLock | undefined,
  clientId: string,
  expectedAcquiredAt?: number,
): boolean {
  if (!current || current.holderId !== clientId) return false;
  if (expectedAcquiredAt !== undefined && current.acquiredAt !== expectedAcquiredAt) {
    return false;
  }
  return true;
}

export type ClaimLockResult =
  | { status: 'acquired'; lock: ReviewLock }
  | { status: 'denied'; heldBy: ReviewLock };

/**
 * Claims `editingLock` atomically inside a Firestore transaction so two teachers
 * tapping the same row simultaneously cannot silently overwrite each other's lock.
 */
export async function claimReviewLockFast(
  rowId: string,
  clientId: string,
  acquiredAt: number = Date.now(),
): Promise<ClaimLockResult> {
  const now = Date.now();
  const next: ReviewLock = {
    rowId,
    holderId: clientId,
    acquiredAt,
    expiresAt: now + LOCK_TTL_MS,
  };
  const db = getFirebaseDb();
  if (!db) return { status: 'acquired', lock: next };

  const rowRef = doc(db, WEEKLY_REVIEWS_COLLECTION, rowId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(rowRef);
    const current = snap.exists() ? (snap.data() as WeeklyReviewRow).editingLock : undefined;
    if (current && isLockHeldByOther(current, clientId, now)) {
      return { status: 'denied', heldBy: current };
    }
    tx.set(rowRef, { editingLock: next }, { merge: true });
    return { status: 'acquired', lock: next };
  });
}

/**
 * Persists the comment text in a single Firestore merge write without touching
 * `status`, `wasRevised`, or `updatedAt`. When `activeLock` is supplied, keeps
 * the editing lock attached in the same write so other devices never see live
 * text without the blue lock overlay.
 */
export async function syncLiveCommentFast(
  rowId: string,
  comment: string,
  activeLock?: ReviewLock,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const payload = activeLock ? { comment, editingLock: activeLock } : { comment };
  await setDoc(doc(db, WEEKLY_REVIEWS_COLLECTION, rowId), payload, { merge: true });
}

export async function renewReviewLock(
  rowId: string,
  clientId: string,
  expectedAcquiredAt?: number,
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return true;
  const now = Date.now();
  const rowRef = doc(db, WEEKLY_REVIEWS_COLLECTION, rowId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(rowRef);
    if (!snap.exists()) return false;
    const current = (snap.data() as WeeklyReviewRow).editingLock;
    // Self-heal if the lock disappeared while not held by another teacher.
    if (isLockHeldByOther(current, clientId, now)) return false;
    const acquiredAt =
      current?.holderId === clientId ? current.acquiredAt : (expectedAcquiredAt ?? now);
    const next: ReviewLock = {
      rowId,
      holderId: clientId,
      acquiredAt,
      expiresAt: now + LOCK_TTL_MS,
    };
    tx.set(rowRef, { editingLock: next }, { merge: true });
    return true;
  });
}

export async function releaseReviewLock(
  rowId: string,
  clientId: string,
  expectedAcquiredAt?: number,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const rowRef = doc(db, WEEKLY_REVIEWS_COLLECTION, rowId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(rowRef);
    if (!snap.exists()) return;
    const current = (snap.data() as WeeklyReviewRow).editingLock;
    if (shouldReleaseLock(current, clientId, expectedAcquiredAt)) {
      tx.update(rowRef, { editingLock: deleteField() });
    }
  });
}
