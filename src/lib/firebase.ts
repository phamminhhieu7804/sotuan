import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseConfigValues {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export function readFirebaseConfigFromEnv(
  env: Record<string, string | undefined> = import.meta.env,
): FirebaseConfigValues | null {
  const apiKey = env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.firebasestorage.app`,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
    appId,
    ...(env.VITE_FIREBASE_MEASUREMENT_ID?.trim()
      ? { measurementId: env.VITE_FIREBASE_MEASUREMENT_ID.trim() }
      : {}),
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let analyticsInitPromise: Promise<Analytics | null> | null = null;

/**
 * Returns the singleton Firebase App instance when env configuration is present.
 * Works without requiring any user authentication.
 */
export function getFirebaseApp(): FirebaseApp | null {
  if (cachedApp) return cachedApp;
  const existing = getApps()[0];
  if (existing) {
    cachedApp = existing;
    return cachedApp;
  }

  const config = readFirebaseConfigFromEnv();
  if (!config) return null;

  cachedApp = initializeApp(config);
  return cachedApp;
}

/**
 * Returns the Firestore database instance configured with auto long-polling
 * and persistent offline cache so mobile/other networks connect reliably.
 */
export function getFirebaseDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const app = getFirebaseApp();
  if (!app) return null;

  try {
    cachedDb = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    cachedDb = getFirestore(app);
  }
  return cachedDb;
}

/**
 * Initializes Firebase Analytics only in supported browser environments.
 */
export function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (analyticsInitPromise) return analyticsInitPromise;
  const app = getFirebaseApp();
  if (!app || typeof window === 'undefined') {
    return Promise.resolve(null);
  }

  analyticsInitPromise = isSupported()
    .then((supported) => (supported ? getAnalytics(app) : null))
    .catch(() => null);
  return analyticsInitPromise;
}
