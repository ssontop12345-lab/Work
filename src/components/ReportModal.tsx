import React, { useState } from 'react';
import { Ad } from '../types';
import { submitReport } from '../services/storageService';
import { AlertTriangle, X, CheckCircle } from 'lucide-react';

interface ReportModalProps {
  ad: Ad | null;
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ ad, onClose }) => {
  const [reason, setReason] = useState<'fake' | 'misleading' | 'inappropriate' | 'unreal_job' | 'duplicate' | 'other'>('fake');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ad) return;
    setSubmitting(true);
    try {
      await submitReport({
        adId: ad.id,
        adTitle: ad.title,
        reason,
        details: details.trim()
      });
      setSubmitted(true);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (!ad) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 relative">
        
        <button
          onClick={onClose}
          className="absolute left-4 top-4 text-slate-400 hover:text-slate-700 p-1 rounded-lg"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="text-center py-6 space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">تم استلام البلاغ بنجاح</h3>
            <p className="text-sm text-slate-600">
              شكراً لحرصك على أمان وموثوقية المنصة. ستقوم الإدارة بمراجعة الإعلان واتخاذ الإجراء المناسب.
            </p>
            <button
              onClick={onClose}
              className="mt-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-6 py-2.5 rounded-xl transition-colors"
            >
              حسناً
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-rose-600 mb-1">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-lg font-bold text-slate-900">إبلاغ عن إعلان</h3>
            </div>
            <p className="text-xs text-slate-500">
              الإعلان: <span className="font-semibold text-slate-800">{ad.title}</span>
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                سبب البلاغ:
              </label>
              <div className="space-y-2">
                {[
                  { id: 'fake', label: 'إعلان وهمي أو غير حقيقي' },
                  { id: 'misleading', label: 'معلومات مضللة أو احتيال' },
                  { id: 'inappropriate', label: 'محتوى غير لائق أو مخالف' },
                  { id: 'unreal_job', label: 'وظيفة غير حقيقية أو استغلالية' },
                  { id: 'duplicate', label: 'إعلان مكرر بشكل مزعج' },
                  { id: 'other', label: 'سبب آخر' }
                ].map((item) => (
                  <label
                    key={item.id}
                    className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                      reason === item.id 
                        ? 'border-emerald-600 bg-emerald-50/50 text-slate-900 font-bold' 
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={item.id}
                      checked={reason === item.id}
                      onChange={() => setReason(item.id as any)}
                      className="accent-emerald-600"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                تفاصيل إضافية (اختياري):
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="أخبرنا بالمزيد لمساعدتنا في التحقق السريع..."
                rows={3}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-hidden focus:border-emerald-600"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-lg transition-colors"
              >
                {submitting ? 'جارٍ الإرسال...' : 'إرسال البلاغ'}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
