import React from 'react';
import { Briefcase, ShieldCheck, MapPin, Clock, HeartHandshake } from 'lucide-react';

interface FooterProps {
  onNavigate: (tab: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="bg-slate-900 text-slate-300 pt-12 pb-8 border-t border-slate-800 text-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
          
          {/* Brand info */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
                <Briefcase className="w-4 h-4" />
              </div>
              <span className="font-black text-xl text-white">سوق الشغل</span>
            </div>
            <p className="text-emerald-400 font-bold text-xs">
              سوق الشغل — اختصر طريقك للفرصة.
            </p>
            <p className="text-slate-400 text-sm leading-relaxed max-w-md">
              منصة عراقية مستقلة تهدف إلى تسهيل التوظيف وربط الباحثين عن عمل بأصحاب العمل في جميع المحافظات العراقية بطريقة مبسطة، منظمة، وبدون تعقيدات الحسابات وكلمات المرور.
            </p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-400">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>مراجعة يدوية للإعلانات</span>
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span>جميع محافظات العراق الـ 18</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-emerald-400" />
                <span>صلاحية الإعلان 14 يوماً</span>
              </div>
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h4 className="text-white font-bold text-sm mb-3">أقسام المنصة</h4>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button onClick={() => onNavigate('home')} className="hover:text-emerald-400 transition-colors">
                  الرئيسية
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('jobs')} className="hover:text-emerald-400 transition-colors">
                  فرص العمل (أبحث عن عمل)
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('seekers')} className="hover:text-emerald-400 transition-colors">
                  الباحثون عن عمل (لديّ وظيفة)
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('publish')} className="hover:text-emerald-400 transition-colors">
                  نشر إعلان جديد
                </button>
              </li>
            </ul>
          </div>

          {/* Institutional links */}
          <div>
            <h4 className="text-white font-bold text-sm mb-3">معلومات وقوانين</h4>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button onClick={() => onNavigate('about')} className="hover:text-emerald-400 transition-colors">
                  من نحن
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('terms')} className="hover:text-emerald-400 transition-colors">
                  شروط النشر والاستخدام
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('privacy')} className="hover:text-emerald-400 transition-colors">
                  سياسة الخصوصية
                </button>
              </li>
              <li>
                <button onClick={() => onNavigate('contact')} className="hover:text-emerald-400 transition-colors">
                  تواصل معنا
                </button>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom copyright */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
          <p>© {new Date().getFullYear()} سوق الشغل العراقية. جميع الحقوق محفوظة.</p>
          <div className="flex items-center gap-1">
            <span>صُنعت لتسهيل العمل في العراق</span>
            <HeartHandshake className="w-3.5 h-3.5 text-emerald-400" />
          </div>
        </div>
      </div>
    </footer>
  );
};
