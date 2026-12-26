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

export type AcquireOutcome = 'acquired' | 'denied' | 'error';
const LOCK_CHANNEL_NAME = 'so_tuan_review_locks_v1';

type LockBroadcastMsg =
  | { type: 'lock'; lock: ReviewLock }
  | { type: 'release'; rowId: string; holderId: string; acquiredAt?: number };

/**
 * Coordinates low-latency single-row soft locks with `acquiredAt` fencing tokens so
 * a delayed release from a previous exit never deletes a newer re-acquired lock.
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
  const heldLocksRef = useRef<Map<string, number>>(new Map());
  const deniedRowIdsRef = useRef<Set<string>>(new Set());
  const releaseTimersRef = useRef<Map<string, number>>(new Map());
  const didCleanOrphansRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const onLostLockRef = useRef(onLostLock);

  useEffect(() => {
    onLostLockRef.current = onLostLock;
  }, [onLostLock]);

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
          if (msg.acquiredAt !== undefined && cur.acquiredAt !== msg.acquiredAt) return prev;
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
    heldLocksRef.current.delete(activeId);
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
    (rowId: string, expectedAcquiredAt: number) => {
      cancelReleaseTimer(rowId);
      // Do not clear if this tab already re-entered with a newer fencing token.
      const currentToken = heldLocksRef.current.get(rowId);
      if (currentToken !== expectedAcquiredAt) return;
      heldLocksRef.current.delete(rowId);
      channelRef.current?.postMessage({
        type: 'release',
        rowId,
        holderId: clientId,
        acquiredAt: expectedAcquiredAt,
      });
      if (firebaseEnabled) {
        void releaseReviewLock(rowId, clientId, expectedAcquiredAt).catch(() => {});
      }
    },
    [cancelReleaseTimer, firebaseEnabled, clientId],
  );

  const scheduleRelease = useCallback(
    (rowId: string) => {
      const token = heldLocksRef.current.get(rowId);
      if (token === undefined) return;
      cancelReleaseTimer(rowId);
      const timer = window.setTimeout(() => {
        releaseTimersRef.current.delete(rowId);
        if (activeRowIdRef.current !== rowId) releaseNow(rowId, token);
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
      const token = activeId ? heldLocksRef.current.get(activeId) : undefined;
      if (activeId && token !== undefined) {
        void renewReviewLock(activeId, clientId, token).catch(() => {});
      }
    }, LOCK_HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [firebaseEnabled, clientId]);

  // Release any orphaned lock owned by this same tab once after initial rows load.
  useEffect(() => {
    if (!firebaseEnabled || didCleanOrphansRef.current || rows.length === 0) return;
    didCleanOrphansRef.current = true;
    for (const row of rows) {
      const lock = row.editingLock;
      if (!lock || lock.holderId !== clientId) continue;
      if (activeRowIdRef.current === row.id || heldLocksRef.current.has(row.id)) continue;
      channelRef.current?.postMessage({ type: 'release', rowId: row.id, holderId: clientId, acquiredAt: lock.acquiredAt });
      void releaseReviewLock(row.id, clientId, lock.acquiredAt).catch(() => {});
    }
  }, [firebaseEnabled, rows, clientId]);

  useEffect(() => {
    const timers = releaseTimersRef.current;
    const held = heldLocksRef.current;
    const releaseAll = () => {
      activeRowIdRef.current = null;
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
      const entries = Array.from(held.entries());
      held.clear();
      for (const [rowId, token] of entries) {
        channelRef.current?.postMessage({ type: 'release', rowId, holderId: clientId, acquiredAt: token });
        if (firebaseEnabled) void releaseReviewLock(rowId, clientId, token).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', releaseAll);
    window.addEventListener('pagehide', releaseAll);
    return () => {
      window.removeEventListener('beforeunload', releaseAll);
      window.removeEventListener('pagehide', releaseAll);
      releaseAll();
    };
  }, [firebaseEnabled, clientId]);

  const isLockedByOther = useCallback(
    (rowId: string) => isLockHeldByOther(mergedLocks[rowId], clientId, nowTs),
    [mergedLocks, clientId, nowTs],
  );

  const getActiveLockPayload = useCallback(
    (rowId: string): ReviewLock | undefined => {
      if (activeRowIdRef.current !== rowId) return undefined;
      const token = heldLocksRef.current.get(rowId);
      if (token === undefined) return undefined;
      const now = Date.now();
      return { rowId, holderId: clientId, acquiredAt: token, expiresAt: now + LOCK_TTL_MS };
    },
    [clientId],
  );

  const acquireLock = useCallback(
    async (rowId: string): Promise<AcquireOutcome> => {
      cancelReleaseTimer(rowId);
      deniedRowIdsRef.current.delete(rowId);
      setLockError(null);

      // Avoid duplicate write when `onFocus` immediately follows `onPointerDown`.
      if (activeRowIdRef.current === rowId && heldLocksRef.current.has(rowId)) {
        return 'acquired';
      }

      if (isLockHeldByOther(mergedLocks[rowId], clientId, Date.now())) {
        activeRowIdRef.current = null;
        deniedRowIdsRef.current.add(rowId);
        return 'denied';
      }

      for (const prevId of Array.from(heldLocksRef.current.keys())) {
        if (prevId !== rowId) scheduleRelease(prevId);
      }

      const token = Date.now();
      const optimistic: ReviewLock = { rowId, holderId: clientId, acquiredAt: token, expiresAt: token + LOCK_TTL_MS };
      activeRowIdRef.current = rowId;
      heldLocksRef.current.set(rowId, token);
      channelRef.current?.postMessage({ type: 'lock', lock: optimistic });

      if (!firebaseEnabled) return 'acquired';

      const dropAttempt = () => {
        if (activeRowIdRef.current === rowId) activeRowIdRef.current = null;
        heldLocksRef.current.delete(rowId);
        deniedRowIdsRef.current.add(rowId);
        channelRef.current?.postMessage({ type: 'release', rowId, holderId: clientId, acquiredAt: token });
      };
      try {
        const result = await claimReviewLockFast(rowId, clientId, token);
        if (result.status === 'denied') {
          dropAttempt();
          setLocalLocks((prev) => ({ ...prev, [rowId]: result.heldBy }));
          return 'denied';
        }
        if (activeRowIdRef.current !== rowId) scheduleRelease(rowId);
        return 'acquired';
      } catch (err) {
        dropAttempt();
        setLockError(`Không đồng bộ được trạng thái đang sửa: ${err instanceof Error ? err.message : 'Lỗi khóa ô.'}`);
        return 'error';
      }
    },
    [cancelReleaseTimer, firebaseEnabled, mergedLocks, clientId, scheduleRelease],
  );

  const releaseLock = useCallback(
    (rowId: string) => {
      if (activeRowIdRef.current === rowId) activeRowIdRef.current = null;
      const wasDenied = deniedRowIdsRef.current.delete(rowId);
      if (!wasDenied && heldLocksRef.current.has(rowId)) scheduleRelease(rowId);
      return { wasDenied };
    },
    [scheduleRelease],
  );

  const activeLockCount = Object.values(mergedLocks).filter(
    (lock) => isLockActive(lock, nowTs) && lock.holderId !== clientId,
  ).length;

  return {
    activeLockCount, lockError, isLockedByOther,
    getActiveLockPayload, acquireLock, releaseLock,
  };
}
