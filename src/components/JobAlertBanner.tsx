import React from 'react';
import { Bell, Sparkles, Mail, ArrowLeft } from 'lucide-react';

interface JobAlertBannerProps {
  onOpenAlertModal: () => void;
  currentKeyword?: string;
  currentProvince?: string;
}

export const JobAlertBanner: React.FC<JobAlertBannerProps> = ({
  onOpenAlertModal,
  currentKeyword,
  currentProvince
}) => {
  const hasFilter = (currentKeyword && currentKeyword.trim()) || (currentProvince && currentProvince !== 'الكل');

  return (
    <div className="bg-linear-to-r from-emerald-900 via-[#137A50] to-emerald-800 rounded-2xl p-4 sm:p-5 text-white shadow-md relative overflow-hidden my-6">
      {/* Subtle decorative circles */}
      <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-white/5 rounded-full pointer-events-none blur-xl"></div>
      <div className="absolute right-10 -top-10 w-32 h-32 bg-emerald-400/10 rounded-full pointer-events-none blur-lg"></div>

      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        
        {/* Text Content */}
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/10 backdrop-blur-xs flex items-center justify-center shrink-0 border border-white/20 text-emerald-200">
            <Bell className="w-5 h-5 animate-pulse" />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-white/20 px-2 py-0.5 rounded-full text-emerald-100">
                <Sparkles className="w-3 h-3 text-amber-300" />
                تنبيهات فورية بالبريد
              </span>
              {hasFilter && (
                <span className="text-[11px] text-emerald-200 font-medium">
                  {currentProvince && currentProvince !== 'الكل' ? `في ${currentProvince}` : ''}
                  {currentKeyword ? ` · ${currentKeyword}` : ''}
                </span>
              )}
            </div>
            <h3 className="font-black text-sm sm:text-base text-white">
              لا تفوّت فرصة العمل المناسبة لك في العراق!
            </h3>
            <p className="text-xs text-emerald-100/90 leading-relaxed max-w-xl">
              فعّل تنبيهات البريد الإلكتروني لتصلك الوظائف الجديدة المطابقة لمجالك ومحافظتك فور نشرها واعتمادها مباشرة.
            </p>
          </div>
        </div>

        {/* Action Button */}
        <button
          type="button"
          onClick={onOpenAlertModal}
          className="shrink-0 bg-white hover:bg-emerald-50 text-[#137A50] font-black text-xs sm:text-sm py-2.5 px-5 rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
        >
          <Mail className="w-4 h-4 text-[#137A50]" />
          <span>تفعيل تنبيه بريدي</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>

      </div>
    </div>
  );
};
