import React, { useState, useEffect } from 'react';
import { Ad, PlatformSettings } from '../types';
import { fetchAds } from '../services/storageService';
import { FilterBar } from '../components/FilterBar';
import { JobCard } from '../components/JobCard';
import { SeekerCard } from '../components/SeekerCard';
import { 
  Briefcase, 
  Search, 
  UserCheck, 
  PlusCircle, 
  ShieldCheck, 
  MapPin, 
  Clock, 
  Sparkles, 
  FileCheck2, 
  MessageCircle, 
  AlertCircle 
} from 'lucide-react';

interface HomePageProps {
  initialMode?: 'job' | 'seeker';
  onNavigate: (tab: any, params?: any) => void;
  onSelectAd: (ad: Ad) => void;
  onReportAd: (ad: Ad) => void;
  settings: PlatformSettings;
}

export const HomePage: React.FC<HomePageProps> = ({
  initialMode = 'job',
  onNavigate,
  onSelectAd,
  onReportAd,
  settings
}) => {
  // Mode: 'job' means user is looking for jobs ("أبحث عن عمل"), 'seeker' means user is an employer looking for candidates ("لديّ وظيفة")
  const [activeMode, setActiveMode] = useState<'job' | 'seeker'>(initialMode);
  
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

  // Load ads
  const loadAds = async () => {
    setLoading(true);
    setError('');
    try {
      const results = await fetchAds(activeMode, {
        province,
        district,
        jobType,
        searchQuery,
        qualification,
        experience
      });
      setAds(results);
    } catch (err) {
      console.error(err);
      setError('حدث خطأ أثناء تحميل الإعلانات، يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAds();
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
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-8 text-center space-y-5">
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
            className={`px-5 py-3 rounded-xl font-bold text-sm transition-all shadow-xs flex items-center gap-2 ${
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
            className={`px-5 py-3 rounded-xl font-bold text-sm transition-all shadow-xs flex items-center gap-2 ${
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
            className="px-5 py-3 rounded-xl font-bold text-sm bg-slate-900 hover:bg-black text-white transition-all shadow-xs flex items-center gap-2"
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
      </section>

      {/* Main Content Area */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        
        {/* Mode Indicator & Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
              {activeMode === 'job' ? (
                <>
                  <Briefcase className="w-6 h-6 text-emerald-600" />
                  <span>فرص العمل المتاحة</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-6 h-6 text-emerald-600" />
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

          <div className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg self-start sm:self-auto">
            {ads.length} {activeMode === 'job' ? 'فرصة عمل معتمدة' : 'باحث عن عمل'}
          </div>
        </div>

        {/* Dynamic Filters */}
        <FilterBar
          type={activeMode}
          searchQuery={searchQuery}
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
                  ماكو إعلانات منشورة حالياً.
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
          /* Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ads.map((ad) => (
              activeMode === 'job' ? (
                <JobCard
                  key={ad.id}
                  ad={ad}
                  onSelect={onSelectAd}
                  onReport={onReportAd}
                />
              ) : (
                <SeekerCard
                  key={ad.id}
                  ad={ad}
                  onSelect={onSelectAd}
                  onReport={onReportAd}
                />
              )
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

    </div>
  );
};
