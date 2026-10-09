import React, { useState, useEffect } from 'react';
import { PlatformSettings, AppUser, PaymentMethodType } from '../types';
import { submitPaymentRecord } from '../services/storageService';
import { PRICING_CONFIG, getJobApplicationFee } from '../config/pricing';
import { buildWhatsAppLink, validateIraqiPhone, generateOrderNumber } from '../utils/phoneUtils';
import { 
  CreditCard, 
  X, 
  MessageCircle, 
  CheckCircle, 
  Copy, 
  Check, 
  AlertCircle, 
  Upload, 
  FileCheck2,
  Wallet,
  Smartphone
} from 'lucide-react';

interface ManualPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  operationType: 'publish_ad' | 'additional_publish' | 'contact_credit' | 'apply_credit' | 'wallet_topup';
  settings: PlatformSettings;
  currentUser?: AppUser | null;
  defaultAmount?: number;
  defaultManagementCode?: string;
  defaultPhone?: string;
  defaultTitle?: string;
  onSuccess?: () => void;
}

export const ManualPaymentModal: React.FC<ManualPaymentModalProps> = ({
  isOpen,
  onClose,
  operationType,
  settings,
  currentUser,
  defaultAmount,
  defaultManagementCode = '',
  defaultPhone = '',
  defaultTitle = '',
  onSuccess
}) => {
  const [userName, setUserName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState(currentUser?.phoneNumber || defaultPhone);
  const [managementCode, setManagementCode] = useState(defaultManagementCode);
  const [receiptFile, setReceiptFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [orderNumber, setOrderNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [transferNumber, setTransferNumber] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  // Top-up specific states
  const [topupAmount, setTopupAmount] = useState<number>(defaultAmount || 5000);
  const [customAmountInput, setCustomAmountInput] = useState<string>('');
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType>('qi_card');

  useEffect(() => {
    if (isOpen) {
      setOrderNumber(generateOrderNumber('PAY'));
      setReceiptFile(null);
      setSubmitted(false);
      setError('');
      if (currentUser?.displayName) setUserName(currentUser.displayName);
      if (currentUser?.phoneNumber) setPhone(currentUser.phoneNumber);
      else if (defaultPhone) setPhone(defaultPhone);
      if (defaultManagementCode) setManagementCode(defaultManagementCode);
      if (defaultAmount) {
        setTopupAmount(defaultAmount);
        setCustomAmountInput(defaultAmount.toString());
      }
    }
  }, [isOpen, defaultManagementCode, defaultPhone, defaultAmount, currentUser]);

  // Determine amount and description
  let amount = getJobApplicationFee(settings);
  let opName = 'رصيد تقديم وظيفة';
  let title = `شحن رصيد تقديم (${amount.toLocaleString('ar-IQ')} د.ع)`;
  let desc = 'رصيد تقديم واحد للتقديم على فرصة عمل ومشاركة ملفك وسيرتك الذاتية مع صاحب العمل.';

  if (operationType === 'wallet_topup') {
    amount = topupAmount;
    opName = 'شحن رصيد المحفظة';
    title = `شحن رصيد المحفظة (${amount.toLocaleString('ar-IQ')} د.ع)`;
    desc = 'إضافة رصيد بالدينار العراقي إلى محفظتك لاستخدامه في نشر الإعلانات، التقديم، والتواصل الفوري.';
  } else if (operationType === 'contact_credit') {
    amount = settings.contactCreditsFee || PRICING_CONFIG.EMPLOYER_CONTACT_CREDITS_FEE;
    opName = 'رصيد تواصل لأصحاب العمل';
    title = `شحن رصيد تواصل لأصحاب العمل (${amount.toLocaleString('ar-IQ')} د.ع)`;
    desc = 'يمنحك رصيدين (2) للتواصل المباشر عبر واتساب مع الباحثين عن عمل.';
  } else if (operationType === 'publish_ad' || operationType === 'additional_publish') {
    amount = settings.employerPublishingFee || settings.publishingFee || PRICING_CONFIG.EMPLOYER_PUBLISHING_FEE;
    opName = 'رسوم نشر إعلان';
    title = `رسوم نشر الإعلان (${amount.toLocaleString('ar-IQ')} د.ع)`;
    desc = 'رسوم التحقق والمراجعة لنشر إعلانك لمدة 14 يوماً كاملة في محافظتك.';
  }

  const handleCopyAccount = (textToCopy: string) => {
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError('حجم صورة الوصل يجب ألا يتجاوز 5 ميغابايت');
      return;
    }

    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      setReceiptFile({
        name: file.name,
        dataUrl: reader.result as string
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAmountPresetClick = (preset: number) => {
    setTopupAmount(preset);
    setCustomAmountInput(preset.toString());
  };

  const handleCustomAmountChange = (val: string) => {
    setCustomAmountInput(val);
    const parsed = parseInt(val.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(parsed) && parsed > 0) {
      setTopupAmount(parsed);
    }
  };

  const handleSubmitNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!userName.trim()) {
      setError('يرجى كتابة اسمك');
      return;
    }

    if (!validateIraqiPhone(phone)) {
      setError('يرجى إدخال رقم هاتف عراقي صحيح يبدأ بـ 07');
      return;
    }

    if (operationType === 'wallet_topup' && amount < 1000) {
      setError('أقل مبلغ لشحن المحفظة هو 1,000 د.ع');
      return;
    }

    if (!receiptFile) {
      setError('يرجى رفع صورة وصل التحويل لتأكيد العملية من قبل الإدارة.');
      return;
    }

    setSubmitting(true);
    try {
      await submitPaymentRecord({
        userName: userName.trim(),
        phone: phone.trim(),
        userId: currentUser?.uid,
        userEmail: currentUser?.email,
        operationType,
        amount,
        paymentMethod: selectedMethod,
        senderPhone: phone.trim(),
        managementCode: managementCode.trim(),
        orderNumber: orderNumber,
        receiptUrl: receiptFile.dataUrl,
        notes: [
          notes.trim(),
          transferNumber.trim() ? `رقم الحوالة: ${transferNumber.trim()}` : ''
        ].filter(Boolean).join(' - ')
      });
      setSubmitted(true);
      if (onSuccess) onSuccess();
    } catch {
      setError('حدث خطأ أثناء حفظ الإشعار، يرجى التواصل مباشرة عبر واتساب');
    } finally {
      setSubmitting(false);
    }
  };

  const getMethodName = (m: PaymentMethodType) => {
    switch (m) {
      case 'zain_cash': return 'زين كاش (ZainCash)';
      case 'qi_card': return 'كي كارد / ماستر كارد (Qi Card / Mastercard)';
      case 'supercell': return 'سوبر سيل (SuperCell)';
      case 'fastpay': return 'فاست باي (FastPay)';
      case 'asiacell': return 'آسيا حوالة (Asiacell)';
      default: return 'حوالة كاش';
    }
  };

  const currentAccountNumber = settings.paymentAccountNumber || '8785305940';

  const whatsappMessage = `مرحباً إدارة سوق الشغل،
الاسم: ${userName || 'مستخدم المنصة'}
نوع العملية: ${opName}
المبلغ: ${amount.toLocaleString('ar-IQ')} د.ع
طريقة الدفع: ${getMethodName(selectedMethod)}
رقم الطلب: ${orderNumber}
رقم الهاتف المحول منه: ${phone}
${transferNumber ? `رقم الإشعار/الحوالة: ${transferNumber}` : ''}
${managementCode ? `رمز الإدارة: ${managementCode}` : ''}
${defaultTitle ? `الإعلان المرتبط: ${defaultTitle}` : ''}
أرفق لكم صورة وصل التحويل للاعتماد والتفعيل السريع في محفظتي.`;

  const whatsappUrl = buildWhatsAppLink(settings.adminWhatsapp, whatsappMessage);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative my-6 max-h-[92vh] overflow-y-auto">
        
        <button
          onClick={onClose}
          className="absolute left-4 top-4 text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer transition-colors"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              {operationType === 'wallet_topup' ? 'تم استلام طلب شحن المحفظة بنجاح!' : 'تم إرسال إشعار التحويل للإدارة!'}
            </h3>
            <p className="text-xs text-slate-600 font-mono font-bold bg-slate-100 py-1.5 px-3 rounded-lg inline-block">
              رقم الطلب: {orderNumber}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
              {operationType === 'wallet_topup'
                ? `طلب الشحن بمبلغ ${amount.toLocaleString('ar-IQ')} د.ع قيد المراجعة الآن، وسيتم إضافة الرصيد إلى محفظتك مباشرة بعد تدقيق الوصل.`
                : 'تم تسجيل وصلك بنجاح وحالته الآن «قيد المراجعة». يُرجى الضغط أدناه لتأكيد العملية فوراً عبر واتساب الإدارة.'}
            </p>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-6 py-3 rounded-xl transition-all shadow-xs"
            >
              <MessageCircle className="w-5 h-5" />
              <span>إرسال الوصل الآن عبر واتساب الإدارة</span>
            </a>

            <div className="pt-2">
              <button
                onClick={onClose}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center gap-2.5 text-emerald-700 border-b border-slate-100 pb-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                {operationType === 'wallet_topup' ? (
                  <Wallet className="w-5 h-5 text-emerald-700" />
                ) : (
                  <CreditCard className="w-5 h-5 text-emerald-700" />
                )}
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900">{title}</h3>
                <p className="text-xs text-slate-500 font-medium">خطوات التحويل اليدوي العراقي البسيط والآمن</p>
              </div>
            </div>

            {/* Wallet top-up amount presets */}
            {operationType === 'wallet_topup' && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <label className="block text-xs font-bold text-slate-800">
                  اختر مبلغ الشحن (دينار عراقي):
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[5000, 10000, 25000, 50000].map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => handleAmountPresetClick(preset)}
                      className={`py-2 px-1 text-center rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                        topupAmount === preset
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {preset.toLocaleString('ar-IQ')}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">أو أدخل مبلغاً مخصصاً (د.ع):</label>
                  <input
                    type="number"
                    min="1000"
                    step="500"
                    value={customAmountInput}
                    onChange={(e) => handleCustomAmountChange(e.target.value)}
                    placeholder="مثال: 15000"
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold focus:outline-hidden focus:border-emerald-600 text-slate-800"
                  />
                </div>
              </div>
            )}

            {/* Clear Pricing Summary */}
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 space-y-1">
              <div className="flex items-center justify-between font-black text-sm">
                <span>المبلغ المطلوب تحويله:</span>
                <span className="text-emerald-700 text-base">{amount.toLocaleString('ar-IQ')} د.ع</span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">{desc}</p>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                طريقة التحويل المفضلة:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {[
                  { id: 'qi_card' as const, label: 'كي كارد / ماستر', sub: 'Mastercard' },
                  { id: 'zain_cash' as const, label: 'زين كاش', sub: 'ZainCash' },
                  { id: 'supercell' as const, label: 'سوبر سيل', sub: 'SuperCell' },
                  { id: 'fastpay' as const, label: 'فاست باي', sub: 'FastPay' },
                  { id: 'asiacell' as const, label: 'آسيا حوالة', sub: 'Asiacell' },
                  { id: 'cash_transfer' as const, label: 'مكتب صرافة', sub: 'حوالة كاش' }
                ].map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => setSelectedMethod(m.id)}
                    className={`p-2 rounded-xl border text-right transition-all cursor-pointer ${
                      selectedMethod === m.id
                        ? 'border-emerald-600 bg-emerald-50/50 text-emerald-950 font-bold shadow-2xs'
                        : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="text-xs leading-tight">{m.label}</div>
                    <div className="text-[10px] text-slate-400 font-normal">{m.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Account Details Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>حساب التحويل المعتمد:</span>
                <span className="text-[11px] text-emerald-700">{getMethodName(selectedMethod)}</span>
              </div>

              <div className="flex items-center justify-between bg-white border border-slate-300 rounded-lg p-2.5">
                <div>
                  <div className="text-[10px] text-slate-500 font-medium">رقم الحساب / البطاقة / المحفظة:</div>
                  <div className="font-mono font-bold text-base text-slate-900 dir-ltr tracking-wider">
                    {currentAccountNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyAccount(currentAccountNumber)}
                  className="flex items-center gap-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>

              {/* Step by step */}
              <div className="space-y-1 text-slate-700 text-[11px] bg-slate-100/80 p-2.5 rounded-lg leading-relaxed border border-slate-200">
                <div>1. حوّل المبلغ ({amount.toLocaleString('ar-IQ')} د.ع) إلى الرقم أعلاه.</div>
                <div>2. احتفظ بلقطة شاشة لوصل التحويل أو الإشعار البنكي.</div>
                <div>3. ارفع الصورة هنا لتأكيد شحن حسابك من قِبل الإدارة.</div>
              </div>
            </div>

            {/* Notification Form */}
            <form onSubmit={handleSubmitNotice} className="space-y-3 pt-1">
              {error && (
                <div className="flex items-center gap-1.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">اسمك الكامل: *</label>
                  <input
                    type="text"
                    required
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="مثال: حسام أحمد"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">رقم الهاتف المحول منه: *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="07XXXXXXXXX"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-mono text-left focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  رقم الحوالة أو الإشعار البنكي (اختياري لتسريع التدقيق):
                </label>
                <input
                  type="text"
                  value={transferNumber}
                  onChange={(e) => setTransferNumber(e.target.value)}
                  placeholder="مثال: 9482019"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs font-mono text-left focus:outline-hidden focus:border-emerald-600"
                />
              </div>

              {/* Receipt Screenshot Upload */}
              <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  صورة وصل التحويل (Screenshot): *
                </label>
                <div className="flex items-center gap-2">
                  <label className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-xs px-3 py-1.5 rounded-lg cursor-pointer flex items-center gap-1 transition-colors">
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
                      <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{receiptFile.name}</span>
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">صورة JPG أو PNG أو PDF</span>
                  )}
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
                >
                  {submitting ? 'جارٍ إرسال الطلب...' : 'تأكيد وإرسال طلب الشحن'}
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs py-2.5 px-4 rounded-xl border border-emerald-300 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  <span>تأكيد عبر واتساب الإدارة</span>
                </a>
              </div>
            </form>
          </div>
        )}

      </div>
    </div>
  );
};
