import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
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
const CONNECT_TIMEOUT_MS = 15000;

export function bootFirebaseServices(): boolean {
  const db = getFirebaseDb();
  void initFirebaseAnalytics();
  return db !== null;
}

/**
 * Subscribes to saved reports in Firestore without requiring authentication.
 * Performs a direct server handshake so other devices confirm connection promptly.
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

  let settled = false;
  onStatus('connecting');

  const timeoutId = window.setTimeout(() => {
    if (!settled) {
      onStatus('error', 'Hết thời gian chờ kết nối máy chủ');
    }
  }, CONNECT_TIMEOUT_MS);

  const markConnected = () => {
    if (!settled) {
      settled = true;
      window.clearTimeout(timeoutId);
    }
    onStatus('connected');
  };

  void getDocFromServer(doc(db, APP_STATE_COLLECTION, SHARED_INFO_DOC))
    .then(() => markConnected())
    .catch(() => {
      // Snapshot listener below handles definitive status/errors
    });

  const q = query(collection(db, SAVED_COLLECTION), orderBy('savedAt', 'desc'));
  const unsub = onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as SavedStudentReport);
      onData(items);
      if (!snapshot.metadata.fromCache) {
        markConnected();
      }
    },
    (err) => {
      settled = true;
      window.clearTimeout(timeoutId);
      onStatus('error', err.message);
    },
  );

  return () => {
    window.clearTimeout(timeoutId);
    unsub();
  };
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
  await setDoc(doc(db, APP_STATE_COLLECTION, SHARED_INFO_DOC), data, { merge: true });
}
