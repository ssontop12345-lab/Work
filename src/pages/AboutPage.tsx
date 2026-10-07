import React from 'react';
import { Briefcase, ShieldCheck, MapPin, Users, CheckCircle2 } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
          <Briefcase className="w-4 h-4 text-emerald-600" />
          <span>من نحن</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900">
          منصة «سوق الشغل» العراقية
        </h1>
        <p className="text-slate-600 text-sm sm:text-base max-w-xl mx-auto">
          فرص عمل أقرب إليك — منصة تجمع الباحثين عن عمل وأصحاب العمل في جميع محافظات العراق
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 text-slate-700 leading-relaxed text-sm shadow-xs">
        
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>رؤيتنا ورسالتنا</span>
          </h2>
          <p>
            تأسست منصة <strong>«سوق الشغل»</strong> لتكون منصة رقمية عراقية مستقلة ومبسطة، تهدف إلى معالجة الفوضى الكبيرة الناتجة عن نشر فرص العمل في مجموعات فيسبوك وشبكات التواصل، وتوفير بيئة منظمة ومحترمة تتيح للشباب العراقي من أصحاب الكفاءات أو الحرف اليدوية الوصول المباشر إلى الشركات وأصحاب العمل.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <MapPin className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">تغطية لكل العراق</h3>
            <p className="text-xs text-slate-500">
              تخدم المنصة جميع محافظات العراق الـ 18 وأقضيتها من الشمال إلى الجنوب، للوظائف المحلية والقريبة منك.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">مراجعة وتدقيق يدوي</h3>
            <p className="text-xs text-slate-500">
              يخضع كل إعلان وظيفة أو باحث للمراجعة اليدوية قبل النشر لمنع المنشورات الوهمية والاستغلال وضمان الجدية.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">بدون تعقيد الحسابات</h3>
            <p className="text-xs text-slate-500">
              لا نطلب تسجيل بريد إلكتروني أو كلمة مرور أو بصمة، بل تكتفي برمز إدارة خاص يضمن أمان وخصوصية إعلانك.
            </p>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <h2 className="text-lg font-bold text-slate-900">ما هي القطاعات التي نغطيها؟</h2>
          <p>
            تغطي المنصة جميع الأعمال، من الوظائف البسيطة والخدمية والحرفية (مثل المطاعم، الكوفيات، غسيل السيارات، السائقين، عمال البناء، الحراسة، المندوبين) إلى الوظائف التخصصية والأكاديمية (مثل المحاسبة، الهندسة، الطب، التمريض، التدريس، وتكنولوجيا المعلومات).
          </p>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-950 font-medium">
          سوق الشغل منصة وسيطة لتسهيل التعارف المهني والربط المباشر بين الطرفين، وليست مكتب توظيف أو جهة تجني نسبة من رواتب الموظفين.
        </div>

      </div>

    </div>
  );
};
