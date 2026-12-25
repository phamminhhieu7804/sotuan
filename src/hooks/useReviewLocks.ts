import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReviewLock } from '../types/report';
import {
  getOrCreateClientId,
  isLockActive,
  isLockHeldByOther,
  LOCK_HEARTBEAT_MS,
  releaseReviewLock,
  renewReviewLock,
  subscribeReviewLocks,
  tryAcquireReviewLock,
} from '../utils/reviewLockSync';

export type AcquireOutcome = 'acquired' | 'denied';

/**
 * Coordinates real-time soft locks on weekly review comment boxes so two teachers
 * cannot overwrite each other when clicking the same row.
 */
export function useReviewLocks(firebaseEnabled: boolean) {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [locks, setLocks] = useState<Record<string, ReviewLock>>({});
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const heldRowIdsRef = useRef<Set<string>>(new Set());
  const deniedRowIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!firebaseEnabled) return;
    const unsub = subscribeReviewLocks(
      (next) => {
        setLocks(next);
        setNowTs(Date.now());
      },
      () => {
        // Ignore transient lock listener errors so editing remains usable offline.
      },
    );
    return () => {
      unsub?.();
    };
  }, [firebaseEnabled]);

  // Refresh local clock every second while any lock exists so expired locks auto-unlock in UI.
  const hasAnyLock = Object.keys(locks).length > 0;
  useEffect(() => {
    if (!hasAnyLock) return;
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyLock]);

  // Renew locks held by this tab every 15s while the teacher stays in the box.
  useEffect(() => {
    if (!firebaseEnabled) return;
    const id = window.setInterval(() => {
      for (const rowId of heldRowIdsRef.current) {
        void renewReviewLock(rowId, clientId).catch(() => {});
      }
    }, LOCK_HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [firebaseEnabled, clientId]);

  // Best-effort cleanup when closing the tab or leaving the component.
  useEffect(() => {
    const releaseAll = () => {
      const ids = Array.from(heldRowIdsRef.current);
      heldRowIdsRef.current.clear();
      for (const rowId of ids) {
        void releaseReviewLock(rowId, clientId).catch(() => {});
      }
    };
    window.addEventListener('pagehide', releaseAll);
    return () => {
      window.removeEventListener('pagehide', releaseAll);
      releaseAll();
    };
  }, [clientId]);

  const isLockedByOther = useCallback(
    (rowId: string) => isLockHeldByOther(locks[rowId], clientId, nowTs),
    [locks, clientId, nowTs],
  );

  const acquireLock = useCallback(
    async (rowId: string): Promise<AcquireOutcome> => {
      deniedRowIdsRef.current.delete(rowId);
      if (!firebaseEnabled) {
        heldRowIdsRef.current.add(rowId);
        return 'acquired';
      }

      if (isLockHeldByOther(locks[rowId], clientId, Date.now())) {
        deniedRowIdsRef.current.add(rowId);
        return 'denied';
      }

      try {
        const result = await tryAcquireReviewLock(rowId, clientId);
        setLocks((prev) => ({ ...prev, [rowId]: result.lock }));
        setNowTs(Date.now());
        if (!result.acquired) {
          heldRowIdsRef.current.delete(rowId);
          deniedRowIdsRef.current.add(rowId);
          return 'denied';
        }
        heldRowIdsRef.current.add(rowId);
        return 'acquired';
      } catch {
        // On transient network error, allow local editing rather than deadlocking the teacher.
        heldRowIdsRef.current.add(rowId);
        return 'acquired';
      }
    },
    [firebaseEnabled, locks, clientId],
  );

  const releaseLock = useCallback(
    (rowId: string) => {
      const wasHeld = heldRowIdsRef.current.delete(rowId);
      const wasDenied = deniedRowIdsRef.current.delete(rowId);
      if (wasHeld && firebaseEnabled) {
        setLocks((prev) => {
          const cur = prev[rowId];
          if (!cur || cur.holderId !== clientId) return prev;
          const next = { ...prev };
          delete next[rowId];
          return next;
        });
        void releaseReviewLock(rowId, clientId).catch(() => {});
      }
      return { wasDenied };
    },
    [firebaseEnabled, clientId],
  );

  const activeLockCount = Object.values(locks).filter(
    (lock) => isLockActive(lock, nowTs) && lock.holderId !== clientId,
  ).length;

  return {
    activeLockCount,
    isLockedByOther,
    acquireLock,
    releaseLock,
    wasDenied: (rowId: string) => deniedRowIdsRef.current.has(rowId),
  };
}
