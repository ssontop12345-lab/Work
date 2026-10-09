import { Ad } from '../types';

/**
 * Security & Privacy Utilities for "سوق الشغل"
 */

/**
 * Iraqi phone number and contact info scanner.
 * Detects phone numbers (07XXXXXXXXX, +9647..., 009647..., Arabic numerals ٠٧...)
 * and WhatsApp / Telegram / direct contact links inside public text.
 */
export function scanTextForContactInfo(text: string): { hasContactInfo: boolean; detected?: string; message?: string } {
  if (!text || typeof text !== 'string') return { hasContactInfo: false };

  // Convert Arabic-Indic numerals (٠١٢٣٤٥٦٧٨٩) to Latin numerals (0123456789)
  const normalizedText = text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));

  // Remove common separators used to disguise phone numbers (spaces, dashes, dots, underscores, slashes)
  const squashed = normalizedText.replace(/[\s\-\.\_\/\\,\(\)]/g, '');

  // 1. Iraqi mobile phone patterns:
  // Starts with 07 followed by 9 digits
  const localIraqiPhoneRegex = /07[3-9]\d{8}/;
  // Starts with 9647 or +9647 or 009647 followed by 8 or 9 digits
  const intlIraqiPhoneRegex = /(?:\+?964|00964)7[3-9]\d{8}/;
  // Generic 10-11 digit sequence starting with 07
  const genericPhoneRegex = /07\d{9}/;

  if (localIraqiPhoneRegex.test(squashed) || intlIraqiPhoneRegex.test(squashed) || genericPhoneRegex.test(squashed)) {
    const match = normalizedText.match(/(?:(?:\+?964|00964)\s*7|07)[0-9\s\-]{8,14}/);
    return {
      hasContactInfo: true,
      detected: match ? match[0].trim() : 'رقم هاتف',
      message: 'يمنع إدراج أرقام الهواتف أو أرقام الاتصال داخل نصوص الإعلان (العنوان أو الوصف أو المتطلبات). يتم التواصل المعتمد حصرياً عبر بيانات الاتصال الرسمية للمنصة.'
    };
  }

  // 2. WhatsApp & Telegram links or keywords
  const contactLinksRegex = /(wa\.me|whatsapp|واتساب|واتس|t\.me|telegram|تيليجرام|فايبر|viber)/i;
  if (contactLinksRegex.test(normalizedText)) {
    // Check if accompanied by numbers or links
    const hasNumbersOrLinks = /(wa\.me|t\.me|api\.whatsapp|[0-9]{5,})/i.test(normalizedText);
    if (hasNumbersOrLinks) {
      return {
        hasContactInfo: true,
        detected: 'رابط أو حساب تواصل خارجي',
        message: 'يمنع إدراج روابط واتساب أو تيليجرام أو حسابات التواصل المباشر داخل نص الإعلان منعاً للاحتيال ولضمان خصوصية المنصة.'
      };
    }
  }

  return { hasContactInfo: false };
}

/**
 * Validates all public fields of an ad against direct contact leaks.
 */
export function validateAdPublicFieldsForContactInfo(data: {
  title?: string;
  description?: string;
  requirements?: string;
  skills?: string[] | string;
  organizationName?: string;
  seekerName?: string;
}): { isValid: boolean; errorField?: string; message?: string } {
  const fieldsToCheck: Array<[string, string | undefined]> = [
    ['عنوان الإعلان', data.title],
    ['تفاصيل ووصف الإعلان', data.description],
    ['متطلبات العمل', data.requirements],
    ['اسم الجهة / الشركة', data.organizationName],
    ['اسم الباحث عن عمل', data.seekerName],
    ['المهارات', Array.isArray(data.skills) ? data.skills.join(' ') : data.skills],
  ];

  for (const [fieldName, val] of fieldsToCheck) {
    if (val) {
      const scan = scanTextForContactInfo(val);
      if (scan.hasContactInfo) {
        return {
          isValid: false,
          errorField: fieldName,
          message: `تم رصد بيانات اتصال أو رقم هاتف في "${fieldName}". ${scan.message}`
        };
      }
    }
  }

  return { isValid: true };
}

/**
 * Checks for potentially discriminatory job advertisements (e.g. strict age limits,
 * discriminatory criteria) for admin review/flagging.
 */
export function scanTextForDiscriminatoryTerms(text: string): { isFlagged: boolean; reason?: string } {
  if (!text) return { isFlagged: false };
  const lower = text.toLowerCase();

  const discriminatoryPatterns = [
    { pattern: /(حسنة المظهر|حسنة الشكل|جميلة جداً|طويلة القامة)/, reason: 'اشتراطات مظهرية غير متعلقة بالوظيفة' },
    { pattern: /(طائفي|مذهب|عشيرة|قومية معينة)/, reason: 'اشتراطات تمييزية أو غير مهنية' },
    { pattern: /(العمر حصراً أقل من 20|العمر لا يتجاوز 18)/, reason: 'قيود عمرية حرجة تحتاج مراجعة الإدارة' },
  ];

  for (const item of discriminatoryPatterns) {
    if (item.pattern.test(lower)) {
      return { isFlagged: true, reason: item.reason };
    }
  }

  return { isFlagged: false };
}

/**
 * Computes a cryptographic hash (SHA-256) of a receipt payload / data URL
 * to detect duplicate receipt submissions across payments.
 */
export async function generateReceiptHash(payload: string): Promise<string> {
  if (!payload) return '';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      // Use middle chunk + length if large to ensure speed and uniqueness
      const sample = payload.length > 50000 
        ? payload.substring(0, 15000) + payload.length + payload.substring(payload.length - 15000)
        : payload;
      const encoder = new TextEncoder();
      const data = encoder.encode(sample);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (err) {
    console.warn('SubtleCrypto hash fallback:', err);
  }

  // Fallback simple hash for environments without crypto.subtle
  let hash = 0;
  for (let i = 0; i < payload.length; i++) {
    hash = (hash << 5) - hash + payload.charCodeAt(i);
    hash |= 0;
  }
  return `hash-${Math.abs(hash)}-len${payload.length}`;
}

/**
 * Stable deterministic pseudo-random ranking function.
 * Computes a stable rank for an ad based on date and ad ID so pagination
 * remains deterministic and consistent throughout a user session.
 */
export function computeStableAdRank(adId: string, createdAt: number): number {
  // Rotate bucket daily so order varies by day deterministically
  const dayBucket = Math.floor(Date.now() / (24 * 60 * 60 * 1000));
  let hash = dayBucket;
  const str = adId + createdAt;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 1000000007;
  }
  return hash;
}

/**
 * Sanitizes an Ad before returning it to public/unauthorized viewers:
 * 1. Never exposes managementCode publicly.
 * 2. Never exposes full phone numbers without authorization.
 * 3. Never exposes CV download URLs without entitlement.
 */
export function sanitizeAdForPublicViewer(
  ad: Ad,
  viewerUserId?: string | null,
  hasEntitlement = false,
  isAdmin = false
): Ad {
  const isOwner = Boolean(viewerUserId && ad.userId && viewerUserId === ad.userId);
  const canViewSensitive = isAdmin || isOwner || hasEntitlement;

  const sanitized: Ad = {
    ...ad,
    // Management code is STRICTLY private to the owner and admin
    managementCode: isOwner || isAdmin ? ad.managementCode : ''
  };

  if (!canViewSensitive) {
    // Mask phone number for public
    if (ad.phone) {
      sanitized.phone = ad.phone.slice(0, 4) + '•••••••';
    }
    if (ad.rawPhone) {
      sanitized.rawPhone = '07•••••••••';
    }
    // Conceal CV URL for public, keeping only boolean indicator and file name
    if (ad.cvUrl) {
      sanitized.cvUrl = undefined;
    }
    // Conceal receipt URL
    sanitized.receiptUrl = undefined;
  }

  return sanitized;
}
