import React, { useState, useRef, useEffect } from 'react';
import { 
  Briefcase, 
  Search, 
  PlusCircle, 
  ShieldCheck, 
  Key, 
  UserCheck,
  LogOut,
  User,
  ChevronDown,
  FileText,
  Users,
  Settings,
  CreditCard,
  Wallet,
  Bookmark
} from 'lucide-react';
import { AppUser } from '../types';

interface NavbarProps {
  currentTab: string;
  onNavigate: (tab: any, params?: any) => void;
  onOpenManageModal: () => void;
  currentUser?: AppUser | null;
  isAdmin?: boolean;
  onLoginWithGoogle?: () => void;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ 
  currentTab, 
  onNavigate, 
  onOpenManageModal,
  currentUser,
  isAdmin = false,
  onLoginWithGoogle,
  onLogout 
}) => {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    if (accountMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [accountMenuOpen]);

  const handleNav = (tab: any, params?: any) => {
    setAccountMenuOpen(false);
    onNavigate(tab, params);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200/90 shadow-2xs">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-14 sm:h-18">
          
          {/* Mobile Logo & Brand (Strictly single line in bold green) */}
          <div 
            onClick={() => handleNav('home')} 
            className="flex items-center gap-2 cursor-pointer md:hidden select-none"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#137A50] border border-emerald-200/60 flex items-center justify-center">
              <Briefcase className="w-4 h-4 stroke-[2.3]" />
            </div>
            <span className="font-black text-xl text-[#137A50] tracking-tight whitespace-nowrap">
              سوق الشغل
            </span>
          </div>

          {/* Desktop Logo & Brand */}
          <div 
            onClick={() => handleNav('home')} 
            className="hidden md:flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#137A50] flex items-center justify-center text-white shadow-xs group-hover:bg-[#0e6140] transition-colors">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-2xl text-slate-900 tracking-tight">
                  سوق الشغل
                </span>
                <span className="text-[10px] bg-emerald-50 text-[#137A50] font-bold px-1.5 py-0.5 rounded-sm border border-emerald-200">
                  العراق
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                فرص عمل أقرب إليك
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            <button
              onClick={() => handleNav('home')}
              className={`px-3 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                currentTab === 'home' 
                  ? 'text-[#137A50] bg-emerald-50' 
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              الرئيسية
            </button>

            <button
              onClick={() => handleNav('jobs')}
              className={`px-3 py-2 text-sm font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'jobs' 
                  ? 'text-[#137A50] bg-emerald-50' 
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Search className="w-4 h-4 text-[#137A50]" />
              أبحث عن عمل
            </button>

            <button
              onClick={() => handleNav('seekers')}
              className={`px-3 py-2 text-sm font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'seekers' 
                  ? 'text-[#137A50] bg-emerald-50' 
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <UserCheck className="w-4 h-4 text-[#137A50]" />
              لديّ وظيفة
            </button>

            <button
              onClick={onOpenManageModal}
              className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              title="تعديل إعلانك ومتابعة رصيدك"
            >
              <Key className="w-3.5 h-3.5 text-amber-600" />
              إدارة إعلاني
            </button>

            <button
              onClick={() => handleNav('about')}
              className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                currentTab === 'about' 
                  ? 'text-[#137A50] bg-emerald-50' 
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              من نحن
            </button>
          </nav>

          {/* Action Buttons & Admin */}
          <div className="flex items-center gap-2">
            
            {/* Dedicated Admin Panel Access - visible ONLY to verified Admin on desktop */}
            {isAdmin && (
              <button
                onClick={() => handleNav('admin')}
                className={`hidden md:flex px-3 py-1.5 text-xs font-bold rounded-lg transition-colors items-center gap-1.5 cursor-pointer shadow-xs ${
                  currentTab === 'admin'
                    ? 'bg-slate-900 text-emerald-400'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                }`}
                title="لوحة تحكم إدارة المنصة"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>لوحة الإدارة</span>
              </button>
            )}

            {/* Publish Ad Button */}
            <button
              onClick={() => handleNav('publish')}
              className="flex items-center gap-1.5 bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs sm:text-sm px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>انشر إعلانك</span>
            </button>

            {/* Account / Login Section */}
            {currentUser ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                  className="flex items-center gap-1.5 sm:gap-2 p-1 sm:px-2.5 sm:py-1.5 rounded-xl border border-slate-200 hover:border-emerald-300 hover:bg-slate-50 transition-all cursor-pointer shadow-2xs select-none"
                  aria-label="قائمة الحساب"
                >
                  {currentUser.photoURL ? (
                    <img 
                      src={currentUser.photoURL} 
                      alt={currentUser.displayName || ''} 
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-slate-200 object-cover" 
                    />
                  ) : (
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#137A50] text-white font-black flex items-center justify-center text-xs">
                      {currentUser.displayName?.[0] || 'U'}
                    </div>
                  )}

                  <div className="hidden sm:block text-right">
                    <div className="text-xs font-bold text-slate-800 line-clamp-1 max-w-[100px]">
                      {currentUser.displayName || 'حسابي'}
                    </div>
                  </div>

                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {/* Account Dropdown Menu */}
                {accountMenuOpen && (
                  <div className="absolute left-0 sm:right-auto sm:left-0 top-full mt-2 w-56 sm:w-64 bg-white border border-slate-200/90 rounded-2xl shadow-xl py-2 z-50 text-right animate-in fade-in slide-in-from-top-1 duration-150">
                    {/* User Info Header */}
                    <div className="px-4 py-2.5 border-b border-slate-100 mb-1">
                      <div className="text-xs font-black text-slate-900 truncate">
                        {currentUser.displayName || 'مستخدم المنصة'}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono truncate" dir="ltr">
                        {currentUser.email}
                      </div>
                    </div>

                    {/* Navigation Links */}
                    <div className="space-y-0.5 px-1.5">
                      <button
                        onClick={() => handleNav('account', { tab: 'overview' })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <User className="w-4 h-4 text-[#137A50]" />
                        <span>لوحة الحساب</span>
                      </button>

                      <button
                        onClick={() => handleNav('account', { tab: 'wallet' })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-emerald-800 bg-emerald-50/60 hover:bg-emerald-100 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <Wallet className="w-4 h-4 text-[#137A50]" />
                        <span>المحفظة والرصيد</span>
                      </button>

                      <button
                        onClick={() => handleNav('account', { tab: 'ads' })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <Briefcase className="w-4 h-4 text-[#137A50]" />
                        <span>إعلاناتي</span>
                      </button>

                      <button
                        onClick={() => handleNav('account', { tab: 'applications' })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <FileText className="w-4 h-4 text-[#137A50]" />
                        <span>تقديماتي للوظائف</span>
                      </button>

                      <button
                        onClick={() => handleNav('account', { tab: 'applicants' })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <Users className="w-4 h-4 text-[#137A50]" />
                        <span>المتقدمون الواردون</span>
                      </button>

                      <button
                        onClick={() => handleNav('account', { tab: 'payments' })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <CreditCard className="w-4 h-4 text-[#137A50]" />
                        <span>الفواتير وطلبات الشحن</span>
                      </button>

                      <button
                        onClick={() => handleNav('account', { tab: 'saved' })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <Bookmark className="w-4 h-4 text-amber-600" />
                        <span>الإعلانات المحفوظة</span>
                      </button>

                      <button
                        onClick={() => handleNav('account', { tab: 'settings' })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <Settings className="w-4 h-4 text-slate-500" />
                        <span>الإعدادات والملف</span>
                      </button>

                      {/* Admin Panel Option - ONLY if user is verified admin */}
                      {isAdmin && (
                        <button
                          onClick={() => handleNav('admin')}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors cursor-pointer text-right mt-1 border border-emerald-200"
                        >
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          <span>لوحة الإدارة</span>
                        </button>
                      )}
                    </div>

                    {/* Logout Option */}
                    <div className="pt-1 mt-1 border-t border-slate-100 px-1.5">
                      <button
                        onClick={() => {
                          setAccountMenuOpen(false);
                          if (onLogout) onLogout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer text-right"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>تسجيل الخروج</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onLoginWithGoogle}
                className="flex items-center gap-1.5 sm:gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 font-bold text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl transition-all shadow-2xs cursor-pointer select-none"
                title="تسجيل الدخول بواسطة Google"
              >
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span className="hidden sm:inline">تسجيل الدخول</span>
                <span className="sm:hidden">دخول</span>
              </button>
            )}
          </div>

        </div>
      </div>
    </header>
  );
};

