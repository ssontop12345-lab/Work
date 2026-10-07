import { PlatformSettings } from '../types';

/**
 * Centralized Pricing Configuration for "سوق الشغل"
 * 
 * Rules:
 * 1. Employer ad publishing ("لديّ وظيفة"): 3,000 IQD
 * 2. Job seeker ad publishing ("أبحث عن عمل"): 1,500 IQD
 * 3. Job application ("تقديم على وظيفة"): 1,500 IQD per application
 * 4. Browsing: Always Free
 * 5. Employer contact credits: 3,000 IQD for 2 credits (unchanged)
 */
export const PRICING_CONFIG = {
  EMPLOYER_PUBLISHING_FEE: 3000,
  JOB_SEEKER_PUBLISHING_FEE: 1500,
  JOB_APPLICATION_FEE: 1500,
  EMPLOYER_CONTACT_CREDITS_FEE: 3000,
} as const;

export const EMPLOYER_PUBLISHING_FEE = PRICING_CONFIG.EMPLOYER_PUBLISHING_FEE;
export const JOB_SEEKER_PUBLISHING_FEE = PRICING_CONFIG.JOB_SEEKER_PUBLISHING_FEE;
export const JOB_APPLICATION_FEE = PRICING_CONFIG.JOB_APPLICATION_FEE;
export const EMPLOYER_CONTACT_CREDITS_FEE = PRICING_CONFIG.EMPLOYER_CONTACT_CREDITS_FEE;

/**
 * Formats a number to Iraqi Dinar representation (e.g., "3,000 د.ع")
 */
export function formatIraqiDinar(amount: number): string {
  return `${amount.toLocaleString('ar-IQ')} د.ع`;
}

/**
 * Standard public copy strings
 */
export const PRICING_COPY = {
  EMPLOYER_PUBLISH: 'انشر فرصتك بـ 3,000 د.ع',
  JOB_SEEKER_PUBLISH: 'انشر إعلانك بـ 1,500 د.ع',
  JOB_APPLICATION: 'رسوم التقديم: 1,500 د.ع',
  BROWSING_FREE: 'تصفح الإعلانات والوظائف مجاني بالكامل',
} as const;

/**
 * Returns the publishing fee in IQD based on ad type:
 * - 'job': 3,000 IQD
 * - 'seeker': 1,500 IQD
 */
export function getPublishingFee(
  type: 'job' | 'seeker',
  settings?: Partial<PlatformSettings> | null
): number {
  if (type === 'job') {
    return settings?.employerPublishingFee ?? settings?.publishingFee ?? PRICING_CONFIG.EMPLOYER_PUBLISHING_FEE;
  }
  return settings?.seekerPublishingFee ?? PRICING_CONFIG.JOB_SEEKER_PUBLISHING_FEE;
}

/**
 * Returns the application fee in IQD for job seekers applying to jobs.
 * Standard: 1,500 IQD
 */
export function getJobApplicationFee(settings?: Partial<PlatformSettings> | null): number {
  return settings?.applyCreditFee ?? PRICING_CONFIG.JOB_APPLICATION_FEE;
}

/**
 * Returns the employer contact credit fee in IQD.
 * Standard: 3,000 IQD (for 2 credits)
 */
export function getContactCreditsFee(settings?: Partial<PlatformSettings> | null): number {
  return settings?.contactCreditsFee ?? PRICING_CONFIG.EMPLOYER_CONTACT_CREDITS_FEE;
}
