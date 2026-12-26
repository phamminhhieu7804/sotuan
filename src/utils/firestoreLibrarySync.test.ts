import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WeeklyReviewRow } from '../types/report';

const mocks = vi.hoisted(() => ({
  getDocs: vi.fn(),
  runTransaction: vi.fn(),
  doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  collection: vi.fn((_db: unknown, col: string) => ({ col })),
  query: vi.fn((...args: unknown[]) => ({ args })),
  where: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  writeBatch: vi.fn(),
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseDb: () => ({}),
}));

vi.mock('firebase/firestore', () => ({
  collection: mocks.collection,
  deleteDoc: vi.fn(),
  doc: mocks.doc,
  getDocs: mocks.getDocs,
  onSnapshot: vi.fn(),
  query: mocks.query,
  runTransaction: mocks.runTransaction,
  setDoc: vi.fn(),
  where: mocks.where,
  writeBatch: mocks.writeBatch,
}));

import { syncSeedWeekRowsIfEmpty } from './firestoreLibrarySync';

const sampleRow: WeeklyReviewRow = {
  id: '2026-12-21__s1',
  weekKey: '2026-12-21',
  studentId: 's1',
  studentName: 'Bé An',
  comment: '',
  status: 'pending',
  managerNote: '',
  updatedAt: '2026-12-21T00:00:00.000Z',
};

describe('syncSeedWeekRowsIfEmpty', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('skips seeding when the week_seed_meta marker already exists in transaction', async () => {
    mocks.getDocs.mockResolvedValue({ empty: true });
    const txSet = vi.fn();
    mocks.runTransaction.mockImplementation(async (_db, fn) =>
      fn({ get: vi.fn().mockResolvedValue({ exists: () => true }), set: txSet }),
    );

    const didSeed = await syncSeedWeekRowsIfEmpty('2026-12-21', [sampleRow]);
    expect(didSeed).toBe(false);
    expect(txSet).not.toHaveBeenCalled();
  });

  it('writes marker and rows atomically inside the transaction when empty', async () => {
    mocks.getDocs.mockResolvedValue({ empty: true });
    const txSet = vi.fn();
    mocks.runTransaction.mockImplementation(async (_db, fn) =>
      fn({ get: vi.fn().mockResolvedValue({ exists: () => false }), set: txSet }),
    );

    const didSeed = await syncSeedWeekRowsIfEmpty('2026-12-21', [sampleRow]);
    expect(didSeed).toBe(true);
    expect(txSet).toHaveBeenCalledTimes(2);
    expect(txSet.mock.calls[0][0]).toEqual({ col: 'week_seed_meta', id: '2026-12-21' });
    expect(txSet.mock.calls[1][0]).toEqual({ col: 'weekly_reviews', id: sampleRow.id });
  });
});
