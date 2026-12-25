import { describe, expect, it } from 'vitest';
import type { ReviewLock } from '../types/report';
import { isLockActive, isLockHeldByOther } from './reviewLockSync';

describe('reviewLockSync helpers', () => {
  const baseLock: ReviewLock = {
    rowId: '2026-12-21__s1',
    holderId: 'tab-a',
    acquiredAt: 1000,
    expiresAt: 46_000,
  };

  it('detects active vs expired locks', () => {
    expect(isLockActive(baseLock, 10_000)).toBe(true);
    expect(isLockActive(baseLock, 46_000)).toBe(false);
    expect(isLockActive(undefined, 10_000)).toBe(false);
  });

  it('flags lock held by another tab only while active', () => {
    expect(isLockHeldByOther(baseLock, 'tab-b', 10_000)).toBe(true);
    expect(isLockHeldByOther(baseLock, 'tab-a', 10_000)).toBe(false);
    expect(isLockHeldByOther(baseLock, 'tab-b', 50_000)).toBe(false);
  });
});
