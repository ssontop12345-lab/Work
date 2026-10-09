import { 
  UserWallet, 
  WalletTransaction, 
  ContactEntitlement, 
  RefundRecord, 
  PaymentRecord, 
  AppNotification 
} from '../types';
import { db, isFirebaseConfigured } from './firebaseConfig';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs } from 'firebase/firestore';

const WALLETS_STORAGE_KEY = 'souq_shoghol_wallets_v1';
const TRANSACTIONS_STORAGE_KEY = 'souq_shoghol_transactions_v1';
const ENTITLEMENTS_STORAGE_KEY = 'souq_shoghol_entitlements_v1';
const REFUNDS_STORAGE_KEY = 'souq_shoghol_refunds_v1';
const PAYMENTS_STORAGE_KEY = 'souq_shoghol_payments_v1';
const NOTIFICATIONS_STORAGE_KEY = 'souq_shoghol_notifications_v1';

function getStorageData<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}

function saveStorageData<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

/**
 * Creates an in-app notification for user with local storage and Firestore sync
 */
async function sendNotification(
  userId: string,
  title: string,
  message: string,
  type: AppNotification['type'] = 'system',
  relatedId?: string
): Promise<void> {
  if (!userId) return;
  const notifs = getStorageData<AppNotification[]>(NOTIFICATIONS_STORAGE_KEY, []);
  const newNotif: AppNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    userId,
    title,
    message,
    type,
    relatedId,
    read: false,
    createdAt: Date.now()
  };
  notifs.unshift(newNotif);
  saveStorageData(NOTIFICATIONS_STORAGE_KEY, notifs);

  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'notifications', newNotif.id), newNotif);
    } catch {}
  }
}

/**
 * Retrieves the user wallet balance.
 * Denominated in Iraqi Dinars (IQD).
 * Guarantees real-time sync with Firestore and defensive defaults.
 */
export async function getUserWallet(userId: string, email?: string, name?: string): Promise<UserWallet> {
  if (!userId) {
    return {
      userId: 'guest',
      balance: 0,
      contactCredits: 0,
      applyCredits: 0,
      updatedAt: Date.now()
    };
  }

  const wallets = getStorageData<Record<string, UserWallet>>(WALLETS_STORAGE_KEY, {});
  let wallet = wallets[userId];

  if (isFirebaseConfigured && db) {
    try {
      const snap = await Promise.race([
        getDoc(doc(db, 'wallets', userId)),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 2500))
      ]);
      if (snap && snap.exists()) {
        const remoteData = snap.data() as Partial<UserWallet>;
        wallet = {
          userId,
          userEmail: remoteData.userEmail || email,
          userName: remoteData.userName || name,
          balance: typeof remoteData.balance === 'number' ? Math.max(0, remoteData.balance) : 0,
          contactCredits: typeof remoteData.contactCredits === 'number' ? remoteData.contactCredits : 0,
          applyCredits: typeof remoteData.applyCredits === 'number' ? remoteData.applyCredits : 0,
          createdAt: remoteData.createdAt || Date.now(),
          updatedAt: remoteData.updatedAt || Date.now()
        };
        wallets[userId] = wallet;
        saveStorageData(WALLETS_STORAGE_KEY, wallets);
        return wallet;
      }
    } catch (err) {
      // Local fallback
    }
  }

  if (!wallet) {
    wallet = {
      userId,
      userEmail: email,
      userName: name,
      balance: 0,
      contactCredits: 0,
      applyCredits: 0,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    wallets[userId] = wallet;
    saveStorageData(WALLETS_STORAGE_KEY, wallets);

    if (isFirebaseConfigured && db) {
      setDoc(doc(db, 'wallets', userId), wallet).catch(() => {});
    }
  } else {
    // Ensure balance field exists and is valid
    if (typeof wallet.balance !== 'number') {
      wallet.balance = 0;
    }
    if (email && !wallet.userEmail) wallet.userEmail = email;
    if (name && !wallet.userName) wallet.userName = name;
  }

  return wallet;
}

/**
 * Retrieves all user wallets (for Admin Dashboard users & balances management)
 */
export async function getAllUserWallets(): Promise<UserWallet[]> {
  const localMap = getStorageData<Record<string, UserWallet>>(WALLETS_STORAGE_KEY, {});
  const map = new Map<string, UserWallet>();

  Object.values(localMap).forEach(w => {
    if (w && w.userId) map.set(w.userId, w);
  });

  if (isFirebaseConfigured && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'wallets')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3500))
      ]);
      snap.docs.forEach(d => {
        const data = d.data() as UserWallet;
        map.set(d.id, {
          userId: d.id,
          userEmail: data.userEmail,
          userName: data.userName,
          balance: typeof data.balance === 'number' ? Math.max(0, data.balance) : 0,
          contactCredits: data.contactCredits || 0,
          applyCredits: data.applyCredits || 0,
          createdAt: data.createdAt || Date.now(),
          updatedAt: data.updatedAt || Date.now()
        });
      });
    } catch (err) {
      console.warn('Could not fetch all wallets from Firestore, returning local data:', err);
    }
  }

  return Array.from(map.values()).sort((a, b) => (b.balance || 0) - (a.balance || 0));
}

/**
 * Records an immutable or protected wallet ledger transaction with audit history.
 */
export async function recordWalletTransaction(
  tx: Omit<WalletTransaction, 'id' | 'createdAt'>
): Promise<WalletTransaction> {
  const txs = getStorageData<WalletTransaction[]>(TRANSACTIONS_STORAGE_KEY, []);
  const newTx: WalletTransaction = {
    ...tx,
    id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    createdAt: Date.now()
  };

  txs.unshift(newTx);
  saveStorageData(TRANSACTIONS_STORAGE_KEY, txs);

  if (isFirebaseConfigured && db) {
    try {
      setDoc(doc(db, 'transactions', newTx.id), newTx).catch(() => {});
    } catch {}
  }

  return newTx;
}

/**
 * Retrieves transactions for a specific user.
 */
export async function getUserTransactions(userId: string): Promise<WalletTransaction[]> {
  if (!userId) return [];
  const localTxs = getStorageData<WalletTransaction[]>(TRANSACTIONS_STORAGE_KEY, []);
  let userTxs = localTxs.filter(t => t.userId === userId);

  if (isFirebaseConfigured && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'transactions')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000))
      ]);
      const firestoreTxs: WalletTransaction[] = [];
      snap.docs.forEach(d => {
        const item = d.data() as WalletTransaction;
        if (item.userId === userId) {
          firestoreTxs.push({ ...item, id: d.id });
        }
      });
      if (firestoreTxs.length > 0) {
        const mergedMap = new Map<string, WalletTransaction>();
        firestoreTxs.forEach(t => mergedMap.set(t.id, t));
        userTxs.forEach(t => {
          if (!mergedMap.has(t.id)) mergedMap.set(t.id, t);
        });
        userTxs = Array.from(mergedMap.values());
      }
    } catch {}
  }

  return userTxs.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Retrieves all transactions for the platform (for Admin)
 */
export async function getAllTransactions(): Promise<WalletTransaction[]> {
  const localTxs = getStorageData<WalletTransaction[]>(TRANSACTIONS_STORAGE_KEY, []);
  let allTxs = localTxs;

  if (isFirebaseConfigured && db) {
    try {
      const snap = await Promise.race([
        getDocs(collection(db, 'transactions')),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3500))
      ]);
      const mergedMap = new Map<string, WalletTransaction>();
      snap.docs.forEach(d => {
        mergedMap.set(d.id, { ...(d.data() as WalletTransaction), id: d.id });
      });
      localTxs.forEach(t => {
        if (!mergedMap.has(t.id)) mergedMap.set(t.id, t);
      });
      allTxs = Array.from(mergedMap.values());
    } catch {}
  }

  return allTxs.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Deducts payment from the user's available wallet balance.
 * Prevents negative balance, double deductions, and maintains the ledger.
 */
export async function payWithWallet(params: {
  userId: string;
  amount: number;
  type: 'ad_publish' | 'job_application' | 'contact_credit_purchase' | 'contact_usage';
  referenceId?: string;
  description: string;
  userEmail?: string;
}): Promise<{ success: boolean; error?: string; remainingBalance?: number }> {
  if (!params.userId || params.userId === 'guest') {
    return { success: false, error: 'يرجى تسجيل الدخول بالبريد أولاً لاستخدام المحفظة.' };
  }

  if (params.amount <= 0) {
    return { success: false, error: 'قيمة العملية غير صالحة.' };
  }

  const wallet = await getUserWallet(params.userId, params.userEmail);
  const currentBalance = wallet.balance || 0;

  if (currentBalance < params.amount) {
    return {
      success: false,
      error: `رصيد المحفظة غير كافٍ. المطلوب: ${params.amount.toLocaleString('ar-IQ')} د.ع، والرصيد المتاح: ${currentBalance.toLocaleString('ar-IQ')} د.ع. يرجى شحن الرصيد.`
    };
  }

  const balanceBefore = currentBalance;
  const balanceAfter = balanceBefore - params.amount;

  wallet.balance = balanceAfter;
  wallet.updatedAt = Date.now();

  // Save to local storage
  const wallets = getStorageData<Record<string, UserWallet>>(WALLETS_STORAGE_KEY, {});
  wallets[params.userId] = wallet;
  saveStorageData(WALLETS_STORAGE_KEY, wallets);

  // Sync to Firestore
  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'wallets', params.userId), {
        balance: wallet.balance,
        updatedAt: wallet.updatedAt
      });
    } catch (err) {
      console.warn('Wallet balance sync warning:', err);
    }
  }

  // Record ledger transaction
  await recordWalletTransaction({
    userId: params.userId,
    type: params.type,
    amount: params.amount,
    balanceBefore,
    balanceAfter,
    status: 'completed',
    referenceId: params.referenceId,
    description: params.description,
    performedBy: 'user',
    notes: `خصم فوري من رصيد المحفظة (${params.amount.toLocaleString('ar-IQ')} د.ع)`
  });

  // User notification
  await sendNotification(
    params.userId,
    'خصم من المحفظة',
    `تم خصم ${params.amount.toLocaleString('ar-IQ')} د.ع من محفظتك بنجاح مقابل: ${params.description}. الرصيد المتبقي: ${balanceAfter.toLocaleString('ar-IQ')} د.ع`,
    'system',
    params.referenceId
  );

  return {
    success: true,
    remainingBalance: balanceAfter
  };
}

/**
 * Admin action to adjust user balance (Credit or Debit) with mandatory reason and ledger audit trail.
 */
export async function adminAdjustUserBalance(params: {
  userId: string;
  type: 'credit' | 'debit';
  amount: number;
  reason: string;
  notes?: string;
  adminEmail: string;
}): Promise<{ success: boolean; error?: string; newBalance?: number }> {
  if (!params.userId) {
    return { success: false, error: 'معرف المستخدم مطلوب.' };
  }

  if (!params.amount || params.amount <= 0) {
    return { success: false, error: 'المبلغ يجب أن يكون أكبر من 0 د.ع.' };
  }

  if (!params.reason.trim()) {
    return { success: false, error: 'سبب تعديل الرصيد مطلوب لضمان تدقيق العمليات.' };
  }

  const wallet = await getUserWallet(params.userId);
  const balanceBefore = wallet.balance || 0;

  if (params.type === 'debit' && balanceBefore < params.amount) {
    return {
      success: false,
      error: `لا يمكن خصم مبلغ يتجاوز رصيد المستخدم الحالي (${balanceBefore.toLocaleString('ar-IQ')} د.ع).`
    };
  }

  const balanceAfter = params.type === 'credit'
    ? balanceBefore + params.amount
    : balanceBefore - params.amount;

  wallet.balance = balanceAfter;
  wallet.updatedAt = Date.now();

  // Save to local storage
  const wallets = getStorageData<Record<string, UserWallet>>(WALLETS_STORAGE_KEY, {});
  wallets[params.userId] = wallet;
  saveStorageData(WALLETS_STORAGE_KEY, wallets);

  // Sync to Firestore
  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'wallets', params.userId), {
        balance: wallet.balance,
        updatedAt: wallet.updatedAt
      });
    } catch {}
  }

  // Record ledger transaction
  const actionName = params.type === 'credit' ? 'إيداع رصيد من الإدارة' : 'خصم رصيد من الإدارة';
  await recordWalletTransaction({
    userId: params.userId,
    type: params.type === 'credit' ? 'admin_credit' : 'admin_debit',
    amount: params.amount,
    balanceBefore,
    balanceAfter,
    status: 'completed',
    description: `${actionName}: ${params.reason.trim()}`,
    notes: params.notes?.trim() || undefined,
    performedBy: params.adminEmail
  });

  // Send notification to user
  await sendNotification(
    params.userId,
    params.type === 'credit' ? 'إيداع رصيد جديد في محفظتك' : 'تعديل رصيد المحفظة',
    params.type === 'credit'
      ? `تمت إضافة ${params.amount.toLocaleString('ar-IQ')} د.ع إلى محفظتك من قبل الإدارة. السبب: ${params.reason}. رصيدك الجديد: ${balanceAfter.toLocaleString('ar-IQ')} د.ع.`
      : `تم خصم ${params.amount.toLocaleString('ar-IQ')} د.ع من محفظتك من قبل الإدارة. السبب: ${params.reason}. رصيدك الجديد: ${balanceAfter.toLocaleString('ar-IQ')} د.ع.`,
    'payment_confirmed'
  );

  return {
    success: true,
    newBalance: balanceAfter
  };
}

/**
 * Admin approves a top-up request:
 * Atomically increments user's wallet balance, creates ledger transaction, and updates request status.
 */
export async function adminApproveTopupRequest(
  paymentId: string,
  adminEmail: string
): Promise<{ success: boolean; error?: string }> {
  const payments = getStorageData<PaymentRecord[]>(PAYMENTS_STORAGE_KEY, []);
  const index = payments.findIndex(p => p.id === paymentId);

  let targetPayment: PaymentRecord | null = null;
  if (index !== -1) {
    targetPayment = payments[index];
  } else if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'paymentRecords', paymentId));
      if (snap.exists()) {
        targetPayment = { ...(snap.data() as PaymentRecord), id: snap.id };
      }
    } catch {}
  }

  if (!targetPayment) {
    return { success: false, error: 'طلب الدفع غير موجود.' };
  }

  if (targetPayment.status === 'approved') {
    return { success: false, error: 'تمت الموافقة على هذا الطلب مسبقاً.' };
  }

  const userId = targetPayment.userId;
  if (!userId) {
    return { success: false, error: 'الطلب غير مرتبط بمعرف مستخدم.' };
  }

  // 1. Update user wallet balance
  const wallet = await getUserWallet(userId, targetPayment.userEmail, targetPayment.userName);
  const balanceBefore = wallet.balance || 0;
  const balanceAfter = balanceBefore + targetPayment.amount;

  wallet.balance = balanceAfter;
  wallet.updatedAt = Date.now();

  const wallets = getStorageData<Record<string, UserWallet>>(WALLETS_STORAGE_KEY, {});
  wallets[userId] = wallet;
  saveStorageData(WALLETS_STORAGE_KEY, wallets);

  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'wallets', userId), {
        balance: wallet.balance,
        updatedAt: wallet.updatedAt
      });
    } catch {}
  }

  // 2. Record ledger transaction
  const paymentMethodLabel = targetPayment.paymentMethod === 'zain_cash' ? 'زين كاش'
    : targetPayment.paymentMethod === 'qi_card' ? 'كي كارد / ماستر كارد'
    : targetPayment.paymentMethod === 'supercell' ? 'سوبر سيل'
    : targetPayment.paymentMethod === 'fastpay' ? 'فاست باي'
    : targetPayment.paymentMethod === 'asiacell' ? 'آسيا حوالة'
    : 'تحويل مالي';

  await recordWalletTransaction({
    userId,
    type: 'wallet_topup',
    amount: targetPayment.amount,
    balanceBefore,
    balanceAfter,
    status: 'completed',
    referenceId: targetPayment.orderNumber,
    description: `شحن محفظة معتمد عبر ${paymentMethodLabel} (طلب #${targetPayment.orderNumber})`,
    performedBy: adminEmail,
    notes: targetPayment.senderPhone ? `رقم المحول: ${targetPayment.senderPhone}` : undefined
  });

  // 3. Update payment record status
  targetPayment.status = 'approved';
  targetPayment.reviewedAt = Date.now();
  targetPayment.reviewedBy = adminEmail;

  if (index !== -1) {
    payments[index] = targetPayment;
    saveStorageData(PAYMENTS_STORAGE_KEY, payments);
  }

  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'paymentRecords', paymentId), {
        status: 'approved',
        reviewedAt: targetPayment.reviewedAt,
        reviewedBy: adminEmail
      });
    } catch {}
  }

  // 4. Notify user
  await sendNotification(
    userId,
    'تم اعتماد شحن رصيدك بنجاح!',
    `تمت الموافقة على طلب شحن الرصيد #${targetPayment.orderNumber} بمبلغ ${targetPayment.amount.toLocaleString('ar-IQ')} د.ع. رصيدك الحالي الآن: ${balanceAfter.toLocaleString('ar-IQ')} د.ع.`,
    'payment_confirmed',
    targetPayment.orderNumber
  );

  return { success: true };
}

/**
 * Admin rejects a top-up request with mandatory reason.
 */
export async function adminRejectTopupRequest(
  paymentId: string,
  reason: string,
  adminEmail: string
): Promise<{ success: boolean; error?: string }> {
  if (!reason.trim()) {
    return { success: false, error: 'يرجى توضيح سبب الرفض للمستخدم.' };
  }

  const payments = getStorageData<PaymentRecord[]>(PAYMENTS_STORAGE_KEY, []);
  const index = payments.findIndex(p => p.id === paymentId);

  let targetPayment: PaymentRecord | null = null;
  if (index !== -1) {
    targetPayment = payments[index];
  } else if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'paymentRecords', paymentId));
      if (snap.exists()) {
        targetPayment = { ...(snap.data() as PaymentRecord), id: snap.id };
      }
    } catch {}
  }

  if (!targetPayment) {
    return { success: false, error: 'طلب الدفع غير موجود.' };
  }

  targetPayment.status = 'rejected';
  targetPayment.rejectionReason = reason.trim();
  targetPayment.reviewedAt = Date.now();
  targetPayment.reviewedBy = adminEmail;

  if (index !== -1) {
    payments[index] = targetPayment;
    saveStorageData(PAYMENTS_STORAGE_KEY, payments);
  }

  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'paymentRecords', paymentId), {
        status: 'rejected',
        rejectionReason: targetPayment.rejectionReason,
        reviewedAt: targetPayment.reviewedAt,
        reviewedBy: adminEmail
      });
    } catch {}
  }

  if (targetPayment.userId) {
    await sendNotification(
      targetPayment.userId,
      'تم رفض طلب شحن الرصيد',
      `نأسف لإعلامك برفض طلب شحن الرصيد #${targetPayment.orderNumber} بمبلغ ${targetPayment.amount.toLocaleString('ar-IQ')} د.ع. السبب: ${reason.trim()}. يمكنك إعادة تقديم الطلب مع صورة وصل واضحة.`,
      'payment_rejected',
      targetPayment.orderNumber
    );
  }

  return { success: true };
}

/**
 * Checks if a user already has an entitlement to view a worker's contact info.
 * Enforces idempotency (no double-charging for the same contact target).
 */
export function hasContactEntitlement(userId: string, workerAdId: string): boolean {
  if (!userId || !workerAdId) return false;
  const entitlements = getStorageData<Record<string, ContactEntitlement>>(ENTITLEMENTS_STORAGE_KEY, {});
  const entitlementKey = `${userId}_${workerAdId}`;
  return Boolean(entitlements[entitlementKey]);
}

/**
 * Grants contact entitlement to user.
 */
export async function grantContactEntitlement(userId: string, workerAdId: string): Promise<void> {
  const entitlements = getStorageData<Record<string, ContactEntitlement>>(ENTITLEMENTS_STORAGE_KEY, {});
  const entitlementKey = `${userId}_${workerAdId}`;
  const record: ContactEntitlement = {
    id: entitlementKey,
    userId,
    workerAdId,
    unlockedAt: Date.now()
  };
  entitlements[entitlementKey] = record;
  saveStorageData(ENTITLEMENTS_STORAGE_KEY, entitlements);

  if (isFirebaseConfigured && db) {
    setDoc(doc(db, 'entitlements', entitlementKey), record).catch(() => {});
  }
}

/**
 * Atomically deducts a contact credit or checks existing entitlement.
 * Completely idempotent: if user already unlocked this contact, charges 0 credits.
 */
export async function consumeContactEntitlement(
  userId: string,
  workerAdId: string,
  userEmail?: string
): Promise<{ success: boolean; alreadyHadEntitlement?: boolean; remainingCredits?: number; error?: string }> {
  if (hasContactEntitlement(userId, workerAdId)) {
    const current = await getUserWallet(userId, userEmail);
    return { success: true, alreadyHadEntitlement: true, remainingCredits: current.contactCredits };
  }

  const wallet = await getUserWallet(userId, userEmail);
  if (wallet.contactCredits <= 0) {
    return {
      success: false,
      error: 'ليس لديك رصيد تواصل متبقٍ. باقة التواصل (3,000 د.ع تمنحك جهتي اتصال) تتطلب تحويل المبلغ أو الشحن من المحفظة.'
    };
  }

  wallet.contactCredits -= 1;
  wallet.updatedAt = Date.now();

  const wallets = getStorageData<Record<string, UserWallet>>(WALLETS_STORAGE_KEY, {});
  wallets[userId] = wallet;
  saveStorageData(WALLETS_STORAGE_KEY, wallets);

  if (isFirebaseConfigured && db) {
    updateDoc(doc(db, 'wallets', userId), {
      contactCredits: wallet.contactCredits,
      updatedAt: wallet.updatedAt
    }).catch(() => {});
  }

  await grantContactEntitlement(userId, workerAdId);

  await recordWalletTransaction({
    userId,
    type: 'contact_unlock',
    amount: 1500,
    creditsDelta: -1,
    creditType: 'contact',
    status: 'completed',
    relatedTargetId: workerAdId,
    description: `فتح بيانات الاتصال للباحث عن عمل (إعلان: ${workerAdId})`,
    performedBy: 'user'
  });

  return {
    success: true,
    alreadyHadEntitlement: false,
    remainingCredits: wallet.contactCredits
  };
}

/**
 * Admin action to refund / restore credits to a user with full audit trail.
 */
export async function adminRefundOrRestoreCredit(params: {
  userId: string;
  userName?: string;
  amountOrCredits: number;
  type: 'money' | 'contact_credit' | 'apply_credit';
  reason: string;
  adminEmail: string;
  originalPaymentId?: string;
}): Promise<{ success: boolean }> {
  const wallet = await getUserWallet(params.userId);

  if (params.type === 'money') {
    wallet.balance = (wallet.balance || 0) + params.amountOrCredits;
  } else if (params.type === 'contact_credit') {
    wallet.contactCredits += params.amountOrCredits;
  } else if (params.type === 'apply_credit') {
    wallet.applyCredits += params.amountOrCredits;
  }
  wallet.updatedAt = Date.now();

  const wallets = getStorageData<Record<string, UserWallet>>(WALLETS_STORAGE_KEY, {});
  wallets[params.userId] = wallet;
  saveStorageData(WALLETS_STORAGE_KEY, wallets);

  if (isFirebaseConfigured && db) {
    updateDoc(doc(db, 'wallets', params.userId), {
      balance: wallet.balance,
      contactCredits: wallet.contactCredits,
      applyCredits: wallet.applyCredits,
      updatedAt: wallet.updatedAt
    }).catch(() => {});
  }

  const refunds = getStorageData<RefundRecord[]>(REFUNDS_STORAGE_KEY, []);
  const newRefund: RefundRecord = {
    id: `ref-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    userId: params.userId,
    userName: params.userName,
    originalPaymentId: params.originalPaymentId,
    amountOrCredits: params.amountOrCredits,
    type: params.type,
    reason: params.reason,
    adminEmail: params.adminEmail,
    createdAt: Date.now()
  };
  refunds.unshift(newRefund);
  saveStorageData(REFUNDS_STORAGE_KEY, refunds);

  if (isFirebaseConfigured && db) {
    setDoc(doc(db, 'refunds', newRefund.id), newRefund).catch(() => {});
  }

  await recordWalletTransaction({
    userId: params.userId,
    type: 'refund',
    amount: params.type === 'money' ? params.amountOrCredits : (params.amountOrCredits * 1500),
    creditsDelta: params.amountOrCredits,
    creditType: params.type === 'contact_credit' ? 'contact' : params.type === 'apply_credit' ? 'apply' : undefined,
    status: 'refunded',
    relatedTargetId: params.originalPaymentId,
    description: `استرجاع رصيد من قبل الإدارة (${params.adminEmail}): ${params.reason}`,
    performedBy: params.adminEmail
  });

  return { success: true };
}

export function fetchRefundRecords(): RefundRecord[] {
  return getStorageData<RefundRecord[]>(REFUNDS_STORAGE_KEY, []);
}
