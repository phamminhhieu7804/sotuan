import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReviewLock, WeeklyReviewRow } from '../types/report';
import {
  getOrCreateClientId,
  isLockActive,
  isLockHeldByOther,
  keepNewestLockPerHolder,
  LOCK_HEARTBEAT_MS,
  LOCK_RELEASE_DELAY_MS,
  releaseReviewLock,
  renewReviewLock,
  tryAcquireReviewLock,
} from '../utils/reviewLockSync';

export type AcquireOutcome = 'acquired' | 'denied';

/**
 * Coordinates real-time single-row soft locks stored on `weekly_reviews/{rowId}.editingLock`.
 * - Each tab can hold at most 1 active lock (stale in-flight acquires release immediately).
 * - When leaving a box, the lock automatically releases after 2 seconds.
 */
export function useReviewLocks(firebaseEnabled: boolean, rows: WeeklyReviewRow[]) {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [deniedLocks, setDeniedLocks] = useState<Record<string, ReviewLock>>({});
  const [lockError, setLockError] = useState<string | null>(null);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const activeRowIdRef = useRef<string | null>(null);
  const heldRowIdsRef = useRef<Set<string>>(new Set());
  const deniedRowIdsRef = useRef<Set<string>>(new Set());
  const releaseTimersRef = useRef<Map<string, number>>(new Map());

  const mergedLocks = useMemo(() => {
    const raw: Record<string, ReviewLock> = {};
    for (const row of rows) {
      if (row.editingLock) raw[row.id] = row.editingLock;
    }
    for (const [rowId, lock] of Object.entries(deniedLocks)) {
      const cur = raw[rowId];
      if (!cur || cur.expiresAt <= lock.expiresAt) {
        raw[rowId] = lock;
      }
    }
    return keepNewestLockPerHolder(raw, nowTs);
  }, [rows, deniedLocks, nowTs]);

  const cancelReleaseTimer = useCallback((rowId: string) => {
    const timer = releaseTimersRef.current.get(rowId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      releaseTimersRef.current.delete(rowId);
    }
  }, []);

  const releaseNow = useCallback(
    (rowId: string) => {
      cancelReleaseTimer(rowId);
      const wasHeld = heldRowIdsRef.current.delete(rowId);
      if (wasHeld && firebaseEnabled) {
        void releaseReviewLock(rowId, clientId).catch(() => {});
      }
    },
    [cancelReleaseTimer, firebaseEnabled, clientId],
  );

  const scheduleRelease = useCallback(
    (rowId: string) => {
      cancelReleaseTimer(rowId);
      const timer = window.setTimeout(() => {
        releaseTimersRef.current.delete(rowId);
        // Only release if the teacher did not return to this exact row inside the 2s window.
        if (activeRowIdRef.current !== rowId) {
          releaseNow(rowId);
        }
      }, LOCK_RELEASE_DELAY_MS);
      releaseTimersRef.current.set(rowId, timer);
    },
    [cancelReleaseTimer, releaseNow],
  );

  // Refresh local clock every second while any lock exists so expired locks auto-unlock in UI.
  const hasAnyLock = Object.keys(mergedLocks).length > 0;
  useEffect(() => {
    if (!hasAnyLock) return;
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyLock]);

  // Renew ONLY the currently focused row's lock every 8s.
  useEffect(() => {
    if (!firebaseEnabled) return;
    const id = window.setInterval(() => {
      const activeId = activeRowIdRef.current;
      if (activeId && heldRowIdsRef.current.has(activeId)) {
        void renewReviewLock(activeId, clientId).catch(() => {});
      }
    }, LOCK_HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [firebaseEnabled, clientId]);

  // Immediately flush all held/pending locks when closing the tab or leaving the panel.
  useEffect(() => {
    const timers = releaseTimersRef.current;
    const held = heldRowIdsRef.current;
    const releaseAll = () => {
      activeRowIdRef.current = null;
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
      const ids = Array.from(held);
      held.clear();
      if (firebaseEnabled) {
        for (const rowId of ids) {
          void releaseReviewLock(rowId, clientId).catch(() => {});
        }
      }
    };
    window.addEventListener('pagehide', releaseAll);
    return () => {
      window.removeEventListener('pagehide', releaseAll);
      releaseAll();
    };
  }, [firebaseEnabled, clientId]);

  const isLockedByOther = useCallback(
    (rowId: string) => isLockHeldByOther(mergedLocks[rowId], clientId, nowTs),
    [mergedLocks, clientId, nowTs],
  );

  const acquireLock = useCallback(
    async (rowId: string): Promise<AcquireOutcome> => {
      cancelReleaseTimer(rowId);
      deniedRowIdsRef.current.delete(rowId);
      setLockError(null);

      // Ensure a single tab never keeps two rows locked when jumping rapidly between boxes.
      for (const prevId of Array.from(heldRowIdsRef.current)) {
        if (prevId !== rowId) scheduleRelease(prevId);
      }
      activeRowIdRef.current = rowId;

      if (!firebaseEnabled) {
        heldRowIdsRef.current.add(rowId);
        return 'acquired';
      }

      if (isLockHeldByOther(mergedLocks[rowId], clientId, Date.now())) {
        activeRowIdRef.current = null;
        deniedRowIdsRef.current.add(rowId);
        return 'denied';
      }

      try {
        const result = await tryAcquireReviewLock(rowId, clientId);
        setNowTs(Date.now());
        if (!result.acquired) {
          if (activeRowIdRef.current === rowId) activeRowIdRef.current = null;
          heldRowIdsRef.current.delete(rowId);
          deniedRowIdsRef.current.add(rowId);
          setDeniedLocks((prev) => ({ ...prev, [rowId]: result.lock }));
          return 'denied';
        }

        // If the teacher already blurred or switched rows while the transaction was in flight,
        // schedule release after 2s instead of leaving a zombie lock behind.
        heldRowIdsRef.current.add(rowId);
        if (activeRowIdRef.current !== rowId) {
          scheduleRelease(rowId);
        }
        setDeniedLocks((prev) => {
          if (!(rowId in prev)) return prev;
          const next = { ...prev };
          delete next[rowId];
          return next;
        });
        return 'acquired';
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể tạo khóa sửa ô.';
        setLockError(`Không đồng bộ được trạng thái đang sửa: ${msg}`);
        if (activeRowIdRef.current === rowId) heldRowIdsRef.current.add(rowId);
        return 'acquired';
      }
    },
    [cancelReleaseTimer, firebaseEnabled, mergedLocks, clientId, scheduleRelease],
  );

  const releaseLock = useCallback(
    (rowId: string) => {
      if (activeRowIdRef.current === rowId) activeRowIdRef.current = null;
      const wasDenied = deniedRowIdsRef.current.delete(rowId);
      if (heldRowIdsRef.current.has(rowId) && firebaseEnabled) {
        scheduleRelease(rowId);
      } else if (firebaseEnabled && !wasDenied) {
        // Cover the case where `acquireLock` is still in flight during a very fast blur.
        scheduleRelease(rowId);
      }
      setDeniedLocks((prev) => {
        if (!(rowId in prev)) return prev;
        const next = { ...prev };
        delete next[rowId];
        return next;
      });
      return { wasDenied };
    },
    [firebaseEnabled, scheduleRelease],
  );

  const activeLockCount = Object.values(mergedLocks).filter(
    (lock) => isLockActive(lock, nowTs) && lock.holderId !== clientId,
  ).length;

  return {
    activeLockCount,
    lockError,
    isLockedByOther,
    acquireLock,
    releaseLock,
  };
}
