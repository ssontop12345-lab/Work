import React from 'react';
import { ShieldCheck, Lock, EyeOff, CheckCircle2 } from 'lucide-react';

export const PrivacyPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>الخصوصية والأمان</span>
        </div>
        <h1 className="text-3xl font-black text-slate-900">
          سياسة الخصوصية
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm">
          كيف نحمي بياناتك وأرقام هاتفك في سوق الشغل
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed shadow-xs">
        
        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-600" />
            <span>ما هي البيانات التي نجمعها؟</span>
          </h2>
          <p>
            نجمع فقط البيانات الأساسية اللازمة لربط أطراف العمل: الاسم، المسمى المهني أو اسم المؤسسة، المحافظة والقضاء، المؤهل الدراسي، الخبرات والمهارات، ملف السيرة الذاتية (CV) بصيغة PDF إن وجد، ورقم الهاتف المخصص لواتساب.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <EyeOff className="w-4 h-4 text-emerald-600" />
            <span>عدم كشف أرقام الهواتف علناً</span>
          </h2>
          <p>
            نحن نحترم خصوصية المستخدمين بشدة. لا يتم عرض أرقام الهواتف كنصوص عامة في بطاقات البحث أو قوائم الموقع أو شيفرة الصفحة المصدرية (Page Source). ولا يتم فتح رقم واتساب إلا وفق الخطوات المعتمدة لنظام الرصيد والتواصل المهني الجاد.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>ملفات السير الذاتية (CV)</span>
          </h2>
          <p>
            يتم رفع ملفات السيرة الذاتية بصيغة PDF وتخزينها بأمان لتمكين أصحاب العمل من معاينتها وتحميلها لأغراض المقابلة والتوظيف فقط.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>عدم بيع أو مشاركة البيانات</span>
          </h2>
          <p>
            تلتزم إدارة منصة «سوق الشغل» بعدم بيع أو تأجير أو مشاركة أي بيانات شخصية أو أرقام هواتف لأي جهات إعلانية أو تجارية أو أطراف ثالثة خارج سياق تشغيل المنصة.
          </p>
        </div>

      </div>

    </div>
  );
};
