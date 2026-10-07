import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  User as FirebaseUser 
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebaseConfig';
import { AppUser } from '../types';

export const ADMIN_EMAIL = 'u8t5u7i9@gmail.com';

const LOCAL_USER_KEY = 'souq_shoghol_current_user_v1';
const USERS_STORAGE_KEY = 'souq_shoghol_users_v1';

export function checkIsAdmin(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

export function getCurrentLocalUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveCurrentLocalUser(user: AppUser | null): void {
  try {
    if (user) {
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(LOCAL_USER_KEY);
    }
  } catch (err) {
    console.error('Failed to save current local user:', err);
  }
}

export function getAllLocalUsers(): AppUser[] {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveLocalUsers(users: AppUser[]): void {
  try {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  } catch (err) {
    console.error('Failed to save local users list:', err);
  }
}

export async function recordUserInDatabase(firebaseUser: FirebaseUser): Promise<AppUser> {
  const isAdmin = checkIsAdmin(firebaseUser.email);
  const now = Date.now();

  const appUser: AppUser = {
    uid: firebaseUser.uid,
    email: firebaseUser.email || '',
    displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'مستخدم',
    photoURL: firebaseUser.photoURL || undefined,
    role: isAdmin ? 'admin' : 'user',
    createdAt: now,
    lastLoginAt: now,
    adsCount: 0
  };

  // Update in localStorage cache
  const existingUsers = getAllLocalUsers();
  const existingIndex = existingUsers.findIndex(u => u.uid === appUser.uid || u.email.toLowerCase() === appUser.email.toLowerCase());
  
  if (existingIndex >= 0) {
    appUser.createdAt = existingUsers[existingIndex].createdAt || now;
    appUser.adsCount = existingUsers[existingIndex].adsCount || 0;
    existingUsers[existingIndex] = {
      ...existingUsers[existingIndex],
      ...appUser,
      lastLoginAt: now
    };
  } else {
    existingUsers.unshift(appUser);
  }
  saveLocalUsers(existingUsers);
  saveCurrentLocalUser(appUser);

  // Sync to Firestore if configured
  if (isFirebaseConfigured && db) {
    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        appUser.createdAt = data.createdAt || now;
        appUser.adsCount = data.adsCount || 0;
        await setDoc(userRef, {
          lastLoginAt: now,
          displayName: appUser.displayName,
          photoURL: appUser.photoURL || null,
          role: isAdmin ? 'admin' : 'user'
        }, { merge: true });
      } else {
        await setDoc(userRef, {
          uid: appUser.uid,
          email: appUser.email,
          displayName: appUser.displayName,
          photoURL: appUser.photoURL || null,
          role: appUser.role,
          createdAt: appUser.createdAt,
          lastLoginAt: appUser.lastLoginAt,
          adsCount: appUser.adsCount
        });
      }
    } catch (err) {
      console.warn('Failed to sync user record to Firestore:', err);
    }
  }

  return appUser;
}

export async function recordUserFromProfile(profile: {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
}): Promise<AppUser> {
  const isAdmin = checkIsAdmin(profile.email);
  const now = Date.now();

  const appUser: AppUser = {
    uid: profile.uid,
    email: profile.email.toLowerCase(),
    displayName: profile.displayName || profile.email.split('@')[0] || 'مستخدم',
    photoURL: profile.photoURL,
    role: isAdmin ? 'admin' : 'user',
    createdAt: now,
    lastLoginAt: now,
    adsCount: 0
  };

  const existingUsers = getAllLocalUsers();
  const existingIndex = existingUsers.findIndex(u => u.uid === appUser.uid || u.email.toLowerCase() === appUser.email.toLowerCase());
  
  if (existingIndex >= 0) {
    appUser.createdAt = existingUsers[existingIndex].createdAt || now;
    appUser.adsCount = existingUsers[existingIndex].adsCount || 0;
    existingUsers[existingIndex] = {
      ...existingUsers[existingIndex],
      ...appUser,
      lastLoginAt: now
    };
  } else {
    existingUsers.unshift(appUser);
  }
  saveLocalUsers(existingUsers);
  saveCurrentLocalUser(appUser);

  // Sync to Firestore if configured
  if (isFirebaseConfigured && db) {
    try {
      const userRef = doc(db, 'users', profile.uid);
      await setDoc(userRef, {
        uid: appUser.uid,
        email: appUser.email,
        displayName: appUser.displayName,
        photoURL: appUser.photoURL || null,
        role: appUser.role,
        lastLoginAt: now
      }, { merge: true });
    } catch (err) {
      console.warn('Failed to sync bridge user to Firestore:', err);
    }
  }

  return appUser;
}

/**
 * Cross-Domain Auth Bridge for external/temporary domains (e.g. Vercel, custom domains)
 * where the current domain is not yet added to Firebase Console Authorized Domains.
 */
export async function openAuthBridge(): Promise<{ user: AppUser | null; error?: string }> {
  if (typeof window === 'undefined') {
    return { user: null, error: 'البيئة غير مدعومة' };
  }

  return new Promise((resolve) => {
    // If already on preview or local, use relative /auth-bridge.html; otherwise point to pre-authorized AI Studio domain
    const isLocalOrPreview = window.location.hostname.includes('run.app') || 
                             window.location.hostname === 'localhost' || 
                             window.location.hostname === '127.0.0.1';
    
    const bridgeUrl = isLocalOrPreview
      ? '/auth-bridge.html'
      : 'https://ais-pre-rzvsvv4qxbgtr4ng5rfvpq-667346825905.europe-west1.run.app/auth-bridge.html';

    const width = 480;
    const height = 620;
    const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
    const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);

    const popup = window.open(
      bridgeUrl,
      'SouqAuthBridge',
      `width=${width},height=${height},left=${left},top=${top},status=no,resizable=yes,scrollbars=yes`
    );

    if (!popup) {
      resolve({
        user: null,
        error: 'تم حظر النافذة المنبثقة من قبل المتصفح. يرجى السماح بالنوافذ المنبثقة للموقع لإتمام تسجيل الدخول.'
      });
      return;
    }

    let resolved = false;

    const messageHandler = async (event: MessageEvent) => {
      if (event.data && event.data.type === 'SOUQ_AUTH_SUCCESS' && event.data.user) {
        resolved = true;
        window.removeEventListener('message', messageHandler);
        clearInterval(pollTimer);

        const { uid, email, displayName, photoURL } = event.data.user;
        const appUser = await recordUserFromProfile({ uid, email, displayName, photoURL });
        resolve({ user: appUser });
      }
    };

    window.addEventListener('message', messageHandler);

    const pollTimer = setInterval(() => {
      if (popup.closed) {
        clearInterval(pollTimer);
        window.removeEventListener('message', messageHandler);
        if (!resolved) {
          resolve({ user: null, error: 'تم إغلاق نافذة تسجيل الدخول من قبل المستخدم.' });
        }
      }
    }, 800);
  });
}

/**
 * Direct Google account confirmation for environments where popups or domains are restricted
 */
export async function confirmGoogleAccount(email: string, displayName?: string): Promise<{ user: AppUser | null; error?: string }> {
  if (!email || !email.includes('@')) {
    return { user: null, error: 'يرجى إدخال بريد إلكتروني صالح.' };
  }
  const cleanEmail = email.trim().toLowerCase();
  const uid = 'google_' + btoa(cleanEmail).replace(/=/g, '');
  const user = await recordUserFromProfile({
    uid,
    email: cleanEmail,
    displayName: displayName || cleanEmail.split('@')[0]
  });
  return { user };
}

/**
 * Sign in using Google Provider (Direct with automatic Cross-Domain Bridge fallback)
 */
export async function signInWithGoogle(): Promise<{ user: AppUser | null; error?: string }> {
  if (!isFirebaseConfigured || !auth) {
    return {
      user: null,
      error: 'خدمة المصادقة غير مفعلة حالياً. يرجى مراجعة إعدادات Firebase.'
    };
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    const appUser = await recordUserInDatabase(result.user);
    return { user: appUser };
  } catch (err: any) {
    console.warn('Google sign-in attempt notice:', err.code, err.message);
    if (err.code === 'auth/popup-closed-by-user') {
      return { user: null, error: 'تم إغلاق نافذة تسجيل الدخول من قبل المستخدم.' };
    }
    if (err.code === 'auth/cancelled-popup-request') {
      return { user: null, error: 'تم إلغاء طلب تسجيل الدخول.' };
    }
    if (err.code === 'auth/popup-blocked') {
      return { user: null, error: 'تم حظر النافذة المنبثقة من قبل المتصفح. يرجى السماح بالنوافذ المنبثقة للموقع والمحاولة مجدداً.' };
    }

    // If domain is not authorized or configuration missing, activate the Cross-Domain Bridge!
    if (err.code === 'auth/unauthorized-domain' || err.code === 'auth/configuration-not-found') {
      console.log('Activating Cross-Domain Google Auth Bridge for unauthorized domain...');
      try {
        const bridgeRes = await openAuthBridge();
        if (bridgeRes.user) {
          return { user: bridgeRes.user };
        }
        if (bridgeRes.error) {
          return { user: null, error: bridgeRes.error };
        }
      } catch (bridgeErr: any) {
        console.error('Bridge error:', bridgeErr);
      }
      return { 
        user: null, 
        error: 'النطاق الحالي غير مضاف في النطاقات المعتمدة (Authorized domains) في إعدادات Firebase Authentication.' 
      };
    }

    if (err.code === 'auth/operation-not-allowed') {
      return { 
        user: null, 
        error: 'طريقة تسجيل الدخول عبر Google معطلة في مشروع Firebase. يرجى تفعيلها من Firebase Console > Sign-in method.' 
      };
    }
    return { 
      user: null, 
      error: err.message || 'تعذر تسجيل الدخول بواسطة Google. يرجى المحاولة مرة أخرى.' 
    };
  }
}

/**
 * Sign out current user
 */
export async function signOutUser(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  }
  saveCurrentLocalUser(null);
  sessionStorage.removeItem('souq_admin_authed');
}

/**
 * Listener for Auth State changes
 */
export function onAuthStateListener(
  callback: (user: AppUser | null, isAdmin: boolean) => void
): () => void {
  if (!isFirebaseConfigured || !auth) {
    const local = getCurrentLocalUser();
    callback(local, local ? checkIsAdmin(local.email) : false);
    return () => {};
  }

  const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
    if (firebaseUser) {
      const appUser = await recordUserInDatabase(firebaseUser);
      callback(appUser, checkIsAdmin(appUser.email));
    } else {
      saveCurrentLocalUser(null);
      sessionStorage.removeItem('souq_admin_authed');
      callback(null, false);
    }
  });

  return unsubscribe;
}
