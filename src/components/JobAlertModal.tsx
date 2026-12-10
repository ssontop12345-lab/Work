import React, { useState, useEffect } from 'react';
import { JobAlert, JobAlertFrequency, AppUser, Ad } from '../types';
import { 
  saveJobAlert, 
  fetchJobAlerts, 
  toggleJobAlertActive, 
  deleteJobAlert, 
  findMatchingJobsForAlert,
  testTriggerJobAlert 
} from '../services/storageService';
import { IRAQ_GOVERNORATES, JOB_CATEGORIES } from '../data/iraqLocations';
import { 
  Bell, 
  X, 
  Mail, 
  Check, 
  AlertCircle, 
  MapPin, 
  Briefcase, 
  Clock, 
  Trash2, 
  Power, 
  Send, 
  Sparkles, 
  ExternalLink,
  ChevronRight,
  Eye,
  CheckCircle2
} from 'lucide-react';

interface JobAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: AppUser | null;
  initialKeyword?: string;
  initialProvince?: string;
  initialJobType?: string;
  onSelectJob?: (job: Ad) => void;
}

export const JobAlertModal: React.FC<JobAlertModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  initialKeyword = '',
  initialProvince = 'الكل',
  initialJobType = 'الكل',
  onSelectJob
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'list'>('create');
  
  // Form fields
  const [email, setEmail] = useState('');
  const [keyword, setKeyword] = useState(initialKeyword);
  const [jobType, setJobType] = useState(initialJobType);
  const [province, setProvince] = useState(initialProvince);
  const [district, setDistrict] = useState('الكل');
  const [frequency, setFrequency] = useState<JobAlertFrequency>('instant');
  
  // Status states
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [matchingCount, setMatchingCount] = useState<number | null>(null);
  
  // User alerts list
  const [alertsList, setAlertsList] = useState<JobAlert[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  
  // Simulated email preview modal
  const [previewEmailModalOpen, setPreviewEmailModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState<{
    subject: string;
    recipient: string;
    jobs: Ad[];
    frequencyText: string;
    criteriaSummary: string;
  } | null>(null);

  // Sync initial user email
  useEffect(() => {
    if (currentUser?.email) {
      setEmail(currentUser.email);
    }
  }, [currentUser]);

  // Sync initial props if updated
  useEffect(() => {
    if (initialKeyword) setKeyword(initialKeyword);
    if (initialProvince) setProvince(initialProvince);
    if (initialJobType) setJobType(initialJobType);
  }, [initialKeyword, initialProvince, initialJobType]);

  // Load existing alerts
  const loadAlerts = async () => {
    setLoadingAlerts(true);
    try {
      const userEmail = email.trim() || currentUser?.email || '';
      const list = await fetchJobAlerts(userEmail, currentUser?.uid);
      setAlertsList(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAlerts(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadAlerts();
    }
  }, [isOpen, currentUser]);

  // Calculate live matching count when form fields change
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const matches = await findMatchingJobsForAlert({
          keyword,
          jobType,
          province,
          district
        });
        if (active) {
          setMatchingCount(matches.length);
        }
      } catch {
        if (active) setMatchingCount(null);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [keyword, jobType, province, district]);

  if (!isOpen) return null;

  // Selected province districts
  const currentGovernorate = IRAQ_GOVERNORATES.find(g => g.name === province);
  const availableDistricts = currentGovernorate ? currentGovernorate.districts : [];

  const handleProvinceChange = (prov: string) => {
    setProvince(prov);
    setDistrict('الكل');
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      setStatusMessage({ type: 'error', text: 'يرجى كتابة بريد إلكتروني صالح لاستلام التنبيهات.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await saveJobAlert({
        email: email.trim(),
        keyword: keyword.trim() || undefined,
        jobType: jobType !== 'الكل' ? jobType : undefined,
        province: province !== 'الكل' ? province : undefined,
        district: district !== 'الكل' ? district : undefined,
        frequency,
        active: true,
        userId: currentUser?.uid,
        userName: currentUser?.displayName
      });

      setStatusMessage({
        type: 'success',
        text: `تم تفعيل التنبيه بنجاح! تم العثور على (${res.matchedJobs.length}) وظيفة تطابق اهتماماتك حالياً.`
      });

      // Reload list and switch tab after short delay
      await loadAlerts();
      setTimeout(() => {
        setActiveTab('list');
      }, 1200);

    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'حدث خطأ أثناء حفظ التنبيه.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAlert = async (alertId: string, currentActive: boolean) => {
    try {
      await toggleJobAlertActive(alertId, !currentActive);
      setAlertsList(prev => prev.map(a => a.id === alertId ? { ...a, active: !currentActive } : a));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    if (!window.confirm('هل أنت متأكد من رغبتك في حذف هذا التنبيه البريدي؟')) return;
    try {
      await deleteJobAlert(alertId);
      setAlertsList(prev => prev.filter(a => a.id !== alertId));
    } catch (err) {
      console.error(err);
    }
  };

  const handlePreviewTestEmail = async (alert: JobAlert) => {
    const result = await testTriggerJobAlert(alert);
    const criteria = [
      alert.keyword ? `الكلمة الدلالية: "${alert.keyword}"` : null,
      alert.jobType && alert.jobType !== 'الكل' ? `التخصص: ${alert.jobType}` : null,
      alert.province && alert.province !== 'الكل' ? `المحافظة: ${alert.province}` : null
    ].filter(Boolean).join(' · ') || 'جميع الوظائف الجديدة';

    const freqText = alert.frequency === 'instant' 
      ? 'فوري (مع كل إعلان جديد)' 
      : alert.frequency === 'daily' 
      ? 'ملخص يومي صباحي' 
      : 'ملخص أسبوعي';

    setPreviewData({
      subject: result.emailSubject,
      recipient: alert.email,
      jobs: result.sampleJobs,
      frequencyText: freqText,
      criteriaSummary: criteria
    });
    setPreviewEmailModalOpen(true);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 relative text-right flex flex-col max-h-[92vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg text-slate-900 leading-tight">
                تنبيهات البريد الإلكتروني للوظائف
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                تصلك الوظائف الجديدة المناسبة لمهاراتك ومحافظتك فور نشرها
              </p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl my-4 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'create'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>تفعيل تنبيه جديد</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('list');
              loadAlerts();
            }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'list'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-sky-600" />
            <span>تنبيهاتي المفعلة ({alertsList.length})</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto flex-1 pr-1 pl-1 space-y-4">
          
          {/* Status Message */}
          {statusMessage && (
            <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in ${
              statusMessage.type === 'success' 
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' 
                : 'bg-rose-50 border border-rose-200 text-rose-800'
            }`}>
              {statusMessage.type === 'success' ? (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {activeTab === 'create' ? (
            <form onSubmit={handleCreateAlert} className="space-y-4">
              
              {/* Email Address */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  عنوان البريد الإلكتروني <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    dir="ltr"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-left focus:outline-hidden focus:border-emerald-600 focus:bg-white text-slate-800 transition-colors"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                </div>
                <p className="text-[11px] text-slate-400">
                  لن نشارك بريدك مع أي طرف، ويستخدم فقط لإرسال التنبيهات المخصصة.
                </p>
              </div>

              {/* Keyword / Job Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  المسمى الوظيفي أو الكلمة المفتاحية (اختياري)
                </label>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="مثال: محاسب، مهندس مدني، كاشير، سائق، مبيعات..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs focus:outline-hidden focus:border-emerald-600 focus:bg-white text-slate-800 transition-colors"
                />
              </div>

              {/* Specialization / Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  مجال وتخصص الوظيفة
                </label>
                <select
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs focus:outline-hidden focus:border-emerald-600 focus:bg-white text-slate-800 transition-colors cursor-pointer"
                >
                  <option value="الكل">كافة المجالات والتخصصات</option>
                  {JOB_CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {/* Province & District Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    المحافظة
                  </label>
                  <select
                    value={province}
                    onChange={(e) => handleProvinceChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:outline-hidden focus:border-emerald-600 focus:bg-white text-slate-800 transition-colors cursor-pointer"
                  >
                    <option value="الكل">كل المحافظات العراقية</option>
                    {IRAQ_GOVERNORATES.map(gov => (
                      <option key={gov.name} value={gov.name}>{gov.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    المنطقة / القضاء
                  </label>
                  <select
                    value={district}
                    disabled={province === 'الكل'}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs focus:outline-hidden focus:border-emerald-600 focus:bg-white text-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <option value="الكل">كافة الأقضية والمناطق</option>
                    {availableDistricts.map(dist => (
                      <option key={dist} value={dist}>{dist}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Frequency Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 block">
                  تكرار إرسال التنبيهات
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFrequency('instant')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      frequency === 'instant'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-800 shadow-2xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    ⚡ فوري
                    <span className="block text-[10px] font-normal text-slate-500 mt-0.5">مع كل إعلان جديد</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFrequency('daily')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      frequency === 'daily'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-800 shadow-2xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    📅 يومي
                    <span className="block text-[10px] font-normal text-slate-500 mt-0.5">ملخص كل صباح</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFrequency('weekly')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      frequency === 'weekly'
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-800 shadow-2xs'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    🗓️ أسبوعي
                    <span className="block text-[10px] font-normal text-slate-500 mt-0.5">ملخص نهاية الأسبوع</span>
                  </button>
                </div>
              </div>

              {/* Live Matching Indicator */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <Briefcase className="w-4 h-4 text-emerald-600" />
                  <span>الوظائف المتوفرة حالياً وتطابق هذا البحث:</span>
                </div>
                <span className="font-black text-emerald-700 text-sm">
                  {matchingCount !== null ? `${matchingCount} وظيفة` : 'جارٍ الحساب...'}
                </span>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#137A50] hover:bg-[#0f6341] disabled:opacity-50 text-white font-bold text-sm py-3 px-6 rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  <span>{submitting ? 'جارٍ تفعيل التنبيه...' : 'تأكيد الاشتراك وتفعيل تنبيهات البريد'}</span>
                </button>
              </div>

            </form>
          ) : (
            /* Alerts List Tab */
            <div className="space-y-3">
              {loadingAlerts ? (
                <div className="py-10 text-center flex flex-col items-center justify-center gap-2">
                  <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-xs text-slate-500">جارٍ تحميل التنبيهات...</span>
                </div>
              ) : alertsList.length === 0 ? (
                <div className="text-center py-10 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Mail className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">لا توجد تنبيهات مفعلة حالياً</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    قم بإنشاء تنبيه وظيفي جديد ليصلك إشعار بالبريد الإلكتروني فور نشر أي وظيفة تناسبك.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('create')}
                    className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-4 py-2 rounded-lg transition-colors cursor-pointer"
                  >
                    + إنشاء أول تنبيه وظيفي
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-500">
                    يمكنك تشغيل أو إيقاف التنبيهات في أي وقت أو معاينة شكل الرسالة البريدية:
                  </p>
                  
                  {alertsList.map((alert) => (
                    <div 
                      key={alert.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        alert.active 
                          ? 'bg-white border-slate-200 shadow-2xs' 
                          : 'bg-slate-50/70 border-slate-200/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full ${alert.active ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
                            <span className="font-bold text-xs text-slate-900">
                              {alert.keyword ? alert.keyword : alert.jobType || 'كافة الوظائف'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium">
                              ({alert.frequency === 'instant' ? 'فوري' : alert.frequency === 'daily' ? 'يومي' : 'أسبوعي'})
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span>📧 {alert.email}</span>
                            <span>·</span>
                            <span>📍 {alert.province || 'جميع المحافظات'}</span>
                            {alert.district && alert.district !== 'الكل' && (
                              <span>({alert.district})</span>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleAlert(alert.id, alert.active)}
                            className={`p-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                              alert.active 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' 
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                            title={alert.active ? 'تعطيل التنبيه مؤقتاً' : 'تفعيل التنبيه'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePreviewTestEmail(alert)}
                            className="p-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 text-xs font-bold transition-colors cursor-pointer"
                            title="معاينة نموذج البريد الإلكتروني"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteAlert(alert.id)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                            title="حذف التنبيه نهائياً"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {alert.lastNotifiedAt && (
                        <div className="mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between">
                          <span>آخر إشعار أُرسل: {new Date(alert.lastNotifiedAt).toLocaleDateString('ar-IQ')}</span>
                          <span className="text-emerald-700 font-bold">✓ قيد المراقبة</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer Note */}
        <div className="pt-3 border-t border-slate-100 mt-2 text-[11px] text-slate-400 text-center shrink-0">
          🔒 نحترم خصوصيتك: يمكنك إلغاء الاشتراك في أي وقت برابط مباشر داخل كل رسالة.
        </div>

      </div>

      {/* Simulated Email Preview Modal */}
      {previewEmailModalOpen && previewData && (
        <div 
          className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in"
          onClick={() => setPreviewEmailModalOpen(false)}
        >
          <div 
            className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-300 relative text-right space-y-4 max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">معاينة الرسالة البريدية</h4>
                  <p className="text-[11px] text-slate-500">هكذا سيظهر الإيميل في صندوق الوارد لديك</p>
                </div>
              </div>
              <button
                onClick={() => setPreviewEmailModalOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Email Shell */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4 font-sans text-xs">
              
              {/* Email Meta */}
              <div className="bg-white border border-slate-200/80 rounded-lg p-2.5 space-y-1 text-slate-600">
                <div className="flex justify-between">
                  <span className="font-bold text-slate-900">من:</span>
                  <span dir="ltr">alerts@souq-alshoghol.iq</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold text-slate-900">إلى:</span>
                  <span dir="ltr">{previewData.recipient}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1">
                  <span className="font-bold text-slate-900">الموضوع:</span>
                  <span className="font-bold text-emerald-800">{previewData.subject}</span>
                </div>
              </div>

              {/* Email Content Body */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xs">
                
                {/* Brand Header */}
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#137A50] text-white flex items-center justify-center font-black text-sm">
                      س
                    </div>
                    <div>
                      <div className="font-black text-sm text-slate-900">منصة سوق الشغل</div>
                      <div className="text-[10px] text-slate-400">فرص العمل والتوظيف في العراق</div>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {new Date().toLocaleDateString('ar-IQ')}
                  </span>
                </div>

                {/* Intro */}
                <div className="space-y-1">
                  <p className="font-bold text-slate-900">
                    مرحباً بك،
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    بناءً على اشتراكك في تنبيهات الوظائف ({previewData.criteriaSummary}) بتكرار {previewData.frequencyText}، تم رصد الوظائف التالية المناسبة لاهتماماتك:
                  </p>
                </div>

                {/* Matching Jobs List */}
                <div className="space-y-2 pt-1">
                  {previewData.jobs.length > 0 ? (
                    previewData.jobs.map(job => (
                      <div 
                        key={job.id} 
                        className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <h5 className="font-bold text-slate-900 text-xs">{job.title}</h5>
                          <div className="text-[11px] text-slate-500">
                            {job.organizationName || 'جهة العمل'} · 📍 {job.province} ({job.district})
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectJob) onSelectJob(job);
                            setPreviewEmailModalOpen(false);
                            onClose();
                          }}
                          className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 transition-colors"
                        >
                          عرض الوظيفة
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 bg-slate-50 rounded-lg text-center text-slate-500 text-xs">
                      لا توجد إعلانات مطابقة منشورة حالياً، وسيصلك إشعار فوري عند نشر أي صاحب عمل لوظيفة تناسب بحثك.
                    </div>
                  )}
                </div>

                {/* Call to action */}
                <div className="pt-2 text-center">
                  <a
                    href="#browse-section"
                    onClick={() => {
                      setPreviewEmailModalOpen(false);
                      onClose();
                    }}
                    className="inline-block bg-[#137A50] text-white font-bold text-xs py-2 px-5 rounded-lg shadow-2xs hover:bg-[#0f6341]"
                  >
                    تصفح كافة الوظائف الشاغرة
                  </a>
                </div>

                {/* Email Footer */}
                <div className="border-t border-slate-100 pt-3 text-[10px] text-slate-400 space-y-1">
                  <p>تلقيت هذا البريد لأنك طلبت تفعيل التنبيهات على منصة سوق الشغل.</p>
                  <p className="text-slate-500">لإيقاف التنبيهات أو تعديلها، اضغط على زر إيقاف التنبيه داخل الموقع في أي وقت.</p>
                </div>

              </div>

            </div>

            <button
              onClick={() => setPreviewEmailModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
            >
              إغلاق المعاينة
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
