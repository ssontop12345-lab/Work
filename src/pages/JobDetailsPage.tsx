import React, { useState, useEffect } from 'react';
import { Ad, PlatformSettings, AppUser, UserWallet } from '../types';
import { submitJobApplication, getBalance, submitPaymentRecord, isAdSaved, toggleSavedAd } from '../services/storageService';
import { getUserWallet, payWithWallet } from '../services/walletService';
import { PRICING_CONFIG, PRICING_COPY, getJobApplicationFee, formatIraqiDinar } from '../config/pricing';
import { buildWhatsAppLink, validateIraqiPhone, generateOrderNumber } from '../utils/phoneUtils';
import { ShareAdModal } from '../components/ShareAdModal';
import { 
  Building2, 
  MapPin, 
  Tag, 
  Clock, 
  Calendar, 
  CheckCircle2, 
  MessageCircle, 
  AlertCircle, 
  ArrowRight, 
  FileCheck, 
  CreditCard, 
  Send, 
  Copy, 
  Check, 
  Upload, 
  FileCheck2,
  Share2,
  Briefcase,
  DollarSign,
  GraduationCap,
  Sparkles,
  Bookmark,
  Wallet
} from 'lucide-react';

interface JobDetailsPageProps {
  ad: Ad;
  onBack: () => void;
  onReport: (ad: Ad) => void;
  onOpenPaymentModal: (type: 'apply_credit', code: string) => void;
  settings: PlatformSettings;
  currentUser?: AppUser | null;
}

export const JobDetailsPage: React.FC<JobDetailsPageProps> = ({
  ad,
  onBack,
  onReport,
  onOpenPaymentModal,
  settings,
  currentUser
}) => {
  // Application Form States
  const [applicantName, setApplicantName] = useState(currentUser?.displayName || '');
  const [applicantPhone, setApplicantPhone] = useState(currentUser?.phoneNumber || '');
  const [qualification, setQualification] = useState('');
  const [experience, setExperience] = useState('');
  const [skills, setSkills] = useState('');
  const [notes, setNotes] = useState('');
  const [managementCode, setManagementCode] = useState('');
  const [receiptFile, setReceiptFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [orderNumber, setOrderNumber] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedAdLink, setCopiedAdLink] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isSaved, setIsSaved] = useState<boolean>(() => isAdSaved(ad.id, currentUser?.uid));

  // Wallet payment state
  const [userWallet, setUserWallet] = useState<UserWallet | null>(null);
  const [useWalletPayment, setUseWalletPayment] = useState<boolean>(false);

  // Status states
  const [submitting, setSubmitting] = useState(false);
  const [appliedSuccess, setAppliedSuccess] = useState(false);
  const [unlockedPhone, setUnlockedPhone] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [userCredits, setUserCredits] = useState<number | null>(null);

  const applyFee = getJobApplicationFee(settings);
  const publishedDate = ad.publishedAt ? new Date(ad.publishedAt).toLocaleDateString('ar-IQ') : 'حديثاً';
  const expiryDate = ad.expiresAt ? new Date(ad.expiresAt).toLocaleDateString('ar-IQ') : 'خلال 14 يوماً';
  const remainingDays = ad.expiresAt 
    ? Math.max(0, Math.ceil((ad.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)))
    : 14;
  const isExpired = Boolean(ad.expiresAt && ad.expiresAt < Date.now());

  useEffect(() => {
    setOrderNumber(generateOrderNumber('APP'));
    if (currentUser?.uid) {
      getUserWallet(currentUser.uid, currentUser.email).then((w) => {
        setUserWallet(w);
        if (w && w.balance >= applyFee) {
          setUseWalletPayment(true);
        }
      });
    }
  }, [currentUser, applyFee]);

  // Check balance if user entered managementCode
  const checkSeekerBalance = async (code: string) => {
    if (!code.trim()) return;
    try {
      const bal = await getBalance(code.trim());
      setUserCredits(bal.applyCredits);
    } catch {
      setUserCredits(null);
    }
  };

  const handleCopyAccount = () => {
    navigator.clipboard.writeText(settings.paymentAccountNumber);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('حجم صورة الوصل يجب ألا يتجاوز 5 ميغابايت.');
      return;
    }

    setErrorMessage('');
    const reader = new FileReader();
    reader.onload = () => {
      setReceiptFile({
        name: file.name,
        dataUrl: reader.result as string
      });
    };
    reader.readAsDataURL(file);
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (isExpired) {
      setErrorMessage('انتهت مدة هذا الإعلان ولا يمكن التقديم عليه.');
      return;
    }

    if (!applicantName.trim()) {
      setErrorMessage('يرجى كتابة اسمك الكامل.');
      return;
    }

    if (!validateIraqiPhone(applicantPhone)) {
      setErrorMessage('يرجى إدخال رقم هاتف عراقي صحيح (07XXXXXXXXX).');
      return;
    }

    if (!qualification.trim() || !experience.trim()) {
      setErrorMessage('يرجى ملء المؤهل وسنوات الخبرة.');
      return;
    }

    setSubmitting(true);
    try {
      // Option A: Pay directly from user wallet
      if (useWalletPayment && currentUser?.uid) {
        const payRes = await payWithWallet({
          userId: currentUser.uid,
          userEmail: currentUser.email,
          amount: applyFee,
          type: 'job_application',
          referenceId: ad.id,
          description: `تقديم على وظيفة: ${ad.title}`
        });

        if (!payRes.success) {
          setErrorMessage(payRes.error || 'تعذر خصم الرسوم من المحفظة.');
          setSubmitting(false);
          return;
        }

        const res = await submitJobApplication({
          adId: ad.id,
          applicantUserId: currentUser.uid,
          applicantName: applicantName.trim(),
          applicantPhone: applicantPhone.trim(),
          qualification: qualification.trim(),
          experience: experience.trim(),
          skills: skills.trim(),
          notes: notes.trim(),
          paidViaWallet: true
        });

        if (res.success && res.employerPhone) {
          setAppliedSuccess(true);
          setUnlockedPhone(res.employerPhone);
          getUserWallet(currentUser.uid, currentUser.email).then(w => setUserWallet(w));
          return;
        } else {
          setErrorMessage(res.error || 'تعذر تسجيل التقديم.');
          return;
        }
      }

      // Option B: If user has credits or managementCode with credit
      const res = await submitJobApplication({
        adId: ad.id,
        applicantUserId: currentUser?.uid,
        managementCode: managementCode.trim(),
        applicantName: applicantName.trim(),
        applicantPhone: applicantPhone.trim(),
        qualification: qualification.trim(),
        experience: experience.trim(),
        skills: skills.trim(),
        notes: notes.trim()
      });

      if (res.success && res.employerPhone) {
        setAppliedSuccess(true);
        setUnlockedPhone(res.employerPhone);
      } else {
        // If not enough credits, but user uploaded receipt:
        if (receiptFile) {
          await submitPaymentRecord({
            userName: applicantName.trim(),
            phone: applicantPhone.trim(),
            operationType: 'apply_credit',
            amount: applyFee,
            orderNumber: orderNumber,
            receiptUrl: receiptFile.dataUrl,
            adId: ad.id,
            notes: `تقديم على وظيفة: ${ad.title}`
          });

          setAppliedSuccess(true);
          setUnlockedPhone(ad.phone);
        } else {
          setErrorMessage(res.error || `يرجى رفع صورة وصل التحويل (${formatIraqiDinar(applyFee)}) أو شحن رصيدك للمتابعة.`);
        }
      }
    } catch {
      setErrorMessage('حدث خطأ أثناء إرسال الطلب');
    } finally {
      setSubmitting(false);
    }
  };

  // WhatsApp prefilled message for applicant
  const whatsappPaymentMsg = `مرحباً إدارة سوق الشغل،
الاسم: ${applicantName || 'متقدم على وظيفة'}
نوع العملية: تقديم على وظيفة
المبلغ: ${applyFee.toLocaleString('ar-IQ')} د.ع
رقم الطلب: ${orderNumber}
الوظيفة: ${ad.title} (${ad.organizationName || 'صاحب العمل'})
رقم الهاتف: ${applicantPhone}
أرفق لكم صورة وصل التحويل للاعتماد السريع.`;

  const adminWhatsAppUrl = buildWhatsAppLink(settings.adminWhatsapp, whatsappPaymentMsg);

  const employerWhatsAppUrl = unlockedPhone
    ? buildWhatsAppLink(
        unlockedPhone,
        `مرحباً ${ad.organizationName || 'صاحب العمل'}، أنا ${applicantName}، قمت بالتقديم على وظيفتكم (${ad.title}) عبر منصة سوق الشغل...`
      )
    : '';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-emerald-700 bg-white border border-slate-200 px-3.5 py-2 rounded-lg transition-colors shadow-2xs"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة إلى قائمة الوظائف</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const newState = toggleSavedAd(ad.id, currentUser?.uid);
              setIsSaved(newState);
            }}
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg border transition-colors shadow-2xs cursor-pointer ${
              isSaved 
                ? 'bg-amber-50 text-amber-700 border-amber-300' 
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-500 text-amber-500' : 'text-slate-400'}`} />
            <span>{isSaved ? 'محفوظ' : 'حفظ الوظيفة'}</span>
          </button>

          <button
            onClick={() => setShareModalOpen(true)}
            className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 bg-emerald-50 border border-emerald-300 px-4 py-2 rounded-lg transition-colors shadow-2xs cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-emerald-600" />
            <span>مشاركة الإعلان</span>
          </button>
        </div>
      </div>

      {/* Main Details Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        
        {/* Header Strip */}
        <div className="space-y-3 border-b border-slate-100 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-md border border-emerald-200">
              فرصة عمل شاغرة
            </span>
            <span className="inline-flex items-center text-xs font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-md border border-slate-200">
              {PRICING_COPY.JOB_APPLICATION}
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

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">
            {ad.title}
          </h1>

          {ad.organizationName && (
            <div className="flex items-center gap-2 text-sm text-slate-700 font-semibold">
              <Building2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{ad.organizationName}</span>
            </div>
          )}

          {/* Location & Meta Badges Grid */}
          <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-slate-700">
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
                <span>نوع العمل: <strong className="text-slate-900">{ad.workType}</strong></span>
              </div>
            )}

            {ad.experienceYears && (
              <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200/60 px-3 py-1.5 rounded-lg">
                <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
                <span>الخبرة المطلوبة: <strong className="text-slate-900">{ad.experienceYears}</strong></span>
              </div>
            )}

            {ad.salary && (
              <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-1.5 rounded-lg font-bold">
                <DollarSign className="w-3.5 h-3.5 text-emerald-700" />
                <span>الراتب: {ad.salary}</span>
              </div>
            )}
          </div>
        </div>

        {/* Expired warning if any */}
        {isExpired && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs font-bold text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>انتهت فترة نشر هذا الإعلان (14 يوماً) ولا يمكن استقبال تقديمات جديدة عليه.</span>
          </div>
        )}

        {/* Job Description */}
        <div className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">وصف الوظيفة والمهام:</h2>
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 sm:p-5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {ad.description}
          </div>
        </div>

        {/* Job Requirements */}
        {ad.requirements && (
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">المتطلبات والشروط:</h2>
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 sm:p-5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {ad.requirements}
            </div>
          </div>
        )}

        {/* Skills Tags if provided */}
        {ad.skills && ad.skills.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>المهارات المطلوبة:</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {ad.skills.map((skill, idx) => (
                <span
                  key={idx}
                  className="bg-emerald-50 text-emerald-900 border border-emerald-200 px-3 py-1 rounded-lg text-xs font-semibold"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Quick Social Share Strip */}
        <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Share2 className="w-4 h-4 text-emerald-600" />
              <span>مشاركة هذه الوظيفة مع الآخرين:</span>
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
                `فرصة عمل: ${ad.title} (${ad.organizationName || 'جهة العمل'}) — ${ad.province}\nرابط التفاصيل:\n${typeof window !== 'undefined' ? window.location.origin : 'https://souq.iq'}/job/${ad.id}`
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
                `${typeof window !== 'undefined' ? window.location.origin : 'https://souq.iq'}/job/${ad.id}`
              )}&text=${encodeURIComponent(`فرصة عمل: ${ad.title} — ${ad.province}`)}`}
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
                const url = `${typeof window !== 'undefined' ? window.location.origin : 'https://souq.iq'}/job/${ad.id}`;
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
              <span>مشاركة الإعلان</span>
            </button>
            <span>·</span>
            <button
              onClick={() => onReport(ad)}
              className="text-xs text-slate-400 hover:text-rose-600 transition-colors flex items-center gap-1"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>إبلاغ عن هذا الإعلان</span>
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

      {/* Application / Contact Section */}
      <div className="bg-white rounded-2xl border border-emerald-200 p-6 sm:p-8 shadow-xs space-y-5">
        
        <div className="flex items-center gap-2 text-emerald-800">
          <FileCheck className="w-6 h-6 text-emerald-600" />
          <h3 className="text-lg font-black text-slate-900">التقديم على هذه الوظيفة والتواصل</h3>
        </div>

        {appliedSuccess && unlockedPhone ? (
          /* Successfully applied state */
          <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-6 text-center space-y-4 animate-in fade-in">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="text-lg font-bold text-emerald-950">تم إرسال طلب تقديمك بنجاح!</h4>
            <div className="inline-block bg-white border border-emerald-300 px-3 py-1 rounded font-mono font-bold text-xs text-emerald-900">
              رقم الطلب: {orderNumber}
            </div>
            <p className="text-xs sm:text-sm text-emerald-800 max-w-md mx-auto leading-relaxed">
              وصلت بياناتك إلى لوحة صاحب العمل. يمكنك الآن فتح محادثة مباشرة معه عبر واتساب.
            </p>
            
            <a
              href={employerWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-6 py-3 rounded-xl shadow-xs transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
              <span>تواصل مع صاحب العمل عبر واتساب الآن</span>
            </a>
          </div>
        ) : (
          /* Application Instructions & Form */
          <div className="space-y-4">
            
            {/* Clear Pricing Notice */}
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 text-xs space-y-2">
              <div className="flex items-center justify-between font-bold">
                <span className="text-sm text-slate-900">رسوم التقديم على الوظيفة:</span>
                <span className="text-emerald-700 text-base font-black">{applyFee.toLocaleString('ar-IQ')} د.ع</span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                كل تقديم على وظيفة يتطلب {formatIraqiDinar(applyFee)} فقط لضمان جدية المتقدمين وعدم إغراق أصحاب العمل بطلبات عشوائية.
              </p>
            </div>

            {/* Account and 5-step instructions */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>طريقة وحساب التحويل:</span>
                <span className="text-[11px] text-emerald-700">ماستركارد (Mastercard)</span>
              </div>

              <div className="flex items-center justify-between bg-white border border-slate-300 rounded-lg p-2.5">
                <div>
                  <div className="text-[10px] text-slate-500 font-medium">رقم بطاقة / حساب ماستركارد المعتمد:</div>
                  <div className="font-mono font-bold text-base text-slate-900 dir-ltr tracking-wider">
                    8785305940
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText('8785305940');
                    setCopiedAccount(true);
                    setTimeout(() => setCopiedAccount(false), 2000);
                  }}
                  className="flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded font-medium transition-colors"
                >
                  {copiedAccount ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAccount ? 'تم النسخ' : 'نسخ الرقم'}</span>
                </button>
              </div>

              <div className="space-y-1 text-slate-700 text-[11px] bg-slate-100/70 p-2.5 rounded-lg leading-relaxed">
                <div className="font-bold text-slate-900 mb-1">طريقة الدفع للتقديم:</div>
                <div>1. حوّل <strong>{applyFee.toLocaleString('ar-IQ')} د.ع</strong> إلى رقم الماستركارد أعلاه: <span className="font-mono font-bold dir-ltr">8785305940</span>.</div>
                <div>2. احتفظ بصورة من الوصل أو لقطة الشاشة.</div>
                <div>3. ارفع صورة الوصل هنا في الحقل أدناه.</div>
                <div>4. أرسل الوصل إلى واتساب الإدارة: <span className="font-mono font-bold dir-ltr">07859918520</span> لتأكيد الدفع يدوياً.</div>
                <div>5. يتم تأكيد الإدارة والتواصل المباشر مع صاحب العمل.</div>
              </div>
            </div>

            {errorMessage && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Application Input Form */}
            <form onSubmit={handleApply} className="space-y-4 pt-2">
              <div className="text-xs font-bold text-slate-800">
                بيانات التقديم ومشاركتها مع صاحب العمل:
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    اسمك الكامل: *
                  </label>
                  <input
                    type="text"
                    required
                    value={applicantName}
                    onChange={(e) => setApplicantName(e.target.value)}
                    placeholder="مثال: سيف علي كريم"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    رقم هاتفك (واتساب العراقي): *
                  </label>
                  <input
                    type="tel"
                    required
                    value={applicantPhone}
                    onChange={(e) => setApplicantPhone(e.target.value)}
                    placeholder="07XXXXXXXXX"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs font-mono text-left focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    المؤهل الدراسي / التحصيل: *
                  </label>
                  <input
                    type="text"
                    required
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="مثال: بكالوريوس محاسبة / إعدادية / معهد فني"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    سنوات الخبرة: *
                  </label>
                  <input
                    type="text"
                    required
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    placeholder="مثال: سنتان في نفس المجال / خريج جديد"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  أهم المهارات التي تتقنها:
                </label>
                <input
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="مثال: قيادة سيارات، برامج محاسبة، لغات، عمل تحت الضغط..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                />
              </div>

              {/* Payment Option: Wallet Balance */}
              {currentUser && (
                <div className={`p-3.5 rounded-xl border text-xs transition-all ${
                  useWalletPayment 
                    ? 'border-[#137A50] bg-emerald-50/80 ring-2 ring-emerald-500/20' 
                    : 'border-slate-200 bg-white'
                }`}>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-900">
                      <input
                        type="checkbox"
                        checked={useWalletPayment}
                        onChange={(e) => setUseWalletPayment(e.target.checked)}
                        disabled={(userWallet?.balance || 0) < applyFee}
                        className="rounded text-[#137A50] focus:ring-emerald-500 w-4 h-4"
                      />
                      <Wallet className="w-4 h-4 text-[#137A50]" />
                      <span>خصم رسوم التقديم ({formatIraqiDinar(applyFee)}) من رصيد محفظتي الفوري</span>
                    </label>

                    <span className="font-mono font-bold text-emerald-800 text-xs">
                      المتاح: {(userWallet?.balance || 0).toLocaleString('ar-IQ')} د.ع
                    </span>
                  </div>

                  {(userWallet?.balance || 0) < applyFee ? (
                    <div className="mt-2 text-[11px] text-amber-700 flex items-center justify-between">
                      <span>رصيدك الحالي غير كافٍ للخصم المباشر. يمكنك شحن الرصيد أو استخدام وصل تحويل أدناه.</span>
                      <button
                        type="button"
                        onClick={() => onOpenPaymentModal('apply_credit', '')}
                        className="text-[#137A50] font-bold underline cursor-pointer mr-2 shrink-0"
                      >
                        شحن المحفظة
                      </button>
                    </div>
                  ) : useWalletPayment ? (
                    <p className="mt-1.5 text-[11px] text-emerald-700 font-medium">
                      ✓ تفعيل فوري بدون الحاجة لرفع وصل تحويل. سيتم فتح رقم واتساب صاحب العمل فور الضغط على زر التقديم!
                    </p>
                  ) : null}
                </div>
              )}

              {/* Upload Receipt or enter code (only needed if NOT paying via wallet) */}
              {!useWalletPayment && (
                <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50 space-y-2">
                  <label className="block text-[11px] font-bold text-slate-700">
                    صورة وصل تحويل الـ {formatIraqiDinar(applyFee)} (Screenshot): *
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs px-3 py-1.5 rounded-lg cursor-pointer flex items-center gap-1 transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{receiptFile ? 'تغيير الوصل' : 'رفع صورة الوصل'}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={handleReceiptUpload}
                        className="hidden"
                      />
                    </label>

                    {receiptFile ? (
                      <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1 truncate max-w-xs">
                        <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{receiptFile.name}</span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">أو يمكنك استخدام رصيد تقديم مشحون مسبقاً بالأسفل</span>
                    )}
                  </div>

                  <div className="pt-1">
                    <a
                      href={adminWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>إرسال الوصل للإدارة عبر واتساب (رقم الطلب: {orderNumber})</span>
                    </a>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  رمز إدارة إعلانك (إذا كان لديك رصيد تقديم مشحون مسبقاً):
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={managementCode}
                    onChange={(e) => {
                      setManagementCode(e.target.value.toUpperCase());
                      checkSeekerBalance(e.target.value);
                    }}
                    placeholder="مثال: SQ-XXXXXXXX"
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs font-mono focus:outline-hidden focus:border-emerald-600 uppercase"
                  />
                  {userCredits !== null && (
                    <span className="inline-flex items-center text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                      رصيدك: {userCredits} تقديم
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  رسالة قصيرة لصاحب العمل (اختياري):
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="لماذا أنت الشخص المناسب لهذه الوظيفة؟"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-emerald-600"
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting || isExpired}
                  className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm py-3 px-6 rounded-xl transition-all shadow-xs flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'جارٍ التحقق والتقديم...' : 'تأكيد التقديم وإرسال الوصل'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenPaymentModal('apply_credit', managementCode)}
                  className="w-full sm:w-auto text-xs font-bold text-slate-600 hover:text-emerald-700 py-3 px-4 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  شحن رصيد إضافي
                </button>
              </div>

            </form>
          </div>
        )}

      </div>

    </div>
  );
};
