import React from 'react';
import { FileText, AlertTriangle, ShieldCheck } from 'lucide-react';

export const TermsPage: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
          <FileText className="w-4 h-4 text-emerald-600" />
          <span>الشروط والأحكام</span>
        </div>
        <h1 className="text-3xl font-black text-slate-900">
          شروط النشر والاستخدام
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm">
          يرجى قراءة هذه الشروط بعناية قبل نشر أي إعلان أو تقديم طلب عبر منصة سوق الشغل
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed shadow-xs">
        
        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-xs flex items-center justify-center font-black">1</span>
            <span>صحة المعلومات ومسؤولية الناشر</span>
          </h2>
          <p>
            يتحمل صاحب الإعلان (سواء كان باحثاً عن عمل أو صاحب عمل) المسؤولية القانونية والأخلاقية الكاملة عن صحة ودقة جميع البيانات، المؤهلات، السير الذاتية، وأرقام الهواتف المدخلة في المنصة.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-xs flex items-center justify-center font-black">2</span>
            <span>حظر الوظائف والإعلانات الوهمية والاحتيالية</span>
          </h2>
          <p>
            يُحظر تماماً نشر أي إعلانات وهمية، أو وظائف تهدف إلى النصب أو الاحتيال المالي أو التسويق الهرمي، أو طلب مبالغ مالية مسبقة من المتقدمين مقابل التعيين. أي إعلان من هذا النوع سيتم حذفه فوراً وإحالة بياناته للجهات المعنية.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-xs flex items-center justify-center font-black">3</span>
            <span>منع التضليل وانتحال الشخصية</span>
          </h2>
          <p>
            يُمنع منعاً باتاً انتحال اسم أي شركة، مستشفى، مطعم، أو جهة رسمية أو خاصة دون تفويض حقيقي ومباشر منها للتوظيف.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-xs flex items-center justify-center font-black">4</span>
            <span>صلاحية الإعلانات ومراجعتها</span>
          </h2>
          <p>
            جميع الإعلانات تخضع للمراجعة اليدوية قبل النشر. وكل إعلان معتمد يبقى نشطاً لمدة <strong>14 يوماً فقط</strong> من تاريخ الموافقة عليه، ثم ينتهي تلقائياً ولا يظهر في نتائج البحث النشطة.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 text-xs flex items-center justify-center font-black">5</span>
            <span>طبيعة المنصة ومسؤولية التحقق</span>
          </h2>
          <p>
            منصة «سوق الشغل» هي وسيلة تقنية للتواصل المباشر والربط بين الأطراف وليست جهة توظيف ولا تضمن كفاءة أو أمانة أي طرف. يقع على عاتق الباحث وصاحب العمل التحقق المتبادل من هوية وسلامة الطرف الآخر ومقر العمل الحقيقي قبل إبرام أي اتفاق أو بدء العمل.
          </p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            تحتفظ إدارة المنصة بحقها الكامل في رفض، تعديل، أو حذف أي إعلان يخالف هذه الشروط أو يصله بلاغات متكررة من الزوار دون الحاجة لإبداء أسباب مسبقة.
          </p>
        </div>

      </div>

    </div>
  );
};
