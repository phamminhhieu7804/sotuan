import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReviewLock } from '../types/report';
import { getOrCreateClientId, syncLiveCommentFast } from '../utils/reviewLockSync';

const DRAFT_CHANNEL_NAME = 'so_tuan_live_drafts_v1';
const LIVE_SYNC_INTERVAL_MS = 150;

type DraftBroadcastMsg =
  | { type: 'draft'; rowId: string; senderId: string; text: string }
  | { type: 'clear'; rowId: string; senderId: string };

/**
 * Streams typed comment characters to:
 * - Other tabs in the same browser immediately via `BroadcastChannel` (<5ms).
 * - Other devices via leading+trailing throttled Firestore writes (150ms).
 */
export function useLiveCommentSync(firebaseEnabled: boolean) {
  const [clientId] = useState<string>(() => getOrCreateClientId());
  const [remoteDrafts, setRemoteDrafts] = useState<Record<string, string>>({});
  const channelRef = useRef<BroadcastChannel | null>(null);
  const timersRef = useRef<Map<string, number>>(new Map());
  const lastSentAtRef = useRef<Map<string, number>>(new Map());
  const pendingTextRef = useRef<Map<string, string>>(new Map());
  const latestLockRef = useRef<Map<string, ReviewLock | undefined>>(new Map());

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(DRAFT_CHANNEL_NAME);
    channelRef.current = ch;
    ch.onmessage = (event: MessageEvent<DraftBroadcastMsg>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object' || msg.senderId === clientId) return;
      if (msg.type === 'draft') {
        setRemoteDrafts((prev) => (prev[msg.rowId] === msg.text ? prev : { ...prev, [msg.rowId]: msg.text }));
        return;
      }
      if (msg.type === 'clear') {
        setRemoteDrafts((prev) => {
          if (!(msg.rowId in prev)) return prev;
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

  const cancelPending = useCallback((rowId: string) => {
    const timer = timersRef.current.get(rowId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(rowId);
    }
    pendingTextRef.current.delete(rowId);
    latestLockRef.current.delete(rowId);
  }, []);

  // Flush any queued draft on unmount so the last typed characters keep their lock attached.
  useEffect(() => {
    const timers = timersRef.current;
    const pending = pendingTextRef.current;
    const locks = latestLockRef.current;
    return () => {
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
      if (firebaseEnabled) {
        for (const [rowId, text] of pending.entries()) {
          void syncLiveCommentFast(rowId, text, locks.get(rowId)).catch(() => {});
        }
      }
      pending.clear();
      locks.clear();
    };
  }, [firebaseEnabled]);

  const pushLiveDraft = useCallback(
    (rowId: string, text: string, activeLock?: ReviewLock) => {
      latestLockRef.current.set(rowId, activeLock);
      channelRef.current?.postMessage({ type: 'draft', rowId, senderId: clientId, text });
      if (!firebaseEnabled) return;

      const now = Date.now();
      const elapsed = now - (lastSentAtRef.current.get(rowId) ?? 0);
      if (elapsed >= LIVE_SYNC_INTERVAL_MS && !timersRef.current.has(rowId)) {
        lastSentAtRef.current.set(rowId, now);
        void syncLiveCommentFast(rowId, text, activeLock).catch(() => {});
        return;
      }

      pendingTextRef.current.set(rowId, text);
      if (timersRef.current.has(rowId)) return;

      const waitMs = Math.max(20, LIVE_SYNC_INTERVAL_MS - elapsed);
      const timer = window.setTimeout(() => {
        timersRef.current.delete(rowId);
        const queued = pendingTextRef.current.get(rowId);
        const freshLock = latestLockRef.current.get(rowId);
        pendingTextRef.current.delete(rowId);
        if (queued !== undefined) {
          lastSentAtRef.current.set(rowId, Date.now());
          void syncLiveCommentFast(rowId, queued, freshLock).catch(() => {});
        }
      }, waitMs);
      timersRef.current.set(rowId, timer);
    },
    [clientId, firebaseEnabled],
  );

  const clearBroadcast = useCallback(
    (rowId: string) => {
      cancelPending(rowId);
      channelRef.current?.postMessage({ type: 'clear', rowId, senderId: clientId });
    },
    [cancelPending, clientId],
  );

  return { remoteDrafts, pushLiveDraft, clearBroadcast, cancelPending };
}
