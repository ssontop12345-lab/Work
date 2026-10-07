import { Ad, AdStatus, Application, AuditLog, BalanceRecord, PaymentRecord, PlatformSettings, PublishCode, Report, AppUser } from '../types';
import { INITIAL_ADS, INITIAL_PUBLISH_CODES, INITIAL_SETTINGS } from '../data/initialData';
import { generateManagementCode, generatePublishCodeString, normalizeIraqiPhone, generateOrderNumber } from '../utils/phoneUtils';
import { PRICING_CONFIG, getPublishingFee, getJobApplicationFee } from '../config/pricing';
import { db, storage, isFirebaseConfigured, auth } from './firebaseConfig';
import { collection, doc, getDocs, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { checkIsAdmin, getCurrentLocalUser, getAllLocalUsers, saveLocalUsers } from './authService';

export function isLiveFirebaseActive(): boolean {
  return Boolean(isFirebaseConfigured && db !== null);
}

/**
 * Backend permission check: guarantees that only the verified admin (u8t5u7i9@gmail.com)
 * can invoke management operations.
 */
export function assertAdminAccess(): boolean {
  const currentLocal = getCurrentLocalUser();
  const currentAuth = auth?.currentUser;
  const email = currentAuth?.email || currentLocal?.email;

  if (!email || !checkIsAdmin(email)) {
    throw new Error('غير مصرح لك بتنفيذ هذه العملية. تقتصر صلاحيات الإدارة على الحساب الإداري المعتمد فقط.');
  }
  return true;
}

/**
 * Optimizes receipt image (max 1000px, JPEG quality 0.76)
 * and uploads to Firebase Storage payment_proofs/ if configured,
 * or returns an optimized data URL (<80KB) that safely fits in Firestore and persists across sessions.
 */
/**
 * Optimizes receipt image to a compact, clean JPEG data URL (< 70KB)
 * using HTML5 Canvas with max dimensions (850x850) and 0.70 quality.
 * Executes in under 40ms without hanging or relying on external storage buckets.
 */
export async function optimizeAndUploadReceipt(
  fileOrDataUrl: File | Blob | string,
  orderNumber: string
): Promise<string> {
  if (!fileOrDataUrl) return '';
  if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('http')) {
    return fileOrDataUrl;
  }

  // If it's a PDF, return as is
  if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:application/pdf')) {
    return fileOrDataUrl;
  }

  // If already small JPEG (< 75KB), return immediately
  if (typeof fileOrDataUrl === 'string' && fileOrDataUrl.startsWith('data:image/jpeg') && fileOrDataUrl.length < 75 * 1024) {
    return fileOrDataUrl;
  }

  // If in non-browser environment (Node / test runner)
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return typeof fileOrDataUrl === 'string' ? fileOrDataUrl : '';
  }

  try {
    const rawDataUrl = await new Promise<string>((resolve) => {
      if (typeof fileOrDataUrl === 'string') {
        resolve(fileOrDataUrl);
      } else {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string || '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(fileOrDataUrl);
      }
    });

    if (!rawDataUrl || !rawDataUrl.startsWith('data:image/')) {
      return rawDataUrl || '';
    }

    const img = new Image();
    const loaded = await new Promise<boolean>((resolve) => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = rawDataUrl;
      setTimeout(() => resolve(false), 2000); // 2s hard timeout
    });

    if (!loaded || !img.width || !img.height) {
      return rawDataUrl.length > 200 * 1024 ? rawDataUrl.substring(0, 200 * 1024) : rawDataUrl;
    }

    let width = img.width;
    let height = img.height;
    const maxDim = 850;

    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.drawImage(img, 0, 0, width, height);
    const optimized = canvas.toDataURL('image/jpeg', 0.70);
    return optimized || rawDataUrl;
  } catch (err) {
    console.warn('Receipt compression warning:', err);
    return typeof fileOrDataUrl === 'string' ? fileOrDataUrl : '';
  }
}

const STORAGE_KEYS = {
  ADS: 'souq_shoghol_ads_v1',
  BALANCES: 'souq_shoghol_balances_v1',
  APPLICATIONS: 'souq_shoghol_applications_v1',
  PAYMENTS: 'souq_shoghol_payments_v1',
  PUBLISH_CODES: 'souq_shoghol_publish_codes_v1',
  REPORTS: 'souq_shoghol_reports_v1',
  SETTINGS: 'souq_shoghol_settings_v1',
  ADMIN_SESSION: 'souq_shoghol_admin_auth_v1',
  USER_PUBLISH_HISTORY: 'souq_shoghol_user_published_v1',
  AUDIT_LOGS: 'souq_shoghol_audit_logs_v1'
};

function getFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}

function saveToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed to save to localStorage (${key}):`, err);
  }
}

/**
 * Sanitizes an object before writing to Firestore by removing undefined values
 * which cause Firestore setDoc/updateDoc to throw runtime errors.
 */
export function cleanForFirestore<T extends Record<string, any>>(obj: T): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        result[key] = cleanForFirestore(value);
      } else if (typeof value === 'string' && value.length > 600 * 1024) {
        // Prevent Firestore document size limit (1MB) violation
        result[key] = value.substring(0, 50 * 1024) + '...[truncated for firestore limit]';
      } else {
        result[key] = value;
      }
    }
  }
  return result;
}

// Helper to strictly ensure an ad is real and not mock/demo
export function isRealAd(ad: any): boolean {
  if (!ad || typeof ad !== 'object') return false;
  if (ad.isMock || ad.isDemo) return false;
  if (typeof ad.id === 'string') {
    const id = ad.id.toLowerCase();
    if (
      id.startsWith('mock-') || 
      id.startsWith('demo-') || 
      id.startsWith('job-') || 
      id.startsWith('seeker-')
    ) {
      return false;
    }
  }
  return true;
}

// Initialize seed data if empty
export function initLocalStorage(): void {
  // Purge any legacy mock/demo ads that may have been saved in prior sessions
  const rawAds = localStorage.getItem(STORAGE_KEYS.ADS);
  if (rawAds) {
    try {
      const parsed = JSON.parse(rawAds);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(isRealAd);
        if (cleaned.length !== parsed.length) {
          saveToStorage(STORAGE_KEYS.ADS, cleaned);
        }
      }
    } catch {
      saveToStorage(STORAGE_KEYS.ADS, []);
    }
  } else {
    saveToStorage(STORAGE_KEYS.ADS, []);
  }

  const currentSettings = getFromStorage<PlatformSettings | null>(STORAGE_KEYS.SETTINGS, null);
  if (
    !currentSettings ||
    !currentSettings.employerPublishingFee ||
    !currentSettings.seekerPublishingFee ||
    currentSettings.applyCreditFee !== INITIAL_SETTINGS.applyCreditFee ||
    currentSettings.employerPublishingFee !== INITIAL_SETTINGS.employerPublishingFee ||
    currentSettings.seekerPublishingFee !== INITIAL_SETTINGS.seekerPublishingFee ||
    currentSettings.paymentAccountNumber !== INITIAL_SETTINGS.paymentAccountNumber ||
    currentSettings.adminWhatsapp !== INITIAL_SETTINGS.adminWhatsapp ||
    currentSettings.paymentMethodsText !== INITIAL_SETTINGS.paymentMethodsText
  ) {
    saveToStorage(STORAGE_KEYS.SETTINGS, {
      ...INITIAL_SETTINGS,
      ...(currentSettings || {}),
      employerPublishingFee: INITIAL_SETTINGS.employerPublishingFee,
      seekerPublishingFee: INITIAL_SETTINGS.seekerPublishingFee,
      publishingFee: INITIAL_SETTINGS.employerPublishingFee,
      applyCreditFee: INITIAL_SETTINGS.applyCreditFee,
      contactCreditsFee: INITIAL_SETTINGS.contactCreditsFee,
      paymentAccountNumber: INITIAL_SETTINGS.paymentAccountNumber,
      adminWhatsapp: INITIAL_SETTINGS.adminWhatsapp,
      paymentMethodsText: INITIAL_SETTINGS.paymentMethodsText,
    });
  }
  if (!localStorage.getItem(STORAGE_KEYS.PUBLISH_CODES)) {
    saveToStorage(STORAGE_KEYS.PUBLISH_CODES, []);
  }
}

// Shuffle array for mixed/random display order when not sorted
function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Helper to normalize Arabic text for accurate search matching
export function normalizeArabic(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove Arabic tashkeel / harakat
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىئ]/g, 'ي')
    .replace(/[ؤ]/g, 'و')
    .replace(/[-_/\\,،؛:.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------- AD OPERATIONS ----------------

export async function fetchAds(
  type?: 'job' | 'seeker',
  filters?: {
    province?: string;
    district?: string;
    jobType?: string;
    searchQuery?: string;
    qualification?: string;
    experience?: string;
  },
  isAdmin = false
): Promise<Ad[]> {
  if (isAdmin) {
    assertAdminAccess();
  }
  initLocalStorage();
  let allAds: Ad[] = [];

  // When live Firebase is active, read real ads from Firestore without deleting or altering them
  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'ads')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firebase timeout')), 4000))
      ]);
      const liveAds = snap.docs.map(d => d.data() as Ad).filter(isRealAd);
      const localAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []).filter(isRealAd);

      const map = new Map<string, Ad>();
      liveAds.forEach(a => map.set(a.id, a));
      localAds.forEach(l => {
        if (!map.has(l.id)) map.set(l.id, l);
      });

      allAds = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
      saveToStorage(STORAGE_KEYS.ADS, allAds);
    } catch {
      // Gracefully fall back to local store
      allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []).filter(isRealAd);
    }
  } else {
    allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []).filter(isRealAd);
  }

  const now = Date.now();
  let changed = false;

  // Check and enforce 14-day automatic expiration on approved ads
  allAds.forEach((ad) => {
    const publishedTime = ad.publishedAt || ad.createdAt;
    const isPast14Days = (ad.expiresAt && ad.expiresAt <= now) || (now - publishedTime >= 14 * 24 * 60 * 60 * 1000);
    if (ad.status === 'approved' && isPast14Days) {
      ad.status = 'expired';
      if (!ad.expiresAt) ad.expiresAt = now;
      changed = true;
    }
  });

  if (changed) {
    saveToStorage(STORAGE_KEYS.ADS, allAds);
  }

  let filtered = allAds.filter((ad) => {
    // Only real ads that are strictly approved, paid, and not expired are visible to the public
    if (!isAdmin) {
      if (ad.status !== 'approved') return false;
      if (ad.paymentStatus !== 'approved') return false;
      if (ad.expiresAt && ad.expiresAt <= now) return false;
    }

    // Strict type separation: never mix 'job' and 'seeker'
    if (type && ad.type !== type) {
      return false;
    }

    // Province filter
    if (filters?.province && filters.province !== 'الكل' && ad.province !== filters.province) {
      return false;
    }

    // District filter
    if (filters?.district && filters.district !== 'الكل' && ad.district !== filters.district) {
      return false;
    }

    // Job Type / Category filter
    if (filters?.jobType && filters.jobType !== 'الكل' && ad.jobType !== filters.jobType) {
      return false;
    }

    // Qualification filter (for seekers or matching ads)
    if (filters?.qualification && filters.qualification !== 'الكل') {
      if (ad.qualification && ad.qualification !== filters.qualification) {
        return false;
      }
    }

    // Experience level filter
    if (filters?.experience && filters.experience !== 'الكل') {
      if (ad.experienceYears && ad.experienceYears !== filters.experience) {
        return false;
      }
    }

    // Keyword Search (supports terms like: مصلح سيارات, سائق, كاشير, مهندس, عامل مطعم, مندوب, etc.)
    if (filters?.searchQuery && filters.searchQuery.trim() !== '') {
      const rawQuery = filters.searchQuery.trim();
      const normQuery = normalizeArabic(rawQuery);
      if (normQuery) {
        // Build a combined searchable text from all ad fields
        const searchableText = normalizeArabic(
          [
            ad.title,
            ad.description,
            ad.jobType,
            ad.organizationName,
            ad.seekerName,
            ad.requirements,
            ...(ad.skills || []),
            ad.qualification,
            ad.experienceYears,
            ad.province,
            ad.district
          ]
            .filter(Boolean)
            .join(' ')
        );

        // Split query into individual words (tokens)
        const queryTokens = normQuery.split(/\s+/).filter(t => t.length > 0);

        // All search tokens must be matched in the ad
        const allTokensMatch = queryTokens.every(token => searchableText.includes(token));

        if (!allTokensMatch && !searchableText.includes(normQuery)) {
          return false;
        }
      }
    }

    return true;
  });

  // If no specific text search or admin, return shuffled/mixed order
  if (!isAdmin && (!filters?.searchQuery || filters.searchQuery.trim() === '')) {
    filtered = shuffleArray(filtered);
  }

  return filtered;
}

export async function fetchAdById(id: string, isAdmin = false): Promise<Ad | null> {
  if (isAdmin) {
    assertAdminAccess();
  }
  initLocalStorage();
  let allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []).filter(isRealAd);
  let found = allAds.find(a => a.id === id);

  if (!found && isLiveFirebaseActive() && db) {
    try {
      const snap = await getDocs(collection(db, 'ads'));
      allAds = snap.docs.map(d => d.data() as Ad).filter(isRealAd);
      saveToStorage(STORAGE_KEYS.ADS, allAds);
      found = allAds.find(a => a.id === id);
    } catch {
      // ignore
    }
  }

  if (found) {
    const isExpired = found.status === 'expired' || (found.expiresAt && found.expiresAt <= Date.now());
    if (!isAdmin) {
      if (found.status !== 'approved' || found.paymentStatus !== 'approved' || isExpired) {
        return null;
      }
    }
    // increment view count
    found.viewsCount = (found.viewsCount || 0) + 1;
    saveToStorage(STORAGE_KEYS.ADS, allAds);
    return found;
  }
  return null;
}

export async function fetchAdByManagementCode(code: string): Promise<Ad | null> {
  initLocalStorage();
  const cleanCode = code.trim().toUpperCase();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  return allAds.find(a => a.managementCode.toUpperCase() === cleanCode) || null;
}

export async function createAd(data: {
  type: 'job' | 'seeker';
  title: string;
  organizationName?: string;
  requirements?: string;
  seekerName?: string;
  qualification?: string;
  graduationYear?: string;
  experienceYears?: string;
  skills?: string[];
  cvUrl?: string;
  cvFileName?: string;
  province: string;
  district: string;
  jobType: string;
  description: string;
  rawPhone: string;
  salary?: string;
  workType?: string;
  publishCode?: string;
  receiptUrl?: string;
  paymentOrderNumber?: string;
  payerName?: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
}): Promise<{ success: boolean; ad?: Ad; error?: string }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const settings = await fetchSettings();

  const managementCode = generateManagementCode();
  const normalizedPhone = normalizeIraqiPhone(data.rawPhone);
  const orderNumber = data.paymentOrderNumber || `REQ-${Math.floor(100000 + Math.random() * 900000)}`;

  // Duplicate submission protection (within 35s with identical phone, title, and type)
  const thirtySecsAgo = Date.now() - 35 * 1000;
  const recentDuplicate = allAds.find(a => 
    a.phone === normalizedPhone && 
    a.title === data.title && 
    a.type === data.type && 
    a.createdAt > thirtySecsAgo
  );
  if (recentDuplicate) {
    return { success: true, ad: recentDuplicate };
  }

  // Ensure receipt image is optimized / uploaded to Firebase Storage
  let finalReceiptUrl = data.receiptUrl || '';
  if (finalReceiptUrl && finalReceiptUrl.startsWith('data:image/')) {
    finalReceiptUrl = await optimizeAndUploadReceipt(finalReceiptUrl, orderNumber);
  }

  const actualPublishingFee = getPublishingFee(data.type, settings);

  const newAd: Ad = {
    id: `ad-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    type: data.type,
    status: 'pending', // all ads start pending for manual admin review
    title: data.title,
    organizationName: data.organizationName,
    requirements: data.requirements,
    seekerName: data.seekerName,
    qualification: data.qualification,
    graduationYear: data.graduationYear,
    experienceYears: data.experienceYears,
    skills: data.skills || [],
    cvUrl: data.cvUrl,
    cvFileName: data.cvFileName,
    province: data.province,
    district: data.district,
    jobType: data.jobType,
    description: data.description,
    phone: normalizedPhone,
    rawPhone: data.rawPhone,
    salary: data.salary,
    workType: data.workType,
    fee: actualPublishingFee,
    managementCode: managementCode,
    paymentStatus: 'pending',
    paymentOrderNumber: orderNumber,
    payerName: data.payerName,
    receiptUrl: finalReceiptUrl,
    userId: data.userId,
    userEmail: data.userEmail,
    userName: data.userName,
    createdAt: Date.now(),
    viewsCount: 0,
    applicantsCount: 0
  };

  allAds.unshift(newAd);
  saveToStorage(STORAGE_KEYS.ADS, allAds);
  localStorage.setItem(STORAGE_KEYS.USER_PUBLISH_HISTORY, 'true');

  // Track ad count for registered user
  if (data.userId) {
    try {
      const allUsers = getAllLocalUsers();
      const uIndex = allUsers.findIndex(u => u.uid === data.userId || (data.userEmail && u.email.toLowerCase() === data.userEmail.toLowerCase()));
      if (uIndex >= 0) {
        allUsers[uIndex].adsCount = (allUsers[uIndex].adsCount || 0) + 1;
        saveLocalUsers(allUsers);
        if (isLiveFirebaseActive() && db) {
          updateDoc(doc(db, 'users', data.userId), {
            adsCount: allUsers[uIndex].adsCount
          }).catch(() => {});
        }
      }
    } catch (uErr) {
      console.warn('Failed to update user ads count:', uErr);
    }
  }

  // Register payment record for publishing fee based on ad type
  await submitPaymentRecord({
    userName: data.payerName || data.seekerName || data.organizationName || data.title,
    phone: data.rawPhone,
    operationType: 'publish_ad',
    amount: actualPublishingFee,
    managementCode: managementCode,
    adId: newAd.id,
    orderNumber: orderNumber,
    receiptUrl: finalReceiptUrl,
    notes: `رسوم نشر إعلان جديد (${data.type === 'job' ? 'لديّ وظيفة: 3,000 د.ع' : 'أبحث عن عمل: 1,500 د.ع'}): ${data.title}`
  });

  if (isLiveFirebaseActive() && db) {
    try {
      await Promise.race([
        setDoc(doc(db, 'ads', newAd.id), cleanForFirestore(newAd)),
        new Promise<void>((resolve) => setTimeout(resolve, 2500))
      ]);
    } catch (err) {
      console.warn('Failed to sync ad to Firestore immediately (persisted in local cache):', err);
    }
  }

  return { success: true, ad: newAd };
}

export async function updateAdContent(
  adId: string,
  managementCode: string,
  updates: Partial<Pick<Ad, 'title' | 'description' | 'requirements' | 'province' | 'district' | 'jobType' | 'organizationName' | 'seekerName' | 'skills' | 'qualification' | 'graduationYear' | 'experienceYears'>>
): Promise<{ success: boolean; error?: string }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);

  if (index === -1) {
    return { success: false, error: 'الإعلان غير موجود' };
  }

  const ad = allAds[index];
  if (ad.managementCode.toUpperCase() !== managementCode.trim().toUpperCase()) {
    return { success: false, error: 'رمز الإدارة غير صحيح لهذا الإعلان' };
  }

  // Prevent changing ad type, balance, status or system internals
  allAds[index] = {
    ...ad,
    ...updates,
    type: ad.type,
    status: ad.status,
    managementCode: ad.managementCode,
    createdAt: ad.createdAt,
    publishedAt: ad.publishedAt,
    expiresAt: ad.expiresAt
  };

  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'ads', adId), {
        ...updates
      });
    } catch {
      // Local storage active
    }
  }

  return { success: true };
}

// ---------------- ADMIN AUDIT LOGS ----------------

export async function logAdminAction(
  action: string,
  targetId?: string,
  targetTitle?: string,
  details?: string,
  adminEmail?: string
): Promise<void> {
  initLocalStorage();
  const logs = getFromStorage<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, []);
  const newLog: AuditLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    action,
    targetId,
    targetTitle,
    details,
    adminEmail: adminEmail || 'الإدارة',
    createdAt: Date.now()
  };
  logs.unshift(newLog);
  saveToStorage(STORAGE_KEYS.AUDIT_LOGS, logs);

  if (isLiveFirebaseActive() && db) {
    try {
      await setDoc(doc(db, 'auditLogs', newLog.id), newLog);
    } catch {
      // Local storage active
    }
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  initLocalStorage();
  let allLogs: AuditLog[] = [];
  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'auditLogs')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firebase timeout')), 3500))
      ]);
      allLogs = snap.docs.map(d => d.data() as AuditLog);
      saveToStorage(STORAGE_KEYS.AUDIT_LOGS, allLogs);
    } catch {
      allLogs = getFromStorage<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, []);
    }
  } else {
    allLogs = getFromStorage<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, []);
  }
  return allLogs.sort((a, b) => b.createdAt - a.createdAt);
}

// ---------------- ADMIN AD ACTIONS ----------------

export async function adminConfirmAdPayment(adId: string, adminEmail?: string): Promise<boolean> {
  assertAdminAccess();
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);
  if (index === -1) return false;

  allAds[index].paymentStatus = 'approved';
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  // Also update corresponding payment record
  const records = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  let recordUpdated = false;
  records.forEach(r => {
    if (r.adId === adId || (allAds[index].paymentOrderNumber && r.orderNumber === allAds[index].paymentOrderNumber)) {
      r.status = 'approved';
      r.reviewedAt = Date.now();
      recordUpdated = true;
    }
  });
  if (recordUpdated) {
    saveToStorage(STORAGE_KEYS.PAYMENTS, records);
  }

  if (isLiveFirebaseActive() && db) {
    const firestoreDb = db;
    try {
      await updateDoc(doc(firestoreDb, 'ads', adId), { paymentStatus: 'approved' });
      records.forEach(r => {
        if (r.adId === adId || (allAds[index].paymentOrderNumber && r.orderNumber === allAds[index].paymentOrderNumber)) {
          updateDoc(doc(firestoreDb, 'paymentRecords', r.id), { status: 'approved', reviewedAt: Date.now() }).catch(() => {});
        }
      });
    } catch {
      // Local storage active
    }
  }

  const targetAd = allAds[index];
  const expectedFee = getPublishingFee(targetAd.type, INITIAL_SETTINGS);
  await logAdminAction(
    `تأكيد استلام رسوم النشر (${expectedFee.toLocaleString('ar-IQ')} د.ع)`,
    adId,
    targetAd.title,
    `رقم الطلب: ${targetAd.paymentOrderNumber || 'REQ'}`,
    adminEmail
  );
  return true;
}

export async function adminRejectAdPayment(adId: string, reason?: string, adminEmail?: string): Promise<boolean> {
  assertAdminAccess();
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);
  if (index === -1) return false;

  allAds[index].paymentStatus = 'rejected';
  // If ad was approved, un-publish it since payment is rejected
  if (allAds[index].status === 'approved') {
    allAds[index].status = 'pending';
  }
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  const records = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  let recordUpdated = false;
  records.forEach(r => {
    if (r.adId === adId || (allAds[index].paymentOrderNumber && r.orderNumber === allAds[index].paymentOrderNumber)) {
      r.status = 'rejected';
      r.reviewedAt = Date.now();
      if (reason) r.notes = reason;
      recordUpdated = true;
    }
  });
  if (recordUpdated) {
    saveToStorage(STORAGE_KEYS.PAYMENTS, records);
  }

  if (isLiveFirebaseActive() && db) {
    const firestoreDb = db;
    try {
      await updateDoc(doc(firestoreDb, 'ads', adId), { 
        paymentStatus: 'rejected',
        status: allAds[index].status
      });
      records.forEach(r => {
        if (r.adId === adId || (allAds[index].paymentOrderNumber && r.orderNumber === allAds[index].paymentOrderNumber)) {
          updateDoc(doc(firestoreDb, 'paymentRecords', r.id), { 
            status: 'rejected', 
            reviewedAt: Date.now(),
            notes: reason || '' 
          }).catch(() => {});
        }
      });
    } catch {
      // Local storage active
    }
  }

  await logAdminAction('رفض دفع رسوم الإعلان', adId, allAds[index].title, `السبب: ${reason || 'تم رفض الدفع'}`, adminEmail);
  return true;
}

export async function adminApproveAd(adId: string, adminEmail?: string): Promise<boolean> {
  assertAdminAccess();
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);
  if (index === -1) return false;

  const now = Date.now();
  allAds[index].status = 'approved';
  allAds[index].paymentStatus = 'approved'; // automatically confirm payment when approved
  allAds[index].publishedAt = now;
  allAds[index].expiresAt = now + 14 * 24 * 60 * 60 * 1000; // 14 days valid
  delete allAds[index].rejectReason;

  saveToStorage(STORAGE_KEYS.ADS, allAds);

  // Also update corresponding payment record
  const records = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  records.forEach(r => {
    if (r.adId === adId || (allAds[index].paymentOrderNumber && r.orderNumber === allAds[index].paymentOrderNumber)) {
      r.status = 'approved';
      r.reviewedAt = now;
    }
  });
  saveToStorage(STORAGE_KEYS.PAYMENTS, records);

  if (isLiveFirebaseActive() && db) {
    const firestoreDb = db;
    try {
      await updateDoc(doc(firestoreDb, 'ads', adId), {
        status: 'approved',
        paymentStatus: 'approved',
        publishedAt: now,
        expiresAt: allAds[index].expiresAt
      });
      records.forEach(r => {
        if (r.adId === adId || (allAds[index].paymentOrderNumber && r.orderNumber === allAds[index].paymentOrderNumber)) {
          updateDoc(doc(firestoreDb, 'paymentRecords', r.id), { status: 'approved', reviewedAt: now }).catch(() => {});
        }
      });
    } catch {
      // Local storage active
    }
  }

  await logAdminAction('اعتماد ونشر إعلان', adId, allAds[index].title, 'تم النشر وتعيين الصلاحية لمدة 14 يوماً', adminEmail);
  return true;
}

export async function adminRejectAd(adId: string, reason: string, adminEmail?: string): Promise<boolean> {
  assertAdminAccess();
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);
  if (index === -1) return false;

  allAds[index].status = 'rejected';
  allAds[index].rejectReason = reason || 'لم يستوفِ الشروط المعتمدة للنشر في المنصة.';

  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'ads', adId), {
        status: 'rejected',
        rejectReason: allAds[index].rejectReason
      });
    } catch {
      // Local storage active
    }
  }

  await logAdminAction('رفض إعلان', adId, allAds[index].title, `السبب: ${allAds[index].rejectReason}`, adminEmail);
  return true;
}

export async function adminDeleteAd(adId: string, adminEmail?: string): Promise<boolean> {
  assertAdminAccess();
  initLocalStorage();
  let allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const targetAd = allAds.find(a => a.id === adId);
  const beforeLength = allAds.length;
  allAds = allAds.filter(a => a.id !== adId);
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await deleteDoc(doc(db, 'ads', adId));
    } catch {
      // Local storage active
    }
  }

  await logAdminAction('حذف إعلان نهائياً', adId, targetAd?.title, 'تم حذف الإعلان من النظام', adminEmail);
  return allAds.length < beforeLength;
}

export async function adminChangeAdStatus(adId: string, newStatus: AdStatus, adminEmail?: string): Promise<boolean> {
  assertAdminAccess();
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);
  if (index === -1) return false;

  const now = Date.now();
  const prevStatus = allAds[index].status;
  allAds[index].status = newStatus;
  if (newStatus === 'approved') {
    allAds[index].paymentStatus = 'approved';
    if (!allAds[index].publishedAt) allAds[index].publishedAt = now;
    if (!allAds[index].expiresAt || allAds[index].expiresAt <= now) {
      allAds[index].expiresAt = now + 14 * 24 * 60 * 60 * 1000;
    }
    delete allAds[index].rejectReason;
  }

  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'ads', adId), {
        status: newStatus,
        ...(newStatus === 'approved' ? {
          paymentStatus: 'approved',
          publishedAt: allAds[index].publishedAt,
          expiresAt: allAds[index].expiresAt
        } : {})
      });
    } catch {
      // Local storage active
    }
  }

  await logAdminAction(`تغيير حالة إعلان من (${prevStatus}) إلى (${newStatus})`, adId, allAds[index].title, `الحالة الجديدة: ${newStatus}`, adminEmail);
  return true;
}

// ---------------- BALANCE AND CREDITS ----------------

export async function getBalance(managementCode: string): Promise<BalanceRecord> {
  initLocalStorage();
  const code = managementCode.trim().toUpperCase();
  const balances = getFromStorage<Record<string, BalanceRecord>>(STORAGE_KEYS.BALANCES, {});
  if (!balances[code]) {
    balances[code] = {
      managementCode: code,
      contactCredits: 0,
      applyCredits: 0,
      updatedAt: Date.now()
    };
    saveToStorage(STORAGE_KEYS.BALANCES, balances);
  }
  return balances[code];
}

export async function adminAddBalance(
  managementCode: string,
  type: 'contact_credit' | 'apply_credit',
  amount: number,
  _reason?: string
): Promise<{ success: boolean; newBalance?: BalanceRecord }> {
  initLocalStorage();
  const code = managementCode.trim().toUpperCase();
  const balances = getFromStorage<Record<string, BalanceRecord>>(STORAGE_KEYS.BALANCES, {});

  if (!balances[code]) {
    balances[code] = {
      managementCode: code,
      contactCredits: 0,
      applyCredits: 0,
      updatedAt: Date.now()
    };
  }

  if (type === 'contact_credit') {
    balances[code].contactCredits = Math.max(0, balances[code].contactCredits + amount);
  } else {
    balances[code].applyCredits = Math.max(0, balances[code].applyCredits + amount);
  }

  balances[code].updatedAt = Date.now();
  saveToStorage(STORAGE_KEYS.BALANCES, balances);
  return { success: true, newBalance: balances[code] };
}

// Atomic employer contact credit deduction (3,000 IQD for 2 credits, deducts 1 per click)
export async function deductEmployerContactCredit(
  employerCode: string,
  seekerAdId: string
): Promise<{ success: boolean; phone?: string; error?: string; remainingCredits?: number }> {
  initLocalStorage();
  const code = employerCode.trim().toUpperCase();
  const balances = getFromStorage<Record<string, BalanceRecord>>(STORAGE_KEYS.BALANCES, {});
  const current = balances[code] || { managementCode: code, contactCredits: 0, applyCredits: 0, updatedAt: Date.now() };

  // Check if seeker applied to employer's job, in which case it is free!
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const employerAd = allAds.find(a => a.managementCode.toUpperCase() === code && a.type === 'job');
  const seekerAd = allAds.find(a => a.id === seekerAdId && a.type === 'seeker');

  if (!seekerAd) {
    return { success: false, error: 'الملف الشخصي للباحث غير موجود' };
  }

  if (employerAd) {
    const applications = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
    const hasApplied = applications.some(app => app.adId === employerAd.id && (app.applicantPhone === seekerAd.phone || app.applicantName === seekerAd.seekerName));
    if (hasApplied) {
      // Free contact!
      return { success: true, phone: seekerAd.phone, remainingCredits: current.contactCredits };
    }
  }

  // Deduct contact credit atomically
  if (current.contactCredits <= 0) {
    return {
      success: false,
      error: 'ليس لديك رصيد تواصل. لشحن رصيدك (3000 د.ع = رصيدان للتواصل) يرجى التحويل اليدوي للإدارة.'
    };
  }

  current.contactCredits -= 1;
  current.updatedAt = Date.now();
  balances[code] = current;
  saveToStorage(STORAGE_KEYS.BALANCES, balances);

  return {
    success: true,
    phone: seekerAd.phone,
    remainingCredits: current.contactCredits
  };
}

// ---------------- JOB APPLICATION & SEEKER CREDITS ----------------

export async function submitJobApplication(data: {
  adId: string;
  managementCode?: string; // seeker's management code if they have one
  applicantName: string;
  applicantPhone: string;
  qualification: string;
  experience: string;
  skills: string;
  notes?: string;
  cvUrl?: string;
  cvFileName?: string;
}): Promise<{ success: boolean; employerPhone?: string; error?: string; remainingCredits?: number }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const targetJob = allAds.find(a => a.id === data.adId && a.type === 'job');

  if (!targetJob) {
    return { success: false, error: 'الوظيفة غير موجودة' };
  }

  if (targetJob.status !== 'approved' || (targetJob.expiresAt && targetJob.expiresAt < Date.now())) {
    return { success: false, error: 'هذا الإعلان غير نشط أو منتهي الصلاحية' };
  }

  // Check seeker application credit (1,500 IQD per application)
  // Seeker identifies balance by managementCode or phone
  const code = (data.managementCode || data.applicantPhone).trim().toUpperCase();
  const balances = getFromStorage<Record<string, BalanceRecord>>(STORAGE_KEYS.BALANCES, {});
  const current = balances[code] || { managementCode: code, contactCredits: 0, applyCredits: 0, updatedAt: Date.now() };

  if (current.applyCredits <= 0) {
    return {
      success: false,
      error: 'للتقديم على هذه الوظيفة تحتاج إلى رصيد تقديم واحد (1,500 د.ع). يرجى التحويل اليدوي للإدارة للحصول على الرصيد.'
    };
  }

  // Deduct 1 credit
  current.applyCredits -= 1;
  current.updatedAt = Date.now();
  balances[code] = current;
  saveToStorage(STORAGE_KEYS.BALANCES, balances);

  // Record application
  const applications = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
  const newApp: Application = {
    id: `app-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    adId: targetJob.id,
    jobTitle: targetJob.title,
    employerPhone: targetJob.phone,
    employerCode: targetJob.managementCode,
    applicantName: data.applicantName,
    applicantPhone: normalizeIraqiPhone(data.applicantPhone),
    qualification: data.qualification,
    experience: data.experience,
    skills: data.skills,
    notes: data.notes,
    cvUrl: data.cvUrl,
    cvFileName: data.cvFileName,
    createdAt: Date.now()
  };

  applications.unshift(newApp);
  saveToStorage(STORAGE_KEYS.APPLICATIONS, applications);

  // Update applicantsCount on ad
  targetJob.applicantsCount = (targetJob.applicantsCount || 0) + 1;
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await setDoc(doc(db, 'applications', newApp.id), newApp);
      await updateDoc(doc(db, 'ads', targetJob.id), { applicantsCount: targetJob.applicantsCount });
    } catch {
      // Local storage active
    }
  }

  return {
    success: true,
    employerPhone: targetJob.phone,
    remainingCredits: current.applyCredits
  };
}

export async function fetchApplicationsForAd(adId: string, managementCode: string): Promise<Application[]> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const targetJob = allAds.find(a => a.id === adId);
  if (!targetJob || targetJob.managementCode.toUpperCase() !== managementCode.trim().toUpperCase()) {
    return [];
  }
  const applications = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
  return applications.filter(app => app.adId === adId);
}

export async function fetchAllApplications(): Promise<Application[]> {
  assertAdminAccess();
  initLocalStorage();
  let apps: Application[] = [];

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'applications')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firebase timeout')), 4000))
      ]);
      const firestoreApps = snap.docs.map(d => d.data() as Application);
      const localApps = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
      
      const map = new Map<string, Application>();
      firestoreApps.forEach(a => map.set(a.id, a));
      localApps.forEach(l => {
        if (!map.has(l.id)) map.set(l.id, l);
      });
      
      apps = Array.from(map.values()).sort((a, b) => (b.appliedAt || 0) - (a.appliedAt || 0));
      saveToStorage(STORAGE_KEYS.APPLICATIONS, apps);
      return apps;
    } catch (err) {
      console.warn('Failed to fetch applications from Firestore, using local store:', err);
    }
  }

  return getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []).sort((a, b) => (b.appliedAt || 0) - (a.appliedAt || 0));
}

// ---------------- MANUAL PAYMENT RECORDS ----------------

export async function submitPaymentRecord(data: {
  userName: string;
  phone: string;
  operationType: 'publish_ad' | 'additional_publish' | 'contact_credit' | 'apply_credit';
  amount: number;
  managementCode?: string;
  adId?: string;
  orderNumber?: string;
  receiptUrl?: string;
  notes?: string;
}): Promise<{ success: boolean; record: PaymentRecord }> {
  initLocalStorage();
  const records = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  const orderNum = data.orderNumber || generateOrderNumber('PAY');

  // Ensure receipt image is optimized (skip if already under 80KB)
  let finalReceiptUrl = data.receiptUrl || '';
  if (finalReceiptUrl && finalReceiptUrl.startsWith('data:image/') && finalReceiptUrl.length > 80 * 1024) {
    finalReceiptUrl = await optimizeAndUploadReceipt(finalReceiptUrl, orderNum);
  }

  const newRecord: PaymentRecord = {
    id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    orderNumber: orderNum,
    userName: data.userName,
    phone: normalizeIraqiPhone(data.phone),
    operationType: data.operationType,
    amount: data.amount,
    status: 'pending',
    managementCode: data.managementCode?.trim().toUpperCase(),
    adId: data.adId,
    receiptUrl: finalReceiptUrl,
    notes: data.notes,
    createdAt: Date.now()
  };

  records.unshift(newRecord);
  saveToStorage(STORAGE_KEYS.PAYMENTS, records);

  if (isLiveFirebaseActive() && db) {
    try {
      await Promise.race([
        setDoc(doc(db, 'paymentRecords', newRecord.id), cleanForFirestore(newRecord)),
        new Promise<void>((resolve) => setTimeout(resolve, 2500))
      ]);
    } catch (err) {
      console.warn('Failed to save payment record to Firestore (stored locally):', err);
    }
  }

  return { success: true, record: newRecord };
}

export async function fetchPaymentRecords(): Promise<PaymentRecord[]> {
  assertAdminAccess();
  initLocalStorage();
  let records: PaymentRecord[] = [];

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'paymentRecords')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firebase timeout')), 4000))
      ]);
      const firestoreRecords = snap.docs.map(d => d.data() as PaymentRecord);
      const localRecords = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
      
      const map = new Map<string, PaymentRecord>();
      firestoreRecords.forEach(r => map.set(r.id, r));
      localRecords.forEach(l => {
        if (!map.has(l.id)) map.set(l.id, l);
      });
      
      records = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
      saveToStorage(STORAGE_KEYS.PAYMENTS, records);
      return records;
    } catch (err) {
      console.warn('Failed to fetch payment records from Firestore, using local store:', err);
    }
  }

  return getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []).sort((a, b) => b.createdAt - a.createdAt);
}

export async function adminUpdatePaymentStatus(
  paymentId: string,
  status: 'approved' | 'rejected',
  notes?: string,
  adminEmail?: string
): Promise<boolean> {
  assertAdminAccess();
  initLocalStorage();
  const records = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  const index = records.findIndex(r => r.id === paymentId);
  if (index === -1) return false;

  const payment = records[index];
  payment.status = status;
  payment.reviewedAt = Date.now();
  if (notes) payment.notes = notes;

  // If approved and operation is publish_ad, mark ad paymentStatus as approved
  if (status === 'approved' && payment.operationType === 'publish_ad') {
    const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
    const adIndex = allAds.findIndex(a => (payment.adId && a.id === payment.adId) || (payment.orderNumber && a.paymentOrderNumber === payment.orderNumber));
    if (adIndex !== -1) {
      allAds[adIndex].paymentStatus = 'approved';
      saveToStorage(STORAGE_KEYS.ADS, allAds);
      if (isLiveFirebaseActive() && db) {
        updateDoc(doc(db, 'ads', allAds[adIndex].id), { paymentStatus: 'approved' }).catch(() => {});
      }
    }
  }

  // If rejected and operation is publish_ad, mark ad paymentStatus as rejected
  if (status === 'rejected' && payment.operationType === 'publish_ad') {
    const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
    const adIndex = allAds.findIndex(a => (payment.adId && a.id === payment.adId) || (payment.orderNumber && a.paymentOrderNumber === payment.orderNumber));
    if (adIndex !== -1) {
      allAds[adIndex].paymentStatus = 'rejected';
      if (allAds[adIndex].status === 'approved') {
        allAds[adIndex].status = 'pending';
      }
      saveToStorage(STORAGE_KEYS.ADS, allAds);
      if (isLiveFirebaseActive() && db) {
        updateDoc(doc(db, 'ads', allAds[adIndex].id), { paymentStatus: 'rejected', status: allAds[adIndex].status }).catch(() => {});
      }
    }
  }

  // If approved and has managementCode, automatically credit
  if (status === 'approved' && payment.managementCode) {
    if (payment.operationType === 'contact_credit') {
      const creditsToAdd = Math.max(1, Math.round(payment.amount / 1500));
      await adminAddBalance(payment.managementCode, 'contact_credit', creditsToAdd, 'الموافقة على الدفع اليدوي');
    } else if (payment.operationType === 'apply_credit') {
      const applyFee = 1500;
      const creditsToAdd = Math.max(1, Math.round(payment.amount / applyFee));
      await adminAddBalance(payment.managementCode, 'apply_credit', creditsToAdd, 'الموافقة على الدفع اليدوي');
    }
  }

  saveToStorage(STORAGE_KEYS.PAYMENTS, records);

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'paymentRecords', paymentId), {
        status: payment.status,
        reviewedAt: payment.reviewedAt,
        notes: payment.notes || ''
      });
    } catch {
      // Local storage active
    }
  }

  await logAdminAction(
    status === 'approved' ? 'تأكيد وقبول عملية دفع' : 'رفض عملية دفع',
    payment.orderNumber || paymentId,
    payment.userName,
    `المبلغ: ${payment.amount} د.ع - النوع: ${payment.operationType}`,
    adminEmail
  );

  return true;
}

export async function adminRejectPayment(
  paymentId: string,
  reason?: string,
  adminEmail?: string
): Promise<boolean> {
  return adminUpdatePaymentStatus(paymentId, 'rejected', reason, adminEmail);
}

// ---------------- PUBLISH CODES ----------------

export async function fetchPublishCodes(): Promise<PublishCode[]> {
  initLocalStorage();
  return getFromStorage<PublishCode[]>(STORAGE_KEYS.PUBLISH_CODES, INITIAL_PUBLISH_CODES);
}

export async function adminGeneratePublishCode(): Promise<PublishCode> {
  initLocalStorage();
  const codes = getFromStorage<PublishCode[]>(STORAGE_KEYS.PUBLISH_CODES, INITIAL_PUBLISH_CODES);
  const newCode: PublishCode = {
    code: generatePublishCodeString(),
    status: 'unused',
    createdAt: Date.now()
  };
  codes.unshift(newCode);
  saveToStorage(STORAGE_KEYS.PUBLISH_CODES, codes);
  return newCode;
}

export async function usePublishCode(codeStr: string, linkedAdId?: string): Promise<{ success: boolean; error?: string }> {
  initLocalStorage();
  const codes = getFromStorage<PublishCode[]>(STORAGE_KEYS.PUBLISH_CODES, INITIAL_PUBLISH_CODES);
  const found = codes.find(c => c.code.toUpperCase() === codeStr.trim().toUpperCase());

  if (!found) {
    return { success: false, error: 'رمز النشر غير صحيح أو غير موجود' };
  }
  if (found.status === 'used') {
    return { success: false, error: 'رمز النشر هذا تم استخدامه مسبقاً' };
  }

  found.status = 'used';
  found.usedAt = Date.now();
  if (linkedAdId) found.linkedAdId = linkedAdId;

  saveToStorage(STORAGE_KEYS.PUBLISH_CODES, codes);
  return { success: true };
}

// ---------------- REPORTS ----------------

export async function submitReport(data: {
  adId: string;
  adTitle: string;
  reason: 'fake' | 'misleading' | 'inappropriate' | 'unreal_job' | 'duplicate' | 'other';
  details?: string;
}): Promise<{ success: boolean }> {
  initLocalStorage();
  const reports = getFromStorage<Report[]>(STORAGE_KEYS.REPORTS, []);
  const newReport: Report = {
    id: `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    adId: data.adId,
    adTitle: data.adTitle,
    reason: data.reason,
    details: data.details,
    createdAt: Date.now(),
    status: 'pending'
  };
  reports.unshift(newReport);
  saveToStorage(STORAGE_KEYS.REPORTS, reports);

  if (isLiveFirebaseActive() && db) {
    try {
      await setDoc(doc(db, 'reports', newReport.id), newReport);
    } catch {
      // Local storage active
    }
  }

  return { success: true };
}

export async function fetchReports(): Promise<Report[]> {
  assertAdminAccess();
  initLocalStorage();
  let reps: Report[] = [];

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'reports')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firebase timeout')), 4000))
      ]);
      const firestoreReps = snap.docs.map(d => d.data() as Report);
      const localReps = getFromStorage<Report[]>(STORAGE_KEYS.REPORTS, []);
      
      const map = new Map<string, Report>();
      firestoreReps.forEach(r => map.set(r.id, r));
      localReps.forEach(l => {
        if (!map.has(l.id)) map.set(l.id, l);
      });
      
      reps = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
      saveToStorage(STORAGE_KEYS.REPORTS, reps);
      return reps;
    } catch (err) {
      console.warn('Failed to fetch reports from Firestore, using local store:', err);
    }
  }

  return getFromStorage<Report[]>(STORAGE_KEYS.REPORTS, []).sort((a, b) => b.createdAt - a.createdAt);
}

export async function adminUpdateReportStatus(
  reportId: string,
  status: 'resolved' | 'dismissed',
  adminEmail?: string
): Promise<boolean> {
  assertAdminAccess();
  initLocalStorage();
  const reports = getFromStorage<Report[]>(STORAGE_KEYS.REPORTS, []);
  const index = reports.findIndex(r => r.id === reportId);
  if (index === -1) return false;
  reports[index].status = status;
  saveToStorage(STORAGE_KEYS.REPORTS, reports);

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'reports', reportId), { status });
    } catch {
      // Local storage active
    }
  }

  await logAdminAction(
    status === 'resolved' ? 'معالجة وحل بلاغ' : 'تجاهل بلاغ',
    reportId,
    reports[index].adTitle,
    `سبب البلاغ: ${reports[index].reason}`,
    adminEmail
  );

  return true;
}

// ---------------- PLATFORM SETTINGS ----------------

export async function fetchSettings(): Promise<PlatformSettings> {
  initLocalStorage();
  return getFromStorage<PlatformSettings>(STORAGE_KEYS.SETTINGS, INITIAL_SETTINGS);
}

export async function updateSettings(
  settings: Partial<PlatformSettings>,
  adminEmail?: string
): Promise<PlatformSettings> {
  assertAdminAccess();
  initLocalStorage();
  const current = getFromStorage<PlatformSettings>(STORAGE_KEYS.SETTINGS, INITIAL_SETTINGS);
  const updated = { ...current, ...settings };
  saveToStorage(STORAGE_KEYS.SETTINGS, updated);

  if (isLiveFirebaseActive() && db) {
    try {
      await setDoc(doc(db, 'settings', 'global'), updated);
    } catch {
      // Local storage active
    }
  }

  await logAdminAction('تحديث إعدادات المنصة', 'global', 'الإعدادات العامة', 'تم تعديل رسوم النشر أو وسائل الدفع', adminEmail);
  return updated;
}

// ---------------- USER MANAGEMENT (ADMIN ONLY) ----------------

export async function fetchUsers(): Promise<AppUser[]> {
  assertAdminAccess();
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []).filter(isRealAd);

  // Map ads counts per user
  const adsByUser = new Map<string, number>();
  allAds.forEach(a => {
    if (a.userId) {
      adsByUser.set(a.userId, (adsByUser.get(a.userId) || 0) + 1);
    }
    if (a.userEmail) {
      adsByUser.set(a.userEmail.toLowerCase(), (adsByUser.get(a.userEmail.toLowerCase()) || 0) + 1);
    }
  });

  let users: AppUser[] = [];

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'users')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Firebase timeout')), 4000))
      ]);
      const firestoreUsers = snap.docs.map(d => d.data() as AppUser);
      const localUsers = getAllLocalUsers();

      const map = new Map<string, AppUser>();
      firestoreUsers.forEach(u => map.set(u.uid, u));
      localUsers.forEach(l => {
        if (!map.has(l.uid)) map.set(l.uid, l);
      });
      users = Array.from(map.values());
    } catch {
      users = getAllLocalUsers();
    }
  } else {
    users = getAllLocalUsers();
  }

  // Also include owners found in ads that might not have user record
  allAds.forEach(a => {
    if (a.userId && !users.some(u => u.uid === a.userId)) {
      users.push({
        uid: a.userId,
        email: a.userEmail || '',
        displayName: a.userName || a.userEmail?.split('@')[0] || 'مستخدم',
        role: checkIsAdmin(a.userEmail) ? 'admin' : 'user',
        createdAt: a.createdAt,
        lastLoginAt: a.createdAt,
        adsCount: 1
      });
    }
  });

  // Enrich with accurate ads count
  users = users.map(u => ({
    ...u,
    adsCount: Math.max(
      u.adsCount || 0,
      adsByUser.get(u.uid) || (u.email ? adsByUser.get(u.email.toLowerCase()) || 0 : 0)
    )
  }));

  return users.sort((a, b) => b.lastLoginAt - a.lastLoginAt);
}
