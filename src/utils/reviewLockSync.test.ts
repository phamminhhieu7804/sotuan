import { describe, expect, it } from 'vitest';
import type { ReviewLock } from '../types/report';
import {
  isLockActive,
  isLockHeldByOther,
  keepNewestLockPerHolder,
  shouldReleaseLock,
} from './reviewLockSync';

describe('reviewLockSync helpers', () => {
  const baseLock: ReviewLock = {
    rowId: '2026-12-21__s1',
    holderId: 'tab-a',
    acquiredAt: 1000,
    expiresAt: 21_000,
  };

  it('detects active vs expired locks', () => {
    expect(isLockActive(baseLock, 10_000)).toBe(true);
    expect(isLockActive(baseLock, 21_000)).toBe(false);
    expect(isLockActive(undefined, 10_000)).toBe(false);
  });

  it('flags lock held by another tab only while active', () => {
    expect(isLockHeldByOther(baseLock, 'tab-b', 10_000)).toBe(true);
    expect(isLockHeldByOther(baseLock, 'tab-a', 10_000)).toBe(false);
    expect(isLockHeldByOther(baseLock, 'tab-b', 25_000)).toBe(false);
  });

  it('keeps only the newest active lock per holder so one teacher cannot lock multiple rows', () => {
    const locks: Record<string, ReviewLock> = {
      r1: { rowId: 'r1', holderId: 'tab-a', acquiredAt: 1000, expiresAt: 30_000 },
      r2: { rowId: 'r2', holderId: 'tab-a', acquiredAt: 2500, expiresAt: 30_000 },
      r3: { rowId: 'r3', holderId: 'tab-a', acquiredAt: 1800, expiresAt: 30_000 },
      r4: { rowId: 'r4', holderId: 'tab-b', acquiredAt: 1500, expiresAt: 30_000 },
      r5: { rowId: 'r5', holderId: 'tab-c', acquiredAt: 5000, expiresAt: 5000 },
    };
    const filtered = keepNewestLockPerHolder(locks, 10_000);
    expect(Object.keys(filtered).sort()).toEqual(['r2', 'r4']);
  });

  it('refuses stale release when same tab re-acquired a newer lock token', () => {
    const newerLock: ReviewLock = {
      rowId: 'r1',
      holderId: 'tab-a',
      acquiredAt: 2000,
      expiresAt: 22_000,
    };
    expect(shouldReleaseLock(newerLock, 'tab-a', 1000)).toBe(false);
    expect(shouldReleaseLock(newerLock, 'tab-a', 2000)).toBe(true);
    expect(shouldReleaseLock(newerLock, 'tab-b', 2000)).toBe(false);
  });
});
