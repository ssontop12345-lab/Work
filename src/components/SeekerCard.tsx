import React from 'react';
import { Ad } from '../types';
import { MapPin, GraduationCap, Briefcase, Tag, ArrowLeft, AlertCircle, FileText } from 'lucide-react';

interface SeekerCardProps {
  ad: Ad;
  onSelect: (ad: Ad) => void;
  onReport: (ad: Ad) => void;
}

export const SeekerCard: React.FC<SeekerCardProps> = ({ ad, onSelect, onReport }) => {
  return (
    <div className="bg-white rounded-[18px] sm:rounded-xl border border-slate-200/90 hover:border-emerald-300 p-4 sm:p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between relative group">
      
      <div>
        {/* Top Header: Badge & CV indicator */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center text-xs font-bold text-sky-800 bg-sky-50 px-2.5 py-1 rounded-md border border-sky-200">
            باحث عن عمل
          </span>
          {ad.cvUrl && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
              <FileText className="w-3 h-3" />
              <span>مرفق CV</span>
            </span>
          )}
        </div>

        {/* Seeker Name & Profession */}
        <h3 
          onClick={() => onSelect(ad)}
          className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 cursor-pointer line-clamp-1 mb-1 transition-colors"
        >
          {ad.seekerName || 'باحث عن عمل'}
        </h3>
        
        <p className="text-xs font-semibold text-emerald-800 mb-3">
          {ad.title}
        </p>

        {/* Key details: Location, Education, Experience */}
        <div className="space-y-1.5 mb-3 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{ad.province} · {ad.district}</span>
          </div>
          
          <div className="flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>المجال: {ad.jobType}</span>
          </div>

          {ad.qualification && (
            <div className="flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{ad.qualification} {ad.graduationYear ? `(دفعة ${ad.graduationYear})` : ''}</span>
            </div>
          )}

          {ad.experienceYears && (
            <div className="flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>الخبرة: {ad.experienceYears}</span>
            </div>
          )}
        </div>

        {/* Skills list preview */}
        {ad.skills && ad.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {ad.skills.slice(0, 3).map((skill, idx) => (
              <span key={idx} className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                {skill}
              </span>
            ))}
            {ad.skills.length > 3 && (
              <span className="text-[11px] text-slate-400 px-1 py-0.5">
                +{ad.skills.length - 3} أخرى
              </span>
            )}
          </div>
        )}

        {/* Description snippet */}
        <p className="text-slate-600 text-xs sm:text-sm line-clamp-2 leading-relaxed mb-4">
          {ad.description}
        </p>
      </div>

      {/* Card Footer: View Profile button & Report */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <button
          onClick={() => onReport(ad)}
          className="text-[11px] text-slate-400 hover:text-rose-600 p-1 rounded transition-colors flex items-center gap-1"
          title="إبلاغ عن الإعلان"
        >
          <AlertCircle className="w-3 h-3" />
          <span className="hidden sm:inline">إبلاغ عن الإعلان</span>
        </button>

        <button
          onClick={() => onSelect(ad)}
          className="flex items-center gap-1.5 bg-emerald-50 hover:bg-[#137A50] text-[#137A50] hover:text-white font-bold text-xs sm:text-sm px-3.5 py-2 rounded-xl transition-all cursor-pointer"
        >
          <span>عرض السيرة الذاتية</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>

    </div>
  );
};
