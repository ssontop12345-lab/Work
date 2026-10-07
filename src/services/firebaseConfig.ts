import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import appletConfig from '../../firebase-applet-config.json';

// Determine active Firebase configuration:
// In the AI Studio preview environment (*.run.app or localhost),
// we MUST use appletConfig (atomic-legend-bsmzh) whose Authorized Domains list contains
// ais-dev-*.run.app and ais-pre-*.run.app, preventing auth/unauthorized-domain errors.
const isBrowser = typeof window !== 'undefined';
const isRunApp = isBrowser && (
  window.location.hostname.includes('run.app') || 
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1'
);

const envProjectId = (typeof import.meta !== 'undefined' && import.meta?.env?.VITE_FIREBASE_PROJECT_ID) || '';
// Prioritize appletConfig (atomic-legend-bsmzh) on AI Studio domains or when env is default/empty
const shouldUseApplet = isRunApp || !envProjectId || envProjectId === 'atomic-legend-bsmzh' || !isBrowser;

const firebaseConfig = {
  apiKey: (shouldUseApplet ? appletConfig.apiKey : (typeof import.meta !== 'undefined' && import.meta?.env?.VITE_FIREBASE_API_KEY)) || appletConfig.apiKey || '',
  authDomain: (shouldUseApplet ? appletConfig.authDomain : (typeof import.meta !== 'undefined' && import.meta?.env?.VITE_FIREBASE_AUTH_DOMAIN)) || appletConfig.authDomain || '',
  projectId: (shouldUseApplet ? appletConfig.projectId : envProjectId) || appletConfig.projectId || '',
  storageBucket: (shouldUseApplet ? appletConfig.storageBucket : (typeof import.meta !== 'undefined' && import.meta?.env?.VITE_FIREBASE_STORAGE_BUCKET)) || appletConfig.storageBucket || '',
  messagingSenderId: (shouldUseApplet ? appletConfig.messagingSenderId : (typeof import.meta !== 'undefined' && import.meta?.env?.VITE_FIREBASE_MESSAGING_SENDER_ID)) || appletConfig.messagingSenderId || '',
  appId: (shouldUseApplet ? appletConfig.appId : (typeof import.meta !== 'undefined' && import.meta?.env?.VITE_FIREBASE_APP_ID)) || appletConfig.appId || ''
};

const databaseId = appletConfig.firestoreDatabaseId || (typeof import.meta !== 'undefined' && import.meta?.env?.VITE_FIREBASE_DATABASE_ID) || '';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.apiKey !== 'YOUR_FIREBASE_API_KEY'
);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
    auth = getAuth(app);
    storage = getStorage(app);
  } catch (err) {
    console.warn('Firebase initialization error, fallback active:', err);
  }
}

export { app, db, auth, storage, firebaseConfig, databaseId as firestoreDatabaseId };
