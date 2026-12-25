import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReviewLock, WeeklyReviewRow } from '../types/report';
import {
  claimReviewLockFast,
  getOrCreateClientId,
  isLockActive,
  isLockHeldByOther,
  keepNewestLockPerHolder,
  LOCK_HEARTBEAT_MS,
  LOCK_RELEASE_DELAY_MS,
  LOCK_TTL_MS,
  releaseReviewLock,
  renewReviewLock,
} from '../utils/reviewLockSync';

export type AcquireOutcome = 'acquired' | 'denied';
const LOCK_CHANNEL_NAME = 'so_tuan_review_locks_v1';

type LockBroadcastMsg =
  | { type: 'lock'; lock: ReviewLock }
  | { type: 'release'; rowId: string; holderId: string };

/**
 * Coordinates low-latency single-row soft locks via:
 * - Single-RTT Firestore `setDoc` merge write (`weekly_reviews/{rowId}.editingLock`).
 * - Instant `BroadcastChannel` sync between tabs in the same browser (<5ms).
 * - Automatic conflict yield via `onLostLock` if another device wins a simultaneous tap.
 * - Automatic 2-second release after leaving a box (immediate on `pagehide`).
 */
export function useReviewLocks(
  firebaseEnabled: boolean,
  rows: WeeklyReviewRow[],
  onLostLock?: (rowId: string) => void,
) {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [localLocks, setLocalLocks] = useState<Record<string, ReviewLock>>({});
  const [lockError, setLockError] = useState<string | null>(null);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const activeRowIdRef = useRef<string | null>(null);
  const heldRowIdsRef = useRef<Set<string>>(new Set());
  const deniedRowIdsRef = useRef<Set<string>>(new Set());
  const releaseTimersRef = useRef<Map<string, number>>(new Map());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const onLostLockRef = useRef(onLostLock);

  useEffect(() => {
    onLostLockRef.current = onLostLock;
  }, [onLostLock]);

  // Instant same-browser tab sync alongside Firestore cross-device sync.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(LOCK_CHANNEL_NAME);
    channelRef.current = ch;
    ch.onmessage = (event: MessageEvent<LockBroadcastMsg>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'lock' && msg.lock.holderId !== clientId) {
        setLocalLocks((prev) => ({ ...prev, [msg.lock.rowId]: msg.lock }));
        setNowTs(Date.now());
        return;
      }
      if (msg.type === 'release' && msg.holderId !== clientId) {
        setLocalLocks((prev) => {
          const cur = prev[msg.rowId];
          if (!cur || cur.holderId !== msg.holderId) return prev;
          const next = { ...prev };
          delete next[msg.rowId];
          return next;
        });
      }
    };
    return () => {
      channelRef.current = null;
      ch.close();
    };
  }, [clientId]);

  const mergedLocks = useMemo(() => {
    const raw: Record<string, ReviewLock> = {};
    for (const row of rows) {
      if (row.editingLock) raw[row.id] = row.editingLock;
    }
    for (const [rowId, lock] of Object.entries(localLocks)) {
      const cur = raw[rowId];
      if (!cur || lock.acquiredAt >= cur.acquiredAt) {
        raw[rowId] = lock;
      }
    }
    return keepNewestLockPerHolder(raw, nowTs);
  }, [rows, localLocks, nowTs]);

  // Real-time collision yield: if another device wins a simultaneous tap, kick this tab cleanly.
  useEffect(() => {
    const activeId = activeRowIdRef.current;
    if (!activeId) return;
    if (!isLockHeldByOther(mergedLocks[activeId], clientId, nowTs)) return;

    activeRowIdRef.current = null;
    heldRowIdsRef.current.delete(activeId);
    deniedRowIdsRef.current.add(activeId);
    onLostLockRef.current?.(activeId);
  }, [mergedLocks, clientId, nowTs]);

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
      if (wasHeld) {
        channelRef.current?.postMessage({ type: 'release', rowId, holderId: clientId });
        if (firebaseEnabled) void releaseReviewLock(rowId, clientId).catch(() => {});
      }
    },
    [cancelReleaseTimer, firebaseEnabled, clientId],
  );

  const scheduleRelease = useCallback(
    (rowId: string) => {
      cancelReleaseTimer(rowId);
      const timer = window.setTimeout(() => {
        releaseTimersRef.current.delete(rowId);
        if (activeRowIdRef.current !== rowId) releaseNow(rowId);
      }, LOCK_RELEASE_DELAY_MS);
      releaseTimersRef.current.set(rowId, timer);
    },
    [cancelReleaseTimer, releaseNow],
  );

  const hasAnyLock = Object.keys(mergedLocks).length > 0;
  useEffect(() => {
    if (!hasAnyLock) return;
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyLock]);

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

  useEffect(() => {
    const timers = releaseTimersRef.current;
    const held = heldRowIdsRef.current;
    const releaseAll = () => {
      activeRowIdRef.current = null;
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
      const ids = Array.from(held);
      held.clear();
      for (const rowId of ids) {
        channelRef.current?.postMessage({ type: 'release', rowId, holderId: clientId });
        if (firebaseEnabled) void releaseReviewLock(rowId, clientId).catch(() => {});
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

      // Avoid sending a duplicate write when `onFocus` immediately follows `onPointerDown`.
      if (activeRowIdRef.current === rowId && heldRowIdsRef.current.has(rowId)) {
        return 'acquired';
      }

      if (isLockHeldByOther(mergedLocks[rowId], clientId, Date.now())) {
        activeRowIdRef.current = null;
        deniedRowIdsRef.current.add(rowId);
        return 'denied';
      }

      for (const prevId of Array.from(heldRowIdsRef.current)) {
        if (prevId !== rowId) scheduleRelease(prevId);
      }

      const now = Date.now();
      const optimistic: ReviewLock = { rowId, holderId: clientId, acquiredAt: now, expiresAt: now + LOCK_TTL_MS };
      activeRowIdRef.current = rowId;
      heldRowIdsRef.current.add(rowId);
      channelRef.current?.postMessage({ type: 'lock', lock: optimistic });

      if (!firebaseEnabled) return 'acquired';

      try {
        await claimReviewLockFast(rowId, clientId);
        if (activeRowIdRef.current !== rowId) scheduleRelease(rowId);
        return 'acquired';
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không thể tạo khóa sửa ô.';
        setLockError(`Không đồng bộ được trạng thái đang sửa: ${msg}`);
        return 'acquired';
      }
    },
    [cancelReleaseTimer, firebaseEnabled, mergedLocks, clientId, scheduleRelease],
  );

  const releaseLock = useCallback(
    (rowId: string) => {
      if (activeRowIdRef.current === rowId) activeRowIdRef.current = null;
      const wasDenied = deniedRowIdsRef.current.delete(rowId);
      if (!wasDenied && heldRowIdsRef.current.has(rowId)) scheduleRelease(rowId);
      return { wasDenied };
    },
    [scheduleRelease],
  );

  const activeLockCount = Object.values(mergedLocks).filter(
    (lock) => isLockActive(lock, nowTs) && lock.holderId !== clientId,
  ).length;

  return { activeLockCount, lockError, isLockedByOther, acquireLock, releaseLock };
}
