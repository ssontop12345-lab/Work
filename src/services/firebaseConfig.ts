import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import appletConfig from '../../firebase-applet-config.json';

const getEnv = (key: string): string => {
  if (typeof import.meta !== 'undefined' && import.meta?.env?.[key]) {
    return import.meta.env[key];
  }
  return '';
};

const projectId = getEnv('VITE_FIREBASE_PROJECT_ID') || appletConfig.projectId || '';
// authDomain is strictly [project-name].firebaseapp.com
const authDomain = getEnv('VITE_FIREBASE_AUTH_DOMAIN') || (projectId ? `${projectId}.firebaseapp.com` : appletConfig.authDomain || '');

const firebaseConfig = {
  apiKey: getEnv('VITE_FIREBASE_API_KEY') || appletConfig.apiKey || '',
  authDomain: authDomain,
  projectId: projectId,
  storageBucket: getEnv('VITE_FIREBASE_STORAGE_BUCKET') || appletConfig.storageBucket || (projectId ? `${projectId}.firebasestorage.app` : ''),
  messagingSenderId: getEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') || appletConfig.messagingSenderId || '',
  appId: getEnv('VITE_FIREBASE_APP_ID') || appletConfig.appId || ''
};

const databaseId = appletConfig.firestoreDatabaseId || getEnv('VITE_FIREBASE_DATABASE_ID') || '';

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
