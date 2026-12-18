import { describe, expect, it } from 'vitest';
import { readFirebaseConfigFromEnv } from './firebase';

describe('readFirebaseConfigFromEnv', () => {
  it('returns null when required env keys are missing', () => {
    expect(readFirebaseConfigFromEnv({})).toBeNull();
    expect(readFirebaseConfigFromEnv({ VITE_FIREBASE_API_KEY: 'abc' })).toBeNull();
  });

  it('builds complete Firebase config from Vite env vars', () => {
    const config = readFirebaseConfigFromEnv({
      VITE_FIREBASE_API_KEY: 'test-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'proj.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'proj',
      VITE_FIREBASE_STORAGE_BUCKET: 'proj.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '12345',
      VITE_FIREBASE_APP_ID: '1:12345:web:abcdef',
      VITE_FIREBASE_MEASUREMENT_ID: 'G-TEST',
    });

    expect(config).toEqual({
      apiKey: 'test-key',
      authDomain: 'proj.firebaseapp.com',
      projectId: 'proj',
      storageBucket: 'proj.firebasestorage.app',
      messagingSenderId: '12345',
      appId: '1:12345:web:abcdef',
      measurementId: 'G-TEST',
    });
  });
});
