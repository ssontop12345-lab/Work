import React, { useMemo } from 'react';
import { IRAQ_GOVERNORATES, JOB_CATEGORIES, EDUCATION_QUALIFICATIONS, EXPERIENCE_LEVELS } from '../data/iraqLocations';
import { Search, MapPin, Tag, GraduationCap, Briefcase, RotateCcw } from 'lucide-react';

interface FilterBarProps {
  type: 'job' | 'seeker';
  searchQuery: string;
  province: string;
  district: string;
  jobType: string;
  qualification?: string;
  experience?: string;
  onSearchChange: (val: string) => void;
  onProvinceChange: (val: string) => void;
  onDistrictChange: (val: string) => void;
  onJobTypeChange: (val: string) => void;
  onQualificationChange?: (val: string) => void;
  onExperienceChange?: (val: string) => void;
  onReset: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  type,
  searchQuery,
  province,
  district,
  jobType,
  qualification = 'الكل',
  experience = 'الكل',
  onSearchChange,
  onProvinceChange,
  onDistrictChange,
  onJobTypeChange,
  onQualificationChange,
  onExperienceChange,
  onReset
}) => {
  // Dynamically calculate available districts based on selected province
  const availableDistricts = useMemo(() => {
    if (!province || province === 'الكل') return [];
    const found = IRAQ_GOVERNORATES.find(g => g.name === province);
    return found ? found.districts : [];
  }, [province]);

  const hasActiveFilters = 
    searchQuery.trim() !== '' || 
    province !== 'الكل' || 
    district !== 'الكل' || 
    jobType !== 'الكل' ||
    (type === 'seeker' && (qualification !== 'الكل' || experience !== 'الكل'));

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs mb-6 space-y-4">
      
      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={type === 'job' ? 'ابحث عن وظيفة أو مهنة (مثال: مصلح سيارات، سائق، كاشير، مهندس، عامل مطعم)...' : 'ابحث عن كفاءة أو مهنة (مثال: مصلح سيارات، سائق، كاشير، مهندس، مندوب)...'}
          className="w-full bg-slate-50 border border-slate-200 focus:border-emerald-600 focus:bg-white focus:outline-hidden rounded-xl pr-10 pl-4 py-3 text-sm text-slate-900 transition-colors"
        />
        <Search className="w-5 h-5 text-slate-400 absolute right-3 top-3.5" />
      </div>

      {/* Select Filters Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* Governorate / Province Filter */}
        <div className="relative">
          <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
            <MapPin className="w-3 h-3 text-emerald-600" />
            المحافظة
          </label>
          <select
            value={province}
            onChange={(e) => {
              onProvinceChange(e.target.value);
              onDistrictChange('الكل'); // Reset district when province changes
            }}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg py-2.5 px-3 text-xs sm:text-sm text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-hidden"
          >
            <option value="الكل">جميع المحافظات العراقية</option>
            {IRAQ_GOVERNORATES.map((gov) => (
              <option key={gov.name} value={gov.name}>
                {gov.name}
              </option>
            ))}
          </select>
        </div>

        {/* District Filter (Dynamic based on selected province) */}
        <div className="relative">
          <label className="block text-[11px] font-bold text-slate-500 mb-1">
            القضاء / المنطقة
          </label>
          <select
            value={district}
            onChange={(e) => onDistrictChange(e.target.value)}
            disabled={!province || province === 'الكل'}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg py-2.5 px-3 text-xs sm:text-sm text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-hidden disabled:opacity-50 disabled:bg-slate-100"
          >
            <option value="الكل">
              {province === 'الكل' ? 'اختر المحافظة أولاً' : 'جميع الأقضية والمناطق'}
            </option>
            {availableDistricts.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
        </div>

        {/* Job Category */}
        <div className="relative">
          <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
            <Tag className="w-3 h-3 text-emerald-600" />
            نوع العمل / المجال
          </label>
          <select
            value={jobType}
            onChange={(e) => onJobTypeChange(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg py-2.5 px-3 text-xs sm:text-sm text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-hidden"
          >
            <option value="الكل">كافة المجالات والمهن</option>
            {JOB_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Qualification or Reset column */}
        {type === 'seeker' ? (
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
              <GraduationCap className="w-3 h-3 text-emerald-600" />
              المؤهل الدراسي
            </label>
            <select
              value={qualification}
              onChange={(e) => onQualificationChange && onQualificationChange(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg py-2.5 px-3 text-xs sm:text-sm text-slate-800 focus:border-emerald-600 focus:bg-white focus:outline-hidden"
            >
              <option value="الكل">كافة المؤهلات</option>
              {EDUCATION_QUALIFICATIONS.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex items-end">
            {hasActiveFilters && (
              <button
                onClick={onReset}
                className="w-full h-[42px] flex items-center justify-center gap-1.5 text-xs font-bold text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                إعادة ضبط الفلاتر
              </button>
            )}
          </div>
        )}

      </div>

      {/* Additional Seeker Filters Row */}
      {type === 'seeker' && (
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
              الخبرة:
            </span>
            <select
              value={experience}
              onChange={(e) => onExperienceChange && onExperienceChange(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-2.5 text-xs text-slate-800"
            >
              <option value="الكل">أي مستوى خبرة</option>
              {EXPERIENCE_LEVELS.map((exp) => (
                <option key={exp} value={exp}>
                  {exp}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              onClick={onReset}
              className="flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 py-1 px-2 rounded transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              إلغاء التصفية
            </button>
          )}
        </div>
      )}

    </div>
  );
};
