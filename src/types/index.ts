export type AdType = 'job' | 'seeker';

export type AdStatus = 'pending' | 'approved' | 'rejected' | 'expired';

export interface Ad {
  id: string;
  type: AdType;
  status: AdStatus;
  rejectReason?: string;
  
  // Job fields
  title: string;
  organizationName?: string;
  requirements?: string;
  salary?: string;
  workType?: string;
  
  // Seeker fields
  seekerName?: string;
  qualification?: string;
  graduationYear?: string;
  experienceYears?: string;
  skills?: string[];
  cvUrl?: string; // base64 or storage url
  cvFileName?: string;

  // Shared fields
  province: string;
  district: string;
  jobType: string;
  description: string;
  phone: string; // normalized international format: 9647XXXXXXXXX
  rawPhone: string; // original entered: 07XXXXXXXXX
  managementCode: string; // unique private code e.g. SQ-XXXXXX (generated once, never public)
  
  // Payment info for publishing (3,000 IQD for jobs / 1,500 IQD for seekers)
  fee?: number;
  paymentStatus?: 'pending' | 'approved' | 'rejected';
  paymentOrderNumber?: string;
  payerName?: string;
  receiptUrl?: string;

  // Owner info (linked Google Account)
  userId?: string;
  userEmail?: string;
  userName?: string;

  createdAt: number;
  publishedAt?: number;
  expiresAt?: number;
  viewsCount?: number;
  applicantsCount?: number;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  role: 'admin' | 'user';
  createdAt: number;
  lastLoginAt: number;
  adsCount?: number;
}

export interface Application {
  id: string;
  adId: string;
  jobTitle: string;
  employerPhone: string;
  employerCode?: string;
  applicantName: string;
  applicantPhone: string;
  qualification: string;
  experience: string;
  skills: string;
  notes?: string;
  cvUrl?: string;
  cvFileName?: string;
  orderNumber?: string;
  receiptUrl?: string;
  paymentStatus?: 'pending' | 'approved' | 'rejected';
  createdAt: number;
  appliedAt?: number;
}

export interface BalanceRecord {
  managementCode: string;
  phone?: string;
  contactCredits: number; // for employer: 1 credit = 1 contact unlock
  applyCredits: number;   // for seeker: 1 credit = 1 job application
  updatedAt: number;
}

export interface BalanceTransaction {
  id: string;
  managementCode: string;
  type: 'contact_credit' | 'apply_credit';
  amount: number;
  reason: string;
  createdAt: number;
}

export interface PaymentRecord {
  id: string;
  orderNumber: string; // e.g. PAY-482910
  userName: string;
  phone: string;
  operationType: 'publish_ad' | 'additional_publish' | 'contact_credit' | 'apply_credit';
  amount: number; // in Iraqi Dinars (IQD)
  status: 'pending' | 'approved' | 'rejected';
  managementCode?: string;
  adId?: string;
  receiptUrl?: string; // image screenshot / PDF
  notes?: string;
  createdAt: number;
  reviewedAt?: number;
}

export interface PublishCode {
  code: string;
  status: 'unused' | 'used';
  createdAt: number;
  usedAt?: number;
  linkedAdId?: string;
}

export interface Report {
  id: string;
  adId: string;
  adTitle: string;
  reason: 'fake' | 'misleading' | 'inappropriate' | 'unreal_job' | 'duplicate' | 'other';
  details?: string;
  createdAt: number;
  status: 'pending' | 'dismissed' | 'resolved';
}

export interface AuditLog {
  id: string;
  action: string;
  targetId?: string;
  targetTitle?: string;
  adminEmail?: string;
  details?: string;
  createdAt: number;
}

export interface PlatformSettings {
  freePublishForEmployers: boolean;
  employerPublishingFee: number; // 3000 IQD default (لديّ وظيفة)
  seekerPublishingFee: number;   // 1500 IQD default (أبحث عن عمل)
  publishingFee?: number;        // Legacy fallback
  contactCreditsFee: number;     // 3000 IQD default
  applyCreditFee: number;        // 1500 IQD default (تقديم على وظيفة)
  adminWhatsapp: string;
  paymentMethodsText: string;
  paymentAccountNumber: string;
  platformNotice: string;
}
