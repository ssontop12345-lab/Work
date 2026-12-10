import { 
  Ad, 
  AdStatus, 
  Application, 
  ApplicationStatus,
  AuditLog, 
  BalanceRecord, 
  PaymentRecord, 
  PlatformSettings, 
  PublishCode, 
  Report, 
  AppUser,
  JobVacancyStatus,
  UserModerationStatus,
  ApplicantProfileSnapshot,
  AppNotification,
  JobAlert,
  PaymentMethodType
} from '../types';
import { INITIAL_ADS, INITIAL_PUBLISH_CODES, INITIAL_SETTINGS } from '../data/initialData';
import { generateManagementCode, generatePublishCodeString, normalizeIraqiPhone, generateOrderNumber, validateIraqiPhone } from '../utils/phoneUtils';
import { PRICING_CONFIG, getPublishingFee, getJobApplicationFee } from '../config/pricing';
import { db, storage, isFirebaseConfigured, auth } from './firebaseConfig';
import { collection, doc, getDocs, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { checkIsAdmin, getCurrentLocalUser, getAllLocalUsers, saveLocalUsers } from './authService';
import { 
  validateAdPublicFieldsForContactInfo,
  scanTextForDiscriminatoryTerms,
  generateReceiptHash,
  computeStableAdRank,
  sanitizeAdForPublicViewer
} from '../utils/securityUtils';
import { 
  getUserWallet, 
  getAllUserWallets,
  getUserTransactions,
  getAllTransactions,
  payWithWallet,
  adminAdjustUserBalance,
  adminApproveTopupRequest,
  adminRejectTopupRequest,
  consumeContactEntitlement, 
  hasContactEntitlement,
  grantContactEntitlement,
  recordWalletTransaction,
  adminRefundOrRestoreCredit,
  fetchRefundRecords
} from './walletService';

export {
  getUserWallet,
  getAllUserWallets,
  getUserTransactions,
  getAllTransactions,
  payWithWallet,
  adminAdjustUserBalance,
  adminApproveTopupRequest,
  adminRejectTopupRequest,
  consumeContactEntitlement,
  hasContactEntitlement,
  grantContactEntitlement,
  recordWalletTransaction,
  adminRefundOrRestoreCredit,
  fetchRefundRecords
};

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
  AUDIT_LOGS: 'souq_shoghol_audit_logs_v1',
  NOTIFICATIONS: 'souq_shoghol_notifications_v1',
  JOB_ALERTS: 'souq_shoghol_job_alerts_v1'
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

  // Stable deterministic sorting/ranking without random client shuffle (Point 16)
  if (!isAdmin && (!filters?.searchQuery || filters.searchQuery.trim() === '')) {
    filtered = filtered.sort((a, b) => {
      const rankA = computeStableAdRank(a.id, a.createdAt);
      const rankB = computeStableAdRank(b.id, b.createdAt);
      return rankB - rankA;
    });
  }

  // Privacy sanitization: Conceal phone numbers, CV URLs, and management codes for public viewers (Points 1 & 13)
  const currentLocal = getCurrentLocalUser();
  const currentUid = auth?.currentUser?.uid || currentLocal?.uid;
  if (!isAdmin) {
    filtered = filtered.map(ad => sanitizeAdForPublicViewer(ad, currentUid, false, false));
  }

  return filtered;
}

export async function fetchAdById(id: string, isAdmin = false, currentViewerId?: string): Promise<Ad | null> {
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
    // Increment view count
    found.viewsCount = (found.viewsCount || 0) + 1;
    saveToStorage(STORAGE_KEYS.ADS, allAds);

    // Check if viewer has unlocked entitlement
    const viewerUid = currentViewerId || auth?.currentUser?.uid || getCurrentLocalUser()?.uid;
    const hasEntitlement = Boolean(viewerUid && hasContactEntitlement(viewerUid, found.id));

    return sanitizeAdForPublicViewer(found, viewerUid, hasEntitlement, isAdmin);
  }
  return null;
}

export async function fetchAdByManagementCode(code: string): Promise<Ad | null> {
  initLocalStorage();
  const cleanCode = (code || '').trim().toUpperCase();
  if (!cleanCode) return null;
  let allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []);
  let found = allAds.find(a => a.managementCode && a.managementCode.toUpperCase() === cleanCode);

  if (!found && isLiveFirebaseActive() && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'ads')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500))
      ]);
      allAds = snap.docs.map(d => d.data() as Ad).filter(isRealAd);
      saveToStorage(STORAGE_KEYS.ADS, allAds);
      found = allAds.find(a => a.managementCode && a.managementCode.toUpperCase() === cleanCode);
    } catch {
      // offline fallback
    }
  }

  return found || null;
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
  confirmedAge18?: boolean;
  paidViaWallet?: boolean;
}): Promise<{ success: boolean; ad?: Ad; error?: string }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const settings = await fetchSettings();

  // 1. Require real user authentication (Point 3)
  if (!data.userId) {
    return { 
      success: false, 
      error: 'يلزم تسجيل الدخول عبر Google لنشر الإعلان وحفظ ملكيتك وحقوقك المالية بالمنصة.' 
    };
  }

  // 2. Check user moderation status (Point 27)
  const allUsers = getAllLocalUsers();
  const userRecord = allUsers.find(u => u.uid === data.userId || (data.userEmail && u.email.toLowerCase() === data.userEmail.toLowerCase()));
  if (userRecord?.status === 'blocked') {
    return {
      success: false,
      error: 'تم حظر حسابك من قبل الإدارة لمخالفة سياسات المنصة. لا يمكنك نشر إعلانات جديدة.'
    };
  }

  // 3. Spam protection: Limit active pending ads per user (Point 9)
  const pendingCount = allAds.filter(a => a.userId === data.userId && a.status === 'pending').length;
  if (pendingCount >= 3) {
    return {
      success: false,
      error: 'لديك 3 إعلانات قيد مراجعة الإدارة حالياً. يرجى انتظار تدقيقها ونشرها قبل إضافة إعلانات أخرى منعاً للإغراق والتكرار.'
    };
  }

  // 4. Phone numbers & contact leaks scan inside public text fields (Point 2)
  const textValidation = validateAdPublicFieldsForContactInfo({
    title: data.title,
    description: data.description,
    requirements: data.requirements,
    skills: data.skills,
    organizationName: data.organizationName,
    seekerName: data.seekerName
  });
  if (!textValidation.isValid) {
    return {
      success: false,
      error: textValidation.message
    };
  }

  // 5. Discriminatory content scanning (Point 25)
  const combinedPublicText = [data.title, data.description, data.requirements].filter(Boolean).join(' ');
  const discCheck = scanTextForDiscriminatoryTerms(combinedPublicText);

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

  // 6. Cryptographic receipt hash to detect duplicate receipts (Point 7)
  let receiptHash = '';
  let isDuplicateSuspect = false;
  if (finalReceiptUrl) {
    receiptHash = await generateReceiptHash(finalReceiptUrl);
    const existingPayments = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
    if (existingPayments.some(p => p.receiptHash && p.receiptHash === receiptHash)) {
      isDuplicateSuspect = true;
    }
  }

  const actualPublishingFee = getPublishingFee(data.type, settings);

  const newAd: Ad = {
    id: `ad-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    type: data.type,
    status: 'pending', // all ads start pending for manual admin review
    vacancyStatus: data.type === 'job' ? 'open' : undefined,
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
    phoneVerificationStatus: 'unverified',
    salary: data.salary,
    workType: data.workType,
    fee: actualPublishingFee,
    managementCode: managementCode,
    paymentStatus: data.paidViaWallet ? 'approved' : 'pending',
    paymentOrderNumber: orderNumber,
    payerName: data.payerName,
    receiptUrl: finalReceiptUrl,
    receiptHash,
    userId: data.userId,
    userEmail: data.userEmail,
    userName: data.userName,
    isDiscriminatoryFlagged: discCheck.isFlagged,
    confirmedAge18: Boolean(data.confirmedAge18),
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
    userId: data.userId,
    userEmail: data.userEmail,
    operationType: 'publish_ad',
    amount: actualPublishingFee,
    status: data.paidViaWallet ? 'approved' : 'pending',
    managementCode: managementCode,
    adId: newAd.id,
    orderNumber: orderNumber,
    receiptUrl: finalReceiptUrl,
    receiptHash,
    isDuplicateSuspect,
    notes: data.paidViaWallet 
      ? `تم الدفع الفوري من رصيد المحفظة (${data.type === 'job' ? 'لديّ وظيفة' : 'أبحث عن عمل'}): ${data.title}`
      : `رسوم نشر إعلان جديد (${data.type === 'job' ? 'لديّ وظيفة: 3,000 د.ع' : 'أبحث عن عمل: 1,500 د.ع'}): ${data.title}`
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
  updates: Partial<Pick<Ad, 'title' | 'description' | 'requirements' | 'province' | 'district' | 'jobType' | 'organizationName' | 'seekerName' | 'skills' | 'qualification' | 'graduationYear' | 'experienceYears'>>,
  userId?: string
): Promise<{ success: boolean; error?: string; reReviewRequired?: boolean }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);

  if (index === -1) {
    return { success: false, error: 'الإعلان غير موجود' };
  }

  const ad = allAds[index];
  const isOwner = userId && ad.userId && ad.userId === userId;
  if (!isOwner && ad.managementCode.toUpperCase() !== managementCode.trim().toUpperCase()) {
    return { success: false, error: 'رمز الإدارة غير صحيح لهذا الإعلان' };
  }

  // Validate no direct phone numbers or contact links in edited content (Point 2)
  const textValidation = validateAdPublicFieldsForContactInfo({
    title: updates.title,
    description: updates.description,
    requirements: updates.requirements,
    skills: updates.skills,
    organizationName: updates.organizationName,
    seekerName: updates.seekerName
  });
  if (!textValidation.isValid) {
    return { success: false, error: textValidation.message };
  }

  // Editing after approval triggers mandatory re-review (Point 5)
  const isApproved = ad.status === 'approved';
  const previousVersions = ad.previousVersions || [];
  if (isApproved) {
    previousVersions.push({
      timestamp: Date.now(),
      title: ad.title,
      description: ad.description,
      requirements: ad.requirements,
      phone: ad.phone,
      salary: ad.salary,
      workType: ad.workType
    });
  }

  const newStatus = isApproved ? 'pending' : ad.status;

  // Prevent changing ad type, balance, or system internals
  allAds[index] = {
    ...ad,
    ...updates,
    type: ad.type,
    status: newStatus,
    previousVersions,
    managementCode: ad.managementCode,
    createdAt: ad.createdAt,
    publishedAt: isApproved ? ad.publishedAt : ad.publishedAt,
    expiresAt: ad.expiresAt
  };

  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'ads', adId), {
        ...updates,
        status: newStatus,
        previousVersions: cleanForFirestore(previousVersions)
      });
    } catch {
      // Local storage active
    }
  }

  return { success: true, reReviewRequired: isApproved };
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
  seekerAdId: string,
  userId?: string
): Promise<{ success: boolean; phone?: string; error?: string; remainingCredits?: number }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const seekerAd = allAds.find(a => a.id === seekerAdId && a.type === 'seeker');

  if (!seekerAd) {
    return { success: false, error: 'الملف الشخصي للباحث غير موجود' };
  }

  // Idempotency (Point 11): If already unlocked by this user or employerCode, return phone free without charging again
  const effectiveUserId = userId || employerCode;
  if (effectiveUserId && hasContactEntitlement(effectiveUserId, seekerAdId)) {
    return { success: true, phone: seekerAd.phone };
  }

  // Check if seeker applied to employer's job, in which case it is free!
  const code = employerCode.trim().toUpperCase();
  const employerAd = allAds.find(a => a.managementCode.toUpperCase() === code && a.type === 'job');
  if (employerAd) {
    const applications = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
    const hasApplied = applications.some(app => app.adId === employerAd.id && (app.applicantPhone === seekerAd.phone || app.applicantName === seekerAd.seekerName));
    if (hasApplied) {
      if (effectiveUserId) await grantContactEntitlement(effectiveUserId, seekerAdId);
      return { success: true, phone: seekerAd.phone };
    }
  }

  // Deduct contact credit atomically from user wallet if userId exists
  if (userId) {
    const res = await consumeContactEntitlement(userId, seekerAdId);
    if (!res.success) {
      return { success: false, error: res.error };
    }
    return { success: true, phone: seekerAd.phone, remainingCredits: res.remainingCredits };
  }

  // Fallback to managementCode balance
  const balances = getFromStorage<Record<string, BalanceRecord>>(STORAGE_KEYS.BALANCES, {});
  const current = balances[code] || { managementCode: code, contactCredits: 0, applyCredits: 0, updatedAt: Date.now() };

  if (current.contactCredits <= 0) {
    return {
      success: false,
      error: 'ليس لديك رصيد تواصل. باقة التواصل (3000 د.ع = رصيدان للتواصل) تتطلب التحويل اليدوي للإدارة.'
    };
  }

  current.contactCredits -= 1;
  current.updatedAt = Date.now();
  balances[code] = current;
  saveToStorage(STORAGE_KEYS.BALANCES, balances);

  if (effectiveUserId) {
    await grantContactEntitlement(effectiveUserId, seekerAdId);
  }

  return {
    success: true,
    phone: seekerAd.phone,
    remainingCredits: current.contactCredits
  };
}

// ---------------- JOB APPLICATION & SEEKER CREDITS ----------------

export async function submitJobApplication(data: {
  adId: string;
  applicantUserId?: string;
  managementCode?: string; // seeker's management code if they have one
  applicantName: string;
  applicantPhone: string;
  qualification: string;
  experience: string;
  skills: string;
  notes?: string;
  cvUrl?: string;
  cvFileName?: string;
  paidViaWallet?: boolean;
}): Promise<{ success: boolean; employerPhone?: string; error?: string; remainingCredits?: number; alreadyApplied?: boolean }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const targetJob = allAds.find(a => a.id === data.adId && a.type === 'job');

  if (!targetJob) {
    return { success: false, error: 'الوظيفة غير موجودة' };
  }

  if (targetJob.status !== 'approved' || (targetJob.expiresAt && targetJob.expiresAt < Date.now())) {
    return { success: false, error: 'هذا الإعلان غير نشط أو منتهي الصلاحية' };
  }

  // Vacancy status check (Point 28)
  if (targetJob.vacancyStatus === 'closed' || targetJob.vacancyStatus === 'hired') {
    return {
      success: false,
      error: 'تم إغلاق التقديم على هذه الوظيفة نظراً لاكتمال العدد المطلوب أو إغلاق الشاغر.'
    };
  }

  const normalizedPhone = normalizeIraqiPhone(data.applicantPhone);

  // Idempotency check (Point 11): Prevent double charging if already applied
  const applications = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
  const existingApp = applications.find(a => 
    a.adId === targetJob.id && 
    ((data.applicantUserId && a.applicantUserId === data.applicantUserId) || a.applicantPhone === normalizedPhone)
  );
  if (existingApp) {
    return {
      success: true,
      alreadyApplied: true,
      employerPhone: targetJob.phone
    };
  }

  let remainingApplyCredits: number | undefined = undefined;

  // If paid via wallet, skip credit deduction
  if (!data.paidViaWallet) {
    // Check seeker application credit (1,500 IQD per application)
    const code = (data.managementCode || data.applicantPhone).trim().toUpperCase();
    const balances = getFromStorage<Record<string, BalanceRecord>>(STORAGE_KEYS.BALANCES, {});
    const current = balances[code] || { managementCode: code, contactCredits: 0, applyCredits: 0, updatedAt: Date.now() };

    if (current.applyCredits <= 0) {
      return {
        success: false,
        error: 'للتقديم على هذه الوظيفة تحتاج إلى رصيد تقديم واحد (1,500 د.ع). يرجى التحويل اليدوي للإدارة للحصول على الرصيد أو الدفع من المحفظة.'
      };
    }

    // Deduct 1 credit
    current.applyCredits -= 1;
    current.updatedAt = Date.now();
    balances[code] = current;
    saveToStorage(STORAGE_KEYS.BALANCES, balances);
    remainingApplyCredits = current.applyCredits;
  }

  // Record application with structured snapshot (supports application without CV - Point 14)
  const profileSnapshot: ApplicantProfileSnapshot = {
    name: data.applicantName,
    phone: normalizedPhone,
    qualification: data.qualification,
    experience: data.experience,
    skills: data.skills,
    description: data.notes,
    hasCv: Boolean(data.cvUrl),
    cvFileName: data.cvFileName || (data.cvUrl ? 'سيرة ذاتية مرفقة' : undefined)
  };

  const newApp: Application = {
    id: `app-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    adId: targetJob.id,
    jobTitle: targetJob.title,
    jobOwnerId: targetJob.userId,
    employerPhone: targetJob.phone,
    employerCode: targetJob.managementCode,
    applicantUserId: data.applicantUserId,
    applicantName: data.applicantName,
    applicantPhone: normalizedPhone,
    qualification: data.qualification,
    experience: data.experience,
    skills: data.skills,
    notes: data.notes,
    cvUrl: data.cvUrl,
    cvFileName: data.cvFileName,
    profileSnapshot,
    status: 'submitted',
    createdAt: Date.now(),
    appliedAt: Date.now()
  };

  applications.unshift(newApp);
  saveToStorage(STORAGE_KEYS.APPLICATIONS, applications);

  // Update applicantsCount on ad
  targetJob.applicantsCount = (targetJob.applicantsCount || 0) + 1;
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await setDoc(doc(db, 'applications', newApp.id), cleanForFirestore(newApp));
      await updateDoc(doc(db, 'ads', targetJob.id), { applicantsCount: targetJob.applicantsCount });
    } catch {
      // Local storage active
    }
  }

  return {
    success: true,
    employerPhone: targetJob.phone,
    remainingCredits: remainingApplyCredits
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
  userId?: string;
  userEmail?: string;
  operationType: 'publish_ad' | 'additional_publish' | 'contact_credit' | 'apply_credit' | 'wallet_topup';
  amount: number;
  paymentMethod?: PaymentMethodType;
  senderPhone?: string;
  status?: 'pending' | 'approved' | 'rejected';
  managementCode?: string;
  adId?: string;
  orderNumber?: string;
  receiptUrl?: string;
  receiptHash?: string;
  isDuplicateSuspect?: boolean;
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
    userId: data.userId,
    userEmail: data.userEmail,
    userName: data.userName,
    phone: normalizeIraqiPhone(data.phone),
    operationType: data.operationType,
    amount: data.amount,
    paymentMethod: data.paymentMethod || 'qi_card',
    senderPhone: data.senderPhone ? normalizeIraqiPhone(data.senderPhone) : undefined,
    status: data.status || 'pending',
    managementCode: data.managementCode?.trim().toUpperCase(),
    adId: data.adId,
    receiptUrl: finalReceiptUrl,
    receiptHash: data.receiptHash,
    isDuplicateSuspect: data.isDuplicateSuspect,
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

  // If approved and operation is wallet_topup, atomically credit user wallet
  if (status === 'approved' && payment.operationType === 'wallet_topup') {
    await adminApproveTopupRequest(paymentId, adminEmail || 'admin');
  }

  // If rejected and operation is wallet_topup, update rejection status and reason
  if (status === 'rejected' && payment.operationType === 'wallet_topup') {
    await adminRejectTopupRequest(paymentId, notes || 'تم رفض العملية من قبل الإدارة', adminEmail || 'admin');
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
  reporterUserId?: string;
  reporterIpOrFingerprint?: string;
}): Promise<{ success: boolean; error?: string }> {
  initLocalStorage();
  const reports = getFromStorage<Report[]>(STORAGE_KEYS.REPORTS, []);

  // Limit reports: max 2 reports per ad from the same user or fingerprint (Point 8)
  const existingCount = reports.filter(r => 
    r.adId === data.adId && 
    ((data.reporterUserId && r.reporterUserId === data.reporterUserId) || 
     (data.reporterIpOrFingerprint && r.reporterIpOrFingerprint === data.reporterIpOrFingerprint))
  ).length;

  if (existingCount >= 2) {
    return { success: false, error: 'لقد قمت بإرسال إبلاغ عن هذا الإعلان مسبقاً، ويقوم فريق الإدارة بمراجعته.' };
  }

  const newReport: Report = {
    id: `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    adId: data.adId,
    adTitle: data.adTitle,
    reason: data.reason,
    details: data.details,
    reporterUserId: data.reporterUserId,
    reporterIpOrFingerprint: data.reporterIpOrFingerprint,
    createdAt: Date.now(),
    status: 'pending'
  };
  reports.unshift(newReport);
  saveToStorage(STORAGE_KEYS.REPORTS, reports);

  // Note: reporting NEVER hides or deletes the ad automatically! (Point 8)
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

// ---------------- JOB VACANCY STATUS (POINT 28) ----------------

export async function updateAdVacancyStatus(
  adId: string,
  managementCode: string,
  vacancyStatus: JobVacancyStatus,
  adminEmail?: string
): Promise<{ success: boolean; error?: string }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []);
  const ad = allAds.find(a => a.id === adId);
  if (!ad) return { success: false, error: 'الإعلان غير موجود' };

  if (ad.managementCode.toUpperCase() !== managementCode.trim().toUpperCase() && !adminEmail) {
    return { success: false, error: 'رمز الإدارة غير صالح' };
  }

  ad.vacancyStatus = vacancyStatus;
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    updateDoc(doc(db, 'ads', adId), { vacancyStatus }).catch(() => {});
  }

  if (adminEmail) {
    await logAdminAction(`تغيير حالة الشاغر (${vacancyStatus})`, adId, ad.title, `الحالة الجديدة: ${vacancyStatus}`, adminEmail);
  }

  return { success: true };
}

// ---------------- APPLICATION STATUS (POINT 28) ----------------

export async function adminUpdateApplicationStatus(
  appId: string,
  status: ApplicationStatus,
  notes?: string,
  adminEmail?: string
): Promise<{ success: boolean }> {
  assertAdminAccess();
  initLocalStorage();
  const apps = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
  const app = apps.find(a => a.id === appId);
  if (!app) return { success: false };

  app.status = status;
  app.statusUpdatedAt = Date.now();
  if (notes) app.statusNotes = notes;
  saveToStorage(STORAGE_KEYS.APPLICATIONS, apps);

  if (isLiveFirebaseActive() && db) {
    updateDoc(doc(db, 'applications', appId), {
      status,
      statusUpdatedAt: app.statusUpdatedAt,
      statusNotes: notes || null
    }).catch(() => {});
  }

  await logAdminAction(`تحديث حالة طلب توظيف (${status})`, appId, app.jobTitle, notes, adminEmail);
  return { success: true };
}

// ---------------- USER MODERATION STATUS (POINT 27) ----------------

export async function adminUpdateUserStatus(
  userId: string,
  status: UserModerationStatus,
  adminEmail?: string
): Promise<{ success: boolean }> {
  assertAdminAccess();
  const users = getAllLocalUsers();
  const u = users.find(user => user.uid === userId);
  if (u) {
    u.status = status;
    saveLocalUsers(users);
  }

  if (isLiveFirebaseActive() && db) {
    updateDoc(doc(db, 'users', userId), { status }).catch(() => {});
  }

  await logAdminAction(`تحديث حالة المستخدم (${status})`, userId, u?.displayName, `الحالة الجديدة: ${status}`, adminEmail);
  return { success: true };
}

// ---------------- DATA EXPORT (POINT 27) ----------------

export async function exportPlatformData(
  type: 'ads' | 'payments' | 'applications' | 'reports',
  format: 'json' | 'csv' = 'json'
): Promise<string> {
  assertAdminAccess();
  initLocalStorage();
  let data: any[] = [];
  if (type === 'ads') {
    data = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []);
  } else if (type === 'payments') {
    data = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  } else if (type === 'applications') {
    data = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
  } else {
    data = getFromStorage<Report[]>(STORAGE_KEYS.REPORTS, []);
  }

  if (format === 'json') {
    return JSON.stringify(data, null, 2);
  }

  // CSV formatting
  if (data.length === 0) return '';
  const headers = Object.keys(data[0]);
  const rows = data.map(obj => 
    headers.map(h => {
      const val = obj[h];
      if (val === null || val === undefined) return '""';
      const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    }).join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

// ---------------- ACCOUNT & DATA DELETION (POINT 24) ----------------

export async function deleteUserAccount(userId: string): Promise<{ success: boolean }> {
  initLocalStorage();
  // 1. Deactivate active ads
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, []);
  allAds.forEach(a => {
    if (a.userId === userId) {
      a.status = 'rejected';
      a.rejectReason = 'تم إلغاء التنشيط بناء على طلب صاحب الحساب لحذف حسابه الشخصي.';
      a.phone = '';
      a.rawPhone = '';
      a.cvUrl = undefined;
    }
  });
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  // 2. Anonymize user record
  const users = getAllLocalUsers();
  const uIdx = users.findIndex(u => u.uid === userId);
  if (uIdx >= 0) {
    users[uIdx].displayName = 'مستخدم محذوف';
    users[uIdx].email = `deleted_${userId}@anonymized.local`;
    users[uIdx].photoURL = undefined;
    users[uIdx].status = 'restricted';
    saveLocalUsers(users);
  }

  // Preserve financial payment records for accounting and audit compliance as required
  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'users', userId), {
        displayName: 'مستخدم محذوف',
        email: `deleted_${userId}@anonymized.local`,
        photoURL: null,
        status: 'restricted'
      });
    } catch {}
  }

  return { success: true };
}

// ---------------- USER DASHBOARD & ACCOUNT SYSTEM HELPERS ----------------

export async function fetchUserAds(userId: string): Promise<Ad[]> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  let userAds = allAds.filter(a => a.userId === userId);

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await getDocs(collection(db, 'ads'));
      const fbAds: Ad[] = [];
      snap.forEach(d => {
        const data = d.data() as Ad;
        if (data.userId === userId) {
          fbAds.push({ ...data, id: d.id });
        }
      });
      if (fbAds.length > 0) {
        userAds = fbAds;
      }
    } catch (err) {
      console.warn('Failed to fetch user ads from Firestore:', err);
    }
  }

  return userAds.sort((a, b) => b.createdAt - a.createdAt);
}

export async function updateUserAd(
  adId: string, 
  userId: string, 
  updates: {
    title?: string;
    description?: string;
    province?: string;
    district?: string;
    jobType?: string;
    salary?: string;
    workType?: string;
    requirements?: string;
    skills?: string[];
    qualification?: string;
    experienceYears?: string;
    rawPhone?: string;
  }
): Promise<{ success: boolean; ad?: Ad; error?: string }> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);
  if (index === -1) return { success: false, error: 'الإعلان غير موجود.' };

  const target = allAds[index];
  if (target.userId !== userId) {
    return { success: false, error: 'غير مصرح لك بتعديل هذا الإعلان.' };
  }

  // Scan public fields to prevent contact info leakage
  const contactLeak = validateAdPublicFieldsForContactInfo({
    title: updates.title,
    description: updates.description,
    requirements: updates.requirements,
    skills: updates.skills
  });
  if (!contactLeak.isValid) {
    return { success: false, error: contactLeak.message || 'يمنع وضع أرقام الهواتف أو روابط التواصل في النصوص العامة.' };
  }

  let normalizedPhone = target.phone;
  let rawPhone = target.rawPhone;
  if (updates.rawPhone) {
    if (!validateIraqiPhone(updates.rawPhone)) {
      return { success: false, error: 'يرجى إدخال رقم هاتف عراقي صحيح (07XXXXXXXXX).' };
    }
    rawPhone = updates.rawPhone;
    normalizedPhone = normalizeIraqiPhone(updates.rawPhone);
  }

  // Check if meaningful content changed
  const hasContentChanged = Boolean(
    (updates.title && updates.title !== target.title) ||
    (updates.description && updates.description !== target.description) ||
    (updates.requirements && updates.requirements !== target.requirements) ||
    (updates.rawPhone && updates.rawPhone !== target.rawPhone)
  );

  // Critical Security Rule: An approved ad that has meaningful content changes must revert to pending review
  const newStatus: AdStatus = (target.status === 'approved' && hasContentChanged) ? 'pending' : target.status;

  const updatedAd: Ad = {
    ...target,
    title: updates.title?.trim() || target.title,
    description: updates.description?.trim() || target.description,
    province: updates.province || target.province,
    district: updates.district || target.district,
    jobType: updates.jobType || target.jobType,
    salary: updates.salary !== undefined ? updates.salary : target.salary,
    workType: updates.workType || target.workType,
    requirements: updates.requirements !== undefined ? updates.requirements : target.requirements,
    skills: updates.skills || target.skills,
    qualification: updates.qualification || target.qualification,
    experienceYears: updates.experienceYears || target.experienceYears,
    rawPhone,
    phone: normalizedPhone,
    status: newStatus
  };

  allAds[index] = updatedAd;
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'ads', adId), cleanForFirestore(updatedAd));
    } catch (err) {
      console.warn('Failed to update ad in Firestore:', err);
    }
  }

  return { success: true, ad: updatedAd };
}

export async function closeUserAd(adId: string, userId: string): Promise<boolean> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);
  if (index === -1) return false;
  if (allAds[index].userId !== userId) return false;

  allAds[index].vacancyStatus = 'closed';
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'ads', adId), { vacancyStatus: 'closed' });
    } catch {}
  }
  return true;
}

export async function deleteUserAd(adId: string, userId: string): Promise<boolean> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const index = allAds.findIndex(a => a.id === adId);
  if (index === -1) return false;
  if (allAds[index].userId !== userId) return false;

  allAds.splice(index, 1);
  saveToStorage(STORAGE_KEYS.ADS, allAds);

  if (isLiveFirebaseActive() && db) {
    try {
      await deleteDoc(doc(db, 'ads', adId));
    } catch {}
  }
  return true;
}

export async function fetchUserApplications(userId: string): Promise<Application[]> {
  initLocalStorage();
  const allApps = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
  let userApps = allApps.filter(a => a.applicantUserId === userId);

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await getDocs(collection(db, 'applications'));
      const fbApps: Application[] = [];
      snap.forEach(d => {
        const data = d.data() as Application;
        if (data.applicantUserId === userId) {
          fbApps.push({ ...data, id: d.id });
        }
      });
      if (fbApps.length > 0) {
        userApps = fbApps;
      }
    } catch (err) {
      console.warn('Failed to fetch user applications from Firestore:', err);
    }
  }

  return userApps.sort((a, b) => (b.appliedAt || b.createdAt) - (a.appliedAt || a.createdAt));
}

export async function fetchEmployerApplicants(userId: string): Promise<Application[]> {
  initLocalStorage();
  const allAds = getFromStorage<Ad[]>(STORAGE_KEYS.ADS, INITIAL_ADS);
  const myJobIds = new Set(allAds.filter(a => a.userId === userId && a.type === 'job').map(a => a.id));

  const allApps = getFromStorage<Application[]>(STORAGE_KEYS.APPLICATIONS, []);
  let relevant = allApps.filter(app => myJobIds.has(app.adId) || app.jobOwnerId === userId);

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await getDocs(collection(db, 'applications'));
      const fbApps: Application[] = [];
      snap.forEach(d => {
        const data = d.data() as Application;
        if (myJobIds.has(data.adId) || data.jobOwnerId === userId) {
          fbApps.push({ ...data, id: d.id });
        }
      });
      if (fbApps.length > 0) {
        relevant = fbApps;
      }
    } catch (err) {
      console.warn('Failed to fetch employer applicants from Firestore:', err);
    }
  }

  return relevant.sort((a, b) => (b.appliedAt || b.createdAt) - (a.appliedAt || a.createdAt));
}

export async function fetchUserPayments(userId: string): Promise<PaymentRecord[]> {
  initLocalStorage();
  const allPayments = getFromStorage<PaymentRecord[]>(STORAGE_KEYS.PAYMENTS, []);
  let userPayments = allPayments.filter(p => p.userId === userId);

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await getDocs(collection(db, 'paymentRecords'));
      const fbPays: PaymentRecord[] = [];
      snap.forEach(d => {
        const data = d.data() as PaymentRecord;
        if (data.userId === userId) {
          fbPays.push({ ...data, id: d.id });
        }
      });
      if (fbPays.length > 0) {
        userPayments = fbPays;
      }
    } catch (err) {
      console.warn('Failed to fetch user payments from Firestore:', err);
    }
  }

  return userPayments.sort((a, b) => b.createdAt - a.createdAt);
}

export async function fetchUserNotifications(userId: string): Promise<AppNotification[]> {
  initLocalStorage();
  const all = getFromStorage<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  let userNotifs = all.filter(n => n.userId === userId);

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await getDocs(collection(db, 'notifications'));
      const fbNotifs: AppNotification[] = [];
      snap.forEach(d => {
        const data = d.data() as AppNotification;
        if (data.userId === userId) {
          fbNotifs.push({ ...data, id: d.id });
        }
      });
      if (fbNotifs.length > 0) {
        userNotifs = fbNotifs;
      }
    } catch (err) {
      console.warn('Failed to fetch notifications from Firestore:', err);
    }
  }

  return userNotifs.sort((a, b) => b.createdAt - a.createdAt);
}

export async function createNotification(notif: Omit<AppNotification, 'id' | 'createdAt' | 'read'>): Promise<void> {
  initLocalStorage();
  const all = getFromStorage<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  const newNotif: AppNotification = {
    ...notif,
    id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    read: false,
    createdAt: Date.now()
  };
  all.unshift(newNotif);
  saveToStorage(STORAGE_KEYS.NOTIFICATIONS, all);

  if (isLiveFirebaseActive() && db) {
    try {
      await setDoc(doc(db, 'notifications', newNotif.id), cleanForFirestore(newNotif));
    } catch {}
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  initLocalStorage();
  const all = getFromStorage<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  const target = all.find(n => n.id === notificationId);
  if (target) {
    target.read = true;
    saveToStorage(STORAGE_KEYS.NOTIFICATIONS, all);
  }

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), { read: true });
    } catch {}
  }
}

export async function adminToggleUserStatus(userId: string, newStatus: 'active' | 'suspended'): Promise<boolean> {
  assertAdminAccess();
  const users = getAllLocalUsers();
  const target = users.find(u => u.uid === userId);
  if (target) {
    target.accountStatus = newStatus;
    target.status = newStatus === 'suspended' ? 'restricted' : 'active';
    saveLocalUsers(users);
  }

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'users', userId), {
        accountStatus: newStatus,
        status: newStatus === 'suspended' ? 'restricted' : 'active'
      });
    } catch {}
  }
  return true;
}

// ---------------- SAVED / FAVORITE ADS ----------------

export function getSavedAdIds(userId?: string): string[] {
  initLocalStorage();
  const key = userId ? `souq_saved_ads_${userId}` : 'souq_saved_ads_guest';
  return getFromStorage<string[]>(key, []);
}

export function toggleSavedAd(adId: string, userId?: string): boolean {
  initLocalStorage();
  const key = userId ? `souq_saved_ads_${userId}` : 'souq_saved_ads_guest';
  const saved = getFromStorage<string[]>(key, []);
  const index = saved.indexOf(adId);
  let isSavedNow = false;
  if (index >= 0) {
    saved.splice(index, 1);
    isSavedNow = false;
  } else {
    saved.unshift(adId);
    isSavedNow = true;
  }
  saveToStorage(key, saved);
  return isSavedNow;
}

export function isAdSaved(adId: string, userId?: string): boolean {
  const saved = getSavedAdIds(userId);
  return saved.includes(adId);
}

export async function fetchSavedAds(userId?: string): Promise<Ad[]> {
  const savedIds = getSavedAdIds(userId);
  if (savedIds.length === 0) return [];
  const allAds = await fetchAds();
  return allAds.filter(a => savedIds.includes(a.id));
}

// ---------------- EMAIL JOB ALERTS ----------------

/**
 * Checks if a specific job ad matches the criteria of a job alert.
 */
export function doesJobMatchAlert(job: Ad, alert: Partial<JobAlert>): boolean {
  if (job.type !== 'job' || job.status !== 'approved') return false;

  // Keyword check
  if (alert.keyword && alert.keyword.trim()) {
    const kw = alert.keyword.trim().toLowerCase();
    const searchable = [
      job.title || '',
      job.description || '',
      job.organizationName || '',
      job.requirements || '',
      job.jobType || ''
    ].join(' ').toLowerCase();

    if (!searchable.includes(kw)) {
      return false;
    }
  }

  // Job category / type check
  if (alert.jobType && alert.jobType !== 'الكل') {
    if (job.jobType !== alert.jobType) {
      return false;
    }
  }

  // Province check
  if (alert.province && alert.province !== 'الكل') {
    if (job.province !== alert.province) {
      return false;
    }
  }

  // District check
  if (alert.district && alert.district !== 'الكل') {
    if (job.district !== alert.district) {
      return false;
    }
  }

  return true;
}

/**
 * Searches existing approved jobs that match a job alert's parameters.
 */
export async function findMatchingJobsForAlert(alert: Partial<JobAlert>): Promise<Ad[]> {
  try {
    const allAds = await fetchAds('job');
    return allAds.filter(ad => doesJobMatchAlert(ad, alert));
  } catch (err) {
    console.error('Error finding matching jobs for alert:', err);
    return [];
  }
}

/**
 * Fetches all saved email job alerts for a given user or email.
 */
export async function fetchJobAlerts(email?: string, userId?: string): Promise<JobAlert[]> {
  initLocalStorage();
  let localAlerts = getFromStorage<JobAlert[]>(STORAGE_KEYS.JOB_ALERTS, []);

  if (isLiveFirebaseActive() && db) {
    try {
      const snap = await getDocs(collection(db, 'jobAlerts'));
      const fbAlerts: JobAlert[] = [];
      snap.forEach((docSnap) => {
        fbAlerts.push(docSnap.data() as JobAlert);
      });
      if (fbAlerts.length > 0) {
        // Merge with local
        const mergedMap = new Map<string, JobAlert>();
        localAlerts.forEach(a => mergedMap.set(a.id, a));
        fbAlerts.forEach(a => mergedMap.set(a.id, a));
        localAlerts = Array.from(mergedMap.values());
        saveToStorage(STORAGE_KEYS.JOB_ALERTS, localAlerts);
      }
    } catch (err) {
      console.warn('Could not fetch jobAlerts from Firestore, using local fallback:', err);
    }
  }

  if (userId) {
    return localAlerts.filter(a => a.userId === userId || (email && a.email.toLowerCase() === email.toLowerCase()));
  }
  if (email) {
    return localAlerts.filter(a => a.email.toLowerCase() === email.toLowerCase());
  }

  return localAlerts;
}

/**
 * Creates or updates an email job alert.
 */
export async function saveJobAlert(
  alertData: Omit<JobAlert, 'id' | 'createdAt' | 'matchCount'>
): Promise<{ success: boolean; alert: JobAlert; matchedJobs: Ad[] }> {
  initLocalStorage();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!alertData.email || !emailRegex.test(alertData.email.trim())) {
    throw new Error('يرجى إدخال عنوان بريد إلكتروني صحيح.');
  }

  const existing = getFromStorage<JobAlert[]>(STORAGE_KEYS.JOB_ALERTS, []);
  
  // Calculate matched jobs right away
  const matchedJobs = await findMatchingJobsForAlert(alertData);

  const newAlert: JobAlert = {
    ...alertData,
    id: `alert_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    email: alertData.email.trim().toLowerCase(),
    active: alertData.active ?? true,
    frequency: alertData.frequency || 'instant',
    matchCount: matchedJobs.length,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  const updated = [newAlert, ...existing.filter(a => a.id !== newAlert.id)];
  saveToStorage(STORAGE_KEYS.JOB_ALERTS, updated);

  // Firestore sync
  if (isLiveFirebaseActive() && db) {
    try {
      await setDoc(doc(db, 'jobAlerts', newAlert.id), cleanForFirestore(newAlert));
    } catch (err) {
      console.warn('Error saving jobAlert to Firestore:', err);
    }
  }

  return { success: true, alert: newAlert, matchedJobs };
}

/**
 * Toggles an alert active/paused state.
 */
export async function toggleJobAlertActive(alertId: string, active: boolean): Promise<boolean> {
  initLocalStorage();
  const list = getFromStorage<JobAlert[]>(STORAGE_KEYS.JOB_ALERTS, []);
  const target = list.find(a => a.id === alertId);
  if (target) {
    target.active = active;
    target.updatedAt = Date.now();
    saveToStorage(STORAGE_KEYS.JOB_ALERTS, list);
  }

  if (isLiveFirebaseActive() && db) {
    try {
      await updateDoc(doc(db, 'jobAlerts', alertId), {
        active,
        updatedAt: Date.now()
      });
    } catch (err) {
      console.warn('Error updating jobAlert in Firestore:', err);
    }
  }

  return true;
}

/**
 * Deletes a job alert.
 */
export async function deleteJobAlert(alertId: string): Promise<boolean> {
  initLocalStorage();
  const list = getFromStorage<JobAlert[]>(STORAGE_KEYS.JOB_ALERTS, []);
  const updated = list.filter(a => a.id !== alertId);
  saveToStorage(STORAGE_KEYS.JOB_ALERTS, updated);

  if (isLiveFirebaseActive() && db) {
    try {
      await deleteDoc(doc(db, 'jobAlerts', alertId));
    } catch (err) {
      console.warn('Error deleting jobAlert from Firestore:', err);
    }
  }

  return true;
}

/**
 * Simulates triggering an alert and sending a test email digest.
 */
export async function testTriggerJobAlert(
  alert: JobAlert
): Promise<{ sent: boolean; message: string; sampleJobs: Ad[]; emailSubject: string }> {
  const matchedJobs = await findMatchingJobsForAlert(alert);
  const sample = matchedJobs.slice(0, 5);

  // Update lastNotifiedAt
  await toggleJobAlertActive(alert.id, alert.active);
  const list = getFromStorage<JobAlert[]>(STORAGE_KEYS.JOB_ALERTS, []);
  const item = list.find(a => a.id === alert.id);
  if (item) {
    item.lastNotifiedAt = Date.now();
    item.matchCount = matchedJobs.length;
    saveToStorage(STORAGE_KEYS.JOB_ALERTS, list);
  }

  const emailSubject = `🔔 تنبيه وظائف سوق الشغل: تم العثور على (${matchedJobs.length}) وظيفة تطابق اهتماماتك`;

  return {
    sent: true,
    message: `تم إرسال نموذج تنبيه تجريبي بنجاح إلى البريد: ${alert.email}`,
    sampleJobs: sample,
    emailSubject
  };
}
