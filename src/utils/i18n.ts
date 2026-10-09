import { useState, useEffect } from 'react';

/**
 * Localization (i18n) Architecture for "سوق الشغل"
 * Supports Arabic (Default, RTL) and Kurdish Sorani (RTL).
 */

export type SupportedLanguage = 'ar' | 'ku';

const STORAGE_LANG_KEY = 'souq_shoghol_lang_v1';

export const TRANSLATIONS: Record<SupportedLanguage, Record<string, string>> = {
  ar: {
    // Brand & Header
    'brand.name': 'سوق الشغل',
    'brand.tagline': 'فرص عمل أقرب إليك',
    'nav.home': 'الرئيسية',
    'nav.find_job': 'أبحث عن عمل',
    'nav.find_worker': 'لدي وظيفة',
    'nav.publish': 'انشر إعلانك',
    'nav.manage': 'إدارة إعلاني',
    'nav.about': 'من نحن',
    'nav.admin': 'لوحة الإدارة',
    'nav.logout': 'تسجيل الخروج',
    
    // Hero
    'hero.badge': 'منصة الوظائف والتشغيل العراقية الرسمية',
    'hero.title_line1': 'دور على شغلك،',
    'hero.title_line2': 'أو لَكَّى موظفك',
    'hero.description': 'سوق الشغل يجمع الباحثين عن عمل وأصحاب العمل من جميع محافظات العراق في مكان واحد بطريقة منظمة وبسيطة.',
    'hero.btn_jobs': 'أبحث عن عمل',
    'hero.btn_workers': 'أبحث عن موظف',
    'hero.btn_publish': 'انشر إعلانك',
    'hero.badge_review': 'مراجعة يدوية',
    'hero.badge_provinces': 'كل المحافظات',
    'hero.badge_duration': '14 يوم',
    'hero.card_title': 'منصة عراقية مباشرة وموثوقة',
    'hero.card_text': 'انشر طلبك أو اعثر على فرص عمل وكوادر في محافظتك بدون وساطة وبمراجعة دقيقة.',

    // Warning
    'warning.fraud_title': 'تنبيه أمني وإرشادي:',
    'warning.fraud_body': 'سوق الشغل لا يطلب منك دفع المال مقابل الحصول على وظيفة. لا تحوّل أموالاً لأي شخص مقابل وعد بالتوظيف. تأكد من تفاصيل صاحب العمل قبل التعامل.',

    // Pricing & Fees
    'pricing.employer_fee': '3,000 د.ع',
    'pricing.seeker_fee': '1,500 د.ع',
    'pricing.apply_fee': '1,500 د.ع',
    'pricing.contact_package': '3,000 د.ع لرصيدين تواصل',

    // Vacancy & Status
    'vacancy.open': 'الوظيفة شاغرة ومتاحة للتقديم',
    'vacancy.closed': 'تم إغلاق التقديم على هذه الوظيفة',
    'vacancy.hired': 'تم التوظيف واكتمال العدد المطلوب',
    'status.pending': 'قيد مراجعة الإدارة',
    'status.approved': 'معتمد ومنشور',
    'status.rejected': 'مرفوض من الإدارة',
    'status.expired': 'منتهي الصلاحية (بعد 14 يوماً)',

    // Actions & Buttons
    'action.apply': 'تقديم على هذه الوظيفة',
    'action.reveal_phone': 'إظهار رقم الهاتف والتواصل',
    'action.view_cv': 'استعراض السيرة الذاتية (CV)',
    'action.no_cv': 'لا يوجد CV مرفوع (ملف شخصي مباشر)',
    'action.close_job': 'إغلاق الشاغر',
    'action.mark_hired': 'تم التعيين',
    'action.reopen_job': 'إعادة فتح التقديم',
    'action.search': 'بحث لحظي...',
    'action.reset': 'إعادة ضبط',

    // Safety & 18+
    'policy.age_confirmation': 'أؤكد أن عمري 18 سنة فما فوق وأتحمل مسؤولية صحة البيانات.',
    'policy.anti_discrimination': 'أتعهد بعدم نشر أي شروط تمييزية أو مضللة في الإعلان وفق سياسة المنصة.',

    // Languages
    'lang.arabic': 'العربية',
    'lang.kurdish': 'کوردی',
  },
  ku: {
    // Brand & Header
    'brand.name': 'بازاڕی کار',
    'brand.tagline': 'دەرفەتی کار نزیکتر لێت',
    'nav.home': 'سەرەکی',
    'nav.find_job': 'بەدوای کاردا دەگەڕێم',
    'nav.find_worker': 'کارم هەیە',
    'nav.publish': 'ڕیکلام دابنێ',
    'nav.manage': 'بەڕێوەبردنی ڕیکلامەکەم',
    'nav.about': 'دەربارە',
    'nav.admin': 'پانێڵی بەڕێوەبەر',
    'nav.logout': 'چوونەدەرەوە',

    // Hero
    'hero.badge': 'پلاتفۆرمی فەرمی کار و دامەزراندن لە عێراق',
    'hero.title_line1': 'بەدوای کاردا بگەڕێ،',
    'hero.title_line2': 'یان کارمەندەکەت بدۆزەرەوە',
    'hero.description': 'بازاڕی کار دەرفەت و کارخوازان لە سەرجەم پارێزگاکانی عێراق لە یەک شوێندا بەشێوەیەکی ڕێکخراو کۆدەکاتەوە.',
    'hero.btn_jobs': 'بەدوای کاردا دەگەڕێم',
    'hero.btn_workers': 'بەدوای کارمەنددا دەگەڕێم',
    'hero.btn_publish': 'ڕیکلامەکەت دابنێ',
    'hero.badge_review': 'پێداچوونەوەی دەستی',
    'hero.badge_provinces': 'هەموو پارێزگاکان',
    'hero.badge_duration': '14 ڕۆژ',
    'hero.card_title': 'پلاتفۆرمێکی عێراقی ڕاستەوخۆ و باوەڕپێکراو',
    'hero.card_text': 'داواکارییەکەت بڵاوبکەرەوە یان دەرفەتی کار بدۆزەرەوە بەبێ دەڵاڵ و بە پێداچوونەوەی ورد.',

    // Warning
    'warning.fraud_title': 'ئاگاداری ئەمنی و ڕێنمایی:',
    'warning.fraud_body': 'بازاڕی کار هەرگیز داوای پارە ناکات لە بەرامبەر دۆزینەوەی کار. پارە بۆ هیچ کەس مەگوازەرەوە بەرامبەر بەڵێنی دامەزراندن. دڵنیابە لە ناسنامەی خاوەنکار.',

    // Pricing & Fees
    'pricing.employer_fee': '3,000 دینار',
    'pricing.seeker_fee': '1,500 دینار',
    'pricing.apply_fee': '1,500 دینار',
    'pricing.contact_package': '3,000 دینار بۆ 2 پەیوەندی',

    // Vacancy & Status
    'vacancy.open': 'کارەکە کراوەیە و ئامادەیە بۆ پێشکەشکردن',
    'vacancy.closed': 'پێشکەشکردن بۆ ئەم کارە داخراوە',
    'vacancy.hired': 'دامەزراندن تەواوبووە و ژمارەی پێویست پڕکراوەتەوە',
    'status.pending': 'لە چاوەڕوانی پەسەندکردنی بەڕێوەبەردایە',
    'status.approved': 'پەسەندکراو و بڵاوکراوەتەوە',
    'status.rejected': 'لە لایەن بەڕێوەبەرەوە رەتکراوەتەوە',
    'status.expired': 'بەسەرچووە (دوای 14 ڕۆژ)',

    // Actions & Buttons
    'action.apply': 'پێشکەشکردن بۆ ئەم کارە',
    'action.reveal_phone': 'دەرخستنی ژمارەی مۆبایل و پەیوەندیکردن',
    'action.view_cv': 'بینینی سیڤی (CV)',
    'action.no_cv': 'سیڤی بارنەکراوە (پڕۆفایلی ڕاستەوخۆ)',
    'action.close_job': 'داخستنی هەلی کار',
    'action.mark_hired': 'دامەزراندن تەواوبوو',
    'action.reopen_job': 'دووبارە کردنەوەی پێشکەشکردن',
    'action.search': 'گەڕانی دەستبەجێ...',
    'action.reset': 'ڕێکخستنەوە',

    // Safety & 18+
    'policy.age_confirmation': 'دووپاتی دەکەمەوە تەمەنم 18 ساڵ یان زیاترە و بەرپرسیارم لە ڕاستی زانیارییەکان.',
    'policy.anti_discrimination': 'بەڵێن دەدەم هیچ مەرجێکی جیاکاری یان چەواشەکارانە لە ڕیکلامەکەدا بڵاونەکەمەوە بەپێی یاسای پلاتفۆرمەکە.',

    // Languages
    'lang.arabic': 'العربية',
    'lang.kurdish': 'کوردی',
  }
};

export function getCurrentLanguage(): SupportedLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    if (saved === 'ku' || saved === 'ar') {
      return saved;
    }
  } catch {}
  return 'ar';
}

export function setCurrentLanguage(lang: SupportedLanguage): void {
  try {
    localStorage.setItem(STORAGE_LANG_KEY, lang);
    window.dispatchEvent(new Event('languagechange'));
  } catch {}
}

export function t(key: string, lang: SupportedLanguage = getCurrentLanguage()): string {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  return dict[key] || TRANSLATIONS.ar[key] || key;
}

export function useLanguage() {
  const [lang, setLangState] = useState<SupportedLanguage>(getCurrentLanguage());

  useEffect(() => {
    const handleLangChange = () => {
      setLangState(getCurrentLanguage());
    };
    window.addEventListener('languagechange', handleLangChange);
    return () => window.removeEventListener('languagechange', handleLangChange);
  }, []);

  const changeLanguage = (newLang: SupportedLanguage) => {
    setCurrentLanguage(newLang);
    setLangState(newLang);
  };

  return {
    lang,
    changeLanguage,
    t: (key: string) => t(key, lang),
    dir: 'rtl' as const
  };
}
