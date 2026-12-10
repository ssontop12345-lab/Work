import React, { useState, useEffect } from 'react';
import { Ad, PlatformSettings, AppUser } from '../types';
import { fetchAds } from '../services/storageService';
import { FilterBar } from '../components/FilterBar';
import { JobCard } from '../components/JobCard';
import { SeekerCard } from '../components/SeekerCard';
import { JobAlertModal } from '../components/JobAlertModal';
import { JobAlertBanner } from '../components/JobAlertBanner';
import { 
  Briefcase, 
  Search, 
  UserCheck, 
  Users,
  PlusCircle, 
  ShieldCheck, 
  MapPin, 
  Clock, 
  Sparkles, 
  FileCheck2, 
  MessageCircle, 
  AlertCircle,
  ArrowLeft,
  Bell
} from 'lucide-react';

interface HomePageProps {
  initialMode?: 'job' | 'seeker';
  onNavigate: (tab: any, params?: any) => void;
  onSelectAd: (ad: Ad) => void;
  onReportAd: (ad: Ad) => void;
  settings: PlatformSettings;
  currentUser?: AppUser | null;
}

export const HomePage: React.FC<HomePageProps> = ({
  initialMode = 'job',
  onNavigate,
  onSelectAd,
  onReportAd,
  settings,
  currentUser
}) => {
  // Mode: 'job' means user is looking for jobs ("أبحث عن عمل"), 'seeker' means user is an employer looking for candidates ("لديّ وظيفة")
  const [activeMode, setActiveMode] = useState<'job' | 'seeker'>(initialMode);
  
  // Alert modal state
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [province, setProvince] = useState('الكل');
  const [district, setDistrict] = useState('الكل');
  const [jobType, setJobType] = useState('الكل');
  const [qualification, setQualification] = useState('الكل');
  const [experience, setExperience] = useState('الكل');

  // Ads state
  const [ads, setAds] = useState<Ad[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load ads with race-condition prevention
  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setError('');

    fetchAds(activeMode, {
      province,
      district,
      jobType,
      searchQuery,
      qualification,
      experience
    })
      .then((results) => {
        if (!isCancelled) {
          setAds(results);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error(err);
          setError('حدث خطأ أثناء تحميل الإعلانات، يرجى المحاولة مرة أخرى.');
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [activeMode, province, district, jobType, qualification, experience, searchQuery]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setProvince('الكل');
    setDistrict('الكل');
    setJobType('الكل');
    setQualification('الكل');
    setExperience('الكل');
  };

  return (
    <div className="space-y-10 pb-16">
      
      {/* Platform Notice Banner if any */}
      {settings.platformNotice && (
        <div className="bg-emerald-50 border-b border-emerald-100 py-2.5 px-4 text-center text-xs font-semibold text-emerald-900 flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{settings.platformNotice}</span>
        </div>
      )}

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 sm:pt-8 text-center">
        {/* Mobile Hero (width <= 768px) */}
        <div className="block md:hidden space-y-3">
          {/* فوق العنوان سطر أخضر صغير: فرص عمل أقرب إليك */}
          <p className="text-xs font-bold text-[#137A50]">
            فرص عمل أقرب إليك
          </p>

          {/* العنوان: دور على شغلك، أو لَكَّى موظفك كبير وعريض بلون غامق، سطرين */}
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
            دور على شغلك،<br />أو لَكَّى موظفك
          </h1>

          {/* الوصف تحته رمادي، سطرين كحد أقصى */}
          <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto line-clamp-2">
            سوق الشغل يجمع الباحثين عن عمل وأصحاب العمل من جميع محافظات العراق في مكان واحد وبطريقة بسيطة.
          </p>

          {/* زرّان جنب بعض بعرض 50% لكل واحد وارتفاع 56px وحواف مدورة 16px */}
          <div className="flex items-center gap-2.5 pt-1">
            {/* أبحث عن عمل: خلفية خضراء وخط أبيض مع أيقونة بحث */}
            <button
              onClick={() => setActiveMode('job')}
              className={`w-1/2 h-14 rounded-[16px] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                activeMode === 'job'
                  ? 'bg-[#137A50] text-white ring-2 ring-[#137A50] ring-offset-2'
                  : 'bg-[#137A50] text-white'
              }`}
            >
              <Search className="w-4 h-4 stroke-[2.2]" />
              <span>أبحث عن عمل</span>
            </button>

            {/* أبحث عن موظف: خلفية بيضاء وحدود خضراء فاتحة وخط أخضر مع أيقونة أشخاص */}
            <button
              onClick={() => setActiveMode('seeker')}
              className={`w-1/2 h-14 rounded-[16px] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                activeMode === 'seeker'
                  ? 'bg-white border-2 border-[#137A50] text-[#137A50] ring-2 ring-[#137A50]/20 ring-offset-1'
                  : 'bg-white border border-emerald-300 text-[#137A50]'
              }`}
            >
              <Users className="w-4 h-4 stroke-[2.2]" />
              <span>أبحث عن موظف</span>
            </button>
          </div>

          {/* تحتهم زر بعرض الصفحة كاملة "انشر إعلانك": خلفية رمادية فاتحة وخط غامق مع أيقونة حقيبة (لا يكون أسود) */}
          <button
            onClick={() => onNavigate('publish')}
            className="w-full h-12 rounded-[16px] bg-slate-100 hover:bg-slate-200 border border-slate-200/90 text-slate-800 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-2xs"
          >
            <Briefcase className="w-4 h-4 text-slate-700" />
            <span>انشر إعلانك</span>
          </button>

          {/* تحت الأزرار صف مؤشرات ثقة صغير بثلاث عناصر مع أيقونات: مراجعة يدوية، كل المحافظات، 14 يوم */}
          <div className="flex items-center justify-between px-3 text-[11px] font-medium text-slate-500 pt-2 pb-1">
            <div className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#137A50]" />
              <span>مراجعة يدوية</span>
            </div>
            <span className="text-slate-300">·</span>
            <div className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#137A50]" />
              <span>كل المحافظات</span>
            </div>
            <span className="text-slate-300">·</span>
            <div className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#137A50]" />
              <span>14 يوم</span>
            </div>
          </div>

          {/* بطاقة توضيحية بخلفية خضراء فاتحة ودوائر ناعمة */}
          <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50 to-emerald-100/70 border border-emerald-200/70 rounded-2xl p-3.5 text-right shadow-2xs">
            {/* دوائر ناعمة */}
            <div className="absolute -left-4 -bottom-4 w-20 h-20 rounded-full bg-emerald-200/40 pointer-events-none" />
            <div className="absolute -right-3 -top-3 w-16 h-16 rounded-full bg-emerald-200/30 pointer-events-none" />

            {/* بطاقة بيضاء مائلة قليلاً بعنوان "فرصتك الجاية تبدأ هنا" وخطين رماديين كعنصر زخرفي */}
            <div className="relative z-10 bg-white border border-emerald-100/90 rounded-xl p-3.5 shadow-xs transform -rotate-1 hover:rotate-0 transition-transform">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-black text-slate-800">فرصتك الجاية تبدأ هنا</span>
                <span className="w-2 h-2 rounded-full bg-[#137A50]" />
              </div>
              <div className="space-y-1.5 mb-2.5">
                <div className="h-1.5 w-4/5 bg-slate-100 rounded-full" />
                <div className="h-1.5 w-3/5 bg-slate-100 rounded-full" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed font-medium">
                منصة عراقية مباشرة تجمع أصحاب العمل والكوادر بدون وساطة وبمراجعة دقيقة.
              </p>
            </div>
          </div>
        </div>

        {/* Desktop Hero (width > 768px) */}
        <div className="hidden md:block space-y-5">
          <div className="inline-flex items-center gap-1.5 bg-emerald-100/70 text-emerald-900 font-bold text-xs sm:text-sm px-3.5 py-1.5 rounded-full border border-emerald-200">
            <Briefcase className="w-4 h-4 text-emerald-700" />
            <span>منصة الوظائف والتشغيل العراقية الرسمية</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight max-w-3xl mx-auto">
            دور على شغلك، أو لَگى موظفك
          </h1>

          <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            سوق الشغل يجمع الباحثين عن عمل وأصحاب العمل من جميع محافظات العراق في مكان واحد، بطريقة منظمة وبسيطة وبدون الحاجة لإنشاء حسابات أو كلمات مرور.
          </p>

          {/* Hero Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => setActiveMode('job')}
              className={`px-5 py-3 rounded-xl font-bold text-sm transition-all shadow-xs flex items-center gap-2 cursor-pointer ${
                activeMode === 'job'
                  ? 'bg-emerald-600 text-white shadow-emerald-200 ring-2 ring-emerald-600 ring-offset-2'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>أبحث عن عمل</span>
            </button>

            <button
              onClick={() => setActiveMode('seeker')}
              className={`px-5 py-3 rounded-xl font-bold text-sm transition-all shadow-xs flex items-center gap-2 cursor-pointer ${
                activeMode === 'seeker'
                  ? 'bg-emerald-600 text-white shadow-emerald-200 ring-2 ring-emerald-600 ring-offset-2'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>لديّ وظيفة (أبحث عن موظف)</span>
            </button>

            <button
              onClick={() => onNavigate('publish')}
              className="px-5 py-3 rounded-xl font-bold text-sm bg-slate-900 hover:bg-black text-white transition-all shadow-xs flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-emerald-400" />
              <span>انشر إعلانك الآن</span>
            </button>
          </div>

          {/* Trust Badges Strip */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-xs text-slate-500 font-medium">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>مراجعة يدوية وتدقيق للإعلانات</span>
            </div>
            <span className="hidden sm:inline text-slate-300">·</span>
            <div className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-600" />
              <span>يخدم جميع محافظات وأقضية العراق</span>
            </div>
            <span className="hidden sm:inline text-slate-300">·</span>
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-600" />
              <span>الإعلانات تنتهي تلقائياً بعد 14 يوم</span>
            </div>
          </div>
        </div>
      </section>

      {/* قسم اختار طريقك */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-right mb-3 sm:mb-4">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            اختار طريقك
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            حدد مسارك المناسب للوصول إلى الوظائف الشاغرة أو الكفاءات المؤهلة
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* بطاقة: أبحث عن عمل / شوف الوظائف */}
          <div
            onClick={() => {
              setActiveMode('job');
              const el = document.getElementById('browse-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className={`bg-white border rounded-[20px] p-4 sm:p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group ${
              activeMode === 'job' 
                ? 'border-[#137A50] ring-1 ring-[#137A50]/20' 
                : 'border-slate-200/80 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-start gap-3.5 mb-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#137A50] border border-emerald-100 flex items-center justify-center shrink-0">
                <Briefcase className="w-6 h-6 stroke-[2.2]" />
              </div>
              <div className="flex-1 text-right">
                <h3 className="text-base font-black text-slate-900 mb-1">
                  أبحث عن عمل
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  استعرض الوظائف المتاحة في محافظتك وقدّم عليها مباشرة.
                </p>
              </div>
            </div>
            <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#137A50]">
              <span>شوف الوظائف</span>
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            </div>
          </div>

          {/* بطاقة: لدي وظيفة / تصفح الباحثين */}
          <div
            onClick={() => {
              setActiveMode('seeker');
              const el = document.getElementById('browse-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className={`bg-white border rounded-[20px] p-4 sm:p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group ${
              activeMode === 'seeker' 
                ? 'border-[#137A50] ring-1 ring-[#137A50]/20' 
                : 'border-slate-200/80 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-start gap-3.5 mb-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#137A50] border border-emerald-100 flex items-center justify-center shrink-0">
                <Users className="w-6 h-6 stroke-[2.2]" />
              </div>
              <div className="flex-1 text-right">
                <h3 className="text-base font-black text-slate-900 mb-1">
                  لدي وظيفة (أبحث عن موظف)
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  تصفح ملفات الكفاءات والكوادر الجاهزة للعمل وتواصل معهم.
                </p>
              </div>
            </div>
            <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-[#137A50]">
              <span>تصفح الباحثين</span>
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <section id="browse-section" className="max-w-6xl mx-auto px-4 sm:px-6">
        
        {/* Mode Indicator & Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="text-right">
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
              {activeMode === 'job' ? (
                <>
                  <Briefcase className="w-6 h-6 text-[#137A50]" />
                  <span>فرص العمل المتاحة</span>
                </>
              ) : (
                <>
                  <Users className="w-6 h-6 text-[#137A50]" />
                  <span>باحثون عن عمل وسير ذاتية</span>
                </>
              )}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {activeMode === 'job' 
                ? 'تصفح الوظائف الشاغرة المنشورة من قبل أصحاب العمل والشركات في محافظتك' 
                : 'تصفح الكفاءات والكوادر الجاهزة للعمل واطلع على مهاراتهم وسيرهم الذاتية'}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setAlertModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-3 py-1.5 rounded-lg transition-colors cursor-pointer shadow-2xs"
              title="تفعيل تنبيهات البريد الإلكتروني للوظائف"
            >
              <Bell className="w-3.5 h-3.5 text-emerald-600" />
              <span>تنبيهات البريد للوظائف</span>
            </button>

            <div className="hidden sm:inline-block text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
              {ads.length} {activeMode === 'job' ? 'فرصة عمل معتمدة' : 'باحث عن عمل'}
            </div>
          </div>
        </div>

        {/* Dynamic Filters */}
        <FilterBar
          type={activeMode}
          searchQuery={searchQuery}
          resultsCount={ads.length}
          province={province}
          district={district}
          jobType={jobType}
          qualification={qualification}
          experience={experience}
          onSearchChange={setSearchQuery}
          onProvinceChange={setProvince}
          onDistrictChange={setDistrict}
          onJobTypeChange={setJobType}
          onQualificationChange={setQualification}
          onExperienceChange={setExperience}
          onReset={handleResetFilters}
        />

        {/* Job Email Alerts Banner (displayed when browsing jobs) */}
        {activeMode === 'job' && (
          <JobAlertBanner
            onOpenAlertModal={() => setAlertModalOpen(true)}
            currentKeyword={searchQuery}
            currentProvince={province}
          />
        )}

        {/* Error State */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl text-sm flex items-center gap-2 mb-6">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading State: clean spinner, no fake cards or skeletons */}
        {loading ? (
          <div className="py-16 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-xs text-slate-500 font-medium">جاري التحميل...</span>
          </div>
        ) : ads.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center space-y-4 max-w-lg mx-auto my-8 shadow-xs">
            <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            
            {searchQuery.trim() !== '' || province !== 'الكل' || district !== 'الكل' || jobType !== 'الكل' || qualification !== 'الكل' || experience !== 'الكل' ? (
              <>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  ما لكينا نتائج مطابقة لبحثك. جرّب تغيّر المحافظة أو نوع العمل أو كلمة البحث.
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                  تأكد من كتابة الكلمات بدقة (مثل: مصلح سيارات، سائق، كاشير، مهندس، عامل مطعم)، أو اختر «كافة المجالات والمهن» و«جميع المحافظات».
                </p>
              </>
            ) : (
              <>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  ماكو إعلانات منشورة حالياً
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                  كن أول من ينشر إعلاناً في منصة سوق الشغل لربط الكفاءات وأصحاب العمل في العراق.
                </p>
              </>
            )}

            <div className="pt-2 flex flex-col sm:flex-row justify-center gap-2">
              {(searchQuery.trim() !== '' || province !== 'الكل' || district !== 'الكل' || jobType !== 'الكل' || qualification !== 'الكل' || experience !== 'الكل') && (
                <button
                  onClick={handleResetFilters}
                  className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-lg transition-colors"
                >
                  إعادة ضبط البحث والفلاتر
                </button>
              )}
              <button
                onClick={() => onNavigate('publish')}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-lg transition-colors shadow-xs"
              >
                انشر إعلاناً جديداً
              </button>
            </div>
          </div>
        ) : (
          /* Cards Grid with Staggered Fade-in Animation */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ads.map((ad, idx) => (
              <div
                key={`${activeMode}-${ad.id}`}
                className="animate-card-fade fill-mode-both"
                style={{ animationDelay: `${Math.min(idx * 50, 450)}ms` }}
              >
                {activeMode === 'job' ? (
                  <JobCard
                    ad={ad}
                    onSelect={onSelectAd}
                    onReport={onReportAd}
                  />
                ) : (
                  <SeekerCard
                    ad={ad}
                    onSelect={onSelectAd}
                    onReport={onReportAd}
                  />
                )}
              </div>
            ))}
          </div>
        )}

      </section>

      {/* How it Works Section (شلون تستخدم سوق الشغل؟) */}
      <section className="bg-slate-100/70 border-y border-slate-200 py-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
            <h3 className="text-2xl font-black text-slate-900">
              شلون تستخدم سوق الشغل؟
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              بـ 3 خطوات بسيطة ومباشرة بدون تعقيدات التسجيل أو كلمات المرور
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Step 1 */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 relative shadow-2xs">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 font-black text-lg flex items-center justify-center">
                1
              </div>
              <h4 className="text-base font-bold text-slate-900">
                انشر إعلانك بسهولة (3,000 د.ع لأصحاب العمل / 1,500 د.ع للباحثين)
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                حدد إذا كنت صاحب عمل يحتاج موظفين (3,000 د.ع) أو باحثاً عن عمل (1,500 د.ع)، اكتب التفاصيل وحوّل الرسوم الرمزية، وتصفح الإعلانات مجاني بالكامل للجميع.
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 relative shadow-2xs">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 font-black text-lg flex items-center justify-center">
                2
              </div>
              <h4 className="text-base font-bold text-slate-900">مراجعة الإدارة وتدقيق الإعلان</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                يقوم فريق الإدارة بالتحقق اليدوي من الإعلان لمنع المنشورات الوهمية والاحتيال، ثم يُنشر مباشرة في محافظتك لمدة 14 يوماً كاملة.
              </p>
            </div>

            {/* Step 3 */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 relative shadow-2xs">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 font-black text-lg flex items-center justify-center">
                3
              </div>
              <h4 className="text-base font-bold text-slate-900">تواصل مباشر وتوظيف ناجح</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                يتم التواصل مباشرة عبر واتساب برقم عراقي موثوق، وتستطيع استعراض السير الذاتية PDF والتفاهم مباشرة بدون وسطاء.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* Trust Quote / Iraqi Context */}
      <section className="max-w-4xl mx-auto px-4 text-center space-y-3 pt-6">
        <h3 className="text-lg font-bold text-slate-800">
          منصة عراقية من أهل العراق لأهل العراق
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-2xl mx-auto">
          صُممت هذه المنصة لتكون البديل المنظم لمجموعات فيسبوك العشوائية، تحفظ خصوصية الأرقام، وتمنح كل ذي حق حقه في إيجاد فرصة عمل كريمة وموظفين أكفاء.
        </p>
      </section>

      {/* Job Email Alerts Modal */}
      <JobAlertModal
        isOpen={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        currentUser={currentUser}
        initialKeyword={searchQuery}
        initialProvince={province}
        initialJobType={jobType}
        onSelectJob={onSelectAd}
      />

    </div>
  );
};
