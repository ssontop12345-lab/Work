import { Ad, PlatformSettings, PublishCode } from '../types';
import { PRICING_CONFIG } from '../config/pricing';

export const INITIAL_SETTINGS: PlatformSettings = {
  freePublishForEmployers: false,
  employerPublishingFee: PRICING_CONFIG.EMPLOYER_PUBLISHING_FEE, // 3000 IQD
  seekerPublishingFee: PRICING_CONFIG.JOB_SEEKER_PUBLISHING_FEE,   // 1500 IQD
  publishingFee: PRICING_CONFIG.EMPLOYER_PUBLISHING_FEE,
  contactCreditsFee: PRICING_CONFIG.EMPLOYER_CONTACT_CREDITS_FEE, // 3000 IQD
  applyCreditFee: PRICING_CONFIG.JOB_APPLICATION_FEE,             // 1500 IQD
  adminWhatsapp: '07859918520',
  paymentMethodsText: 'ماستركارد (Mastercard)',
  paymentAccountNumber: '8785305940',
  platformNotice: 'أهلاً بكم في منصة سوق الشغل العراقية. جميع الإعلانات تخضع للتحقق والتدقيق اليدوي وتدوم 14 يوماً من تاريخ النشر.'
};

// No fake public ads. Real ads are populated as users publish or admin creates.
export const INITIAL_ADS: Ad[] = [];

export const INITIAL_PUBLISH_CODES: PublishCode[] = [];
