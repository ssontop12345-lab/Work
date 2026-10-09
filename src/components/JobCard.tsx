import React from 'react';
import { Ad } from '../types';
import { MapPin, Building2, Tag, Clock, ArrowLeft, AlertCircle } from 'lucide-react';

interface JobCardProps {
  ad: Ad;
  onSelect: (ad: Ad) => void;
  onReport: (ad: Ad) => void;
}

export const JobCard: React.FC<JobCardProps> = ({ ad, onSelect, onReport }) => {
  // Format date and days remaining
  const publishedDate = ad.publishedAt ? new Date(ad.publishedAt).toLocaleDateString('ar-IQ') : 'حديثاً';
  const remainingDays = ad.expiresAt 
    ? Math.max(0, Math.ceil((ad.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)))
    : 14;

  return (
    <div className="bg-white rounded-[18px] sm:rounded-xl border border-slate-200/90 hover:border-emerald-300 p-4 sm:p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between relative group">
      
      {/* Top Header & Badge */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
            فرصة عمل
          </span>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="w-3.5 h-3.5" />
            <span>متبقي {remainingDays} يوم</span>
          </div>
        </div>

        {/* Job Title */}
        <h3 
          onClick={() => onSelect(ad)}
          className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 cursor-pointer line-clamp-1 mb-1.5 transition-colors"
        >
          {ad.title}
        </h3>

        {/* Organization Name */}
        {ad.organizationName && (
          <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium mb-3">
            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{ad.organizationName}</span>
          </div>
        )}

        {/* Location & Category Badges */}
        <div className="flex flex-wrap items-center gap-2 mb-3 text-xs text-slate-600">
          <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded text-slate-700">
            <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
            <span>{ad.province} · {ad.district}</span>
          </div>
          <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded text-slate-700">
            <Tag className="w-3 h-3 text-emerald-600 shrink-0" />
            <span>{ad.jobType}</span>
          </div>
        </div>

        {/* Description snippet */}
        <p className="text-slate-600 text-xs sm:text-sm line-clamp-2 leading-relaxed mb-4">
          {ad.description}
        </p>
      </div>

      {/* Card Footer: View Job button & Report */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400">نُشرت: {publishedDate}</span>
          <button
            onClick={() => onReport(ad)}
            className="text-[11px] text-slate-400 hover:text-rose-600 p-1 rounded transition-colors flex items-center gap-1"
            title="إبلاغ عن الإعلان"
          >
            <AlertCircle className="w-3 h-3" />
            <span className="hidden sm:inline">إبلاغ عن الإعلان</span>
          </button>
        </div>

        <button
          onClick={() => onSelect(ad)}
          className="flex items-center gap-1.5 bg-emerald-50 hover:bg-[#137A50] text-[#137A50] hover:text-white font-bold text-xs sm:text-sm px-3.5 py-2 rounded-xl transition-all cursor-pointer"
        >
          <span>قدّم على الوظيفة</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

    </div>
  );
};
