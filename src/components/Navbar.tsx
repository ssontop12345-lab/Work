import React, { useState } from 'react';
import { 
  Briefcase, 
  Search, 
  PlusCircle, 
  Menu, 
  X, 
  ShieldCheck, 
  Key, 
  Info, 
  PhoneCall, 
  UserCheck,
  LogOut
} from 'lucide-react';
import { AppUser } from '../types';

interface NavbarProps {
  currentTab: 'home' | 'jobs' | 'seekers' | 'publish' | 'about' | 'terms' | 'privacy' | 'contact' | 'admin' | 'manage';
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (tab: any) => {
    onNavigate(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 sm:h-18">
          
          {/* Logo & Brand */}
          <div 
            onClick={() => handleNav('home')} 
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-xs group-hover:bg-emerald-700 transition-colors">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xl sm:text-2xl text-slate-900 tracking-tight">
                  سوق الشغل
                </span>
                <span className="text-[10px] bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded-sm border border-emerald-200">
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
                  ? 'text-emerald-700 bg-emerald-50' 
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              الرئيسية
            </button>

            <button
              onClick={() => handleNav('jobs')}
              className={`px-3 py-2 text-sm font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'jobs' 
                  ? 'text-emerald-700 bg-emerald-50' 
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Search className="w-4 h-4 text-emerald-600" />
              أبحث عن عمل
            </button>

            <button
              onClick={() => handleNav('seekers')}
              className={`px-3 py-2 text-sm font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                currentTab === 'seekers' 
                  ? 'text-emerald-700 bg-emerald-50' 
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <UserCheck className="w-4 h-4 text-emerald-600" />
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
                  ? 'text-emerald-700 bg-emerald-50' 
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              من نحن
            </button>
          </nav>

          {/* Action Buttons & Admin */}
          <div className="flex items-center gap-2">
            
            {/* Dedicated Admin Panel Access - visible ONLY to verified Admin */}
            {isAdmin && (
              <button
                onClick={() => handleNav('admin')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs ${
                  currentTab === 'admin'
                    ? 'bg-slate-900 text-emerald-400'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                }`}
                title="لوحة تحكم إدارة المنصة"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span className="hidden sm:inline">لوحة الإدارة</span>
              </button>
            )}

            <button
              onClick={onOpenManageModal}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="إدارة الإعلان"
            >
              <Key className="w-5 h-5 text-amber-600" />
            </button>

            <button
              onClick={() => handleNav('publish')}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-3.5 sm:px-4 py-2 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>انشر إعلانك</span>
            </button>

            {/* User Auth Info (if signed in) */}
            {currentUser && (
              <div className="hidden sm:flex items-center gap-2 pr-2 border-r border-slate-200">
                {currentUser.photoURL ? (
                  <img 
                    src={currentUser.photoURL} 
                    alt={currentUser.displayName || ''} 
                    className="w-8 h-8 rounded-full border border-slate-200 object-cover" 
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-slate-800 text-white font-bold flex items-center justify-center text-xs">
                    {currentUser.displayName?.[0] || 'U'}
                  </div>
                )}
                <button
                  onClick={onLogout}
                  className="text-xs text-slate-500 hover:text-rose-600 p-1 rounded transition-colors cursor-pointer"
                  title="تسجيل الخروج"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Mobile menu hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              aria-label="القائمة"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-4 space-y-1.5 shadow-md">
          {/* Admin link for Mobile */}
          {isAdmin && (
            <button
              onClick={() => handleNav('admin')}
              className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-bold flex items-center justify-between ${
                currentTab === 'admin' ? 'bg-slate-900 text-emerald-400' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              <span>لوحة الإدارة والتحكم (Admin)</span>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </button>
          )}

          <button
            onClick={() => handleNav('home')}
            className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-semibold ${
              currentTab === 'home' ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            الرئيسية
          </button>

          <button
            onClick={() => handleNav('jobs')}
            className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-between ${
              currentTab === 'jobs' ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span>أبحث عن عمل (فرص الوظائف)</span>
            <Search className="w-4 h-4 text-emerald-600" />
          </button>

          <button
            onClick={() => handleNav('seekers')}
            className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-between ${
              currentTab === 'seekers' ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span>لديّ وظيفة (سير ذاتية)</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </button>

          <button
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenManageModal();
            }}
            className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-semibold text-amber-800 bg-amber-50 flex items-center justify-between"
          >
            <span>إدارة إعلاني ورصيدي بالرمز</span>
            <Key className="w-4 h-4 text-amber-600" />
          </button>

          {/* User Status in Mobile */}
          {currentUser && (
            <div className="pt-2 pb-1 border-t border-slate-100 flex items-center justify-between px-2">
              <div className="flex items-center gap-2 text-xs">
                {currentUser.photoURL ? (
                  <img src={currentUser.photoURL} alt="" className="w-7 h-7 rounded-full border border-slate-200" />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-slate-800 text-white font-bold flex items-center justify-center text-[10px]">
                    {currentUser.displayName?.[0] || 'U'}
                  </div>
                )}
                <div>
                  <div className="font-bold text-slate-800">{currentUser.displayName}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{currentUser.email}</div>
                </div>
              </div>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout?.();
                }}
                className="text-xs text-rose-600 font-bold hover:underline"
              >
                تسجيل الخروج
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
            <button
              onClick={() => handleNav('about')}
              className="text-right py-2 px-2 text-slate-600 hover:text-slate-900 rounded"
            >
              من نحن
            </button>
            <button
              onClick={() => handleNav('terms')}
              className="text-right py-2 px-2 text-slate-600 hover:text-slate-900 rounded"
            >
              شروط النشر
            </button>
            <button
              onClick={() => handleNav('privacy')}
              className="text-right py-2 px-2 text-slate-600 hover:text-slate-900 rounded"
            >
              سياسة الخصوصية
            </button>
            <button
              onClick={() => handleNav('contact')}
              className="text-right py-2 px-2 text-slate-600 hover:text-slate-900 rounded"
            >
              تواصل معنا
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

