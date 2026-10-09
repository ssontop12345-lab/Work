import React, { useState, useMemo, useEffect, useRef } from 'react';
import { PlatformSettings, Ad, AppUser, UserWallet } from '../types';
import { createAd } from '../services/storageService';
import { getUserWallet, payWithWallet } from '../services/walletService';
import { ManualPaymentModal } from '../components/ManualPaymentModal';
import { signInWithGoogle, confirmGoogleAccount, getCurrentLocalUser, onAuthStateListener } from '../services/authService';
import { PRICING_CONFIG, PRICING_COPY, getPublishingFee, formatIraqiDinar } from '../config/pricing';
import { 
  IRAQ_GOVERNORATES, 
  JOB_CATEGORIES, 
  EDUCATION_QUALIFICATIONS, 
  EXPERIENCE_LEVELS 
} from '../data/iraqLocations';

const WORK_TYPES = [
  'دوام كامل',
  'دوام جزئي',
  'شفتات / عمل حر',
  'عمل عن بُعد'
];
import { validateIraqiPhone, buildWhatsAppLink, generateOrderNumber } from '../utils/phoneUtils';
import { 
  Briefcase, 
  UserCheck, 
  MapPin, 
  FileText, 
  Phone, 
  CheckCircle, 
  AlertCircle, 
  ArrowLeft, 
  ArrowRight, 
  Copy, 
  Check, 
  Upload, 
  Key, 
  ShieldCheck, 
  Clock, 
  CreditCard, 
  MessageCircle, 
  FileCheck2 
} from 'lucide-react';

interface PublishAdPageProps {
  onSuccessNavigate: (ad: Ad) => void;
  onOpenManageModal: (code: string) => void;
  settings: PlatformSettings;
}

export const PublishAdPage: React.FC<PublishAdPageProps> = ({
  onSuccessNavigate,
  onOpenManageModal,
  settings
}) => {
  // Steps: 1: البيانات | 2: الموقع والاتصال | 3: الدفع والوصل | 4: المراجعة والإرسال
  const [currentStep, setCurrentStep] = useState(1);

  // Form Fields
  const [adType, setAdType] = useState<'job' | 'seeker'>('job');
  
  // Location
  const [province, setProvince] = useState('بغداد');
  const [district, setDistrict] = useState('الكرخ');
  const [jobType, setJobType] = useState(JOB_CATEGORIES[0]);

  // Shared work preferences
  const [workType, setWorkType] = useState(WORK_TYPES[0]);
  const [salary, setSalary] = useState('');

  // Job specific
  const [jobTitle, setJobTitle] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [jobRequirements, setJobRequirements] = useState('');

  // Seeker specific
  const [seekerName, setSeekerName] = useState('');
  const [seekerProfession, setSeekerProfession] = useState('');
  const [qualification, setQualification] = useState(EDUCATION_QUALIFICATIONS[5]); // بكالوريوس
  const [graduationYear, setGraduationYear] = useState('');
  const [experienceYears, setExperienceYears] = useState(EXPERIENCE_LEVELS[2]);
  const [skillsString, setSkillsString] = useState('');
  const [seekerBio, setSeekerBio] = useState('');
  const [cvFile, setCvFile] = useState<{ name: string; dataUrl: string } | null>(null);

  // Contact
  const [rawPhone, setRawPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');

  // Payment based on ad type (3,000 IQD for job / 1,500 IQD for seeker)
  const publishingFee = getPublishingFee(adType, settings);
  const [payerName, setPayerName] = useState('');
  const [receiptFile, setReceiptFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [orderNumber, setOrderNumber] = useState('');
  const [copiedAccount, setCopiedAccount] = useState(false);

  // Status
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [createdAd, setCreatedAd] = useState<Ad | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // User Google Auth State
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => getCurrentLocalUser());
  const [signingIn, setSigningIn] = useState(false);
  const [directEmailInput, setDirectEmailInput] = useState('');
  const [showDirectAuth, setShowDirectAuth] = useState(false);

  // Wallet & Payment Choice
  const [userWallet, setUserWallet] = useState<UserWallet | null>(null);
  const [paymentChoice, setPaymentChoice] = useState<'wallet' | 'manual'>('manual');
  const [topupModalOpen, setTopupModalOpen] = useState(false);

  useEffect(() => {
    setOrderNumber(generateOrderNumber('REQ'));
    const unsubscribe = onAuthStateListener((user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  // Fetch wallet whenever currentUser or publishingFee changes
  useEffect(() => {
    if (currentUser?.uid) {
      getUserWallet(currentUser.uid, currentUser.email).then((w) => {
        setUserWallet(w);
        if (w && w.balance >= publishingFee) {
          setPaymentChoice('wallet');
        } else {
          setPaymentChoice('manual');
        }
      });
    } else {
      setUserWallet(null);
      setPaymentChoice('manual');
    }
  }, [currentUser, publishingFee]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMessage('');
    try {
      const res = await signInWithGoogle();
      if (res.error) {
        setErrorMessage(res.error);
        if (res.errorCode === 'auth/unauthorized-domain' || res.errorCode === 'auth/popup-blocked') {
          setShowDirectAuth(true);
        }
      } else if (res.user) {
        setCurrentUser(res.user);
      }
    } catch {
      setErrorMessage('حدث خطأ غير متوقع أثناء تسجيل الدخول بحساب Google.');
      setShowDirectAuth(true);
    } finally {
      setSigningIn(false);
    }
  };

  const handleDirectSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directEmailInput || !directEmailInput.includes('@')) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صالح.');
      return;
    }
    setSigningIn(true);
    setErrorMessage('');
    try {
      const res = await confirmGoogleAccount(directEmailInput.trim());
      if (res.user) {
        setCurrentUser(res.user);
        setErrorMessage('');
      } else if (res.error) {
        setErrorMessage(res.error);
      }
    } catch {
      setErrorMessage('تعذر تأكيد الحساب، يرجى المحاولة ثانية.');
    } finally {
      setSigningIn(false);
    }
  };

  // Available districts based on selected province
  const availableDistricts = useMemo(() => {
    const found = IRAQ_GOVERNORATES.find(g => g.name === province);
    return found ? found.districts : [];
  }, [province]);

  // Handle PDF CV upload
  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setErrorMessage('يُسمح فقط برفع السيرة الذاتية بصيغة PDF.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('حجم ملف الـ PDF يجب ألا يتجاوز 5 ميغابايت.');
      return;
    }

    setErrorMessage('');
    const reader = new FileReader();
    reader.onload = () => {
      setCvFile({
        name: file.name,
        dataUrl: reader.result as string
      });
    };
    reader.readAsDataURL(file);
  };

  // Handle Receipt Screenshot Upload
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

  const handleCopyAccount = () => {
    navigator.clipboard.writeText(settings.paymentAccountNumber);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2000);
  };

  // Validation
  const validateStep = (step: number): boolean => {
    setErrorMessage('');

    if (step === 1) {
      if (adType === 'job') {
        if (!jobTitle.trim()) {
          setErrorMessage('يرجى كتابة عنوان الوظيفة المطلوب.');
          return false;
        }
        if (!organizationName.trim()) {
          setErrorMessage('يرجى كتابة اسم صاحب العمل أو الشركة أو المؤسسة.');
          return false;
        }
        if (!jobDescription.trim()) {
          setErrorMessage('يرجى كتابة وصف موجز للمهام والوظيفة.');
          return false;
        }
      } else {
        if (!seekerName.trim()) {
          setErrorMessage('يرجى كتابة اسمك الكامل.');
          return false;
        }
        if (!seekerProfession.trim()) {
          setErrorMessage('يرجى كتابة المسمى المهني أو التخصص.');
          return false;
        }
        if (!seekerBio.trim()) {
          setErrorMessage('يرجى كتابة نبذة مختصرة عنك وعن خبراتك.');
          return false;
        }
      }
    }

    if (step === 2) {
      if (!province || !district) {
        setErrorMessage('يرجى اختيار المحافظة والقضاء.');
        return false;
      }
      if (!validateIraqiPhone(rawPhone)) {
        setErrorMessage('يرجى إدخال رقم هاتف عراقي صحيح (07XXXXXXXXX - 11 رقماً).');
        return false;
      }
    }

    if (step === 3) {
      if (paymentChoice === 'wallet') {
        const bal = userWallet?.balance || 0;
        if (bal < publishingFee) {
          setErrorMessage(`رصيد المحفظة غير كافٍ (${bal.toLocaleString('ar-IQ')} د.ع). المطلوب ${publishingFee.toLocaleString('ar-IQ')} د.ع. يرجى شحن الرصيد أو اختيار التحويل اليدوي.`);
          return false;
        }
      } else {
        if (!payerName.trim()) {
          setErrorMessage('يرجى إدخال اسم المحوّل الذي قام بتحويل المبلغ.');
          return false;
        }
        if (!receiptFile) {
          setErrorMessage('يرجى رفع صورة وصل التحويل (Screenshot) للتحقق من قِبل الإدارة.');
          return false;
        }
      }
    }

    return true;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(4, prev + 1));
    }
  };

  const handleBack = () => {
    setErrorMessage('');
    setCurrentStep(prev => Math.max(1, prev - 1));
  };

  const handleSubmit = async () => {
    if (honeypot) return;
    if (submitting || isSubmittingRef.current) return;

    // Requirement: User must be signed in with Google before final submission
    if (!currentUser) {
      setErrorMessage('يرجى تسجيل الدخول بحساب Google لإتمام إرسال الإعلان وربطه بحسابك.');
      await handleGoogleSignIn();
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    setErrorMessage('');

    try {
      const isWalletPay = paymentChoice === 'wallet';
      const adName = adType === 'job' ? jobTitle.trim() : seekerProfession.trim();

      // If paying via wallet, perform atomic deduction first
      if (isWalletPay) {
        const payRes = await payWithWallet({
          userId: currentUser.uid,
          userEmail: currentUser.email,
          amount: publishingFee,
          type: 'ad_publish',
          referenceId: orderNumber,
          description: `رسوم نشر إعلان: ${adName}`
        });

        if (!payRes.success) {
          setErrorMessage(payRes.error || 'تعذر خصم المبلغ من المحفظة.');
          setSubmitting(false);
          isSubmittingRef.current = false;
          return;
        }
      }

      const skillsArray = skillsString
        .split(/[,،\n]/)
        .map(s => s.trim())
        .filter(s => s.length > 0);

      const res = await createAd({
        type: adType,
        title: adName,
        organizationName: adType === 'job' ? organizationName.trim() : undefined,
        requirements: adType === 'job' ? jobRequirements.trim() : undefined,
        salary: salary.trim() || undefined,
        workType: workType,
        seekerName: adType === 'seeker' ? seekerName.trim() : undefined,
        qualification: adType === 'seeker' ? qualification : undefined,
        graduationYear: adType === 'seeker' ? graduationYear.trim() : undefined,
        experienceYears: adType === 'seeker' ? experienceYears : undefined,
        skills: adType === 'seeker' ? skillsArray : undefined,
        cvUrl: adType === 'seeker' ? cvFile?.dataUrl : undefined,
        cvFileName: adType === 'seeker' ? cvFile?.name : undefined,
        province,
        district,
        jobType,
        description: adType === 'job' ? jobDescription.trim() : seekerBio.trim(),
        rawPhone: rawPhone.trim(),
        receiptUrl: isWalletPay ? undefined : receiptFile?.dataUrl,
        paymentOrderNumber: orderNumber,
        payerName: isWalletPay ? (currentUser.displayName || currentUser.email) : payerName.trim(),
        paidViaWallet: isWalletPay,
        userId: currentUser.uid,
        userEmail: currentUser.email,
        userName: currentUser.displayName || currentUser.email
      });

      if (res.success && res.ad) {
        setCreatedAd(res.ad);
      } else {
        setErrorMessage(res.error || 'حدث خطأ أثناء حفظ الإعلان.');
      }
    } catch (err: any) {
      console.error('Submit ad exception:', err);
      setErrorMessage(err?.message || 'حدث خطأ أثناء إرسال الإعلان.');
    } finally {
      setSubmitting(false);
      isSubmittingRef.current = false;
    }
  };

  const handleCopyCode = () => {
    if (!createdAd) return;
    navigator.clipboard.writeText(createdAd.managementCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Prefilled WhatsApp message
  const whatsappMessage = `مرحباً إدارة سوق الشغل،
الاسم: ${payerName || (adType === 'job' ? organizationName : seekerName)}
نوع العملية: رسوم نشر إعلان جديد (${adType === 'job' ? 'لديّ وظيفة' : 'أبحث عن عمل'})
المبلغ: ${formatIraqiDinar(publishingFee)}
رقم الطلب: ${orderNumber}
عنوان الإعلان: ${adType === 'job' ? jobTitle : seekerProfession}
المحافظة: ${province}
رقم الهاتف: ${rawPhone}
طريقة الدفع: ماستركارد (8785305940)
أرفق لكم صورة وصل التحويل لتأكيد الدفع ومراجعة الإعلان.`;

  const whatsappUrl = buildWhatsAppLink('07859918520', whatsappMessage);

  // Success Confirmation Screen
  if (createdAd) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-emerald-300 p-6 sm:p-8 shadow-md text-center space-y-6">
          
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle className="w-9 h-9" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-900">
              تم إرسال إعلانك بنجاح!
            </h2>
            <div className="inline-block bg-slate-100 px-3 py-1 rounded font-mono font-bold text-xs text-slate-800">
              رقم طلب النشر: {orderNumber}
            </div>
            <div>
              <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-900 border border-amber-300 px-3 py-1 rounded-md text-xs font-bold">
                حالة الدفع: بانتظار تأكيد الدفع
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
              حالة الإعلان الآن <strong>«قيد المراجعة»</strong> وحالة الدفع <strong>«بانتظار تأكيد الدفع»</strong>. يرجى إرسال صورة وصل التحويل للماستركارد (8785305940) عبر واتساب الإدارة (07859918520) ليتم تأكيد الدفع ونشر الإعلان فوراً.
            </p>
          </div>

          {/* CRITICAL MANAGEMENT CODE DISPLAY */}
          <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-5 text-right space-y-3">
            <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
              <Key className="w-5 h-5 text-amber-600 shrink-0" />
              <span>رمز إدارة إعلانك الخاص (احفظه الآن):</span>
            </div>

            <div className="flex items-center justify-between bg-white border border-amber-300 rounded-lg p-3">
              <span className="font-mono font-black text-lg sm:text-xl text-slate-900 tracking-wider">
                {createdAd.managementCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-3.5 py-2 rounded-md transition-colors"
              >
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCode ? 'تم النسخ!' : 'نسخ الرمز'}</span>
              </button>
            </div>

            <p className="text-[11px] text-amber-800 leading-relaxed font-semibold">
              ⚠️ تنبيه هام: هذا الرمز فريد وخاص بك، ولن يتغير عند تعديل الإعلان. هو وسيلتك الوحيدة لتعديل إعلانك، متابعة رصيدك، ورؤية المتقدمين على وظيفتك دون الحاجة لحساب أو كلمة مرور.
            </p>
          </div>

          {/* Action buttons */}
          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-xs"
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرسال الوصل لواتساب الإدارة (07859918520)</span>
            </a>

            <button
              onClick={() => onOpenManageModal(createdAd.managementCode)}
              className="flex-1 bg-slate-900 hover:bg-black text-white font-bold text-xs sm:text-sm py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <Key className="w-4 h-4 text-amber-400" />
              <span>لوحة إدارة إعلاني</span>
            </button>
          </div>

        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      
      {/* Title */}
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
          نشر إعلان جديد في سوق الشغل
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          انشر إعلانك بسهولة — أصحاب العمل: {formatIraqiDinar(PRICING_CONFIG.EMPLOYER_PUBLISHING_FEE)} | الباحثين عن عمل: {formatIraqiDinar(PRICING_CONFIG.JOB_SEEKER_PUBLISHING_FEE)}
        </p>
      </div>

      {/* Progress Steps Indicator: البيانات → الموقع → الدفع → المراجعة */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
        <div className="flex items-center justify-between text-xs font-bold text-slate-400">
          {[
            { num: 1, title: 'البيانات' },
            { num: 2, title: 'الموقع والاتصال' },
            { num: 3, title: 'الدفع والوصل' },
            { num: 4, title: 'المراجعة والإرسال' }
          ].map((s) => (
            <div
              key={s.num}
              className={`flex items-center gap-1.5 ${
                currentStep >= s.num ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                  currentStep >= s.num
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {s.num}
              </div>
              <span className="hidden sm:inline">{s.title}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Multi-step Container */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        
        {/* Hidden Honeypot */}
        <input
          type="text"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          style={{ display: 'none' }}
        />

        {/* STEP 1: Type & Main Details */}
        {currentStep === 1 && (
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-lg font-black text-slate-900">شنو تريد تنشر؟</h2>
              <p className="text-xs text-slate-500">اختر نوع الإعلان المناسب</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <button
                type="button"
                onClick={() => setAdType('seeker')}
                className={`p-4 rounded-xl border-2 text-right transition-all flex flex-col justify-between space-y-2 cursor-pointer ${
                  adType === 'seeker'
                    ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-9 h-9 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <h3 className="font-black text-slate-900 text-sm">أبحث عن عمل</h3>
                    <span className="text-[11px] font-bold text-sky-800 bg-sky-100/90 px-2 py-0.5 rounded-md">
                      {PRICING_COPY.JOB_SEEKER_PUBLISH}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    أنا باحث عن وظيفة، أريد عرض مؤهلاتي وخبراتي ورفع سيرتي الذاتية (CV).
                  </p>
                </div>
                <div className="text-xs font-bold text-emerald-700">
                  {adType === 'seeker' ? '✓ تم التحديد' : 'تحديد'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setAdType('job')}
                className={`p-4 rounded-xl border-2 text-right transition-all flex flex-col justify-between space-y-2 cursor-pointer ${
                  adType === 'job'
                    ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <h3 className="font-black text-slate-900 text-sm">لديّ وظيفة (صاحب عمل)</h3>
                    <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded-md">
                      {PRICING_COPY.EMPLOYER_PUBLISH}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    أنا صاحب عمل، شركة، أو محل، وأريد توظيف موظفين لشغل فرصة عمل لدي.
                  </p>
                </div>
                <div className="text-xs font-bold text-emerald-700">
                  {adType === 'job' ? '✓ تم التحديد' : 'تحديد'}
                </div>
              </button>
            </div>

            {/* Fields based on selection */}
            {adType === 'job' ? (
              <div className="space-y-3 pt-2 text-xs border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">عنوان الوظيفة المطلوبة: *</label>
                  <input
                    type="text"
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="مثال: مطلوب محاسب مالي / شيف شاورما / موظف مبيعات..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">اسم صاحب العمل أو المؤسسة: *</label>
                  <input
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder="مثال: شركة الرافدين / مطعم نايت بالاس / مجمع الأمل..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">المجال المهني / التخصص: *</label>
                    <select
                      value={jobType}
                      onChange={(e) => setJobType(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                    >
                      {JOB_CATEGORIES.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">طبيعة الدوام / نوع العمل: *</label>
                    <select
                      value={workType}
                      onChange={(e) => setWorkType(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                    >
                      {WORK_TYPES.map(wt => (
                        <option key={wt} value={wt}>{wt}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">الراتب المعروض / الأجر المقترح (اختياري):</label>
                  <input
                    type="text"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    placeholder="مثال: 600,000 د.ع شهرياً أو يحدد حسب المقابلة"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">وصف الوظيفة وساعات الدوام: *</label>
                  <textarea
                    rows={3}
                    required
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="وضح طبيعة العمل، أوقات الشفت، الراتب المتوقع أو المميزات..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600 leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">المتطلبات والشروط (اختياري):</label>
                  <textarea
                    rows={2}
                    value={jobRequirements}
                    onChange={(e) => setJobRequirements(e.target.value)}
                    placeholder="مثال: خبرة سنتين، السكن في نفس المنطقة..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600 leading-relaxed"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-2 text-xs border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">اسمك الكامل: *</label>
                  <input
                    type="text"
                    required
                    value={seekerName}
                    onChange={(e) => setSeekerName(e.target.value)}
                    placeholder="مثال: أحمد رعد الجبوري"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">المسمى المهني الذي تبحث فيه: *</label>
                  <input
                    type="text"
                    required
                    value={seekerProfession}
                    onChange={(e) => setSeekerProfession(e.target.value)}
                    placeholder="مثال: محاسب مالي / سائق نقل / ممرض جامعي / كاشير..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">المجال المهني: *</label>
                    <select
                      value={jobType}
                      onChange={(e) => setJobType(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                    >
                      {JOB_CATEGORIES.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">طبيعة الدوام المفضلة: *</label>
                    <select
                      value={workType}
                      onChange={(e) => setWorkType(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                    >
                      {WORK_TYPES.map(wt => (
                        <option key={wt} value={wt}>{wt}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">الراتب المتوقع (اختياري):</label>
                  <input
                    type="text"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    placeholder="مثال: 500,000 د.ع شهرياً أو قابل للتفاوض"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">المؤهل الدراسي:</label>
                    <select
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs"
                    >
                      {EDUCATION_QUALIFICATIONS.map(q => (
                        <option key={q} value={q}>{q}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">سنة التخرج:</label>
                    <input
                      type="text"
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      placeholder="مثال: 2022"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">الخبرة:</label>
                    <select
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs"
                    >
                      {EXPERIENCE_LEVELS.map(exp => (
                        <option key={exp} value={exp}>{exp}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">المهارات الرئيسية:</label>
                  <input
                    type="text"
                    value={skillsString}
                    onChange={(e) => setSkillsString(e.target.value)}
                    placeholder="مثال: برنامج الأمين، قيادة، إكسل، عمل تحت الضغط..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">نبذة عنك وعن خبراتك: *</label>
                  <textarea
                    rows={3}
                    required
                    value={seekerBio}
                    onChange={(e) => setSeekerBio(e.target.value)}
                    placeholder="اكتب نبذة مختصرة عن نفسك ومهاراتك وساعات العمل المفضلة..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600 leading-relaxed"
                  />
                </div>

                {/* PDF CV Upload */}
                <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50">
                  <label className="block font-bold text-slate-700 mb-1">
                    رفع السيرة الذاتية (CV بصيغة PDF فقط):
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs px-3.5 py-1.5 rounded-lg cursor-pointer flex items-center gap-1.5 transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{cvFile ? 'تغيير الملف' : 'اختيار ملف PDF'}</span>
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={handlePdfUpload}
                        className="hidden"
                      />
                    </label>

                    {cvFile && (
                      <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1 truncate max-w-xs">
                        <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cvFile.name}</span>
                      </span>
                    )}
                  </div>
                </div>

              </div>
            )}
          </div>
        )}

        {/* STEP 2: Location and Contact */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-600" />
              <span>الموقع وبيانات الاتصال</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">المحافظة: *</label>
                <select
                  value={province}
                  onChange={(e) => {
                    const newProv = e.target.value;
                    setProvince(newProv);
                    const found = IRAQ_GOVERNORATES.find(g => g.name === newProv);
                    if (found && found.districts.length > 0) {
                      setDistrict(found.districts[0]);
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-emerald-600"
                >
                  {IRAQ_GOVERNORATES.map(gov => (
                    <option key={gov.name} value={gov.name}>{gov.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">القضاء: *</label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-emerald-600"
                >
                  {availableDistricts.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                رقم الهاتف (واتساب العراقي المعتمد): *
              </label>
              <input
                type="tel"
                required
                value={rawPhone}
                onChange={(e) => setRawPhone(e.target.value)}
                placeholder="07XXXXXXXXX (مثال: 07701234567)"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm font-mono text-left focus:outline-hidden focus:border-emerald-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                خصوصيتك محفوظة: رقمك لن يظهر كنص في البطاقات العامة، وسيتم التواصل معك مباشرة عبر واتساب.
              </p>
            </div>
          </div>
        )}

        {/* STEP 3: Payment Section (Requirement 3 & 4) */}
        {currentStep === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-800 border-b border-slate-100 pb-3">
              <CreditCard className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-black text-slate-900">سداد رسوم نشر الإعلان</h2>
            </div>

            {/* Clear Pricing Notice */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs space-y-1">
              <div className="flex items-center justify-between font-bold">
                <span className="text-sm text-slate-900">
                  رسوم نشر الإعلان ({adType === 'job' ? 'لديّ وظيفة' : 'أبحث عن عمل'}):
                </span>
                <span className="text-emerald-700 text-base font-black font-mono">
                  {formatIraqiDinar(publishingFee)}
                </span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                {adType === 'job' 
                  ? 'رسوم تدقيق ونشر فرصة العمل لمدة 14 يوماً كاملة: 3,000 د.ع.'
                  : 'رسوم تدقيق ونشر إعلان الباحث عن عمل لمدة 14 يوماً كاملة: 1,500 د.ع.'}
              </p>
            </div>

            {/* Payment Method Selector */}
            {currentUser && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* Option 1: Wallet Balance */}
                <button
                  type="button"
                  onClick={() => setPaymentChoice('wallet')}
                  className={`p-4 rounded-xl border text-right transition-all cursor-pointer relative ${
                    paymentChoice === 'wallet'
                      ? 'border-[#137A50] bg-emerald-50/60 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-[#137A50]" />
                      <span>الدفع من رصيد المحفظة</span>
                    </span>
                    {paymentChoice === 'wallet' && (
                      <span className="w-5 h-5 rounded-full bg-[#137A50] text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] text-slate-500">الرصيد المتاح في محفظتك:</div>
                    <div className="text-lg font-black font-mono text-[#137A50]">
                      {(userWallet?.balance || 0).toLocaleString('ar-IQ')} د.ع
                    </div>
                  </div>

                  {(userWallet?.balance || 0) >= publishingFee ? (
                    <div className="mt-2 text-[10px] text-emerald-700 font-bold bg-emerald-100/70 px-2 py-1 rounded-md inline-block">
                      ✓ رصيدك كافٍ (خصم فوري واعتماد مباشر)
                    </div>
                  ) : (
                    <div className="mt-2 text-[10px] text-rose-600 font-bold bg-rose-50 px-2 py-1 rounded-md inline-block">
                      ⚠ الرصيد غير كافٍ (يلزم شحن الرصيد)
                    </div>
                  )}
                </button>

                {/* Option 2: Manual Mastercard / Transfer */}
                <button
                  type="button"
                  onClick={() => setPaymentChoice('manual')}
                  className={`p-4 rounded-xl border text-right transition-all cursor-pointer relative ${
                    paymentChoice === 'manual'
                      ? 'border-[#137A50] bg-emerald-50/60 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4 text-emerald-600" />
                      <span>تحويل يدوي ورفع الوصل</span>
                    </span>
                    {paymentChoice === 'manual' && (
                      <span className="w-5 h-5 rounded-full bg-[#137A50] text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 text-slate-600">
                    <div className="text-[11px] text-slate-500">طريقة الدفع البديلة:</div>
                    <div className="text-xs font-bold text-slate-800">ماستركارد / حوالة كاش</div>
                    <div className="text-[10px] text-slate-500">إرفاق لقطة شاشة لوصل التحويل</div>
                  </div>
                </button>
              </div>
            )}

            {/* WALLET PAYMENT ACTIVE VIEW */}
            {paymentChoice === 'wallet' && currentUser && (
              <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-4 text-xs space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-bold text-slate-900 text-sm">تفاصيل الدفع من رصيد المحفظة</div>
                    <div className="text-slate-600 text-xs">
                      سيتم خصم مبلغ <strong>{formatIraqiDinar(publishingFee)}</strong> من محفظتك وتوثيق العملية في سجل حركاتك المالية فور إتمام النشر.
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono font-black text-emerald-800 text-base">
                      -{formatIraqiDinar(publishingFee)}
                    </span>
                  </div>
                </div>

                {(userWallet?.balance || 0) < publishingFee && (
                  <div className="pt-2 border-t border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-xs text-rose-700 font-bold">
                      تحتاج إلى شحن محفظتك بمبلغ {Math.max(1000, publishingFee - (userWallet?.balance || 0)).toLocaleString('ar-IQ')} د.ع على الأقل للمتابعة.
                    </span>
                    <button
                      type="button"
                      onClick={() => setTopupModalOpen(true)}
                      className="bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
                    >
                      شحن المحفظة الآن
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* MANUAL TRANSFER VIEW */}
            {(paymentChoice === 'manual' || !currentUser) && (
              <div className="space-y-3">
                {/* Account and Copy */}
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

                  {/* Exact instructions required by prompt */}
                  <div className="space-y-1.5 text-slate-700 text-xs bg-slate-100/80 p-3.5 rounded-lg leading-relaxed border border-slate-200">
                    <div className="font-bold text-slate-900 mb-1">تعليمات الدفع اليدوي:</div>
                    <div>1. حوّل رسوم النشر <strong>({formatIraqiDinar(publishingFee)})</strong> إلى رقم الماستركارد أعلاه: <span className="font-mono font-bold dir-ltr">8785305940</span>.</div>
                    <div>2. احتفظ بصورة من وصل التحويل أو لقطة الشاشة.</div>
                    <div>3. ارفع صورة الوصل هنا في الحقل أدناه، أو أرسلها إلى واتساب الإدارة: <span className="font-mono font-bold dir-ltr">07859918520</span>.</div>
                    <div>4. تبدأ حالة الدفع كـ <strong>«بانتظار تأكيد الدفع»</strong>، ولا يُنشر الإعلان إلا بعد قيام الإدارة بتأكيد استلام المبلغ واعتماد الإعلان وتغيير حالته إلى <strong>«منشور»</strong>.</div>
                  </div>
                </div>

                {/* Payer Name & Receipt Upload */}
                <div className="space-y-3 pt-1 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      اسمك الكامل (الاسم الذي حوّلت منه): *
                    </label>
                    <input
                      type="text"
                      required
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      placeholder="مثال: يوسف عادل"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                    />
                  </div>

                  <div className="border border-dashed border-slate-300 rounded-xl p-3.5 bg-slate-50">
                    <label className="block font-bold text-slate-700 mb-1">
                      صورة وصل التحويل (Screenshot): *
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs px-3.5 py-2 rounded-lg cursor-pointer flex items-center gap-1.5 transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{receiptFile ? 'تغيير صورة الوصل' : 'رفع صورة الوصل'}</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={handleReceiptUpload}
                          className="hidden"
                        />
                      </label>

                      {receiptFile ? (
                        <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1 truncate max-w-xs">
                          <FileCheck2 className="w-4 h-4 shrink-0" />
                          <span className="truncate">{receiptFile.name}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">صورة الوصل أو ملف PDF</span>
                      )}
                    </div>
                  </div>

                  {/* Direct WhatsApp link with prefilled text */}
                  <div className="pt-1">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-emerald-700 hover:text-emerald-800 font-bold bg-emerald-50 hover:bg-emerald-100 px-3 py-2 rounded-lg border border-emerald-200 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 text-emerald-600" />
                      <span>إرسال الوصل مسبقاً عبر واتساب الإدارة (رقم الطلب: {orderNumber})</span>
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: Review and Submit */}
        {currentStep === 4 && (
          <div className="space-y-4">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              <span>مراجعة بيانات الإعلان قبل الإرسال</span>
            </h2>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2 text-slate-800">
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">نوع الإعلان:</span>
                <span className="font-bold text-emerald-700">
                  {adType === 'job' ? 'فرصة عمل (صاحب عمل)' : 'باحث عن عمل'}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-slate-500">العنوان:</span>
                <span className="font-bold">{adType === 'job' ? jobTitle : seekerProfession}</span>
              </div>

              {adType === 'job' && (
                <div className="flex justify-between">
                  <span className="text-slate-500">الجهة / المؤسسة:</span>
                  <span className="font-bold">{organizationName}</span>
                </div>
              )}

              {adType === 'seeker' && (
                <div className="flex justify-between">
                  <span className="text-slate-500">الاسم:</span>
                  <span className="font-bold">{seekerName}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-slate-500">الموقع:</span>
                <span>{province} · {district}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-slate-500">المجال:</span>
                <span>{jobType}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-slate-500">نوع العمل / الدوام:</span>
                <span>{workType}</span>
              </div>

              {salary && (
                <div className="flex justify-between">
                  <span className="text-slate-500">الراتب / الأجر:</span>
                  <span className="font-bold text-slate-900">{salary}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-slate-500">رقم الهاتف:</span>
                <span className="font-mono">{rawPhone}</span>
              </div>

              <div className="flex justify-between border-t border-slate-200 pt-2 text-emerald-800 font-bold">
                <span>طريقة وسداد الرسوم:</span>
                <span>
                  {paymentChoice === 'wallet' ? 'خصم فوري من المحفظة: ' : 'تحويل يدوي (ماستركارد): '}
                  {publishingFee.toLocaleString('ar-IQ')} د.ع
                </span>
              </div>

              {paymentChoice === 'wallet' ? (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>حالة الدفع:</span>
                  <span>دفع فوري من الرصيد المتاح</span>
                </div>
              ) : receiptFile ? (
                <div className="flex justify-between text-emerald-700">
                  <span>وصل التحويل:</span>
                  <span>تم الرفع ({receiptFile.name})</span>
                </div>
              ) : null}
            </div>

            {/* Google Account Linking Status */}
            {currentUser ? (
              <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  {currentUser.photoURL ? (
                    <img src={currentUser.photoURL} alt="" className="w-9 h-9 rounded-full border border-emerald-300 shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0">
                      {currentUser.displayName?.[0] || 'G'}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{currentUser.displayName}</span>
                      <span className="text-[10px] bg-emerald-200 text-emerald-900 font-extrabold px-1.5 py-0.5 rounded-full">
                        حساب Google مرتبط
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono mt-0.5">{currentUser.email}</div>
                    <div className="text-[10px] text-emerald-800 font-medium mt-0.5">
                      سيتم ربط هذا الإعلان بحسابك تلقائياً لتوثيق ملكية الإعلان
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-amber-950">
                      الخطوة النهائية: يلزم تسجيل الدخول بحساب Google لنشر الإعلان
                    </h4>
                    <p className="text-[11px] text-amber-800 leading-relaxed mt-0.5">
                      لحماية الإعلانات وتوثيق صاحب الفرصة، يجب تسجيل الدخول باستخدام Google. لن تفقد أي بيانات قمت بتعبئتها.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={signingIn}
                  className="w-full bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs py-2.5 px-4 rounded-xl border border-slate-300 shadow-xs flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>{signingIn ? 'جارٍ فتح تسجيل الدخول بواسطة Google...' : 'تسجيل الدخول باستخدام Google للمتابعة'}</span>
                </button>
                {showDirectAuth ? (
                  <form onSubmit={handleDirectSignIn} className="space-y-2 pt-2 bg-white p-3 rounded-xl border border-amber-200">
                    <label className="block text-[11px] font-bold text-slate-700">
                      أدخل بريد حساب Google الخاص بك للمتابعة:
                    </label>
                    <input
                      type="email"
                      required
                      value={directEmailInput}
                      onChange={(e) => setDirectEmailInput(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg outline-hidden font-mono text-left"
                      dir="ltr"
                    />
                    <button
                      type="submit"
                      disabled={signingIn}
                      className="w-full bg-[#137A50] hover:bg-[#0e6140] text-white font-bold text-xs py-2 px-3 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {signingIn ? 'جارٍ التحقق...' : 'تأكيد الحساب ومتابعة النشر'}
                    </button>
                  </form>
                ) : (
                  <div className="mt-2 text-center">
                    <button
                      type="button"
                      onClick={() => setShowDirectAuth(true)}
                      className="text-emerald-700 underline text-xs font-semibold hover:text-emerald-800 cursor-pointer"
                    >
                      أو تأكيد حساب Google مباشرة بالبريد الإلكتروني
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 flex items-start gap-2">
              <Clock className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold block">خطوات ما بعد الإرسال:</span>
                <span className="text-[11px] leading-relaxed block text-slate-600">
                  1. يتحقق المدير من وصل التحويل ويعتمده.<br />
                  2. تتم مراجعة وتدقيق الإعلان ونشره لمدة 14 يوماً.<br />
                  3. ستحصل على رمز إدارة فريد لتعديل إعلانك في أي وقت.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Step Navigation Controls */}
        <div className="pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              disabled={submitting}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>السابق</span>
            </button>
          ) : (
            <div></div>
          )}

          {currentStep < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <span>التالي</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={currentUser ? handleSubmit : handleGoogleSignIn}
              disabled={submitting || signingIn}
              className="flex items-center gap-1.5 bg-[#137A50] hover:bg-[#0e6140] disabled:opacity-50 text-white font-bold text-xs sm:text-sm px-7 py-3 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {submitting
                ? 'جارٍ الحفظ وتسجيل الطلب...'
                : !currentUser
                ? 'تسجيل Google وتأكيد الإرسال'
                : paymentChoice === 'wallet'
                ? 'تأكيد الدفع من المحفظة ونشر الإعلان'
                : 'تأكيد وإرسال الإعلان مع الوصل'}
            </button>
          )}
        </div>

      </div>

      {/* Wallet Top-Up Modal */}
      {topupModalOpen && (
        <ManualPaymentModal
          isOpen={topupModalOpen}
          onClose={() => setTopupModalOpen(false)}
          operationType="wallet_topup"
          settings={settings}
          currentUser={currentUser}
          defaultAmount={5000}
          onSuccess={() => {
            setTopupModalOpen(false);
            if (currentUser?.uid) {
              getUserWallet(currentUser.uid, currentUser.email).then((w) => setUserWallet(w));
            }
          }}
        />
      )}

    </div>
  );
};
