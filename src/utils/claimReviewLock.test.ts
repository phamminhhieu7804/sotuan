import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReviewLock } from '../types/report';

const mocks = vi.hoisted(() => ({
  runTransaction: vi.fn(),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseDb: () => ({}),
}));

vi.mock('firebase/firestore', () => ({
  deleteField: vi.fn(),
  doc: mocks.doc,
  runTransaction: mocks.runTransaction,
  setDoc: vi.fn(),
}));

import { claimReviewLockFast } from './reviewLockSync';

describe('claimReviewLockFast', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('denies acquisition when another tab holds an active lock', async () => {
    const now = Date.now();
    const otherLock: ReviewLock = {
      rowId: 'r1',
      holderId: 'tab-other',
      acquiredAt: now - 1000,
      expiresAt: now + 15_000,
    };
    const txSet = vi.fn();
    mocks.runTransaction.mockImplementation(async (_db, fn) =>
      fn({
        get: vi.fn().mockResolvedValue({ exists: () => true, data: () => ({ editingLock: otherLock }) }),
        set: txSet,
      }),
    );

    const res = await claimReviewLockFast('r1', 'tab-me', now);
    expect(res).toEqual({ status: 'denied', heldBy: otherLock });
    expect(txSet).not.toHaveBeenCalled();
  });

  it('acquires lock atomically when row has no active competing lock', async () => {
    const now = Date.now();
    const txSet = vi.fn();
    mocks.runTransaction.mockImplementation(async (_db, fn) =>
      fn({
        get: vi.fn().mockResolvedValue({ exists: () => false }),
        set: txSet,
      }),
    );

    const res = await claimReviewLockFast('r1', 'tab-me', now);
    expect(res.status).toBe('acquired');
    expect(txSet).toHaveBeenCalledTimes(1);
  });
});
