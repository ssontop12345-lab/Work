import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { BottomNav } from './components/BottomNav';
import { HomePage } from './pages/HomePage';
import { JobDetailsPage } from './pages/JobDetailsPage';
import { SeekerDetailsPage } from './pages/SeekerDetailsPage';
import { PublishAdPage } from './pages/PublishAdPage';
import { AdminPage } from './pages/AdminPage';
import { AccountPage, AccountTab } from './pages/AccountPage';
import { AboutPage } from './pages/AboutPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ContactPage } from './pages/ContactPage';
import { ReportModal } from './components/ReportModal';
import { ManualPaymentModal } from './components/ManualPaymentModal';
import { ManageAdModal } from './components/ManageAdModal';
import { GoogleAuthModal } from './components/GoogleAuthModal';
import { Ad, PlatformSettings, AppUser } from './types';
import { fetchSettings, fetchAdById } from './services/storageService';
import { getCurrentLocalUser, checkIsAdmin, onAuthStateListener, signInWithGoogle, signOutUser, logAuthDiagnostics } from './services/authService';
import { INITIAL_SETTINGS } from './data/initialData';
import { updateSeoMetadata } from './utils/seoUtils';
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react';

export default function App() {
  const [currentTab, setCurrentTab] = useState<
    'home' | 'jobs' | 'seekers' | 'publish' | 'job-details' | 'seeker-details' | 'admin' | 'about' | 'terms' | 'privacy' | 'contact' | 'account'
  >('home');
  const [accountSubTab, setAccountSubTab] = useState<AccountTab>('overview');

  const [selectedAd, setSelectedAd] = useState<Ad | null>(null);
  const [adLoading, setAdLoading] = useState(false);
  const [adNotFoundMessage, setAdNotFoundMessage] = useState<string | null>(null);
  const [settings, setSettings] = useState<PlatformSettings>(INITIAL_SETTINGS);

  // User & Admin Auth State
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => getCurrentLocalUser());
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    const local = getCurrentLocalUser();
    return Boolean(local && checkIsAdmin(local.email));
  });

  // Modals state
  const [reportAd, setReportAd] = useState<Ad | null>(null);
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [manageModalCode, setManageModalCode] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentOperationType, setPaymentOperationType] = useState<'contact_credit' | 'apply_credit' | 'additional_publish'>('apply_credit');
  const [paymentTargetCode, setPaymentTargetCode] = useState('');

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateListener((user, isAdminUser) => {
      setCurrentUser(user);
      setIsAdmin(isAdminUser);
      if (!isAdminUser && currentTab === 'admin') {
        setCurrentTab('home');
        window.history.replaceState(null, '', '/');
      }
    });
    return () => unsubscribe();
  }, [currentTab]);

  // Initial load & route resolver
  useEffect(() => {
    logAuthDiagnostics();
    fetchSettings().then(st => setSettings(st));

    const checkRoute = async () => {
      const rawPathname = window.location.pathname;
      const pathname = rawPathname.toLowerCase().replace(/\/+$/, '');
      const hash = window.location.hash.toLowerCase().replace(/^#+/, '').replace(/^\/+/, '').replace(/\/+$/, '');
      const params = new URLSearchParams(window.location.search);

      // Check URL parameters for direct link or management code: ?manage=SQ-XXXX
      const manageParam = params.get('manage');
      if (manageParam) {
        setManageModalCode(manageParam);
        setManageModalOpen(true);
      }

      // Dedicated private Admin routes - protected: only accessible if authenticated as admin
      const isAdminRoute = 
        pathname === '/admin' || 
        pathname === '/admin/login' || 
        pathname.startsWith('/admin') ||
        pathname.endsWith('/admin') ||
        pathname.endsWith('/admin/login') ||
        pathname.split('/').includes('admin') ||
        hash === 'admin' || 
        hash === 'admin/login' ||
        hash === '/admin' ||
        hash.startsWith('admin') ||
        hash.startsWith('/admin') ||
        hash.includes('admin') ||
        params.get('tab') === 'admin' ||
        params.get('page') === 'admin' ||
        params.get('route') === 'admin' ||
        params.get('view') === 'admin' ||
        params.has('admin');

      if (isAdminRoute) {
        const local = getCurrentLocalUser();
        const authedAsAdmin = Boolean(local && checkIsAdmin(local.email));
        if (authedAsAdmin) {
          setCurrentTab('admin');
          updateSeoMetadata(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        } else {
          // Requirement 11: Do not create a public /admin route. Non-admins are redirected to home.
          window.history.replaceState(null, '', '/');
          setCurrentTab('home');
          updateSeoMetadata(null);
          return;
        }
      }

      // Check direct job/seeker URLs: /job/{id}, /seeker/{id}, #job/{id}, ?ad={id}
      let directAdId: string | null = null;
      const jobPathMatch = rawPathname.match(/^\/(?:job|seeker)\/([a-zA-Z0-9_-]+)/i);
      const hashPathMatch = window.location.hash.match(/^#?\/?(?:job|seeker)\/([a-zA-Z0-9_-]+)/i);

      if (jobPathMatch) {
        directAdId = jobPathMatch[1];
      } else if (hashPathMatch) {
        directAdId = hashPathMatch[1];
      } else if (params.get('ad')) {
        directAdId = params.get('ad');
      }

      if (directAdId) {
        setAdLoading(true);
        setAdNotFoundMessage(null);
        try {
          const found = await fetchAdById(directAdId);
          if (found) {
            setSelectedAd(found);
            updateSeoMetadata(found);
            setCurrentTab(found.type === 'job' ? 'job-details' : 'seeker-details');
          } else {
            setSelectedAd(null);
            updateSeoMetadata(null);
            setAdNotFoundMessage('عذراً، هذا الإعلان غير متوفر حالياً، أو قد يكون تم حذفه أو انتهت فترة نشره (14 يوماً).');
          }
        } catch {
          setAdNotFoundMessage('حدث خطأ أثناء تحميل بيانات الإعلان.');
        } finally {
          setAdLoading(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      // Standard tabs navigation
      if (['home', 'jobs', 'seekers', 'publish', 'account', 'about', 'terms', 'privacy', 'contact'].includes(hash)) {
        setCurrentTab(hash as any);
        if (hash === 'account' && params.get('tab')) {
          setAccountSubTab(params.get('tab') as AccountTab);
        }
        setSelectedAd(null);
        setAdNotFoundMessage(null);
        updateSeoMetadata(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (pathname === '/' || pathname === '') {
        setCurrentTab('home');
        setSelectedAd(null);
        setAdNotFoundMessage(null);
        updateSeoMetadata(null);
      }
    };

    window.addEventListener('hashchange', checkRoute);
    window.addEventListener('popstate', checkRoute);
    checkRoute();

    return () => {
      window.removeEventListener('hashchange', checkRoute);
      window.removeEventListener('popstate', checkRoute);
    };
  }, []);

  const handleNavigate = (tab: any, params?: any) => {
    updateSeoMetadata(null);
    setSelectedAd(null);
    setAdNotFoundMessage(null);

    if (tab === 'account') {
      if (params?.tab) {
        setAccountSubTab(params.tab as AccountTab);
      }
    }

    if (tab === 'admin') {
      const local = getCurrentLocalUser();
      const authed = Boolean(local && checkIsAdmin(local.email));
      if (!authed) {
        window.location.hash = '';
        window.history.pushState(null, '', '/');
        setCurrentTab('home');
        return;
      }
    }

    if (tab === 'home') {
      window.location.hash = '';
      window.history.pushState(null, '', '/');
    } else {
      window.location.hash = tab;
      if (window.location.pathname.startsWith('/job/') || window.location.pathname.startsWith('/seeker/') || window.location.pathname.startsWith('/admin')) {
        window.history.pushState(null, '', `/#${tab}`);
      }
    }
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleLogin = () => {
    setAuthModalOpen(true);
  };

  const handleLogout = async () => {
    await signOutUser();
    setIsAdmin(false);
    setCurrentUser(null);
    if (currentTab === 'admin') {
      handleNavigate('home');
    }
  };

  const handleSelectAd = (ad: Ad) => {
    setSelectedAd(ad);
    setAdNotFoundMessage(null);
    updateSeoMetadata(ad);

    const targetPath = ad.type === 'job' ? `/job/${ad.id}` : `/seeker/${ad.id}`;
    window.history.pushState(null, '', targetPath);

    if (ad.type === 'job') {
      setCurrentTab('job-details');
    } else {
      setCurrentTab('seeker-details');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPayment = (type: 'contact_credit' | 'apply_credit', code = '') => {
    setPaymentOperationType(type);
    setPaymentTargetCode(code);
    setPaymentModalOpen(true);
  };

  const handleOpenManage = (code = '') => {
    setManageModalCode(code);
    setManageModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-['Cairo',sans-serif]">
      
      {/* Global Header */}
      <Navbar
        currentTab={currentTab as any}
        onNavigate={handleNavigate}
        onOpenManageModal={() => handleOpenManage()}
        currentUser={currentUser}
        isAdmin={isAdmin}
        onLoginWithGoogle={handleGoogleLogin}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <main className="flex-1 pb-20 md:pb-0">
        {adLoading && (
          <div className="max-w-md mx-auto my-16 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 shadow-xs">
            <Loader2 className="w-10 h-10 text-emerald-600 animate-spin mx-auto" />
            <p className="text-sm font-bold text-slate-700">جارٍ جلب وتجهيز بيانات الإعلان...</p>
          </div>
        )}

        {adNotFoundMessage && !adLoading && (
          <div className="max-w-md mx-auto my-16 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900">{adNotFoundMessage}</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              الإعلانات المنتهية أو غير المعتمدة لا تظهر في الموقع العام حفاظاً على جودة الفرص المتاحة.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
              <button
                onClick={() => handleNavigate('jobs')}
                className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-colors"
              >
                تصفح فرص العمل
              </button>
              <button
                onClick={() => handleNavigate('home')}
                className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors"
              >
                الصفحة الرئيسية
              </button>
            </div>
          </div>
        )}

        {!adLoading && !adNotFoundMessage && (
          <>
            {currentTab === 'home' && (
              <HomePage
                initialMode="job"
                onNavigate={handleNavigate}
                onSelectAd={handleSelectAd}
                onReportAd={(ad) => setReportAd(ad)}
                settings={settings}
                currentUser={currentUser}
              />
            )}

            {currentTab === 'jobs' && (
              <HomePage
                key="jobs-tab"
                initialMode="job"
                onNavigate={handleNavigate}
                onSelectAd={handleSelectAd}
                onReportAd={(ad) => setReportAd(ad)}
                settings={settings}
                currentUser={currentUser}
              />
            )}

            {currentTab === 'seekers' && (
              <HomePage
                key="seekers-tab"
                initialMode="seeker"
                onNavigate={handleNavigate}
                onSelectAd={handleSelectAd}
                onReportAd={(ad) => setReportAd(ad)}
                settings={settings}
                currentUser={currentUser}
              />
            )}

            {currentTab === 'job-details' && selectedAd && (
              <JobDetailsPage
                ad={selectedAd}
                onBack={() => handleNavigate('jobs')}
                onReport={(ad) => setReportAd(ad)}
                onOpenPaymentModal={handleOpenPayment}
                settings={settings}
                currentUser={currentUser}
              />
            )}

            {currentTab === 'seeker-details' && selectedAd && (
              <SeekerDetailsPage
                ad={selectedAd}
                onBack={() => handleNavigate('seekers')}
                onReport={(ad) => setReportAd(ad)}
                onOpenPaymentModal={handleOpenPayment}
                settings={settings}
                currentUser={currentUser}
              />
            )}

            {currentTab === 'publish' && (
              <PublishAdPage
                onSuccessNavigate={handleSelectAd}
                onOpenManageModal={handleOpenManage}
                settings={settings}
              />
            )}

            {currentTab === 'admin' && (
              <AdminPage
                onBackToSite={() => handleNavigate('home')}
                onSelectAd={handleSelectAd}
              />
            )}

            {currentTab === 'account' && (
              <AccountPage
                initialTab={accountSubTab}
                currentUser={currentUser}
                onNavigate={handleNavigate}
                onSelectAd={handleSelectAd}
                onOpenManageModal={handleOpenManage}
                settings={settings}
              />
            )}

            {currentTab === 'about' && <AboutPage />}
            {currentTab === 'terms' && <TermsPage />}
            {currentTab === 'privacy' && <PrivacyPage />}
            {currentTab === 'contact' && <ContactPage settings={settings} />}
          </>
        )}
      </main>

      {/* Global Footer */}
      <Footer onNavigate={handleNavigate} />

      {/* Mobile Bottom Navigation */}
      <BottomNav
        currentTab={currentTab}
        onNavigate={handleNavigate}
      />

      {/* Global Modals */}
      <ReportModal
        ad={reportAd}
        onClose={() => setReportAd(null)}
      />

      <ManualPaymentModal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        operationType={paymentOperationType}
        settings={settings}
        currentUser={currentUser}
        defaultManagementCode={paymentTargetCode}
      />

      <ManageAdModal
        isOpen={manageModalOpen}
        onClose={() => setManageModalOpen(false)}
        initialCode={manageModalCode}
        onOpenPaymentModal={handleOpenPayment}
      />

      <GoogleAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(user) => {
          setCurrentUser(user);
        }}
      />

    </div>
  );
}
