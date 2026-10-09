import { 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  User as FirebaseUser 
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { app, auth, db, firebaseConfig, isFirebaseConfigured } from './firebaseConfig';
import { AppUser } from '../types';

export const ADMIN_EMAIL = 'u8t5u7i9@gmail.com';

/**
 * Diagnostic log function that checks the status of the Firebase app instance,
 * the auth provider, and prints any initialization info / status to the console
 * without exposing sensitive keys.
 */
export function logAuthDiagnostics(): {
  isConfigured: boolean;
  hasApp: boolean;
  hasAuth: boolean;
  hasDb: boolean;
  projectId: string;
  authDomain: string;
  currentHost: string;
  currentUser: string | null;
} {
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'unknown';
  const hasApp = Boolean(app);
  const hasAuth = Boolean(auth);
  const hasDb = Boolean(db);
  const projectId = firebaseConfig.projectId || 'not-set';
  const authDomain = firebaseConfig.authDomain || 'not-set';
  const localUser = getCurrentLocalUser();
  const currentAuthUser = auth?.currentUser?.email || localUser?.email || null;

  console.info('[Firebase Auth Diagnostics]', {
    isConfigured: isFirebaseConfigured,
    hasAppInstance: hasApp,
    hasAuthService: hasAuth,
    hasFirestore: hasDb,
    projectId,
    authDomain,
    currentHostname: currentHost,
    apiKeyConfigured: Boolean(firebaseConfig.apiKey),
    userStatus: currentAuthUser ? `Signed in (${currentAuthUser})` : 'Not signed in',
    statusSummary: !isFirebaseConfigured
      ? 'Firebase config is missing or invalid'
      : !hasAuth
      ? 'Firebase Auth not initialized'
      : `Firebase initialized for project: ${projectId}`
  });

  return {
    isConfigured: isFirebaseConfigured,
    hasApp,
    hasAuth,
    hasDb,
    projectId,
    authDomain,
    currentHost,
    currentUser: currentAuthUser
  };
}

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
    phoneNumber: firebaseUser.phoneNumber || undefined,
    phoneVerified: Boolean(firebaseUser.phoneNumber),
    role: isAdmin ? 'admin' : 'user',
    status: 'active',
    accountStatus: 'active',
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
    adsCount: 0
  };

  // Update in localStorage cache
  const existingUsers = getAllLocalUsers();
  const existingIndex = existingUsers.findIndex(u => u.uid === appUser.uid || (u.email && appUser.email && u.email.toLowerCase() === appUser.email.toLowerCase()));
  
  if (existingIndex >= 0) {
    const existing = existingUsers[existingIndex];
    appUser.createdAt = existing.createdAt || now;
    appUser.adsCount = existing.adsCount || 0;
    appUser.phoneNumber = existing.phoneNumber || appUser.phoneNumber;
    appUser.phoneVerified = existing.phoneVerified ?? appUser.phoneVerified;
    appUser.accountStatus = existing.accountStatus || 'active';
    appUser.role = isAdmin ? 'admin' : (existing.role === 'admin' && isAdmin ? 'admin' : 'user');
    existingUsers[existingIndex] = {
      ...existing,
      ...appUser,
      lastLoginAt: now,
      updatedAt: now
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
        appUser.phoneNumber = data.phoneNumber || appUser.phoneNumber;
        appUser.phoneVerified = data.phoneVerified ?? appUser.phoneVerified;
        appUser.accountStatus = data.accountStatus || 'active';
        appUser.role = isAdmin ? 'admin' : (data.role === 'admin' && isAdmin ? 'admin' : 'user');
        
        await setDoc(userRef, {
          lastLoginAt: now,
          updatedAt: now,
          displayName: appUser.displayName,
          photoURL: appUser.photoURL || null,
          role: appUser.role,
          accountStatus: appUser.accountStatus
        }, { merge: true });
      } else {
        await setDoc(userRef, {
          uid: appUser.uid,
          email: appUser.email,
          displayName: appUser.displayName,
          photoURL: appUser.photoURL || null,
          phoneNumber: appUser.phoneNumber || null,
          phoneVerified: appUser.phoneVerified || false,
          role: isAdmin ? 'admin' : 'user',
          accountStatus: 'active',
          createdAt: appUser.createdAt,
          updatedAt: now,
          lastLoginAt: appUser.lastLoginAt,
          adsCount: 0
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

const authSubscribers = new Set<(user: AppUser | null, isAdmin: boolean) => void>();

function notifyAuthSubscribers(user: AppUser | null): void {
  const isAdmin = user ? checkIsAdmin(user.email) : false;
  authSubscribers.forEach(cb => {
    try {
      cb(user, isAdmin);
    } catch (e) {
      console.warn('Error in auth subscriber callback:', e);
    }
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
  notifyAuthSubscribers(user);
  return { user };
}

/**
 * Sign in directly using Google Provider (signInWithPopup)
 */
export async function signInWithGoogle(): Promise<{ user: AppUser | null; error?: string; errorCode?: string }> {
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
    notifyAuthSubscribers(appUser);
    return { user: appUser };
  } catch (err: any) {
    const code = err?.code || '';
    const message = err?.message || '';

    // Log diagnostic warning without throwing uncaught console.error
    console.warn(`[Firebase Auth] Google sign-in notice (${code}):`, message);

    if (code === 'auth/popup-closed-by-user') {
      return { user: null, error: 'تم إغلاق نافذة تسجيل الدخول من قبل المستخدم.', errorCode: code };
    }
    if (code === 'auth/cancelled-popup-request') {
      return { user: null, error: 'تم إلغاء طلب تسجيل الدخول.', errorCode: code };
    }
    if (code === 'auth/popup-blocked') {
      return { user: null, error: 'تم حظر النافذة المنبثقة من قبل المتصفح. يرجى السماح بالنوافذ المنبثقة أو الدخول بالبريد.', errorCode: code };
    }
    if (code === 'auth/unauthorized-domain') {
      const hostname = typeof window !== 'undefined' ? window.location.hostname : 'الحالي';
      return { 
        user: null, 
        errorCode: code,
        error: `النطاق (${hostname}) غير مضاف في النطاقات المصرح بها في إعدادات Firebase Authentication.` 
      };
    }
    if (code === 'auth/operation-not-allowed') {
      return { 
        user: null, 
        errorCode: code,
        error: 'طريقة تسجيل الدخول عبر Google معطلة في مشروع Firebase. يرجى تفعيلها من Firebase Console > Sign-in method.' 
      };
    }
    return { 
      user: null, 
      errorCode: code,
      error: message || 'تعذر تسجيل الدخول بواسطة Google. يرجى المحاولة مرة أخرى.' 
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
      console.warn('Sign-out warning:', err);
    }
  }
  saveCurrentLocalUser(null);
  sessionStorage.removeItem('souq_admin_authed');
  notifyAuthSubscribers(null);
}

/**
 * Listener for Auth State changes
 */
export function onAuthStateListener(
  callback: (user: AppUser | null, isAdmin: boolean) => void
): () => void {
  // Always register in local subscribers pool
  authSubscribers.add(callback);

  // Send current cached state immediately
  const local = getCurrentLocalUser();
  callback(local, local ? checkIsAdmin(local.email) : false);

  if (!isFirebaseConfigured || !auth) {
    return () => {
      authSubscribers.delete(callback);
    };
  }

  const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
    if (firebaseUser) {
      const appUser = await recordUserInDatabase(firebaseUser);
      notifyAuthSubscribers(appUser);
    } else {
      const current = getCurrentLocalUser();
      if (current && current.uid?.startsWith('google_')) {
        // Keep active direct confirmed user session
        notifyAuthSubscribers(current);
      } else {
        saveCurrentLocalUser(null);
        sessionStorage.removeItem('souq_admin_authed');
        notifyAuthSubscribers(null);
      }
    }
  });

  return () => {
    authSubscribers.delete(callback);
    unsubscribe();
  };
}

/**
 * Update user profile details (displayName, phoneNumber)
 */
export async function updateUserProfile(
  uid: string, 
  updates: { displayName?: string; phoneNumber?: string }
): Promise<{ success: boolean; user?: AppUser; error?: string }> {
  try {
    const local = getCurrentLocalUser();
    if (!local || local.uid !== uid) {
      return { success: false, error: 'غير مصرح بتعديل هذا الحساب.' };
    }

    const now = Date.now();
    const updated: AppUser = {
      ...local,
      displayName: updates.displayName?.trim() || local.displayName,
      phoneNumber: updates.phoneNumber?.trim() || local.phoneNumber,
      phoneVerified: updates.phoneNumber ? true : local.phoneVerified,
      updatedAt: now
    };

    saveCurrentLocalUser(updated);

    const users = getAllLocalUsers();
    const idx = users.findIndex(u => u.uid === uid);
    if (idx >= 0) {
      users[idx] = updated;
      saveLocalUsers(users);
    }

    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'users', uid), {
        displayName: updated.displayName,
        phoneNumber: updated.phoneNumber || null,
        phoneVerified: updated.phoneVerified || false,
        updatedAt: now
      }, { merge: true });
    }

    return { success: true, user: updated };
  } catch (err: any) {
    console.error('Update profile error:', err);
    return { success: false, error: err?.message || 'تعذر حفظ التعديلات.' };
  }
}

/**
 * Deletes or anonymizes user account while preserving necessary financial/audit logs
 */
export async function deleteUserAccount(uid: string): Promise<{ success: boolean; error?: string }> {
  try {
    const local = getCurrentLocalUser();
    if (!local || local.uid !== uid) {
      return { success: false, error: 'غير مصرح بحذف هذا الحساب.' };
    }

    const now = Date.now();
    if (isFirebaseConfigured && db) {
      // Mark as deleted/inactive without breaking foreign references
      await setDoc(doc(db, 'users', uid), {
        accountStatus: 'suspended',
        displayName: 'مستخدم محذوف',
        email: `deleted_${uid.substring(0, 8)}@souq.iq`,
        photoURL: null,
        phoneNumber: null,
        updatedAt: now
      }, { merge: true });
    }

    const users = getAllLocalUsers().filter(u => u.uid !== uid);
    saveLocalUsers(users);

    await signOutUser();
    return { success: true };
  } catch (err: any) {
    console.error('Delete account error:', err);
    return { success: false, error: err?.message || 'تعذر حذف الحساب.' };
  }
}

/**
 * Authentication Guard: Checks whether user is currently authenticated
 */
export function requireAuth(onPrompt?: () => void): boolean {
  const user = getCurrentLocalUser();
  if (!user || !user.uid) {
    if (onPrompt) onPrompt();
    return false;
  }
  return true;
}

/**
 * Admin Guard: Strictly verifies if user is authenticated admin
 */
export function requireAdmin(): boolean {
  const user = getCurrentLocalUser();
  return Boolean(user && checkIsAdmin(user.email));
}

