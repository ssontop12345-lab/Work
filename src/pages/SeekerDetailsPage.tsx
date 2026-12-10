import React, { useState } from 'react';
import { Ad, PlatformSettings, AppUser } from '../types';
import { deductEmployerContactCredit, getBalance } from '../services/storageService';
import { buildWhatsAppLink } from '../utils/phoneUtils';
import { ShareAdModal } from '../components/ShareAdModal';
import { 
  User, 
  MapPin, 
  Tag, 
  GraduationCap, 
  Briefcase, 
  FileText, 
  Download, 
  MessageCircle, 
  AlertCircle, 
  ArrowRight, 
  CreditCard, 
  ExternalLink, 
  Key, 
  CheckCircle2,
  Share2,
  Clock,
  Calendar,
  DollarSign,
  Copy,
  Check,
  Send
} from 'lucide-react';

interface SeekerDetailsPageProps {
  ad: Ad;
  onBack: () => void;
  onReport: (ad: Ad) => void;
  onOpenPaymentModal: (type: 'contact_credit', code: string) => void;
  settings: PlatformSettings;
  currentUser?: AppUser | null;
}

export const SeekerDetailsPage: React.FC<SeekerDetailsPageProps> = ({
  ad,
  onBack,
  onReport,
  onOpenPaymentModal,
  settings,
  currentUser
}) => {
  const [employerCode, setEmployerCode] = useState('');
  const [loadingContact, setLoadingContact] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [unlockedPhone, setUnlockedPhone] = useState<string | null>(null);
  const [remainingCredits, setRemainingCredits] = useState<number | null>(null);
  const [hasCheckedBalance, setHasCheckedBalance] = useState(false);
  const [previewPdfOpen, setPreviewPdfOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedAdLink, setCopiedAdLink] = useState(false);

  const publishedDate = ad.publishedAt ? new Date(ad.publishedAt).toLocaleDateString('ar-IQ') : 'حديثاً';
  const expiryDate = ad.expiresAt ? new Date(ad.expiresAt).toLocaleDateString('ar-IQ') : 'خلال 14 يوماً';
  const remainingDays = ad.expiresAt 
    ? Math.max(0, Math.ceil((ad.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)))
    : 14;

  const checkBalance = async () => {
    if (!employerCode.trim()) return;
    try {
      const b = await getBalance(employerCode.trim());
      setRemainingCredits(b.contactCredits);
      setHasCheckedBalance(true);
    } catch {
      setRemainingCredits(null);
    }
  };

  const handleContactClick = async () => {
    setErrorMessage('');

    if (!employerCode.trim()) {
      setErrorMessage('يرجى إدخال رمز إدارة إعلانك (كصاحب عمل) لخصم رصيد التواصل وفتح رقم واتساب الباحث.');
      return;
    }

    setLoadingContact(true);
    try {
      const res = await deductEmployerContactCredit(employerCode.trim(), ad.id);
      if (res.success && res.phone) {
        setUnlockedPhone(res.phone);
        setRemainingCredits(res.remainingCredits ?? null);
        
        // Build whatsapp link and open
        const waLink = buildWhatsAppLink(
          res.phone,
          `مرحباً ${ad.seekerName || 'أخي العزيز'}، اطلعت على سيرتك الذاتية في منصة سوق الشغل بخصوص تخصص (${ad.title})...`
        );
        window.open(waLink, '_blank');
      } else {
        setErrorMessage(res.error || 'ليس لديك رصيد تواصل كافٍ.');
      }
    } catch (err: any) {
      setErrorMessage('حدث خطأ أثناء معالجة رصيد التواصل');
    } finally {
      setLoadingContact(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-emerald-700 bg-white border border-slate-200 px-3.5 py-2 rounded-lg transition-colors shadow-2xs"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى قائمة الباحثين عن عمل</span>
        </button>

        <button
          onClick={() => setShareModalOpen(true)}
          className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 bg-emerald-50 border border-emerald-300 px-4 py-2 rounded-lg transition-colors shadow-2xs"
        >
          <Share2 className="w-4 h-4 text-emerald-600" />
          <span>مشاركة الملف</span>
        </button>
      </div>

      {/* Main Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        
        {/* Header Strip */}
        <div className="space-y-3 border-b border-slate-100 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center text-xs font-bold text-sky-800 bg-sky-50 px-3 py-1 rounded-md border border-sky-200">
              باحث عن عمل (سيرة ذاتية)
            </span>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                تاريخ النشر: {publishedDate}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                متبقي {remainingDays} يوم
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">
                {ad.seekerName || 'باحث عن عمل'}
              </h1>
              <p className="text-sm font-bold text-emerald-700">
                {ad.title}
              </p>
            </div>
          </div>

          {/* Location & Tags Grid */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-700">
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200/60 px-3 py-1.5 rounded-lg">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span>المحافظة: <strong className="text-slate-900">{ad.province}</strong></span>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200/60 px-3 py-1.5 rounded-lg">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span>المنطقة / القضاء: <strong className="text-slate-900">{ad.district}</strong></span>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200/60 px-3 py-1.5 rounded-lg">
              <Tag className="w-3.5 h-3.5 text-emerald-600" />
              <span>المجال: <strong className="text-slate-900">{ad.jobType}</strong></span>
            </div>

            {ad.workType && (
              <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200/60 px-3 py-1.5 rounded-lg">
                <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
                <span>نوع العمل المفضل: <strong className="text-slate-900">{ad.workType}</strong></span>
              </div>
            )}

            {ad.salary && (
              <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-1.5 rounded-lg font-bold">
                <DollarSign className="w-3.5 h-3.5 text-emerald-700" />
                <span>الراتب المتوقع: {ad.salary}</span>
              </div>
            )}
          </div>
        </div>

        {/* Qualifications & Experience Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-1">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-emerald-600" />
              <span>المؤهل الدراسي:</span>
            </div>
            <div className="text-sm font-bold text-slate-900">
              {ad.qualification || 'غير محدد'}
              {ad.graduationYear && <span className="text-xs text-slate-500 font-normal mr-1.5">(سنة التخرج: {ad.graduationYear})</span>}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-1">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-emerald-600" />
              <span>سنوات الخبرة:</span>
            </div>
            <div className="text-sm font-bold text-slate-900">
              {ad.experienceYears || 'خريج جديد / بدون خبرة'}
            </div>
          </div>
        </div>

        {/* Skills */}
        {ad.skills && ad.skills.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-800">أهم المهارات والقدرات:</h3>
            <div className="flex flex-wrap gap-2">
              {ad.skills.map((skill, index) => (
                <span
                  key={index}
                  className="bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1 rounded-lg text-xs font-semibold"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Description / Bio */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-800">نبذة تعريفية وخبرات سابقة:</h3>
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 sm:p-5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {ad.description}
          </div>
        </div>

        {/* CV Preview & Download Section */}
        <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/70 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">السيرة الذاتية (CV)</h3>
            </div>
            <span className="text-[11px] text-slate-400">ملف بصيغة PDF</span>
          </div>

          {ad.cvUrl ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                قام الباحث برفع سيرته الذاتية الكاملة. يمكنك استعراضها مباشرة أو تحميلها.
              </p>
              
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewPdfOpen(!previewPdfOpen)}
                  className="bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{previewPdfOpen ? 'إخفاء المعاينة' : 'معاينة الـ CV (PDF Preview)'}</span>
                </button>

                <a
                  href={ad.cvUrl}
                  download={ad.cvFileName || `${ad.seekerName || 'Seeker'}_CV.pdf`}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل الـ CV (PDF)</span>
                </a>
              </div>

              {previewPdfOpen && (
                <div className="mt-3 bg-white border border-slate-300 rounded-xl p-4 text-center">
                  <div className="border border-slate-200 rounded-lg overflow-hidden h-72 sm:h-96 flex flex-col items-center justify-center bg-slate-100">
                    <FileText className="w-12 h-12 text-slate-400 mb-2" />
                    <p className="text-xs font-bold text-slate-700 mb-1">
                      {ad.cvFileName || 'ملف السيرة الذاتية PDF'}
                    </p>
                    <p className="text-[11px] text-slate-500 mb-3 max-w-xs">
                      جاهز للاستعراض والتحميل على جهازك
                    </p>
                    <a
                      href={ad.cvUrl}
                      download={ad.cvFileName || 'CV.pdf'}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-lg"
                    >
                      تحميل الملف الآن
                    </a>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-1">
              لم يرفق الباحث ملف PDF إضافي، وتفاصيل مؤهلاته وخبراته موضحة بالكامل في البطاقة أعلاه.
            </p>
          )}
        </div>

        {/* Quick Social Share Strip */}
        <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Share2 className="w-4 h-4 text-emerald-600" />
              <span>مشاركة هذا الملف والسيرة الذاتية:</span>
            </span>
            {copiedAdLink && (
              <span className="text-[11px] text-emerald-700 font-bold animate-in fade-in flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                تم نسخ الرابط!
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                `باحث عن عمل: ${ad.seekerName || 'كادر مهني'} (${ad.title}) — ${ad.province}\nرابط السيرة والتفاصيل:\n${typeof window !== 'undefined' ? window.location.origin : 'https://souq.iq'}/seeker/${ad.id}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>واتساب</span>
            </a>

            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(
                `${typeof window !== 'undefined' ? window.location.origin : 'https://souq.iq'}/seeker/${ad.id}`
              )}&text=${encodeURIComponent(`باحث عن عمل: ${ad.title} — ${ad.province}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-sky-600" />
              <span>تيليغرام</span>
            </a>

            <button
              type="button"
              onClick={async () => {
                const url = `${typeof window !== 'undefined' ? window.location.origin : 'https://souq.iq'}/seeker/${ad.id}`;
                try {
                  await navigator.clipboard.writeText(url);
                  setCopiedAdLink(true);
                  setTimeout(() => setCopiedAdLink(false), 2500);
                } catch {
                  // Fallback
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              {copiedAdLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>نسخ الرابط</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer mr-auto"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
              <span>خيارات إضافية...</span>
            </button>
          </div>
        </div>

        {/* Expiry Details & Footer Actions */}
        <div className="text-xs text-slate-400 bg-slate-50 border border-slate-100 p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>تاريخ انتهاء النشر: {expiryDate}</span>
          </span>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShareModalOpen(true)}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-900 transition-colors flex items-center gap-1"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>مشاركة الملف</span>
            </button>
            <span>·</span>
            <button
              onClick={() => onReport(ad)}
              className="text-xs text-slate-400 hover:text-rose-600 transition-colors flex items-center gap-1"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>إبلاغ عن هذا الملف</span>
            </button>
          </div>
        </div>

      </div>

      {/* Share Ad Modal */}
      <ShareAdModal
        ad={ad}
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
      />

      {/* WhatsApp Contact Section for Employers */}
      <div className="bg-white rounded-2xl border border-emerald-200 p-6 sm:p-8 shadow-xs space-y-5">
        
        <div className="flex items-center gap-2 text-emerald-800">
          <MessageCircle className="w-6 h-6 text-emerald-600" />
          <h3 className="text-lg font-black text-slate-900">التواصل مع هذا الباحث عبر واتساب</h3>
        </div>

        {unlockedPhone ? (
          /* Unlocked Phone Success */
          <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-6 text-center space-y-3 animate-in fade-in">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="text-lg font-bold text-emerald-950">تم خصم رصيد التواصل وفتح الرقم بنجاح!</h4>
            <p className="text-xs text-emerald-800">
              رصيدك المتبقي: <strong>{remainingCredits ?? 0} رصيد تواصل</strong>
            </p>

            <a
              href={buildWhatsAppLink(unlockedPhone, `مرحباً ${ad.seekerName}، اطلعت على سيرتك الذاتية في منصة سوق الشغل...`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-6 py-3 rounded-xl transition-colors shadow-xs"
            >
              <MessageCircle className="w-5 h-5" />
              <span>فتح المحادثة عبر واتساب الآن</span>
            </a>
          </div>
        ) : (
          /* Employer Code Input & Credit Check */
          <div className="space-y-4">
            
            {/* Clear Pricing & Rules Notice */}
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2 text-xs text-emerald-950">
              <div className="flex items-center justify-between font-bold">
                <span className="text-sm">نظام رصيد التواصل لأصحاب العمل:</span>
                <span className="text-emerald-700 font-black">3,000 د.ع = رصيدان (2) للتواصل</span>
              </div>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                عند الضغط على «تواصل عبر واتساب» يتم خصم رصيد تواصل واحد فوراً لفتح رقم واتساب الباحث. إذا كان الباحث قد قدّم مسبقاً على وظيفتك، فالتواصل مجاني تماماً.
              </p>
            </div>

            {errorMessage && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Input Employer Management Code */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <label className="block text-xs font-bold text-slate-800">
                أدخل رمز إدارة إعلانك (كصاحب عمل) للتحقق من الرصيد والخصم:
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={employerCode}
                    onChange={(e) => {
                      setEmployerCode(e.target.value.toUpperCase());
                      setHasCheckedBalance(false);
                    }}
                    placeholder="مثال: SQ-XXXXXXXX"
                    className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs sm:text-sm font-mono focus:outline-hidden focus:border-emerald-600 uppercase"
                  />
                  <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                </div>

                <button
                  type="button"
                  onClick={checkBalance}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold px-4 py-2.5 rounded-lg transition-colors"
                >
                  فحص الرصيد
                </button>
              </div>

              {hasCheckedBalance && remainingCredits !== null && (
                <div className="text-xs text-slate-700 font-semibold flex items-center justify-between bg-white border border-slate-200 p-2.5 rounded-lg">
                  <span>رصيد التواصل المتاح في هذا الرمز:</span>
                  <span className="text-emerald-700 font-bold">{remainingCredits} تواصل</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={handleContactClick}
                disabled={loadingContact}
                className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm py-3 px-6 rounded-xl transition-all shadow-xs flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{loadingContact ? 'جارٍ المعالجة والخصم...' : 'تواصل عبر واتساب (خصم 1 رصيد)'}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPaymentModal('contact_credit', employerCode)}
                className="w-full sm:w-auto text-xs font-bold text-emerald-800 hover:text-emerald-950 py-3 px-4 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-xl transition-colors flex items-center justify-center gap-1.5"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>شحن رصيد تواصل (3000 د.ع)</span>
              </button>
            </div>

          </div>
        )}

      </div>

    </div>
  );
};
