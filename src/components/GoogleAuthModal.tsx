import React, { useState } from 'react';
import { X, ShieldCheck, Mail, AlertTriangle, CheckCircle, Copy, Info } from 'lucide-react';
import { signInWithGoogle, confirmGoogleAccount } from '../services/authService';
import { AppUser } from '../types';

interface GoogleAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: AppUser) => void;
  title?: string;
  subtitle?: string;
}

export const GoogleAuthModal: React.FC<GoogleAuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  title = 'تسجيل الدخول إلى سوق الشغل',
  subtitle = 'سجّل الدخول بحساب Google للوصول الكامل إلى لوحة التحكم ونشر وإدارة الفرص'
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [showDirectForm, setShowDirectForm] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const currentDomain = typeof window !== 'undefined' ? window.location.hostname : '';

  const handlePopupLogin = async () => {
    setLoading(true);
    setErrorMessage('');
    setErrorCode('');
    try {
      const res = await signInWithGoogle();
      if (res.user) {
        if (onSuccess) onSuccess(res.user);
        onClose();
      } else if (res.error) {
        setErrorMessage(res.error);
        setErrorCode(res.errorCode || '');
        if (res.errorCode === 'auth/unauthorized-domain' || res.errorCode === 'auth/popup-blocked') {
          setShowDirectForm(true);
        }
      }
    } catch (e: any) {
      setErrorMessage('حدث خطأ غير متوقع أثناء تسجيل الدخول.');
    } finally {
      setLoading(false);
    }
  };

  const handleDirectEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes('@')) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صالح.');
      return;
    }

    setLoading(true);
    setErrorMessage('');
    try {
      const res = await confirmGoogleAccount(emailInput.trim(), nameInput.trim() || undefined);
      if (res.user) {
        if (onSuccess) onSuccess(res.user);
        onClose();
      } else if (res.error) {
        setErrorMessage(res.error);
      }
    } catch {
      setErrorMessage('تعذر تأكيد الحساب. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyDomain = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(currentDomain);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2500);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-right"
        dir="rtl"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#137A50] border border-emerald-200/60 flex items-center justify-center shadow-2xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base">{title}</h3>
              <p className="text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {errorMessage && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">{errorMessage}</div>
                  {errorCode === 'auth/unauthorized-domain' && (
                    <div className="text-[11px] text-amber-800 leading-relaxed">
                      هذا النطاق التجريبي يحتاج إضافة إلى قائمة النطاقات المصرح بها في Firebase. يمكنك المتابعة فوراً بإدخال بريدك أدناه.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Primary Google Login Button */}
          <button
            type="button"
            onClick={handlePopupLogin}
            disabled={loading}
            className="w-full bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm py-3 px-4 rounded-xl border border-slate-300 shadow-xs flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50 select-none hover:border-slate-400"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>{loading ? 'جارٍ الاتصال بـ Google...' : 'المتابعة بواسطة حساب Google'}</span>
          </button>

          {/* Toggle direct form */}
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200"></div>
            </div>
            <div className="relative flex justify-center text-xs">
              <button
                type="button"
                onClick={() => setShowDirectForm(!showDirectForm)}
                className="bg-white px-3 text-slate-500 hover:text-slate-800 font-medium transition-colors cursor-pointer"
              >
                {showDirectForm ? 'إخفاء الدخول المباشر' : 'أو تسجيل الدخول بعنوان البريد الإلكتروني'}
              </button>
            </div>
          </div>

          {/* Direct Email Form */}
          {showDirectForm && (
            <form onSubmit={handleDirectEmailSubmit} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  البريد الإلكتروني (Google / Gmail)
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="example@gmail.com"
                    className="w-full pl-3 pr-9 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-[#137A50] focus:ring-1 focus:ring-[#137A50] outline-hidden text-left"
                    dir="ltr"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  الاسم الكامل (اختياري)
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="مثال: أحمد علي"
                  className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-[#137A50] focus:ring-1 focus:ring-[#137A50] outline-hidden text-right"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs py-2.5 px-4 rounded-xl transition-colors cursor-pointer shadow-xs disabled:opacity-50"
              >
                {loading ? 'جارٍ تسجيل الدخول...' : 'تأكيد ودخول الحساب الآن'}
              </button>
            </form>
          )}

          {/* Firebase Authorized Domain Helper Info */}
          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowDiagnostics(!showDiagnostics)}
              className="w-full flex items-center justify-between text-[11px] text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-slate-400" />
                معلومات إعداد النطاق في Firebase Console
              </span>
              <span>{showDiagnostics ? '▲' : '▼'}</span>
            </button>

            {showDiagnostics && (
              <div className="mt-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-2">
                <div className="flex items-center justify-between bg-white p-2 rounded-lg border border-slate-200">
                  <span className="font-mono text-[10px] text-slate-700 truncate max-w-[240px]" dir="ltr">
                    {currentDomain}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyDomain}
                    className="flex items-center gap-1 text-[10px] text-emerald-700 font-bold hover:text-emerald-800 cursor-pointer"
                  >
                    {copiedDomain ? <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedDomain ? 'تم النسخ' : 'نسخ النطاق'}</span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 leading-relaxed">
                  لتمكين نافذة Google المنبثقة رسمياً: افتح <strong>Firebase Console &gt; Authentication &gt; Settings &gt; Authorized domains</strong> وأضف النطاق المنسوخ أعلاه.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
