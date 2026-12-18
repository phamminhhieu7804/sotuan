import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseDb, initFirebaseAnalytics } from '../lib/firebase';
import type { SavedStudentReport, SharedTemplateData } from '../types/report';

export type FirebaseSyncState = 'disabled' | 'connecting' | 'connected' | 'error';

const SAVED_COLLECTION = 'saved_reports';
const APP_STATE_COLLECTION = 'app_state';
const SHARED_INFO_DOC = 'shared_info';

export function bootFirebaseServices(): boolean {
  const db = getFirebaseDb();
  void initFirebaseAnalytics();
  return db !== null;
}

/**
 * Subscribes to saved reports in Firestore without requiring authentication.
 */
export function subscribeSavedReports(
  onData: (items: SavedStudentReport[]) => void,
  onStatus: (state: FirebaseSyncState, message?: string) => void,
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) {
    onStatus('disabled');
    return null;
  }

  onStatus('connecting');
  const q = query(collection(db, SAVED_COLLECTION), orderBy('savedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as SavedStudentReport);
      onData(items);
      onStatus('connected');
    },
    (err) => {
      onStatus('error', err.message);
    },
  );
}

/**
 * Subscribes to shared class/teacher settings in Firestore.
 */
export function subscribeSharedInfo(
  onData: (data: SharedTemplateData) => void,
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;

  return onSnapshot(
    doc(db, APP_STATE_COLLECTION, SHARED_INFO_DOC),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as SharedTemplateData);
      }
    },
    () => {
      // Handled by primary saved_reports status listener
    },
  );
}

export async function syncUpsertSavedReport(item: SavedStudentReport): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, SAVED_COLLECTION, item.id), item);
}

export async function syncToggleSavedReportDone(id: string, done: boolean): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, SAVED_COLLECTION, id), { done }, { merge: true });
}

export async function syncDeleteSavedReport(id: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await deleteDoc(doc(db, SAVED_COLLECTION, id));
}

export async function syncClearAllSavedReports(ids: string[]): Promise<void> {
  const db = getFirebaseDb();
  if (!db || ids.length === 0) return;

  for (let i = 0; i < ids.length; i += 400) {
    const batch = writeBatch(db);
    for (const id of ids.slice(i, i + 400)) {
      batch.delete(doc(db, SAVED_COLLECTION, id));
    }
    await batch.commit();
  }
}

export async function syncSaveSharedInfo(data: SharedTemplateData): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, APP_STATE_COLLECTION, SHARED_INFO_DOC), data);
}
