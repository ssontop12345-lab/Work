import React, { useState, useEffect, useMemo } from 'react';
import { Ad, Application, PaymentRecord, PlatformSettings, Report, AppUser, UserWallet, WalletTransaction } from '../types';
import { PRICING_CONFIG, PRICING_COPY, getPublishingFee, getJobApplicationFee, formatIraqiDinar } from '../config/pricing';
import { 
  fetchAds, 
  adminApproveAd, 
  adminRejectAd, 
  adminDeleteAd, 
  adminChangeAdStatus,
  adminConfirmAdPayment,
  adminRejectAdPayment,
  fetchAllApplications, 
  fetchPaymentRecords, 
  adminUpdatePaymentStatus, 
  fetchReports, 
  adminUpdateReportStatus, 
  fetchSettings, 
  updateSettings, 
  fetchUsers,
  isLiveFirebaseActive 
} from '../services/storageService';
import { 
  getAllUserWallets, 
  getAllTransactions, 
  adminAdjustUserBalance 
} from '../services/walletService';
import { signInWithGoogle, confirmGoogleAccount, signOutUser, checkIsAdmin, getCurrentLocalUser, onAuthStateListener, ADMIN_EMAIL } from '../services/authService';
import { buildWhatsAppLink } from '../utils/phoneUtils';
import { 
  ShieldCheck, 
  Lock, 
  CheckCircle, 
  XCircle, 
  Trash2, 
  Users, 
  Briefcase, 
  CreditCard, 
  AlertTriangle, 
  Settings as SettingsIcon, 
  LogOut, 
  Search, 
  FileText, 
  MessageCircle, 
  ExternalLink,
  Clock,
  Eye,
  BarChart3,
  Calendar,
  Phone,
  Layers,
  FileCheck2,
  DollarSign,
  TrendingUp,
  AlertCircle,
  Download,
  Wallet,
  PlusCircle,
  MinusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw
} from 'lucide-react';

interface AdminPageProps {
  onBackToSite: () => void;
  onSelectAd: (ad: Ad) => void;
}

export const AdminPage: React.FC<AdminPageProps> = ({ onBackToSite, onSelectAd }) => {
  // Auth state
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => getCurrentLocalUser());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    const user = getCurrentLocalUser();
    return Boolean(user && checkIsAdmin(user.email));
  });
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [adminDirectEmail, setAdminDirectEmail] = useState('');
  const [showAdminDirectForm, setShowAdminDirectForm] = useState(false);

  // Active Admin Section
  const [activeTab, setActiveTab] = useState<'ads' | 'users' | 'payments' | 'reports' | 'settings' | 'stats' | 'applications'>('ads');

  // Data states
  const [ads, setAds] = useState<Ad[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [wallets, setWallets] = useState<UserWallet[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);

  // Balance Adjustment Modal State
  const [adjustingUser, setAdjustingUser] = useState<AppUser | null>(null);
  const [adjustAction, setAdjustAction] = useState<'credit' | 'debit'>('credit');
  const [adjustAmount, setAdjustAmount] = useState<number>(5000);
  const [adjustCustomInput, setAdjustCustomInput] = useState<string>('5000');
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [adjustNotes, setAdjustNotes] = useState<string>('');
  const [adjustSubmitting, setAdjustSubmitting] = useState<boolean>(false);
  const [adjustError, setAdjustError] = useState<string>('');
  const [adjustSuccess, setAdjustSuccess] = useState<string>('');

  // Users filter & search
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'user'>('all');

  // Sub-filters & Search
  const [adStatusFilter, setAdStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'expired'>('pending');
  const [adSearchQuery, setAdSearchQuery] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [paymentSearchQuery, setPaymentSearchQuery] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState<'all' | 'pending' | 'resolved' | 'dismissed'>('all');

  // Modals
  const [selectedAdForDetails, setSelectedAdForDetails] = useState<Ad | null>(null);
  const [rejectingAdId, setRejectingAdId] = useState<string | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [rejectingPaymentAdId, setRejectingPaymentAdId] = useState<string | null>(null);
  const [paymentRejectReasonInput, setPaymentRejectReasonInput] = useState('');
  const [viewingReceiptUrl, setViewingReceiptUrl] = useState<string | null>(null);

  // Settings form
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  // Firebase auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateListener((user, isAdminUser) => {
      setCurrentUser(user);
      setIsAuthenticated(isAdminUser);
      if (isAdminUser) {
        sessionStorage.setItem('souq_admin_authed', 'true');
      } else {
        sessionStorage.removeItem('souq_admin_authed');
      }
    });
    return () => unsubscribe();
  }, []);

  // Load all admin data
  const loadAdminData = async () => {
    try {
      const [allAds, allApps, allPays, allReps, st, allUsers, allWallets, allTxs] = await Promise.all([
        fetchAds(undefined, undefined, true),
        fetchAllApplications(),
        fetchPaymentRecords(),
        fetchReports(),
        fetchSettings(),
        fetchUsers(),
        getAllUserWallets(),
        getAllTransactions()
      ]);
      setAds(allAds);
      setApplications(allApps);
      setPayments(allPays);
      setReports(allReps);
      setSettings(st);
      setUsers(allUsers);
      setWallets(allWallets);
      setTransactions(allTxs);
    } catch (err) {
      console.error('Error loading admin data:', err);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadAdminData();
    }
  }, [isAuthenticated]);

  // Google Login Handler
  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await signInWithGoogle();
      if (res.error) {
        setAuthError(res.error);
        if (res.errorCode === 'auth/unauthorized-domain') {
          setShowAdminDirectForm(true);
        }
      } else if (res.user) {
        if (checkIsAdmin(res.user.email)) {
          setCurrentUser(res.user);
          setIsAuthenticated(true);
          sessionStorage.setItem('souq_admin_authed', 'true');
        } else {
          setCurrentUser(res.user);
          setIsAuthenticated(false);
          sessionStorage.removeItem('souq_admin_authed');
          setAuthError('عذراً، هذا الحساب غير مصرح له بالوصول إلى لوحة الإدارة. تقتصر الصلاحيات على حساب الإدارة المعتمد فقط.');
        }
      }
    } catch {
      setAuthError('حدث خطأ أثناء محاولة تسجيل الدخول بحساب Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminDirectEmail) return;
    const clean = adminDirectEmail.trim().toLowerCase();
    if (checkIsAdmin(clean)) {
      setAuthLoading(true);
      setAuthError('');
      try {
        const res = await confirmGoogleAccount(clean, 'مدير المنصة');
        if (res.user) {
          setCurrentUser(res.user);
          setIsAuthenticated(true);
          sessionStorage.setItem('souq_admin_authed', 'true');
        }
      } catch {
        setAuthError('تعذر التحقق من الحساب، يرجى المحاولة ثانية.');
      } finally {
        setAuthLoading(false);
      }
    } else {
      setAuthError('عذراً، هذا البريد غير مصرح له بالإدارة. الصلاحيات مقتصرة على حساب الإدارة المعتمد.');
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    setIsAuthenticated(false);
    setCurrentUser(null);
    onBackToSite();
  };

  // Actions
  const handleApproveAd = async (id: string) => {
    await adminApproveAd(id);
    if (selectedAdForDetails?.id === id) {
      setSelectedAdForDetails(prev => prev ? { ...prev, status: 'approved', paymentStatus: 'approved' } : null);
    }
    await loadAdminData();
  };

  const handleRejectSubmit = async (id: string) => {
    await adminRejectAd(id, rejectReasonInput);
    setRejectingAdId(null);
    setRejectReasonInput('');
    if (selectedAdForDetails?.id === id) {
      setSelectedAdForDetails(prev => prev ? { ...prev, status: 'rejected', rejectReason: rejectReasonInput } : null);
    }
    await loadAdminData();
  };

  const handleChangeAdStatus = async (id: string, newStatus: any) => {
    await adminChangeAdStatus(id, newStatus);
    if (selectedAdForDetails?.id === id) {
      setSelectedAdForDetails(prev => prev ? { ...prev, status: newStatus } : null);
    }
    await loadAdminData();
  };

  const handleDeleteAd = async (id: string) => {
    if (window.confirm('هل أنت متأكد من رغبتك في حذف هذا الإعلان نهائياً من قاعدة البيانات؟')) {
      await adminDeleteAd(id);
      if (selectedAdForDetails?.id === id) {
        setSelectedAdForDetails(null);
      }
      await loadAdminData();
    }
  };

  const handlePaymentStatus = async (paymentId: string, status: 'approved' | 'rejected', notes?: string) => {
    await adminUpdatePaymentStatus(paymentId, status, notes, currentUser?.email || ADMIN_EMAIL);
    await loadAdminData();
  };

  const walletMap = useMemo(() => {
    const map = new Map<string, UserWallet>();
    wallets.forEach(w => map.set(w.userId, w));
    return map;
  }, [wallets]);

  const handleStartAdjust = (u: AppUser) => {
    setAdjustingUser(u);
    setAdjustAction('credit');
    setAdjustAmount(5000);
    setAdjustCustomInput('5000');
    setAdjustReason('');
    setAdjustNotes('');
    setAdjustError('');
    setAdjustSuccess('');
  };

  const handleConfirmAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingUser) return;
    if (!adjustReason.trim()) {
      setAdjustError('يرجى تحديد سبب العملية (مطلوب لتدقيق الحركات)');
      return;
    }
    if (adjustAmount <= 0) {
      setAdjustError('المبلغ يجب أن يكون أكبر من 0 د.ع');
      return;
    }

    setAdjustSubmitting(true);
    setAdjustError('');
    try {
      const res = await adminAdjustUserBalance({
        userId: adjustingUser.uid,
        type: adjustAction,
        amount: adjustAmount,
        reason: adjustReason.trim(),
        notes: adjustNotes.trim() || undefined,
        adminEmail: currentUser?.email || ADMIN_EMAIL
      });

      if (!res.success) {
        setAdjustError(res.error || 'تعذر تعديل الرصيد.');
      } else {
        setAdjustSuccess(`تم ${adjustAction === 'credit' ? 'إيداع' : 'خصم'} ${adjustAmount.toLocaleString('ar-IQ')} د.ع بنجاح! الرصيد الجديد: ${res.newBalance?.toLocaleString('ar-IQ')} د.ع`);
        setTimeout(() => {
          setAdjustingUser(null);
          setAdjustSuccess('');
        }, 1800);
        await loadAdminData();
      }
    } catch (err: any) {
      setAdjustError(err?.message || 'حدث خطأ أثناء تعديل الرصيد.');
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const handleConfirmAdPaymentAction = async (adId: string) => {
    await adminConfirmAdPayment(adId);
    if (selectedAdForDetails?.id === adId) {
      setSelectedAdForDetails(prev => prev ? { ...prev, paymentStatus: 'approved' } : null);
    }
    await loadAdminData();
  };

  const handleRejectAdPaymentAction = async (adId: string, reason?: string) => {
    await adminRejectAdPayment(adId, reason);
    if (selectedAdForDetails?.id === adId) {
      setSelectedAdForDetails(prev => prev ? { 
        ...prev, 
        paymentStatus: 'rejected', 
        status: prev.status === 'approved' ? 'pending' : prev.status 
      } : null);
    }
    setRejectingPaymentAdId(null);
    setPaymentRejectReasonInput('');
    await loadAdminData();
  };

  const handleReportAction = async (reportId: string, status: 'resolved' | 'dismissed') => {
    await adminUpdateReportStatus(reportId, status);
    await loadAdminData();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    await updateSettings(settings);
    setSettingsSavedMsg('تم حفظ وتطبيق الإعدادات بنجاح!');
    setTimeout(() => setSettingsSavedMsg(''), 3000);
  };

  // Calculated Statistics
  const now = Date.now();
  const stats = useMemo(() => {
    const total = ads.length;
    const published = ads.filter(a => a.status === 'approved' && (!a.expiresAt || a.expiresAt > now)).length;
    const pending = ads.filter(a => a.status === 'pending').length;
    const rejected = ads.filter(a => a.status === 'rejected').length;
    const expired = ads.filter(a => a.status === 'expired' || (a.expiresAt && a.expiresAt <= now)).length;
    const jobsCount = ads.filter(a => a.type === 'job').length;
    const seekersCount = ads.filter(a => a.type === 'seeker').length;

    const paymentRequests = payments.length;
    const confirmedPayments = payments.filter(p => p.status === 'approved').length;
    const pendingPayments = payments.filter(p => p.status === 'pending').length;
    const totalRevenue = payments.filter(p => p.status === 'approved').reduce((sum, p) => sum + (p.amount || 0), 0);

    const pendingReports = reports.filter(r => r.status === 'pending').length;

    return {
      total,
      published,
      pending,
      rejected,
      expired,
      jobsCount,
      seekersCount,
      paymentRequests,
      confirmedPayments,
      pendingPayments,
      totalRevenue,
      pendingReports,
      usersCount: users.length
    };
  }, [ads, payments, reports, users, now]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (userSearchQuery.trim()) {
        const q = userSearchQuery.trim().toLowerCase();
        const matchName = u.displayName?.toLowerCase().includes(q);
        const matchEmail = u.email.toLowerCase().includes(q);
        return Boolean(matchName || matchEmail);
      }
      return true;
    });
  }, [users, userSearchQuery, userRoleFilter]);

  // Filtered Ads
  const filteredAds = useMemo(() => {
    return ads.filter(ad => {
      const isExpired = ad.status === 'expired' || (ad.expiresAt && ad.expiresAt <= now);

      if (adStatusFilter === 'pending' && ad.status !== 'pending') return false;
      if (adStatusFilter === 'approved' && (ad.status !== 'approved' || isExpired)) return false;
      if (adStatusFilter === 'rejected' && ad.status !== 'rejected') return false;
      if (adStatusFilter === 'expired' && !isExpired && ad.status !== 'expired') return false;

      if (adSearchQuery.trim()) {
        const q = adSearchQuery.toLowerCase().trim();
        const matchTitle = ad.title?.toLowerCase().includes(q);
        const matchPhone = ad.rawPhone?.includes(q) || ad.phone?.includes(q);
        const matchCode = ad.managementCode?.toLowerCase().includes(q);
        const matchOrg = ad.organizationName?.toLowerCase().includes(q);
        const matchSeeker = ad.seekerName?.toLowerCase().includes(q);
        const matchOrder = ad.paymentOrderNumber?.toLowerCase().includes(q);
        return matchTitle || matchPhone || matchCode || matchOrg || matchSeeker || matchOrder;
      }
      return true;
    });
  }, [ads, adStatusFilter, adSearchQuery, now]);

  // Filtered Payments
  const filteredPayments = useMemo(() => {
    return payments.filter(p => {
      if (paymentStatusFilter !== 'all' && p.status !== paymentStatusFilter) return false;
      if (paymentSearchQuery.trim()) {
        const q = paymentSearchQuery.toLowerCase().trim();
        const matchName = p.userName?.toLowerCase().includes(q);
        const matchPhone = p.phone?.includes(q);
        const matchOrder = p.orderNumber?.toLowerCase().includes(q);
        const matchCode = p.managementCode?.toLowerCase().includes(q);
        return matchName || matchPhone || matchOrder || matchCode;
      }
      return true;
    });
  }, [payments, paymentStatusFilter, paymentSearchQuery]);

  // Filtered Reports
  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      if (reportStatusFilter !== 'all' && r.status !== reportStatusFilter) return false;
      return true;
    });
  }, [reports, reportStatusFilter]);

  // Gate Screen if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6 text-center">
          
          <div className="space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center mx-auto shadow-xs">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-black text-slate-900">
              لوحة الإدارة والتحكم
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              هذه المنطقة مخصصة حصراً لإدارة منصة «سوق الشغل» وتتطلب تسجيل الدخول بحساب Google المصرح له بالإدارة.
            </p>
          </div>

          {authError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3.5 rounded-xl flex items-start gap-2 text-right">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {currentUser && !checkIsAdmin(currentUser.email) ? (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3 text-right">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-700">
                  {currentUser.displayName?.[0] || 'U'}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">{currentUser.displayName}</div>
                  <div className="text-[11px] text-slate-500 font-mono">{currentUser.email}</div>
                </div>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                أنت مسجل الدخول حالياً بحساب عادي لا يملك صلاحيات إدارة المنصة.
              </p>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold text-xs py-2 px-3 rounded-lg transition-colors cursor-pointer"
              >
                تسجيل الخروج والتبديل لحساب آخر
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={authLoading}
              className="w-full bg-slate-900 hover:bg-black text-white font-bold text-sm py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-3 shadow-xs cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{authLoading ? 'جارٍ تسجيل الدخول بواسطة Google...' : 'تسجيل الدخول بواسطة Google'}</span>
            </button>
          )}

          {showAdminDirectForm ? (
            <form onSubmit={handleAdminDirectSubmit} className="space-y-3 pt-2 text-right">
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  تأكيد بريد الإدارة المعتمد ({ADMIN_EMAIL})
                </label>
                <input
                  type="email"
                  required
                  value={adminDirectEmail}
                  onChange={(e) => setAdminDirectEmail(e.target.value)}
                  placeholder={ADMIN_EMAIL}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:border-slate-800 outline-hidden font-mono text-left"
                  dir="ltr"
                />
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-slate-900 hover:bg-black text-white font-bold text-xs py-2 px-3 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {authLoading ? 'جارٍ التحقق...' : 'تأكيد الدخول كمدير'}
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-2 text-center">
              <button
                type="button"
                onClick={() => setShowAdminDirectForm(true)}
                className="text-xs text-emerald-700 underline font-semibold hover:text-emerald-800 cursor-pointer"
              >
                أو تأكيد حساب الإدارة المعتمد يدوياً
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 flex items-center justify-center">
            <button
              onClick={onBackToSite}
              className="text-xs text-slate-600 hover:text-slate-900 font-bold transition-colors cursor-pointer"
            >
              العودة إلى الصفحة الرئيسية
            </button>
          </div>

        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* Top Admin Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black">لوحة الإدارة والتحكم — سوق الشغل</h1>
              {isLiveFirebaseActive() ? (
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold px-2 py-0.5 rounded">
                  متصل بـ Firestore
                </span>
              ) : (
                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded">
                  وضع التخزين المحلي
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">التحكم بالإعلانات، مراجعة وتأكيد الدفع اليدوي، إدارة البلاغات، والإعدادات</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onBackToSite}
            className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <span>معاينة الموقع كزائر</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleLogout}
            className="text-xs bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>

      {/* Quick Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        <div 
          onClick={() => { setActiveTab('ads'); setAdStatusFilter('all'); }}
          className="bg-white border border-slate-200 hover:border-slate-300 p-3 rounded-xl cursor-pointer transition-colors shadow-2xs"
        >
          <div className="text-[11px] text-slate-500 font-bold">إجمالي الإعلانات</div>
          <div className="text-xl font-black text-slate-900 mt-1">{stats.total}</div>
        </div>

        <div 
          onClick={() => { setActiveTab('ads'); setAdStatusFilter('approved'); }}
          className="bg-white border border-emerald-200 hover:border-emerald-300 p-3 rounded-xl cursor-pointer transition-colors shadow-2xs"
        >
          <div className="text-[11px] text-emerald-700 font-bold">الإعلانات المنشورة</div>
          <div className="text-xl font-black text-emerald-700 mt-1">{stats.published}</div>
        </div>

        <div 
          onClick={() => { setActiveTab('ads'); setAdStatusFilter('pending'); }}
          className="bg-white border border-amber-200 hover:border-amber-300 p-3 rounded-xl cursor-pointer transition-colors shadow-2xs"
        >
          <div className="text-[11px] text-amber-700 font-bold">قيد المراجعة</div>
          <div className="text-xl font-black text-amber-700 mt-1">{stats.pending}</div>
        </div>

        <div 
          onClick={() => { setActiveTab('ads'); setAdStatusFilter('rejected'); }}
          className="bg-white border border-rose-200 hover:border-rose-300 p-3 rounded-xl cursor-pointer transition-colors shadow-2xs"
        >
          <div className="text-[11px] text-rose-700 font-bold">المرفوضة</div>
          <div className="text-xl font-black text-rose-700 mt-1">{stats.rejected}</div>
        </div>

        <div 
          onClick={() => { setActiveTab('ads'); setAdStatusFilter('expired'); }}
          className="bg-white border border-slate-200 hover:border-slate-300 p-3 rounded-xl cursor-pointer transition-colors shadow-2xs"
        >
          <div className="text-[11px] text-slate-500 font-bold">المنتهية (14 يوم)</div>
          <div className="text-xl font-black text-slate-600 mt-1">{stats.expired}</div>
        </div>

        <div 
          onClick={() => { setActiveTab('payments'); setPaymentStatusFilter('all'); }}
          className="bg-white border border-sky-200 hover:border-sky-300 p-3 rounded-xl cursor-pointer transition-colors shadow-2xs"
        >
          <div className="text-[11px] text-sky-700 font-bold">طلبات الدفع</div>
          <div className="text-xl font-black text-sky-700 mt-1">{stats.paymentRequests}</div>
        </div>

        <div 
          onClick={() => { setActiveTab('payments'); setPaymentStatusFilter('approved'); }}
          className="bg-white border border-emerald-200 hover:border-emerald-300 p-3 rounded-xl cursor-pointer transition-colors shadow-2xs"
        >
          <div className="text-[11px] text-emerald-700 font-bold">المدفوعات المؤكدة</div>
          <div className="text-xl font-black text-emerald-800 mt-1">{stats.confirmedPayments}</div>
        </div>
      </div>

      {/* Primary Tabs Navigation */}
      <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pb-2 text-xs font-bold scrollbar-none">
        {[
          { id: 'ads', label: '1. الإعلانات (Ads)', count: stats.pending, countColor: 'bg-amber-500' },
          { id: 'users', label: '2. المستخدمين (Users)', count: stats.usersCount, countColor: 'bg-indigo-600' },
          { id: 'payments', label: '3. المدفوعات (Payments)', count: stats.pendingPayments, countColor: 'bg-emerald-600' },
          { id: 'reports', label: '4. البلاغات (Reports)', count: stats.pendingReports, countColor: 'bg-rose-500' },
          { id: 'settings', label: '5. الإعدادات (Settings)' },
          { id: 'stats', label: '6. الإحصائيات (Statistics)' },
          { id: 'applications', label: 'طلبات التقديم', count: applications.length, countColor: 'bg-slate-500' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2.5 rounded-xl transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count > 0 && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black text-white ${tab.countColor || 'bg-rose-500'}`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* SECTION 1: ADS MANAGEMENT */}
      {activeTab === 'ads' && (
        <div className="space-y-4">
          
          {/* Sub-Filters and Search */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'pending', label: 'قيد المراجعة', count: stats.pending, color: 'text-amber-700' },
                { id: 'approved', label: 'منشور ومعتمد', count: stats.published, color: 'text-emerald-700' },
                { id: 'rejected', label: 'مرفوض', count: stats.rejected, color: 'text-rose-700' },
                { id: 'expired', label: 'منتهي الصلاحية', count: stats.expired, color: 'text-slate-600' },
                { id: 'all', label: 'كافة الإعلانات', count: stats.total, color: 'text-slate-800' }
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setAdStatusFilter(s.id as any)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                    adStatusFilter === s.id 
                      ? 'bg-slate-900 text-white' 
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{s.label}</span>
                  <span className={`mr-1 text-[11px] ${adStatusFilter === s.id ? 'text-emerald-300' : s.color}`}>
                    ({s.count})
                  </span>
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <input
                type="text"
                value={adSearchQuery}
                onChange={(e) => setAdSearchQuery(e.target.value)}
                placeholder="بحث بالعنوان، الهاتف، رقم الطلب، أو الرمز..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pr-8 pl-3 py-2 text-xs focus:bg-white focus:outline-hidden focus:border-slate-800"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5" />
            </div>
          </div>

          {/* Ads List Cards */}
          {filteredAds.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500 space-y-2">
              <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-bold text-slate-700">لا توجد إعلانات مطابقة في هذا التصنيف.</p>
              <p>تأكد من تحديد فلتر آخر أو كتابة كلمة بحث مختلفة.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAds.map((ad) => {
                const isExpired = ad.status === 'expired' || (ad.expiresAt && ad.expiresAt <= now);
                const publishedDate = ad.publishedAt ? new Date(ad.publishedAt).toLocaleDateString('ar-IQ') : 'لم ينشر بعد';
                const expiryDate = ad.expiresAt ? new Date(ad.expiresAt).toLocaleDateString('ar-IQ') : '14 يوماً من النشر';

                return (
                  <div
                    key={ad.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3 text-xs"
                  >
                    {/* Top Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                          ad.type === 'job' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-sky-50 text-sky-800 border border-sky-200'
                        }`}>
                          {ad.type === 'job' ? 'فرصة عمل (لديّ وظيفة)' : 'باحث عن عمل (أبحث عن عمل)'}
                        </span>
                        <h3 className="font-black text-sm sm:text-base text-slate-900">{ad.title}</h3>
                        {ad.organizationName && <span className="text-slate-500 font-medium">({ad.organizationName})</span>}
                        {ad.seekerName && <span className="text-slate-500 font-medium">({ad.seekerName})</span>}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">رمز الإدارة:</span>
                        <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-800">
                          {ad.managementCode}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                          isExpired ? 'bg-slate-200 text-slate-700' :
                          ad.status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                          ad.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                          'bg-rose-100 text-rose-800'
                        }`}>
                          {isExpired ? 'منتهي الصلاحية' :
                           ad.status === 'approved' ? 'منشور' :
                           ad.status === 'pending' ? 'قيد المراجعة' : 'مرفوض'}
                        </span>
                      </div>
                    </div>

                    {/* Metadata Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-slate-600">
                      <div><span className="text-slate-400">الموقع:</span> {ad.province} · {ad.district}</div>
                      <div><span className="text-slate-400">نوع العمل:</span> {ad.jobType}</div>
                      <div className="font-mono"><span className="text-slate-400">الهاتف:</span> {ad.rawPhone}</div>
                      <div>
                        <span className="text-slate-400">الانتهاء:</span> {expiryDate}
                      </div>
                    </div>

                    {/* Description snippet */}
                    <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg leading-relaxed line-clamp-2">
                      {ad.description}
                    </p>

                    {/* Payment verification bar */}
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 font-bold text-slate-800">
                          <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                          <span>رسوم النشر:</span>
                          <span className="text-emerald-700">
                            {formatIraqiDinar(getPublishingFee(ad.type, settings))}
                          </span>
                        </div>
                        <span className="text-slate-300">|</span>
                        <span className="text-slate-500">حالة الدفع:</span>
                        <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                          ad.paymentStatus === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                          ad.paymentStatus === 'rejected' ? 'bg-rose-100 text-rose-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {ad.paymentStatus === 'approved' ? 'تم تأكيد الدفع' :
                           ad.paymentStatus === 'rejected' ? 'مرفوض' : 'بانتظار تأكيد الدفع'}
                        </span>
                        {ad.paymentOrderNumber && (
                          <span className="text-slate-500 font-mono text-[10px]">({ad.paymentOrderNumber})</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {ad.receiptUrl && (
                          <button
                            type="button"
                            onClick={() => setViewingReceiptUrl(ad.receiptUrl || null)}
                            className="bg-white hover:bg-slate-100 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>عرض الوصل</span>
                          </button>
                        )}

                        {ad.paymentStatus !== 'approved' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleConfirmAdPaymentAction(ad.id)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded text-xs transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>تأكيد الدفع ({formatIraqiDinar(getPublishingFee(ad.type, settings))})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectAdPaymentAction(ad.id)}
                              className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold px-2.5 py-1 rounded text-xs transition-colors cursor-pointer"
                            >
                              <span>رفض الدفع</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Quick Action Bar for Ad */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        {/* Status Switcher */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-400 text-[11px]">تغيير الحالة:</span>
                          <select
                            value={ad.status}
                            onChange={(e) => handleChangeAdStatus(ad.id, e.target.value)}
                            className="bg-slate-100 border border-slate-200 rounded px-2 py-1 text-xs font-bold text-slate-800 focus:outline-hidden"
                          >
                            <option value="pending">قيد المراجعة</option>
                            <option value="approved">منشور ومعتمد</option>
                            <option value="rejected">مرفوض</option>
                            <option value="expired">منتهي الصلاحية</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedAdForDetails(ad)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500" />
                          <span>عرض كافة التفاصيل</span>
                        </button>

                        {ad.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleApproveAd(ad.id)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors shadow-2xs cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>اعتماد ونشر الإعلان</span>
                          </button>
                        )}

                        {ad.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => setRejectingAdId(ad.id)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>رفض مع سبب</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteAd(ad.id)}
                          className="text-slate-400 hover:text-rose-600 p-1.5 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                          title="حذف الإعلان نهائياً"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Reject reason prompt box */}
                    {rejectingAdId === ad.id && (
                      <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl space-y-2 mt-2">
                        <div className="font-bold text-rose-900 text-xs">حدد سبب رفض الإعلان:</div>
                        <textarea
                          rows={2}
                          value={rejectReasonInput}
                          onChange={(e) => setRejectReasonInput(e.target.value)}
                          placeholder="مثال: رقم الهاتف غير متطابق، الوصف غير واضح، مخالف لسياسات المنصة..."
                          className="w-full bg-white border border-rose-300 rounded-lg p-2 text-xs focus:outline-hidden"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setRejectingAdId(null)}
                            className="text-xs bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1 rounded"
                          >
                            إلغاء
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectSubmit(ad.id)}
                            className="text-xs bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-1 rounded"
                          >
                            تأكيد الرفض
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION: USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          
          {/* Header & Filters */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو البريد الإلكتروني..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pr-9 pl-3 py-1.5 text-xs text-right focus:outline-hidden focus:bg-white focus:border-slate-400"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-500 font-bold ml-1">تصفية:</span>
              {[
                { id: 'all', label: 'كافة المستخدمين', count: users.length },
                { id: 'admin', label: 'إدارة النظام', count: users.filter(u => u.role === 'admin').length },
                { id: 'user', label: 'مستخدمون عاديون', count: users.filter(u => u.role === 'user').length }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setUserRoleFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                    userRoleFilter === f.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>{f.label}</span>
                  <span className="mr-1 text-[10px] opacity-75">({f.count})</span>
                </button>
              ))}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-xs">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              لا يوجد مستخدمون مطابقون لمعايير البحث حالياً.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="p-3.5">المستخدم</th>
                      <th className="p-3.5">البريد الإلكتروني (Google)</th>
                      <th className="p-3.5">الصلاحية</th>
                      <th className="p-3.5">رصيد المحفظة (IQD)</th>
                      <th className="p-3.5">الأرصدة المتبقية</th>
                      <th className="p-3.5">الإعلانات</th>
                      <th className="p-3.5">تاريخ التسجيل</th>
                      <th className="p-3.5 text-center">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => {
                      const uWallet = walletMap.get(u.uid);
                      const uBalance = uWallet?.balance || 0;
                      return (
                        <tr key={u.uid} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3.5">
                            <div className="flex items-center gap-2.5">
                              {u.photoURL ? (
                                <img src={u.photoURL} alt="" className="w-8 h-8 rounded-full border border-slate-200 shrink-0" />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs shrink-0">
                                  {u.displayName?.[0] || 'U'}
                                </div>
                              )}
                              <span className="font-bold text-slate-900">{u.displayName || 'مستخدم'}</span>
                            </div>
                          </td>
                          <td className="p-3.5 font-mono text-slate-600 text-xs">
                            {u.email}
                          </td>
                          <td className="p-3.5">
                            {u.role === 'admin' ? (
                              <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3 text-emerald-700" />
                                مدير النظام (Admin)
                              </span>
                            ) : (
                              <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full text-[10px] font-bold">
                                مستخدم عادي
                              </span>
                            )}
                          </td>
                          <td className="p-3.5">
                            <span className="font-black text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 font-mono text-xs">
                              {uBalance.toLocaleString('ar-IQ')} د.ع
                            </span>
                          </td>
                          <td className="p-3.5 text-slate-500 text-[11px]">
                            تواصل: {uWallet?.contactCredits || 0} · تقديم: {uWallet?.applyCredits || 0}
                          </td>
                          <td className="p-3.5">
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              {u.adsCount || 0} إعلان
                            </span>
                          </td>
                          <td className="p-3.5 text-slate-500">
                            {new Date(u.createdAt).toLocaleDateString('ar-IQ')}
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleStartAdjust(u)}
                                className="bg-emerald-50 hover:bg-emerald-100 text-[#137A50] border border-emerald-300 font-bold text-[11px] px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                                title="إيداع أو خصم رصيد للمستخدم"
                              >
                                <Wallet className="w-3.5 h-3.5 text-emerald-700" />
                                <span>تعديل الرصيد</span>
                              </button>
                              <button
                                onClick={() => {
                                  setActiveTab('ads');
                                  setAdSearchQuery(u.email);
                                }}
                                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                              >
                                إعلاناته
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: PAYMENTS MANAGEMENT */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          
          {/* Header & Sub-filters */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black text-sm text-slate-900 ml-2">طلبات وسجلات الدفع:</span>
              {[
                { id: 'all', label: 'الكل' },
                { id: 'pending', label: 'بانتظار تأكيد الدفع' },
                { id: 'approved', label: 'تم تأكيد الدفع' },
                { id: 'rejected', label: 'مرفوض' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setPaymentStatusFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                    paymentStatusFilter === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {f.label} ({payments.filter(p => f.id === 'all' ? true : p.status === f.id).length})
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <input
                type="text"
                value={paymentSearchQuery}
                onChange={(e) => setPaymentSearchQuery(e.target.value)}
                placeholder="بحث بالاسم، الهاتف، أو رقم الطلب..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pr-8 pl-3 py-1.5 text-xs focus:bg-white focus:outline-hidden"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-2.5 top-2" />
            </div>
          </div>

          {filteredPayments.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500 space-y-2">
              <CreditCard className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-bold text-slate-700">لا توجد طلبات دفع في هذا التصنيف.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPayments.map((p) => {
                const linkedAd = ads.find(a => a.id === p.adId || (p.orderNumber && a.paymentOrderNumber === p.orderNumber));
                const adTypeLabel = linkedAd 
                  ? (linkedAd.type === 'job' ? 'فرصة عمل (لديّ وظيفة)' : 'باحث عن عمل (أبحث عن عمل)')
                  : (p.operationType === 'publish_ad' ? 'رسوم نشر إعلان' : p.operationType === 'contact_credit' ? 'رصيد تواصل' : 'رصيد تقديم');

                return (
                  <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs shadow-2xs">
                    
                    {/* Top Row: User, Amount, Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-sm text-slate-900">{p.userName}</span>
                        <span className="text-slate-400 font-mono">({p.phone})</span>
                        <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-semibold">
                          نوع الإعلان: {adTypeLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="font-black text-sm text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                          {p.amount.toLocaleString('ar-IQ')} د.ع
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                          p.status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                          p.status === 'rejected' ? 'bg-rose-100 text-rose-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {p.status === 'approved' ? 'تم تأكيد الدفع' :
                           p.status === 'rejected' ? 'مرفوض' : 'بانتظار تأكيد الدفع'}
                        </span>
                      </div>
                    </div>

                    {/* Details Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-slate-600">
                      <div>
                        <span className="text-slate-400">رقم الطلب (Request ID): </span>
                        <span className="font-mono font-bold text-slate-900">{p.orderNumber || p.id}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">طريقة الدفع: </span>
                        <span className="font-bold text-slate-800">ماستركارد (8785305940)</span>
                      </div>
                      <div>
                        <span className="text-slate-400">رمز إدارة الإعلان: </span>
                        <span className="font-mono font-bold">{p.managementCode || 'لم يحدد'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">تاريخ الطلب: </span>
                        <span>{new Date(p.createdAt).toLocaleDateString('ar-IQ')}</span>
                      </div>
                    </div>

                    {/* Notes if any */}
                    {p.notes && (
                      <div className="bg-slate-50 p-2 rounded text-slate-700 text-xs">
                        <strong>ملاحظة: </strong>{p.notes}
                      </div>
                    )}

                    {/* Actions and Receipt */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        {p.receiptUrl ? (
                          <button
                            type="button"
                            onClick={() => setViewingReceiptUrl(p.receiptUrl || null)}
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-600" />
                            <span>عرض الوصل</span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-xs">لم يرفق صورة وصل</span>
                        )}

                        {linkedAd && (
                          <button
                            type="button"
                            onClick={() => setSelectedAdForDetails(linkedAd)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-600" />
                            <span>مراجعة الإعلان كاملاً</span>
                          </button>
                        )}

                        <a
                          href={buildWhatsAppLink(p.phone, `مرحباً ${p.userName}، بخصوص طلب الدفع رقم ${p.orderNumber}...`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                          <span>مراسلة عبر واتساب</span>
                        </a>
                      </div>

                      {p.status === 'pending' ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handlePaymentStatus(p.id, 'rejected')}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer"
                          >
                            رفض الدفع
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handlePaymentStatus(p.id, 'approved');
                              if (p.adId) adminConfirmAdPayment(p.adId);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded-lg font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>تأكيد الدفع يدوياً</span>
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400">
                          {p.status === 'approved' ? 'تم تأكيد هذا الدفع يدوياً' : 'تم رفض هذا الطلب'}
                        </div>
                      )}
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: REPORTS MANAGEMENT */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-black text-sm text-slate-900 ml-2">بلاغات الزوار:</span>
              {[
                { id: 'all', label: 'الكل' },
                { id: 'pending', label: 'قيد المتابعة' },
                { id: 'resolved', label: 'تم اتخاذ إجراء' },
                { id: 'dismissed', label: 'تم التجاهل' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setReportStatusFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                    reportStatusFilter === f.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {f.label} ({reports.filter(r => f.id === 'all' ? true : r.status === f.id).length})
                </button>
              ))}
            </div>
          </div>

          {filteredReports.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500 space-y-2">
              <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto" />
              <p className="font-bold text-slate-700">لا توجد بلاغات في هذا التصنيف.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReports.map((rep) => {
                const relatedAd = ads.find(a => a.id === rep.adId);

                return (
                  <div key={rep.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs shadow-2xs">
                    <div className="flex flex-wrap justify-between items-center border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="bg-rose-50 border border-rose-200 text-rose-800 px-2 py-0.5 rounded font-black text-xs">
                          نوع البلاغ: {rep.reason}
                        </span>
                        <span className="text-slate-400 font-mono text-[11px]">
                          {new Date(rep.createdAt).toLocaleDateString('ar-IQ')}
                        </span>
                      </div>

                      <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                        rep.status === 'resolved' ? 'bg-emerald-100 text-emerald-800' :
                        rep.status === 'dismissed' ? 'bg-slate-100 text-slate-600' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {rep.status === 'resolved' ? 'تم الحل' : rep.status === 'dismissed' ? 'تم التجاهل' : 'قيد المتابعة'}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400">الإعلان المعني: </span>
                      <strong className="text-slate-900 text-sm">{rep.adTitle}</strong>
                    </div>

                    {rep.details && (
                      <div className="text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                        «{rep.details}»
                      </div>
                    )}

                    <div className="pt-2 flex flex-wrap justify-between items-center gap-2 border-t border-slate-100">
                      <div>
                        {relatedAd ? (
                          <button
                            type="button"
                            onClick={() => setSelectedAdForDetails(relatedAd)}
                            className="text-xs text-emerald-700 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة تفاصيل الإعلان المعني</span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-xs">الإعلان محذوف مسبقاً</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleReportAction(rep.id, 'dismissed')}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer"
                        >
                          تجاهل البلاغ
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('هل أنت متأكد من حذف الإعلان المخالف؟')) {
                              handleDeleteAd(rep.adId);
                              handleReportAction(rep.id, 'resolved');
                            }
                          }}
                          className="bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 rounded-lg font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف الإعلان المخالف</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: PLATFORM SETTINGS */}
      {activeTab === 'settings' && settings && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 max-w-2xl shadow-xs">
          <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">إعدادات المنصة وسياسات النشر</h2>
              <p className="text-xs text-slate-500">التحكم برسوم النشر، مدة الإعلان، وسائل الدفع، ورقم واتساب الإدارة</p>
            </div>
          </div>

          {settingsSavedMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{settingsSavedMsg}</span>
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            
            {/* Publishing fees */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  رسوم نشر فرصة عمل (لديّ وظيفة) د.ع: *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="250"
                  value={settings.employerPublishingFee ?? PRICING_CONFIG.EMPLOYER_PUBLISHING_FEE}
                  onChange={(e) => setSettings({ ...settings, employerPublishingFee: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-bold text-emerald-800 focus:bg-white focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-500">القيمة المحددة: 3,000 د.ع لكل إعلان وظيفة</span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  رسوم نشر باحث (أبحث عن عمل) د.ع: *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="250"
                  value={settings.seekerPublishingFee ?? PRICING_CONFIG.JOB_SEEKER_PUBLISHING_FEE}
                  onChange={(e) => setSettings({ ...settings, seekerPublishingFee: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-bold text-emerald-800 focus:bg-white focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-500">القيمة المحددة: 1,500 د.ع لكل إعلان باحث</span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  رسوم التقديم على وظيفة د.ع: *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="250"
                  value={settings.applyCreditFee ?? PRICING_CONFIG.JOB_APPLICATION_FEE}
                  onChange={(e) => setSettings({ ...settings, applyCreditFee: Number(e.target.value) })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-bold text-emerald-800 focus:bg-white focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-500">القيمة المحددة: 1,500 د.ع لكل تقديم</span>
              </div>
            </div>

            {/* Paid publishing toggle */}
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-800 block text-xs">تفعيل النشر المدفوع (3,000 د.ع للوظائف / 1,500 د.ع للباحثين):</span>
                  <span className="text-[11px] text-slate-500 leading-relaxed block">
                    عند التفعيل، يلزم تحويل رسوم النشر إلى رقم الماستركارد وتأكيد الإدارة قبل نشر الإعلان.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={!settings.freePublishForEmployers}
                  onChange={(e) => setSettings({ ...settings, freePublishForEmployers: !e.target.checked })}
                  className="w-5 h-5 accent-emerald-600 cursor-pointer shrink-0"
                />
              </div>
            </div>

            {/* Admin WhatsApp */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                رقم واتساب الإدارة المعتمد (لاستقبال صور الوصولات): *
              </label>
              <input
                type="text"
                required
                value={settings.adminWhatsapp || '07859918520'}
                onChange={(e) => setSettings({ ...settings, adminWhatsapp: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono text-slate-900 focus:bg-white focus:outline-hidden"
              />
              <span className="text-[10px] text-slate-500">الرقم المعتمد: 07859918520</span>
            </div>

            {/* Payment Method Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  وسيلة الدفع المعتمدة: *
                </label>
                <input
                  type="text"
                  required
                  value={settings.paymentMethodsText || 'ماستركارد (Mastercard)'}
                  onChange={(e) => setSettings({ ...settings, paymentMethodsText: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:bg-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  رقم بطاقة / حساب ماستركارد المعتمد: *
                </label>
                <input
                  type="text"
                  required
                  value={settings.paymentAccountNumber || '8785305940'}
                  onChange={(e) => setSettings({ ...settings, paymentAccountNumber: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono text-slate-900 focus:bg-white focus:outline-hidden"
                />
              </div>
            </div>

            {/* Notice Bar */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                شريط التنبيه العام أعلى الموقع:
              </label>
              <textarea
                rows={2}
                value={settings.platformNotice || ''}
                onChange={(e) => setSettings({ ...settings, platformNotice: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:bg-white focus:outline-hidden"
                placeholder="أهلاً بكم في منصة سوق الشغل العراقية..."
              />
            </div>

            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-6 py-2.5 rounded-xl transition-colors shadow-2xs cursor-pointer"
            >
              حفظ وتطبيق التغييرات
            </button>
          </form>
        </div>
      )}

      {/* SECTION 5: STATISTICS */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2 mb-1">
              <BarChart3 className="w-5 h-5 text-emerald-600" />
              <span>إحصائيات وأداء منصة «سوق الشغل»</span>
            </h2>
            <p className="text-xs text-slate-500">نظرة شاملة ودقيقة على حركة الإعلانات، المدفوعات، والإيرادات</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
                <span>إجمالي الإعلانات المسجلة</span>
                <Layers className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-3xl font-black text-slate-900">{stats.total}</div>
              <div className="text-[11px] text-slate-400">
                {stats.jobsCount} فرصة عمل · {stats.seekersCount} باحث عن عمل
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-emerald-200 p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-emerald-700 text-xs font-bold">
                <span>الإعلانات المنشورة حالياً</span>
                <CheckCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-3xl font-black text-emerald-700">{stats.published}</div>
              <div className="text-[11px] text-emerald-800">
                ظاهرة في الواجهة العامة ونتائج البحث
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-amber-700 text-xs font-bold">
                <span>إعلانات قيد المراجعة</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-3xl font-black text-amber-700">{stats.pending}</div>
              <div className="text-[11px] text-amber-800">
                تنتظر تأكيد الدفع والتدقيق الإداري
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
                <span>إعلانات منتهية (14 يوماً)</span>
                <Calendar className="w-4 h-4 text-slate-400" />
              </div>
              <div className="text-3xl font-black text-slate-600">{stats.expired}</div>
              <div className="text-[11px] text-slate-400">
                أُزيلت تلقائياً من العرض العام
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-rose-200 p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-rose-700 text-xs font-bold">
                <span>إعلانات مرفوضة</span>
                <XCircle className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-3xl font-black text-rose-700">{stats.rejected}</div>
              <div className="text-[11px] text-rose-800">
                مرفوضة مع تسجيل السبب لصاحب الإعلان
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-sky-200 p-5 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-sky-700 text-xs font-bold">
                <span>إجمالي طلبات الدفع</span>
                <CreditCard className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-3xl font-black text-sky-700">{stats.paymentRequests}</div>
              <div className="text-[11px] text-sky-800">
                {stats.pendingPayments} بانتظار التأكيد
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-emerald-300 p-5 space-y-2 shadow-2xs sm:col-span-2">
              <div className="flex items-center justify-between text-emerald-800 text-xs font-bold">
                <span>المدفوعات المؤكدة والإيرادات</span>
                <TrendingUp className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-3xl font-black text-emerald-700">
                {stats.totalRevenue.toLocaleString('ar-IQ')} د.ع
              </div>
              <div className="text-[11px] text-emerald-900 font-medium">
                تم تأكيد {stats.confirmedPayments} عملية دفع بنجاح عبر الماستركارد
              </div>
            </div>
          </div>
        </div>
      )}

      {/* APPLICATIONS TAB */}
      {activeTab === 'applications' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 font-bold text-slate-800 text-sm">
            طلبات التقديم على الوظائف ({applications.length})
          </div>

          {applications.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-xs text-slate-500">
              لا توجد طلبات تقديم مسجلة حالياً.
            </div>
          ) : (
            <div className="space-y-3">
              {applications.map((app) => (
                <div key={app.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <span className="font-bold text-slate-900 text-sm">{app.applicantName}</span>
                    <span className="text-slate-500">متقدم على: <strong>{app.jobTitle}</strong></span>
                    <span className="text-slate-400 font-mono text-[11px]">{new Date(app.createdAt).toLocaleDateString('ar-IQ')}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-slate-600">
                    <div><span className="text-slate-400">الهاتف: </span><span className="font-mono font-bold text-slate-800">{app.applicantPhone}</span></div>
                    <div><span className="text-slate-400">المؤهل: </span>{app.qualification}</div>
                    <div><span className="text-slate-400">الخبرة: </span>{app.experience}</div>
                  </div>

                  {app.skills && (
                    <div className="text-slate-600">
                      <span className="text-slate-400">المهارات: </span>{app.skills}
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                    <div>
                      {app.cvUrl ? (
                        <a
                          href={app.cvUrl}
                          download={app.cvFileName || 'CV.pdf'}
                          className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3 py-1 rounded text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5 text-emerald-600" />
                          <span>تحميل السيرة الذاتية (CV)</span>
                        </a>
                      ) : (
                        <span className="text-slate-400 text-xs">بدون ملف CV</span>
                      )}
                    </div>

                    <a
                      href={buildWhatsAppLink(app.applicantPhone, `مرحباً ${app.applicantName}...`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                      <span>فتح واتساب المتقدم</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AD & PAYMENT DETAILS REVIEW MODAL (Requirement 7) */}
      {selectedAdForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-5 sm:p-7 space-y-6 shadow-2xl relative max-h-[92vh] overflow-y-auto text-slate-800">
            
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-3 gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-1 rounded-lg font-bold text-xs ${
                  selectedAdForDetails.type === 'job' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'
                }`}>
                  {selectedAdForDetails.type === 'job' ? 'فرصة عمل (لديّ وظيفة)' : 'باحث عن عمل (أبحث عن عمل)'}
                </span>
                <h3 className="font-black text-lg text-slate-900">{selectedAdForDetails.title}</h3>
                {selectedAdForDetails.paymentOrderNumber && (
                  <span className="font-mono bg-slate-100 border border-slate-200 text-slate-700 px-2 py-0.5 rounded text-xs font-bold">
                    رقم الطلب: {selectedAdForDetails.paymentOrderNumber}
                  </span>
                )}
                <span className="font-mono text-slate-400 text-xs">
                  (معرف الإعلان: {selectedAdForDetails.id})
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedAdForDetails(null);
                  setRejectingAdId(null);
                  setRejectingPaymentAdId(null);
                }}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold px-2 py-1 rounded cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            {/* SECTION 1: PAYMENT INFORMATION & RECEIPT (Critical Requirement 3, 4, 5, 7) */}
            <div className="bg-emerald-50/60 border-2 border-emerald-300 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/80 pb-3">
                <div className="flex items-center gap-2 font-black text-emerald-950 text-sm sm:text-base">
                  <CreditCard className="w-5 h-5 text-emerald-700 shrink-0" />
                  <span>بيانات الدفع والوصل (رسوم النشر: {formatIraqiDinar(getPublishingFee(selectedAdForDetails.type, settings))})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-bold">حالة الدفع:</span>
                  <span className={`px-2.5 py-1 rounded-full font-bold text-xs ${
                    selectedAdForDetails.paymentStatus === 'approved' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                    selectedAdForDetails.paymentStatus === 'rejected' ? 'bg-rose-100 text-rose-800 border border-rose-300' :
                    'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}>
                    {selectedAdForDetails.paymentStatus === 'approved' ? 'تم تأكيد الدفع' :
                     selectedAdForDetails.paymentStatus === 'rejected' ? 'مرفوض' : 'بانتظار تأكيد الدفع'}
                  </span>
                </div>
              </div>

              {/* Payment Details Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <span className="text-slate-400 block mb-0.5">المبلغ المطلوب:</span>
                  <span className="font-black text-emerald-800 text-sm">
                    {formatIraqiDinar(getPublishingFee(selectedAdForDetails.type, settings))}
                  </span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <span className="text-slate-400 block mb-0.5">رقم الطلب (Request ID):</span>
                  <span className="font-mono font-bold text-slate-900">{selectedAdForDetails.paymentOrderNumber || 'REQ'}</span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <span className="text-slate-400 block mb-0.5">اسم صاحب التحويل:</span>
                  <span className="font-bold text-slate-900">
                    {selectedAdForDetails.payerName || selectedAdForDetails.organizationName || selectedAdForDetails.seekerName || 'نفس المعلن'}
                  </span>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-emerald-100">
                  <span className="text-slate-400 block mb-0.5">طريقة التحويل:</span>
                  <span className="font-mono font-bold text-slate-800">ماستركارد (8785305940)</span>
                </div>
              </div>

              {/* Receipt Screenshot Box */}
              <div className="bg-white p-4 rounded-xl border border-emerald-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <span>صورة وصل التحويل (Screenshot):</span>
                  </span>

                  {selectedAdForDetails.receiptUrl && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingReceiptUrl(selectedAdForDetails.receiptUrl || null)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>عرض الوصل بالحجم الكامل</span>
                      </button>
                      <a
                        href={selectedAdForDetails.receiptUrl}
                        download={`receipt-${selectedAdForDetails.paymentOrderNumber || selectedAdForDetails.id}`}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تنزيل</span>
                      </a>
                    </div>
                  )}
                </div>

                {selectedAdForDetails.receiptUrl ? (
                  <div 
                    onClick={() => setViewingReceiptUrl(selectedAdForDetails.receiptUrl || null)}
                    className="cursor-pointer border-2 border-dashed border-slate-300 hover:border-emerald-500 rounded-xl p-2 bg-slate-50 flex flex-col items-center justify-center transition-colors group"
                  >
                    {selectedAdForDetails.receiptUrl.startsWith('data:application/pdf') ? (
                      <div className="py-6 text-center space-y-2">
                        <FileText className="w-12 h-12 text-rose-500 mx-auto" />
                        <div className="text-xs font-bold text-slate-800">مستند وصل التحويل (ملف PDF)</div>
                        <div className="text-[11px] text-emerald-700 font-semibold group-hover:underline">اضغط هنا لمعاينة ملف الـ PDF كاملاً</div>
                      </div>
                    ) : (
                      <div className="relative w-full flex flex-col items-center">
                        <img
                          src={selectedAdForDetails.receiptUrl}
                          alt="وصل التحويل"
                          className="max-h-56 max-w-full object-contain rounded-lg shadow-2xs"
                        />
                        <div className="text-[11px] text-slate-500 mt-2 font-medium flex items-center gap-1">
                          <Eye className="w-3 h-3 text-slate-400" />
                          <span>اضغط لتكبير صورة الوصل ومطابقة تفاصيل التحويل</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>تنبيه: لم يرفق المستخدم صورة وصل التحويل في هذا الطلب.</span>
                  </div>
                )}
              </div>

              {/* Payment Review Actions (Confirm / Reject Payment) */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-600">إجراءات مراجعة الدفع:</span>
                <div className="flex items-center gap-2">
                  {selectedAdForDetails.paymentStatus !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => handleConfirmAdPaymentAction(selectedAdForDetails.id)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    >
                      <CheckCircle className="w-4 h-4" />
                      <span>تأكيد استلام الدفع ({formatIraqiDinar(getPublishingFee(selectedAdForDetails.type, settings))})</span>
                    </button>
                  )}

                  {selectedAdForDetails.paymentStatus !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => setRejectingPaymentAdId(selectedAdForDetails.id)}
                      className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>رفض الدفع</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Reject Payment Prompt Box */}
              {rejectingPaymentAdId === selectedAdForDetails.id && (
                <div className="bg-rose-50 border border-rose-200 p-3.5 rounded-xl space-y-2.5">
                  <div className="font-bold text-rose-900 text-xs flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                    <span>سبب رفض الدفع (مثال: الوصل غير واضح، المبلغ لم يصل للحساب...):</span>
                  </div>
                  <textarea
                    rows={2}
                    value={paymentRejectReasonInput}
                    onChange={(e) => setPaymentRejectReasonInput(e.target.value)}
                    placeholder="اكتب سبب رفض عملية الدفع..."
                    className="w-full bg-white border border-rose-300 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-hidden"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingPaymentAdId(null);
                        setPaymentRejectReasonInput('');
                      }}
                      className="text-xs bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-lg font-bold"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectAdPaymentAction(selectedAdForDetails.id, paymentRejectReasonInput)}
                      className="text-xs bg-rose-600 hover:bg-rose-700 text-white px-4 py-1.5 rounded-lg font-bold shadow-2xs"
                    >
                      تأكيد رفض الدفع
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 2: AD INFORMATION (Requirement 2 & 7) */}
            <div className="space-y-4">
              <div className="font-black text-slate-900 text-sm sm:text-base border-b border-slate-200 pb-2 flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-slate-700" />
                <span>بيانات ومعلومات الإعلان الكاملة</span>
              </div>

              {/* Grid Attributes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 block mb-0.5">رمز إدارة الإعلان (سري):</span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono font-black text-slate-900 text-sm">{selectedAdForDetails.managementCode}</span>
                    <span className="text-[10px] text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded font-bold">سري</span>
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">رقم الهاتف (واتساب):</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-slate-900">{selectedAdForDetails.rawPhone}</span>
                    <a
                      href={buildWhatsAppLink(selectedAdForDetails.rawPhone, `مرحباً، بخصوص إعلانكم «${selectedAdForDetails.title}» في سوق الشغل...`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-600 hover:text-emerald-700"
                      title="فتح واتساب"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  </div>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">المحافظة والقضاء:</span>
                  <span className="font-bold text-slate-900">{selectedAdForDetails.province} · {selectedAdForDetails.district}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">المجال المهني:</span>
                  <span className="font-bold text-slate-900">{selectedAdForDetails.jobType}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">طبيعة الدوام / نوع العمل:</span>
                  <span className="font-bold text-slate-900">{selectedAdForDetails.workType || 'دوام كامل'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">الراتب / الأجر:</span>
                  <span className="font-bold text-emerald-800">{selectedAdForDetails.salary || 'غير محدد'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">حالة الإعلان:</span>
                  <span className={`font-bold px-2 py-0.5 rounded text-[11px] inline-block ${
                    selectedAdForDetails.status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                    selectedAdForDetails.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                    selectedAdForDetails.status === 'expired' ? 'bg-slate-200 text-slate-700' :
                    'bg-rose-100 text-rose-800'
                  }`}>
                    {selectedAdForDetails.status === 'approved' ? 'منشور' :
                     selectedAdForDetails.status === 'pending' ? 'قيد المراجعة' :
                     selectedAdForDetails.status === 'expired' ? 'منتهي الصلاحية' : 'مرفوض'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">تاريخ التقديم:</span>
                  <span className="text-slate-700">{new Date(selectedAdForDetails.createdAt).toLocaleString('ar-IQ')}</span>
                </div>
              </div>

              {/* Publisher Name */}
              {selectedAdForDetails.organizationName && (
                <div className="text-xs">
                  <span className="text-slate-400 block font-semibold mb-1">اسم المؤسسة أو جهة العمل:</span>
                  <div className="bg-slate-50 p-2.5 rounded-lg font-bold text-slate-900 border border-slate-200">
                    {selectedAdForDetails.organizationName}
                  </div>
                </div>
              )}

              {selectedAdForDetails.seekerName && (
                <div className="text-xs">
                  <span className="text-slate-400 block font-semibold mb-1">اسم الباحث عن عمل:</span>
                  <div className="bg-slate-50 p-2.5 rounded-lg font-bold text-slate-900 border border-slate-200">
                    {selectedAdForDetails.seekerName}
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="text-xs">
                <span className="text-slate-400 block font-semibold mb-1">تفاصيل ووصف الإعلان:</span>
                <div className="bg-slate-50 p-3 rounded-lg leading-relaxed whitespace-pre-wrap border border-slate-200 text-slate-800">
                  {selectedAdForDetails.description}
                </div>
              </div>

              {/* Requirements */}
              {selectedAdForDetails.requirements && (
                <div className="text-xs">
                  <span className="text-slate-400 block font-semibold mb-1">شروط ومتطلبات العمل:</span>
                  <div className="bg-slate-50 p-3 rounded-lg leading-relaxed whitespace-pre-wrap border border-slate-200 text-slate-800">
                    {selectedAdForDetails.requirements}
                  </div>
                </div>
              )}

              {/* Seeker Education and Experience */}
              {(selectedAdForDetails.qualification || selectedAdForDetails.experienceYears) && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {selectedAdForDetails.qualification && (
                    <div>
                      <span className="text-slate-400 block font-semibold mb-1">المؤهل الدراسي:</span>
                      <div className="bg-slate-50 p-2.5 rounded-lg font-bold border border-slate-200">{selectedAdForDetails.qualification}</div>
                    </div>
                  )}
                  {selectedAdForDetails.graduationYear && (
                    <div>
                      <span className="text-slate-400 block font-semibold mb-1">سنة التخرج:</span>
                      <div className="bg-slate-50 p-2.5 rounded-lg font-bold border border-slate-200">{selectedAdForDetails.graduationYear}</div>
                    </div>
                  )}
                  {selectedAdForDetails.experienceYears && (
                    <div>
                      <span className="text-slate-400 block font-semibold mb-1">سنوات الخبرة:</span>
                      <div className="bg-slate-50 p-2.5 rounded-lg font-bold border border-slate-200">{selectedAdForDetails.experienceYears}</div>
                    </div>
                  )}
                </div>
              )}

              {/* Skills */}
              {selectedAdForDetails.skills && selectedAdForDetails.skills.length > 0 && (
                <div className="text-xs">
                  <span className="text-slate-400 block font-semibold mb-1">المهارات:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedAdForDetails.skills.map((s, idx) => (
                      <span key={idx} className="bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md font-medium text-xs border border-slate-200">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* CV File */}
              {selectedAdForDetails.cvUrl && (
                <div className="text-xs">
                  <span className="text-slate-400 block font-semibold mb-1">ملف السيرة الذاتية (CV):</span>
                  <a
                    href={selectedAdForDetails.cvUrl}
                    download={selectedAdForDetails.cvFileName || 'CV.pdf'}
                    className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3.5 py-2 rounded-lg font-bold text-xs hover:bg-emerald-100 transition-colors"
                  >
                    <FileText className="w-4 h-4 text-emerald-600" />
                    <span>تحميل ومعاينة الـ CV ({selectedAdForDetails.cvFileName || 'ملف PDF'})</span>
                  </a>
                </div>
              )}

              {/* Rejection Note if exists */}
              {selectedAdForDetails.rejectReason && (
                <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl text-rose-900 text-xs">
                  <span className="font-bold block mb-1">سبب الرفض المسجل مسبقاً:</span>
                  <div>{selectedAdForDetails.rejectReason}</div>
                </div>
              )}

              {/* Rejection Prompt Box for Ad */}
              {rejectingAdId === selectedAdForDetails.id && (
                <div className="bg-rose-50 border border-rose-200 p-3.5 rounded-xl space-y-2.5">
                  <div className="font-bold text-rose-900 text-xs">حدد سبب رفض الإعلان:</div>
                  <textarea
                    rows={2}
                    value={rejectReasonInput}
                    onChange={(e) => setRejectReasonInput(e.target.value)}
                    placeholder="اكتب سبب الرفض ليظهر للمعلن..."
                    className="w-full bg-white border border-rose-300 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-hidden"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingAdId(null);
                        setRejectReasonInput('');
                      }}
                      className="text-xs bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-lg font-bold"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectSubmit(selectedAdForDetails.id)}
                      className="text-xs bg-rose-600 hover:bg-rose-700 text-white px-4 py-1.5 rounded-lg font-bold shadow-2xs"
                    >
                      تأكيد رفض الإعلان
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 3: MODAL ACTIONS (Requirement 7) */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-bold">الحالة الإدارية:</span>
                <select
                  value={selectedAdForDetails.status}
                  onChange={(e) => handleChangeAdStatus(selectedAdForDetails.id, e.target.value)}
                  className="bg-slate-100 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-hidden"
                >
                  <option value="pending">قيد المراجعة</option>
                  <option value="approved">منشور ومعتمد</option>
                  <option value="rejected">مرفوض</option>
                  <option value="expired">منتهي الصلاحية</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedAdForDetails.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => handleApproveAd(selectedAdForDetails.id)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>اعتماد ونشر الإعلان</span>
                  </button>
                )}

                {selectedAdForDetails.status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => setRejectingAdId(selectedAdForDetails.id)}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold text-xs px-3.5 py-2 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>رفض الإعلان</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleDeleteAd(selectedAdForDetails.id)}
                  className="bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 border border-slate-200 font-bold text-xs px-3.5 py-2 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف الإعلان</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* RECEIPT PREVIEW MODAL */}
      {viewingReceiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-4 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>معاينة صورة وصل التحويل</span>
              </h3>
              <button
                onClick={() => setViewingReceiptUrl(null)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold px-2 py-1 rounded cursor-pointer"
              >
                ✕ إغلاق
              </button>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center bg-slate-50 p-3 rounded-xl border border-slate-200">
              {viewingReceiptUrl.startsWith('data:application/pdf') ? (
                <iframe
                  src={viewingReceiptUrl}
                  title="وصل التحويل PDF"
                  className="w-full h-96 rounded"
                />
              ) : (
                <img
                  src={viewingReceiptUrl}
                  alt="وصل التحويل"
                  className="max-h-[60vh] max-w-full object-contain rounded shadow-xs"
                />
              )}
            </div>

            <div className="flex justify-between items-center pt-2">
              <a
                href={viewingReceiptUrl}
                download="payment-receipt"
                className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-4 py-2 rounded-lg transition-colors"
              >
                تنزيل الملف
              </a>
              <button
                onClick={() => setViewingReceiptUrl(null)}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-lg transition-colors cursor-pointer"
              >
                تمت المعاينة
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
