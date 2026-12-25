import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseDb } from '../lib/firebase';
import type { ReviewLock } from '../types/report';

const REVIEW_LOCKS_COLLECTION = 'review_locks';
const CLIENT_ID_SESSION_KEY = 'so_tuan_client_tab_id_v1';

export const LOCK_TTL_MS = 45_000;
export const LOCK_HEARTBEAT_MS = 15_000;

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

export function subscribeReviewLocks(
  onData: (locks: Record<string, ReviewLock>) => void,
  onError?: (message: string) => void,
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;

  return onSnapshot(
    collection(db, REVIEW_LOCKS_COLLECTION),
    (snap) => {
      const next: Record<string, ReviewLock> = {};
      for (const d of snap.docs) {
        const data = d.data() as ReviewLock;
        if (data?.rowId && data?.holderId) {
          next[d.id] = data;
        }
      }
      onData(next);
    },
    (err) => onError?.(err.message),
  );
}

/**
 * Atomically acquires an editing lock using a Firestore transaction.
 * If two teachers click the same box simultaneously, Firestore serializes the transaction:
 * the first commit wins and the second receives `acquired: false`.
 */
export async function tryAcquireReviewLock(
  rowId: string,
  clientId: string,
): Promise<{ acquired: boolean; lock: ReviewLock }> {
  const db = getFirebaseDb();
  const now = Date.now();
  const ownLock: ReviewLock = {
    rowId,
    holderId: clientId,
    acquiredAt: now,
    expiresAt: now + LOCK_TTL_MS,
  };
  if (!db) return { acquired: true, lock: ownLock };

  const lockRef = doc(db, REVIEW_LOCKS_COLLECTION, rowId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(lockRef);
    const current = snap.exists() ? (snap.data() as ReviewLock) : undefined;
    if (isLockHeldByOther(current, clientId, now)) {
      return { acquired: false, lock: current! };
    }
    const next: ReviewLock = {
      rowId,
      holderId: clientId,
      acquiredAt: current?.holderId === clientId ? current.acquiredAt : now,
      expiresAt: now + LOCK_TTL_MS,
    };
    tx.set(lockRef, next);
    return { acquired: true, lock: next };
  });
}

export async function renewReviewLock(rowId: string, clientId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return true;
  const now = Date.now();
  const lockRef = doc(db, REVIEW_LOCKS_COLLECTION, rowId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(lockRef);
    if (!snap.exists()) return false;
    const current = snap.data() as ReviewLock;
    if (current.holderId !== clientId) return false;
    tx.set(lockRef, { ...current, expiresAt: now + LOCK_TTL_MS });
    return true;
  });
}

export async function releaseReviewLock(rowId: string, clientId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const lockRef = doc(db, REVIEW_LOCKS_COLLECTION, rowId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(lockRef);
    if (!snap.exists()) return;
    const current = snap.data() as ReviewLock;
    // Only release if this tab still owns the lock (never delete another teacher's lock).
    if (current.holderId === clientId) {
      tx.delete(lockRef);
    }
  });
}
