import React, { useState, useEffect, useCallback } from 'react';
import { Ad, Application, BalanceRecord } from '../types';
import { 
  fetchAdByManagementCode, 
  updateAdContent, 
  getBalance, 
  fetchApplicationsForAd 
} from '../services/storageService';
import { IRAQ_GOVERNORATES, JOB_CATEGORIES } from '../data/iraqLocations';
import { buildWhatsAppLink } from '../utils/phoneUtils';
import { 
  Key, 
  X, 
  Search, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  AlertCircle, 
  Edit3, 
  Users, 
  MessageCircle, 
  Copy, 
  Check, 
  FileText, 
  CreditCard 
} from 'lucide-react';

interface ManageAdModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCode?: string;
  onOpenPaymentModal: (type: 'contact_credit' | 'apply_credit', code: string) => void;
}

export const ManageAdModal: React.FC<ManageAdModalProps> = ({
  isOpen,
  onClose,
  initialCode = '',
  onOpenPaymentModal
}) => {
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [ad, setAd] = useState<Ad | null>(null);
  const [balance, setBalance] = useState<BalanceRecord | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Edit mode
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editRequirements, setEditRequirements] = useState('');
  const [editProvince, setEditProvince] = useState('');
  const [editDistrict, setEditDistrict] = useState('');
  const [editJobType, setEditJobType] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editSuccessMsg, setEditSuccessMsg] = useState('');

  const handleSearchCode = useCallback(async (targetCode?: string) => {
    const searchTarget = (targetCode !== undefined ? targetCode : code).trim();
    if (!searchTarget) {
      setError('يرجى كتابة رمز الإدارة الخاص بإعلانك');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const foundAd = await fetchAdByManagementCode(searchTarget);
      if (!foundAd) {
        setError('لم نجد إعلاناً مرتبطاً بهذا الرمز. يرجى التأكد من كتابة الرمز بشكل صحيح.');
        setAd(null);
      } else {
        setAd(foundAd);
        // Load balance
        const bal = await getBalance(foundAd.managementCode);
        setBalance(bal);

        // Load applications if employer
        if (foundAd.type === 'job') {
          const apps = await fetchApplicationsForAd(foundAd.id, foundAd.managementCode);
          setApplications(apps);
        }

        // Initialize edit states
        setEditTitle(foundAd.title);
        setEditDescription(foundAd.description);
        setEditRequirements(foundAd.requirements || '');
        setEditProvince(foundAd.province);
        setEditDistrict(foundAd.district);
        setEditJobType(foundAd.jobType);
      }
    } catch {
      setError('حدث خطأ أثناء جلب بيانات الإعلان');
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    if (isOpen && initialCode) {
      setCode(initialCode);
      handleSearchCode(initialCode);
    }
  }, [initialCode, isOpen, handleSearchCode]);

  const handleCopyCode = () => {
    if (!ad) return;
    navigator.clipboard.writeText(ad.managementCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ad) return;
    setSavingEdit(true);
    setEditSuccessMsg('');

    try {
      const res = await updateAdContent(ad.id, ad.managementCode, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        requirements: editRequirements.trim(),
        province: editProvince,
        district: editDistrict,
        jobType: editJobType
      });

      if (res.success) {
        setEditSuccessMsg('تم تحديث بيانات الإعلان بنجاح!');
        setIsEditing(false);
        // Refresh ad
        const refreshed = await fetchAdByManagementCode(ad.managementCode);
        if (refreshed) setAd(refreshed);
      } else {
        setError(res.error || 'فشل التحديث');
      }
    } catch {
      setError('حدث خطأ أثناء حفظ التعديلات');
    } finally {
      setSavingEdit(false);
    }
  };

  const availableDistricts = editProvince
    ? IRAQ_GOVERNORATES.find(g => g.name === editProvince)?.districts || []
    : [];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 relative my-6 max-h-[90vh] overflow-y-auto">
        
        <button
          onClick={onClose}
          className="absolute left-4 top-4 text-slate-400 hover:text-slate-700 p-1 rounded-lg"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-2.5 text-amber-700 border-b border-slate-100 pb-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
            <Key className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              إدارة الإعلان ومتابعة الرصيد
            </h3>
            <p className="text-xs text-slate-500">
              بدون تسجيل دخول أو كلمة مرور — فقط باستخدام رمزك الخاص
            </p>
          </div>
        </div>

        {/* Code Input Search Bar */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 mb-5">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            أدخل رمز إدارة الإعلان (الرمز السري الخاص بك):
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="مثال: SQ-8A2F9C41"
              className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono tracking-wider focus:outline-hidden focus:border-amber-600 uppercase"
            />
            <button
              onClick={() => handleSearchCode()}
              disabled={loading}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <Search className="w-4 h-4" />
              <span>{loading ? 'جارٍ البحث...' : 'فتح الإعلان'}</span>
            </button>
          </div>
          {error && (
            <p className="text-xs text-rose-600 mt-2 font-medium flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </p>
          )}
        </div>

        {/* Success message on edit */}
        {editSuccessMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3 rounded-lg mb-4 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{editSuccessMsg}</span>
          </div>
        )}

        {/* Ad Details Display */}
        {ad && (
          <div className="space-y-6">
            
            {/* Status & Management Code Banner */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-medium">حالة الإعلان:</span>
                  {ad.status === 'approved' && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      منشور ونشط
                    </span>
                  )}
                  {ad.status === 'pending' && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      قيد مراجعة الإدارة
                    </span>
                  )}
                  {ad.status === 'rejected' && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-800 bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200">
                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                      مرفوض
                    </span>
                  )}
                  {ad.status === 'expired' && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
                      منتهي الصلاحية
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-medium">رمزك:</span>
                  <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-300">
                    {ad.managementCode}
                  </span>
                  <button
                    onClick={handleCopyCode}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
                    title="نسخ الرمز"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Rejection Reason Notice */}
              {ad.status === 'rejected' && ad.rejectReason && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs text-rose-900 space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    سبب الرفض من الإدارة:
                  </div>
                  <p>{ad.rejectReason}</p>
                </div>
              )}

              {/* Pending Notice */}
              {ad.status === 'pending' && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-900">
                  إعلانك قيد المراجعة اليدوية من قبل إدارة المنصة وسيتم نشره تلقائياً فور التأكد من صحته.
                </div>
              )}

              {/* Duration info */}
              {ad.status === 'approved' && ad.expiresAt && (
                <div className="text-xs text-slate-600 flex items-center justify-between">
                  <span>صلاحية الإعلان: 14 يوماً من النشر</span>
                  <span className="font-bold text-emerald-700">
                    متبقي {Math.max(0, Math.ceil((ad.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)))} يوم
                  </span>
                </div>
              )}
            </div>

            {/* Balances Section */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  رصيد الحساب المرتبط بهذا الرمز:
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                {ad.type === 'job' ? (
                  <div className="bg-white border border-slate-200 p-3 rounded-xl col-span-2 sm:col-span-1">
                    <div className="text-[11px] text-slate-500 mb-1">رصيد التواصل المتاح:</div>
                    <div className="text-2xl font-black text-emerald-700">
                      {balance?.contactCredits || 0}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">تواصل عبر واتساب مع باحثين جدد</p>
                    <button
                      onClick={() => onOpenPaymentModal('contact_credit', ad.managementCode)}
                      className="mt-2 text-xs text-emerald-700 font-bold hover:underline"
                    >
                      + شحن رصيد (3,000 د.ع = 2 تواصل)
                    </button>
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 p-3 rounded-xl col-span-2 sm:col-span-1">
                    <div className="text-[11px] text-slate-500 mb-1">رصيد التقديم المتاح:</div>
                    <div className="text-2xl font-black text-emerald-700">
                      {balance?.applyCredits || 0}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">تقديمات للوظائف الشاغرة</p>
                    <button
                      onClick={() => onOpenPaymentModal('apply_credit', ad.managementCode)}
                      className="mt-2 text-xs text-emerald-700 font-bold hover:underline"
                    >
                      + شحن رصيد (1,500 د.ع = 1 تقديم)
                    </button>
                  </div>
                )}

                <div className="bg-white border border-slate-200 p-3 rounded-xl col-span-2 sm:col-span-1 flex flex-col justify-center">
                  <div className="text-[11px] text-slate-500 mb-1">إحصائيات إعلانك:</div>
                  <div className="text-xs text-slate-700 space-y-1">
                    <div>المشاهدات: <span className="font-bold">{ad.viewsCount || 0}</span></div>
                    {ad.type === 'job' && (
                      <div>المتقدمون: <span className="font-bold">{applications.length}</span></div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* For Employers: Received Applications list */}
            {ad.type === 'job' && (
              <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-600" />
                    المتقدمون على وظيفتك ({applications.length})
                  </h4>
                  <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-medium">
                    التواصل مع المتقدمين مجاني ولا يخصم رصيداً
                  </span>
                </div>

                {applications.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">
                    لم يتقدم أحد على هذه الوظيفة بعد. ستظهر بيانات المتقدمين وسيرهم الذاتية هنا فور تقديمهم.
                  </p>
                ) : (
                  <div className="space-y-3 pt-1">
                    {applications.map((app) => (
                      <div key={app.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 text-sm">{app.applicantName}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(app.createdAt).toLocaleDateString('ar-IQ')}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                          <div><span className="text-slate-500">المؤهل:</span> {app.qualification}</div>
                          <div><span className="text-slate-500">الخبرة:</span> {app.experience}</div>
                          <div className="sm:col-span-2"><span className="text-slate-500">المهارات:</span> {app.skills}</div>
                          {app.notes && (
                            <div className="sm:col-span-2 text-slate-600 italic">«{app.notes}»</div>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          {app.cvUrl ? (
                            <a
                              href={app.cvUrl}
                              download={app.cvFileName || 'Applicant_CV.pdf'}
                              className="text-xs text-emerald-700 hover:underline flex items-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              تحميل سيرة المتقدم الذاتية
                            </a>
                          ) : (
                            <span className="text-[11px] text-slate-400">لم يرفق ملف PDF</span>
                          )}

                          <a
                            href={buildWhatsAppLink(app.applicantPhone, `مرحباً ${app.applicantName}، بخصوص تقديمك على وظيفة (${ad.title}) المنشورة في منصة سوق الشغل...`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            تواصل معه مجاناً عبر واتساب
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Edit Content Toggle & Form */}
            <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Edit3 className="w-4 h-4 text-slate-600" />
                  محتوى الإعلان وتعديله
                </h4>
                <button
                  type="button"
                  onClick={() => setIsEditing(!isEditing)}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800"
                >
                  {isEditing ? 'إلغاء التعديل' : 'تعديل المحتوى'}
                </button>
              </div>

              {isEditing ? (
                <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      عنوان الإعلان:
                    </label>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-emerald-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">المحافظة:</label>
                      <select
                        value={editProvince}
                        onChange={(e) => {
                          setEditProvince(e.target.value);
                          setEditDistrict('الكل');
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs"
                      >
                        {IRAQ_GOVERNORATES.map(g => (
                          <option key={g.name} value={g.name}>{g.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">القضاء:</label>
                      <select
                        value={editDistrict}
                        onChange={(e) => setEditDistrict(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs"
                      >
                        {availableDistricts.map(d => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">نوع العمل:</label>
                    <select
                      value={editJobType}
                      onChange={(e) => setEditJobType(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs"
                    >
                      {JOB_CATEGORIES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">الوصف:</label>
                    <textarea
                      required
                      rows={3}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-emerald-600"
                    />
                  </div>

                  {ad.type === 'job' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">المتطلبات:</label>
                      <textarea
                        rows={2}
                        value={editRequirements}
                        onChange={(e) => setEditRequirements(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-hidden focus:border-emerald-600"
                      />
                    </div>
                  )}

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-1.5 rounded-lg transition-colors"
                    >
                      {savingEdit ? 'جارٍ الحفظ...' : 'حفظ التعديل'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="text-xs text-slate-700 space-y-1.5">
                  <div><span className="font-semibold text-slate-500">العنوان: </span>{ad.title}</div>
                  <div><span className="font-semibold text-slate-500">الموقع: </span>{ad.province} · {ad.district}</div>
                  <div><span className="font-semibold text-slate-500">المجال: </span>{ad.jobType}</div>
                  <div className="pt-1 text-slate-600 leading-relaxed">{ad.description}</div>
                </div>
              )}
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
