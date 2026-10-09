import React, { useState, useEffect, useMemo } from 'react';
import { 
  AppUser, 
  Ad, 
  Application, 
  PaymentRecord, 
  AppNotification, 
  UserWallet, 
  WalletTransaction,
  PlatformSettings
} from '../types';
import { 
  fetchUserAds, 
  updateUserAd, 
  closeUserAd, 
  deleteUserAd, 
  fetchUserApplications, 
  fetchEmployerApplicants, 
  fetchUserPayments, 
  fetchUserNotifications, 
  markNotificationRead,
  fetchSavedAds,
  toggleSavedAd
} from '../services/storageService';
import { 
  getUserWallet, 
  getUserTransactions 
} from '../services/walletService';
import { 
  updateUserProfile, 
  deleteUserAccount, 
  signOutUser, 
  signInWithGoogle, 
  confirmGoogleAccount 
} from '../services/authService';
import { formatIraqiDinar } from '../config/pricing';
import { IRAQ_GOVERNORATES } from '../data/iraqLocations';
import { ManualPaymentModal } from '../components/ManualPaymentModal';
import { INITIAL_SETTINGS } from '../data/initialData';
import { 
  User, 
  Briefcase, 
  Users, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Settings, 
  FileText, 
  CreditCard, 
  BarChart3, 
  LogOut, 
  PlusCircle, 
  Edit3, 
  Trash2, 
  Eye, 
  Phone, 
  Bell, 
  ArrowLeft, 
  MessageCircle, 
  Copy, 
  AlertTriangle, 
  Loader2,
  Wallet,
  Bookmark,
  ArrowUpRight,
  ArrowDownLeft,
  RotateCcw,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  Check
} from 'lucide-react';

export type AccountTab = 
  | 'overview' 
  | 'ads' 
  | 'applications' 
  | 'applicants' 
  | 'wallet' 
  | 'payments' 
  | 'saved' 
  | 'settings';

interface AccountPageProps {
  initialTab?: AccountTab;
  currentUser: AppUser | null;
  onNavigate: (tab: any, params?: any) => void;
  onSelectAd: (ad: Ad) => void;
  onOpenManageModal?: (code: string) => void;
  settings?: PlatformSettings;
}

export const AccountPage: React.FC<AccountPageProps> = ({
  initialTab = 'overview',
  currentUser,
  onNavigate,
  onSelectAd,
  onOpenManageModal,
  settings = INITIAL_SETTINGS
}) => {
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [authPromptLoading, setAuthPromptLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Data states
  const [myAds, setMyAds] = useState<Ad[]>([]);
  const [myApplications, setMyApplications] = useState<Application[]>([]);
  const [employerApplicants, setEmployerApplicants] = useState<Application[]>([]);
  const [myPayments, setMyPayments] = useState<PaymentRecord[]>([]);
  const [myNotifications, setMyNotifications] = useState<AppNotification[]>([]);
  const [mySavedAds, setMySavedAds] = useState<Ad[]>([]);
  const [userWallet, setUserWallet] = useState<UserWallet | null>(null);
  const [myTransactions, setMyTransactions] = useState<WalletTransaction[]>([]);

  // Top-up Modal State
  const [topupModalOpen, setTopupModalOpen] = useState(false);
  const [topupDefaultAmount, setTopupDefaultAmount] = useState<number>(5000);

  // Filter state for ads
  const [adFilter, setAdFilter] = useState<'all' | 'approved' | 'pending' | 'rejected' | 'closed'>('all');

  // Filter state for transactions
  const [txFilter, setTxFilter] = useState<'all' | 'topup' | 'ad' | 'apply' | 'contact' | 'admin'>('all');

  // Edit ad modal state
  const [editingAd, setEditingAd] = useState<Ad | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editGov, setEditGov] = useState('بغداد');
  const [editSalary, setEditSalary] = useState('');
  const [editReqs, setEditReqs] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  // Profile edit state
  const [profileName, setProfileName] = useState(currentUser?.displayName || '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phoneNumber || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  // Delete account modal state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Direct login form fallback
  const [directEmail, setDirectEmail] = useState('');
  const [directName, setDirectName] = useState('');
  const [showDirectForm, setShowDirectForm] = useState(false);

  // Sync tab with initialTab
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Load account data
  const loadAccountData = async () => {
    if (!currentUser?.uid) return;
    setLoading(true);
    try {
      const [ads, apps, applicants, payments, notifs, wallet, txs, saved] = await Promise.all([
        fetchUserAds(currentUser.uid),
        fetchUserApplications(currentUser.uid),
        fetchEmployerApplicants(currentUser.uid),
        fetchUserPayments(currentUser.uid),
        fetchUserNotifications(currentUser.uid),
        getUserWallet(currentUser.uid, currentUser.email, currentUser.displayName),
        getUserTransactions(currentUser.uid),
        fetchSavedAds(currentUser.uid)
      ]);
      setMyAds(ads);
      setMyApplications(apps);
      setEmployerApplicants(applicants);
      setMyPayments(payments);
      setMyNotifications(notifs);
      setUserWallet(wallet);
      setMyTransactions(txs);
      setMySavedAds(saved);
    } catch (err) {
      console.error('Error loading account data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser?.uid) {
      setProfileName(currentUser.displayName || '');
      setProfilePhone(currentUser.phoneNumber || '');
      loadAccountData();
    } else {
      setLoading(false);
    }
  }, [currentUser?.uid]);

  const handleGoogleLogin = async () => {
    setAuthPromptLoading(true);
    setAuthError('');
    try {
      const res = await signInWithGoogle();
      if (res.error) {
        setAuthError(res.error);
        if (res.errorCode === 'auth/unauthorized-domain' || res.errorCode === 'auth/popup-blocked') {
          setShowDirectForm(true);
        }
      }
    } catch {
      setAuthError('تعذر تسجيل الدخول، يرجى المحاولة مرة أخرى.');
      setShowDirectForm(true);
    } finally {
      setAuthPromptLoading(false);
    }
  };

  const handleDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directEmail || !directEmail.includes('@')) {
      setAuthError('يرجى إدخال بريد إلكتروني صالح.');
      return;
    }
    setAuthPromptLoading(true);
    setAuthError('');
    try {
      const res = await confirmGoogleAccount(directEmail.trim(), directName.trim() || undefined);
      if (res.error) {
        setAuthError(res.error);
      }
    } catch {
      setAuthError('تعذر تسجيل الدخول بالبريد الإلكتروني.');
    } finally {
      setAuthPromptLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    onNavigate('home');
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleCloseAd = async (adId: string) => {
    if (!currentUser) return;
    if (window.confirm('هل أنت متأكد من إغلاق التقديم على هذا الإعلان؟')) {
      await closeUserAd(adId, currentUser.uid);
      await loadAccountData();
    }
  };

  const handleDeleteAd = async (adId: string) => {
    if (!currentUser) return;
    if (window.confirm('هل أنت متأكد من رغبتك في حذف هذا الإعلان نهائياً؟')) {
      await deleteUserAd(adId, currentUser.uid);
      await loadAccountData();
    }
  };

  const handleStartEditAd = (ad: Ad) => {
    setEditingAd(ad);
    setEditTitle(ad.title || '');
    setEditDesc(ad.description || '');
    setEditGov(ad.province || 'بغداد');
    setEditSalary(ad.salary || '');
    setEditReqs(ad.requirements || '');
    setEditPhone(ad.rawPhone || ad.phone || '');
    setEditError('');
  };

  const handleSaveEditAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAd || !currentUser) return;
    setEditSaving(true);
    setEditError('');

    try {
      const res = await updateUserAd(editingAd.id, currentUser.uid, {
        title: editTitle,
        description: editDesc,
        province: editGov,
        salary: editSalary,
        requirements: editReqs,
        rawPhone: editPhone
      });

      if (!res.success) {
        setEditError(res.error || 'تعذر حفظ التعديلات.');
      } else {
        setEditingAd(null);
        await loadAccountData();
      }
    } catch (err: any) {
      setEditError(err?.message || 'حدث خطأ أثناء تعديل الإعلان.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setProfileSaving(true);
    setProfileMsg('');

    const res = await updateUserProfile(currentUser.uid, {
      displayName: profileName,
      phoneNumber: profilePhone
    });

    setProfileSaving(false);
    if (res.success) {
      setProfileMsg('تم تحديث بيانات الملف الشخصي بنجاح!');
      setTimeout(() => setProfileMsg(''), 3000);
    } else {
      setProfileMsg(res.error || 'تعذر حفظ التعديلات.');
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!currentUser) return;
    setDeletingAccount(true);
    try {
      await deleteUserAccount(currentUser.uid);
      onNavigate('home');
    } catch {
      alert('حدث خطأ أثناء محاولة حذف الحساب.');
    } finally {
      setDeletingAccount(false);
      setDeleteConfirmOpen(false);
    }
  };

  const handleRemoveSavedAd = (adId: string) => {
    toggleSavedAd(adId, currentUser?.uid);
    setMySavedAds(prev => prev.filter(a => a.id !== adId));
  };

  const openTopup = (amt = 5000) => {
    setTopupDefaultAmount(amt);
    setTopupModalOpen(true);
  };

  // Computed statistics
  const now = Date.now();
  const publishedAdsCount = useMemo(() => myAds.filter(a => a.status === 'approved' && (!a.expiresAt || a.expiresAt > now)).length, [myAds, now]);
  const pendingAdsCount = useMemo(() => myAds.filter(a => a.status === 'pending').length, [myAds]);
  const totalViews = useMemo(() => myAds.reduce((sum, a) => sum + (a.viewsCount || 0), 0), [myAds]);

  // Latest topup status
  const latestTopup = useMemo(() => {
    const topups = myPayments.filter(p => p.operationType === 'wallet_topup' || (!p.adId && p.amount >= 1000));
    return topups.length > 0 ? topups[0] : null;
  }, [myPayments]);

  // Filtered ads
  const filteredAds = useMemo(() => {
    if (adFilter === 'all') return myAds;
    if (adFilter === 'approved') return myAds.filter(a => a.status === 'approved' && (!a.expiresAt || a.expiresAt > now));
    if (adFilter === 'pending') return myAds.filter(a => a.status === 'pending');
    if (adFilter === 'rejected') return myAds.filter(a => a.status === 'rejected');
    if (adFilter === 'closed') return myAds.filter(a => a.vacancyStatus === 'closed' || a.status === 'expired' || (a.expiresAt && a.expiresAt <= now));
    return myAds;
  }, [myAds, adFilter, now]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    if (txFilter === 'all') return myTransactions;
    if (txFilter === 'topup') return myTransactions.filter(t => t.type === 'wallet_topup');
    if (txFilter === 'ad') return myTransactions.filter(t => t.type === 'ad_publish');
    if (txFilter === 'apply') return myTransactions.filter(t => t.type === 'job_application' || t.type === 'job_apply');
    if (txFilter === 'contact') return myTransactions.filter(t => t.type === 'contact_usage' || t.type === 'contact_unlock');
    if (txFilter === 'admin') return myTransactions.filter(t => t.type === 'admin_credit' || t.type === 'admin_debit' || t.type === 'adjustment');
    return myTransactions;
  }, [myTransactions, txFilter]);

  // AUTH GUARD SCREEN if user is not logged in
  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#137A50] border border-emerald-100 flex items-center justify-center mx-auto shadow-xs">
          <User className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-black text-slate-900">
            لوحة حسابك الشخصي
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            يرجى تسجيل الدخول للوصول إلى لوحة التحكم الشخصية وإدارة محفظتك وإعلاناتك وطلباتك.
          </p>
        </div>

        {authError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3.5 rounded-xl text-right flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <button
          onClick={handleGoogleLogin}
          disabled={authPromptLoading}
          className="w-full bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-sm py-3 px-4 rounded-xl transition-all shadow-xs flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          <span>{authPromptLoading ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول بواسطة Google'}</span>
        </button>

        {showDirectForm && (
          <div className="pt-4 border-t border-slate-200 text-right">
            <h4 className="text-xs font-bold text-slate-800 mb-2">الدخول المباشر بالبريد الإلكتروني:</h4>
            <form onSubmit={handleDirectLogin} className="space-y-2">
              <input
                type="email"
                required
                placeholder="بريدك الإلكتروني (name@example.com)"
                value={directEmail}
                onChange={(e) => setDirectEmail(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono text-left focus:border-emerald-600 focus:outline-hidden"
              />
              <input
                type="text"
                placeholder="اسمك الكامل (اختياري)"
                value={directName}
                onChange={(e) => setDirectName(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:border-emerald-600 focus:outline-hidden"
              />
              <button
                type="submit"
                disabled={authPromptLoading}
                className="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2.5 rounded-lg transition-colors cursor-pointer"
              >
                تأكيد الدخول المباشر
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6" dir="rtl">
      
      {/* Header Profile Banner */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {currentUser.photoURL ? (
              <img 
                src={currentUser.photoURL} 
                alt={currentUser.displayName || ''} 
                className="w-14 h-14 rounded-2xl border-2 border-emerald-100 object-cover shadow-2xs" 
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-[#137A50] text-white font-black flex items-center justify-center text-xl shadow-2xs">
                {currentUser.displayName?.[0] || 'U'}
              </div>
            )}
            <div className="text-right">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-slate-900">
                  {currentUser.displayName || 'مستخدم المنصة'}
                </h1>
                <span className="text-[10px] bg-emerald-50 text-[#137A50] font-bold px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#137A50]" />
                  حساب معتمد
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5 dir-ltr text-right">
                {currentUser.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => onNavigate('publish')}
              className="flex items-center gap-1.5 bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>نشر إعلان جديد</span>
            </button>
            <button
              onClick={() => openTopup(5000)}
              className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#137A50] border border-emerald-300 font-bold text-xs px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>شحن الرصيد</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-1.5 shadow-2xs overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#137A50] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>نظرة عامة</span>
          </button>

          <button
            onClick={() => setActiveTab('ads')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'ads'
                ? 'bg-[#137A50] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>إعلاناتي ({myAds.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('applications')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'applications'
                ? 'bg-[#137A50] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>تقديماتي ({myApplications.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('applicants')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'applicants'
                ? 'bg-[#137A50] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>المتقدمون ({employerApplicants.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('wallet')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'wallet'
                ? 'bg-[#137A50] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>المحفظة والرصيد</span>
          </button>

          <button
            onClick={() => setActiveTab('payments')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'payments'
                ? 'bg-[#137A50] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>الفواتير والطلبات ({myPayments.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('saved')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'saved'
                ? 'bg-[#137A50] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>المحفوظات ({mySavedAds.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#137A50] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>الإعدادات والملف</span>
          </button>
        </div>
      </div>

      {/* Main Tab Content */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#137A50] animate-spin mx-auto" />
          <p className="text-xs text-slate-500">جاري تحميل بيانات حسابك ومحفظتك...</p>
        </div>
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              
              {/* THE CENTRAL WALLET CARD */}
              <div className="bg-gradient-to-br from-[#137A50] via-[#0f6844] to-[#0a4b31] rounded-2xl p-5 sm:p-6 text-white shadow-lg relative overflow-hidden">
                <div className="absolute top-0 left-0 -mt-6 -ml-6 w-36 h-36 rounded-full bg-white/5 pointer-events-none" />
                <div className="absolute bottom-0 right-0 -mb-10 -mr-10 w-44 h-44 rounded-full bg-emerald-400/10 pointer-events-none" />
                
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="space-y-2 text-right">
                    <div className="flex items-center gap-2 text-emerald-100 text-xs font-bold">
                      <Wallet className="w-4 h-4 text-emerald-300" />
                      <span>رصيد حسابك المتاح</span>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl sm:text-4xl font-black tracking-tight text-white font-mono">
                        {(userWallet?.balance || 0).toLocaleString('ar-IQ')}
                      </span>
                      <span className="text-emerald-200 text-sm font-bold">دينار عراقي</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                      <span className="bg-white/10 px-2.5 py-1 rounded-lg backdrop-blur-xs text-emerald-100 border border-white/10">
                        رصيد التواصل: <strong className="text-white font-mono">{userWallet?.contactCredits || 0}</strong> جهة
                      </span>
                      <span className="bg-white/10 px-2.5 py-1 rounded-lg backdrop-blur-xs text-emerald-100 border border-white/10">
                        رصيد التقديم: <strong className="text-white font-mono">{userWallet?.applyCredits || 0}</strong> فرصة
                      </span>

                      {latestTopup && (
                        <span className={`px-2.5 py-1 rounded-lg font-bold border ${
                          latestTopup.status === 'approved' 
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                            : latestTopup.status === 'rejected'
                              ? 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                              : 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                        }`}>
                          حالة آخر شحن: {latestTopup.status === 'approved' ? 'معتمد' : latestTopup.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-row md:flex-col gap-2.5 shrink-0">
                    <button
                      onClick={() => openTopup(5000)}
                      className="flex-1 md:flex-initial flex items-center justify-center gap-2 bg-white text-[#137A50] hover:bg-emerald-50 font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl transition-all shadow-xs cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4 text-[#137A50]" />
                      <span>شحن الرصيد</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('wallet')}
                      className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-white/15 hover:bg-white/25 text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors backdrop-blur-xs border border-white/10 cursor-pointer"
                    >
                      <span>سجل الحركات المالية</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Stat Cards Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div 
                  onClick={() => setActiveTab('ads')}
                  className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs text-right space-y-1 cursor-pointer hover:border-emerald-300 transition-colors"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-xs font-bold">إعلاناتي المنشورة</span>
                    <CheckCircle2 className="w-4 h-4 text-[#137A50]" />
                  </div>
                  <div className="text-2xl font-black text-slate-900">{publishedAdsCount}</div>
                  <div className="text-[11px] text-slate-400">إعلان نشط حالياً</div>
                </div>

                <div 
                  onClick={() => setActiveTab('applications')}
                  className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs text-right space-y-1 cursor-pointer hover:border-emerald-300 transition-colors"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-xs font-bold">وظائف تقدمت إليها</span>
                    <FileText className="w-4 h-4 text-sky-600" />
                  </div>
                  <div className="text-2xl font-black text-slate-900">{myApplications.length}</div>
                  <div className="text-[11px] text-slate-400">طلبات تقديم مرسلة</div>
                </div>

                <div 
                  onClick={() => setActiveTab('applicants')}
                  className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs text-right space-y-1 cursor-pointer hover:border-emerald-300 transition-colors"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-xs font-bold">المتقدمون على وظائفي</span>
                    <Users className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-[#137A50]">{employerApplicants.length}</div>
                  <div className="text-[11px] text-slate-400">سيرة ذاتية واردة</div>
                </div>

                <div 
                  onClick={() => setActiveTab('saved')}
                  className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-2xs text-right space-y-1 cursor-pointer hover:border-emerald-300 transition-colors"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-xs font-bold">المحفوظات المفضلة</span>
                    <Bookmark className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="text-2xl font-black text-slate-900">{mySavedAds.length}</div>
                  <div className="text-[11px] text-slate-400">فرصة محفوظة</div>
                </div>
              </div>

              {/* Quick Actions Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => onNavigate('publish')}
                  className="p-3.5 bg-white border border-slate-200/90 hover:border-emerald-300 rounded-2xl flex items-center gap-3 text-right transition-all shadow-2xs cursor-pointer group"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#137A50] group-hover:bg-[#137A50] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <PlusCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">نشر إعلان وظيفة</h4>
                    <p className="text-[11px] text-slate-400">فرصة عمل أو سيرة ذاتية</p>
                  </div>
                </button>

                <button
                  onClick={() => openTopup(5000)}
                  className="p-3.5 bg-white border border-slate-200/90 hover:border-emerald-300 rounded-2xl flex items-center gap-3 text-right transition-all shadow-2xs cursor-pointer group"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#137A50] group-hover:bg-[#137A50] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">شحن رصيد المحفظة</h4>
                    <p className="text-[11px] text-slate-400">زين كاش، كي كارد، سوبر سيل</p>
                  </div>
                </button>

                <button
                  onClick={() => onNavigate('jobs')}
                  className="p-3.5 bg-white border border-slate-200/90 hover:border-emerald-300 rounded-2xl flex items-center gap-3 text-right transition-all shadow-2xs cursor-pointer group"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#137A50] group-hover:bg-[#137A50] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">تصفح فرص العمل</h4>
                    <p className="text-[11px] text-slate-400">عروض العمل في محافظتك</p>
                  </div>
                </button>
              </div>

              {/* Notifications / Activity Section */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3 text-right">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#137A50]" />
                    <span>آخر الإشعارات والتنبيهات</span>
                  </h3>
                  <span className="text-xs text-slate-400">
                    {myNotifications.length} إشعار
                  </span>
                </div>

                {myNotifications.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    لا توجد إشعارات جديدة حالياً.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {myNotifications.slice(0, 5).map((n) => (
                      <div key={n.id} className="py-2.5 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span className="w-2 h-2 rounded-full bg-[#137A50] mt-1.5 shrink-0" />
                          <div>
                            <div className="text-xs font-bold text-slate-800">{n.title}</div>
                            <div className="text-xs text-slate-500">{n.message}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {new Date(n.createdAt).toLocaleDateString('ar-IQ')}
                            </div>
                          </div>
                        </div>
                        {!n.read && (
                          <button
                            onClick={() => markNotificationRead(n.id)}
                            className="text-[11px] text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                          >
                            تحديد كمقروء
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 2: MY ADS */}
          {activeTab === 'ads' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs">
                  {[
                    { id: 'all' as const, label: 'الكل' },
                    { id: 'approved' as const, label: 'المنشورة' },
                    { id: 'pending' as const, label: 'قيد المراجعة' },
                    { id: 'rejected' as const, label: 'المرفوضة' },
                    { id: 'closed' as const, label: 'المغلقة والمنتهية' }
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setAdFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                        adFilter === f.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => onNavigate('publish')}
                  className="flex items-center gap-1.5 bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>نشر إعلان جديد</span>
                </button>
              </div>

              {filteredAds.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">لا توجد إعلانات مطابقة لهذا القسم.</h3>
                  <p className="text-xs text-slate-500">يمكنك نشر إعلانك الأول الآن ليصل لآلاف الباحثين وأصحاب الأعمال.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAds.map((ad) => {
                    const isClosed = ad.vacancyStatus === 'closed' || ad.status === 'expired' || (ad.expiresAt && ad.expiresAt <= now);
                    return (
                      <div 
                        key={ad.id}
                        className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs text-right space-y-3"
                      >
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                              ad.status === 'approved' && !isClosed
                                ? 'bg-emerald-50 text-[#137A50] border-emerald-200'
                                : ad.status === 'pending'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : ad.status === 'rejected'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}>
                              {ad.status === 'approved' && !isClosed ? 'منشور ونشط'
                                : ad.status === 'pending' ? 'بانتظار المراجعة'
                                : ad.status === 'rejected' ? 'مرفوض'
                                : 'مغلق / منتهي'}
                            </span>

                            <span className="text-[11px] text-slate-400">
                              {ad.province} · {ad.type === 'job' ? 'وظيفة شاغرة' : 'باحث عن عمل'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {ad.managementCode && (
                              <button
                                onClick={() => handleCopyCode(ad.managementCode)}
                                className="text-[11px] font-mono bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
                                title="نسخ رمز إدارة الإعلان"
                              >
                                <span>{ad.managementCode}</span>
                                {copiedCode === ad.managementCode ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3 text-slate-400" />
                                )}
                              </button>
                            )}

                            <span className="text-[11px] text-slate-400">
                              {new Date(ad.createdAt).toLocaleDateString('ar-IQ')}
                            </span>
                          </div>
                        </div>

                        <div>
                          <h4 
                            onClick={() => onSelectAd(ad)}
                            className="text-base font-bold text-slate-900 hover:text-[#137A50] cursor-pointer inline-block"
                          >
                            {ad.title}
                          </h4>
                          <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                            {ad.description}
                          </p>
                        </div>

                        {ad.rejectReason && (
                          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-2.5 rounded-xl">
                            <strong>سبب الرفض:</strong> {ad.rejectReason}
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleStartEditAd(ad)}
                              className="text-xs font-bold text-slate-700 hover:text-[#137A50] bg-slate-50 hover:bg-emerald-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>تعديل الإعلان</span>
                            </button>

                            {!isClosed && ad.type === 'job' && (
                              <button
                                onClick={() => handleCloseAd(ad.id)}
                                className="text-xs font-bold text-amber-700 hover:text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg cursor-pointer transition-colors"
                              >
                                إغلاق التقديم
                              </button>
                            )}

                            <button
                              onClick={() => handleDeleteAd(ad.id)}
                              className="text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>

                          <button
                            onClick={() => onSelectAd(ad)}
                            className="text-xs font-bold text-[#137A50] hover:text-[#0e6140] flex items-center gap-1 cursor-pointer"
                          >
                            <span>معاينة الإعلان</span>
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MY APPLICATIONS */}
          {activeTab === 'applications' && (
            <div className="space-y-4">
              {myApplications.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <FileText className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">لم تقدم على أي وظائف بعد.</h3>
                  <p className="text-xs text-slate-500">تصفح فرص العمل المتاحة في العراق وقدّم الآن لمتابعة حالة طلبك هنا.</p>
                  <button
                    onClick={() => onNavigate('jobs')}
                    className="bg-[#137A50] text-white font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
                  >
                    تصفح الوظائف
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myApplications.map((app) => (
                    <div 
                      key={app.id}
                      className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs text-right space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                          app.status === 'accepted'
                            ? 'bg-emerald-50 text-[#137A50] border-emerald-200'
                            : app.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {app.status === 'accepted' ? 'تم القبول / تواصل الإدارة'
                            : app.status === 'rejected' ? 'غير مناسب'
                            : 'قيد المراجعة'}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(app.createdAt).toLocaleDateString('ar-IQ')}
                        </span>
                      </div>

                      <div>
                        <h4 className="text-base font-bold text-slate-900">{app.jobTitle}</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          الاسم المقدم به: {app.applicantName} · الهاتف: {app.applicantPhone}
                        </p>
                      </div>

                      {app.statusNotes && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-700">
                          <strong>ملاحظات صاحب العمل:</strong> {app.statusNotes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: EMPLOYER APPLICANTS */}
          {activeTab === 'applicants' && (
            <div className="space-y-4">
              {employerApplicants.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Users className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">لا يوجد متقدمون على وظائفك حالياً.</h3>
                  <p className="text-xs text-slate-500">عندما يقوم الباحثون بالتقديم على إعلاناتك، ستظهر سيرهم الذاتية وتفاصيلهم هنا مباشرة.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {employerApplicants.map((applicant) => (
                    <div 
                      key={applicant.id}
                      className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs text-right space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                          متقدم لوظيفة: {applicant.jobTitle}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {applicant.appliedAt ? new Date(applicant.appliedAt).toLocaleDateString('ar-IQ') : 'حديثاً'}
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="text-base font-bold text-slate-900">{applicant.applicantName}</h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            المؤهل: {applicant.qualification || 'غير محدد'} · الخبرة: {applicant.experience || 'غير محدد'}
                          </p>
                        </div>

                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 flex items-center gap-2 self-start sm:self-auto">
                          <Phone className="w-3.5 h-3.5 text-[#137A50]" />
                          <span className="text-xs font-bold text-[#137A50] font-mono dir-ltr">
                            {applicant.applicantPhone}
                          </span>
                        </div>
                      </div>

                      {applicant.notes && (
                        <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
                          {applicant.notes}
                        </p>
                      )}

                      {applicant.cvUrl && (
                        <div className="pt-1">
                          <a 
                            href={applicant.cvUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 hover:text-sky-800 bg-sky-50 px-3 py-1.5 rounded-lg border border-sky-200"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>تحميل السيرة الذاتية (CV)</span>
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: CENTRAL WALLET & TRANSACTIONS */}
          {activeTab === 'wallet' && (
            <div className="space-y-6">
              
              {/* Main Wallet Balance Card */}
              <div className="bg-gradient-to-br from-[#137A50] to-[#0a4b31] rounded-2xl p-6 text-white shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-emerald-200 text-xs font-bold">
                      <Wallet className="w-4 h-4 text-emerald-300" />
                      <span>المحفظة المالية الإلكترونية (سوق الشغل)</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl sm:text-4xl font-black font-mono">
                        {(userWallet?.balance || 0).toLocaleString('ar-IQ')}
                      </span>
                      <span className="text-emerald-200 font-bold">دينار عراقي</span>
                    </div>
                  </div>

                  <button
                    onClick={() => openTopup(5000)}
                    className="bg-white text-[#137A50] hover:bg-emerald-50 font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer self-start sm:self-auto"
                  >
                    <PlusCircle className="w-4 h-4 text-[#137A50]" />
                    <span>شحن الرصيد الآن</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-white/10 p-3 rounded-xl border border-white/10">
                    <div className="text-emerald-200 text-[11px]">رصيد التواصل المباشر</div>
                    <div className="text-lg font-black font-mono mt-0.5">{userWallet?.contactCredits || 0} جهة</div>
                    <div className="text-[10px] text-emerald-300">لفتح أرقام الباحثين عن عمل</div>
                  </div>

                  <div className="bg-white/10 p-3 rounded-xl border border-white/10">
                    <div className="text-emerald-200 text-[11px]">رصيد التقديم على الوظائف</div>
                    <div className="text-lg font-black font-mono mt-0.5">{userWallet?.applyCredits || 0} فرصة</div>
                    <div className="text-[10px] text-emerald-300">للتقديم المباشر ومشاركة السيرة</div>
                  </div>

                  <div className="bg-white/10 p-3 rounded-xl border border-white/10 col-span-2 sm:col-span-1">
                    <div className="text-emerald-200 text-[11px]">طرق الشحن المدعومة</div>
                    <div className="text-xs font-bold mt-1 text-white">زين كاش · كي كارد · سوبر سيل</div>
                    <div className="text-[10px] text-emerald-300">تحويل محلي آمن ومباشر</div>
                  </div>
                </div>
              </div>

              {/* Transactions Ledger (سجل الحركات المالية) */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-[#137A50]" />
                      <span>سجل الحركات المالية والمدفوعات</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      سجل موثق لجميع عمليات الشحن، الخصم، والنشر الخاصة بحسابك
                    </p>
                  </div>

                  {/* Filter pills */}
                  <div className="flex items-center gap-1 overflow-x-auto text-xs">
                    {[
                      { id: 'all' as const, label: 'الكل' },
                      { id: 'topup' as const, label: 'شحن' },
                      { id: 'ad' as const, label: 'إعلانات' },
                      { id: 'apply' as const, label: 'تقديم' },
                      { id: 'contact' as const, label: 'تواصل' },
                      { id: 'admin' as const, label: 'الإدارة' }
                    ].map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setTxFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                          txFilter === f.id ? 'bg-[#137A50] text-white shadow-2xs' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredTransactions.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                      <Wallet className="w-6 h-6" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-700">لا توجد حركات مالية مسجلة بعد</h4>
                    <p className="text-[11px] text-slate-400">ستظهر هنا تفاصيل أي عملية شحن أو دفع تقوم بها عبر محفظتك.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredTransactions.map((tx) => {
                      const isCredit = tx.type === 'wallet_topup' || tx.type === 'admin_credit' || tx.type === 'refund';
                      return (
                        <div key={tx.id} className="py-3 flex items-center justify-between gap-3 text-right">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isCredit ? 'bg-emerald-50 text-[#137A50]' : 'bg-rose-50 text-rose-600'
                            }`}>
                              {isCredit ? (
                                <ArrowDownLeft className="w-4 h-4 stroke-[2.3]" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4 stroke-[2.3]" />
                              )}
                            </div>

                            <div className="space-y-0.5">
                              <div className="text-xs font-bold text-slate-800">
                                {tx.description || (
                                  tx.type === 'wallet_topup' ? 'شحن رصيد المحفظة'
                                  : tx.type === 'ad_publish' ? 'رسوم نشر إعلان'
                                  : tx.type === 'job_application' ? 'رسوم تقديم على وظيفة'
                                  : tx.type === 'contact_usage' ? 'فتح بيانات تواصل'
                                  : tx.type === 'admin_credit' ? 'إيداع من الإدارة'
                                  : tx.type === 'admin_debit' ? 'خصم من الإدارة'
                                  : tx.type === 'refund' ? 'استرجاع رصيد'
                                  : 'عملية محفظة'
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                <span>{new Date(tx.createdAt).toLocaleDateString('ar-IQ')}</span>
                                {tx.referenceId && <span className="font-mono">#{tx.referenceId}</span>}
                                {typeof tx.balanceAfter === 'number' && (
                                  <span className="text-slate-500 font-mono">الرصيد بعد: {tx.balanceAfter.toLocaleString('ar-IQ')} د.ع</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="text-left shrink-0">
                            <div className={`text-xs sm:text-sm font-black font-mono ${
                              isCredit ? 'text-[#137A50]' : 'text-rose-600'
                            }`} dir="ltr">
                              {isCredit ? '+' : '-'}{tx.amount.toLocaleString('ar-IQ')} IQD
                            </div>
                            <span className="text-[10px] text-slate-400">
                              {tx.status === 'completed' ? 'مكتمل' : tx.status === 'pending' ? 'قيد التدقيق' : 'مسترجع'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* TAB 6: PAYMENTS & TOP-UP REQUESTS */}
          {activeTab === 'payments' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">سجل إشعارات الدفع وطلبات الشحن</h3>
                  <p className="text-xs text-slate-400">متابعة الفواتير وطلبات الشحن المقدمة للإدارة وحالات اعتمادها</p>
                </div>

                <button
                  onClick={() => openTopup(5000)}
                  className="flex items-center gap-1.5 bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>طلب شحن جديد</span>
                </button>
              </div>

              {myPayments.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">لا توجد طلبات دفع مسجلة بحسابك.</h3>
                  <p className="text-xs text-slate-500">عمليات دفع رسوم النشر وشحن أرصدة المحفظة ستظهر تفاصيلها وحالات اعتمادها هنا.</p>
                  <button
                    onClick={() => openTopup(5000)}
                    className="bg-[#137A50] text-white font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
                  >
                    شحن رصيد المحفظة
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myPayments.map((p) => (
                    <div 
                      key={p.id}
                      className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs text-right space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md border ${
                          p.status === 'approved'
                            ? 'bg-emerald-50 text-[#137A50] border-emerald-200'
                            : p.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {p.status === 'approved' ? 'معتمد ومضاف للحساب' : p.status === 'rejected' ? 'مرفوض' : 'بانتظار مراجعة الإدارة'}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {new Date(p.createdAt).toLocaleDateString('ar-IQ')}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-slate-900">
                            {p.operationType === 'wallet_topup' ? 'طلب شحن محفظة'
                              : p.operationType === 'publish_ad' ? 'رسوم نشر إعلان'
                              : p.operationType === 'contact_credit' ? 'شحن رصيد تواصل'
                              : 'شحن رصيد تقديم'}
                          </div>
                          <div className="text-xs text-slate-400 font-mono mt-0.5">
                            رقم الطلب: {p.orderNumber}
                          </div>
                        </div>

                        <div className="text-base font-black text-slate-900 font-mono">
                          {p.amount.toLocaleString('ar-IQ')} د.ع
                        </div>
                      </div>

                      {p.rejectionReason && (
                        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3 rounded-xl space-y-1">
                          <strong className="block font-bold">سبب الرفض من الإدارة:</strong>
                          <p>{p.rejectionReason}</p>
                          <p className="text-[10px] text-rose-600 mt-1">يمكنك رفع صورة وصل جديدة وتقديم طلب شحن محدث.</p>
                        </div>
                      )}

                      {p.receiptUrl && (
                        <div className="pt-1">
                          <a 
                            href={p.receiptUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>معاينة صورة الوصل المرفقة</span>
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 7: SAVED ADS */}
          {activeTab === 'saved' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">الإعلانات والوظائف المحفوظة</h3>
                  <p className="text-xs text-slate-400">قائمة الفرص التي قمت بتمييزها للرجوع إليها لاحقاً</p>
                </div>
              </div>

              {mySavedAds.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Bookmark className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">لم تقم بحفظ أي إعلانات بعد.</h3>
                  <p className="text-xs text-slate-500">يمكنك الضغط على زر الحفظ بجانب أي وظيفة أو باحث لحفظها هنا لسهولة الوصول.</p>
                  <button
                    onClick={() => onNavigate('jobs')}
                    className="bg-[#137A50] text-white font-bold text-xs px-4 py-2 rounded-xl cursor-pointer"
                  >
                    تصفح الوظائف الآن
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {mySavedAds.map((ad) => (
                    <div 
                      key={ad.id}
                      className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs text-right space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-[#137A50] border border-emerald-200">
                          {ad.type === 'job' ? 'وظيفة شاغرة' : 'باحث عن عمل'} · {ad.province}
                        </span>
                        <button
                          onClick={() => handleRemoveSavedAd(ad.id)}
                          className="text-xs text-rose-600 hover:text-rose-800 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>إزالة من المحفوظات</span>
                        </button>
                      </div>

                      <div>
                        <h4 
                          onClick={() => onSelectAd(ad)}
                          className="text-base font-bold text-slate-900 hover:text-[#137A50] cursor-pointer"
                        >
                          {ad.title}
                        </h4>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                          {ad.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <span className="text-[11px] text-slate-400">
                          نُشر في: {new Date(ad.createdAt).toLocaleDateString('ar-IQ')}
                        </span>

                        <button
                          onClick={() => onSelectAd(ad)}
                          className="text-xs font-bold text-[#137A50] hover:text-[#0e6140] flex items-center gap-1 cursor-pointer"
                        >
                          <span>عرض تفاصيل الإعلان</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 8: SETTINGS & PROFILE */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl mx-auto space-y-6 text-right">
              
              {/* Profile Details Form */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
                <div className="pb-3 border-b border-slate-100">
                  <h3 className="text-base font-bold text-slate-900">الملف الشخصي والبيانات</h3>
                  <p className="text-xs text-slate-400 mt-0.5">تحديث معلومات اسمك ورقم هاتفك المستخدم في المنصة</p>
                </div>

                {profileMsg && (
                  <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                    profileMsg.includes('بنجاح') 
                      ? 'bg-emerald-50 text-[#137A50] border border-emerald-200' 
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}>
                    {profileMsg.includes('بنجاح') ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    <span>{profileMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      الاسم الكامل / اسم النشاط:
                    </label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#137A50]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      رقم الهاتف (للتواصل السريع):
                    </label>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="07XXXXXXXXX"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-mono text-left focus:outline-hidden focus:border-[#137A50]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      البريد الإلكتروني المرتبط:
                    </label>
                    <input
                      type="email"
                      disabled
                      value={currentUser.email}
                      className="w-full bg-slate-100 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-500 font-mono text-left cursor-not-allowed"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {profileSaving ? 'جارٍ الحفظ...' : 'حفظ تعديلات الملف'}
                  </button>
                </form>
              </div>

              {/* Account Management & Danger Zone */}
              <div className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
                <div className="pb-3 border-b border-slate-100">
                  <h3 className="text-base font-bold text-slate-900">إدارة الحساب والجلسة</h3>
                  <p className="text-xs text-slate-400 mt-0.5">تسجيل الخروج أو حذف الحساب نهائياً</p>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                  <button
                    onClick={handleLogout}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-slate-500" />
                    <span>تسجيل الخروج من الحساب</span>
                  </button>

                  <button
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 text-rose-600" />
                    <span>حذف الحساب نهائياً</span>
                  </button>
                </div>
              </div>

            </div>
          )}
        </>
      )}

      {/* Edit Ad Modal */}
      {editingAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 text-right space-y-4 shadow-2xl border border-slate-100 my-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">تعديل الإعلان</h3>
              <button 
                onClick={() => setEditingAd(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {editError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-2.5 rounded-xl">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEditAd} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">عنوان الإعلان: *</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-[#137A50]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">المحافظة: *</label>
                <select
                  value={editGov}
                  onChange={(e) => setEditGov(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-[#137A50]"
                >
                  {IRAQ_GOVERNORATES.map(g => (
                    <option key={g.name} value={g.name}>{g.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">الراتب المتوقع / المعروض:</label>
                <input
                  type="text"
                  value={editSalary}
                  onChange={(e) => setEditSalary(e.target.value)}
                  placeholder="مثال: 750,000 د.ع"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-[#137A50]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">التفاصيل والوصف: *</label>
                <textarea
                  rows={4}
                  required
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-[#137A50]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAd(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs px-5 py-2 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  {editSaving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Account Modal Confirmation */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl border border-slate-100">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">هل أنت متأكد من حذف حسابك؟</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              سيؤدي حذف الحساب إلى إلغاء ربط بريدك الإلكتروني وإزالة بياناتك الشخصية نهائياً. لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirmOpen(false)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                onClick={handleConfirmDeleteAccount}
                disabled={deletingAccount}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-2.5 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {deletingAccount ? 'جارٍ الحذف...' : 'نعم، حذف نهائي'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top-up Wallet Modal */}
      <ManualPaymentModal
        isOpen={topupModalOpen}
        onClose={() => setTopupModalOpen(false)}
        operationType="wallet_topup"
        settings={settings}
        currentUser={currentUser}
        defaultAmount={topupDefaultAmount}
        onSuccess={() => {
          loadAccountData();
        }}
      />

    </div>
  );
};
