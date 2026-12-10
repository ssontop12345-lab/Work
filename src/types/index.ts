export type AdType = 'job' | 'seeker';

export type AdStatus = 'pending' | 'approved' | 'rejected' | 'expired';

export type JobVacancyStatus = 'open' | 'closed' | 'hired';

export type PhoneVerificationStatus = 'unverified' | 'verified_by_otp' | 'verified_manually';

export type ApplicationStatus = 'submitted' | 'under_review' | 'accepted' | 'rejected' | 'withdrawn';

export type UserModerationStatus = 'active' | 'restricted' | 'blocked';

export type UserRole = 'admin' | 'moderator' | 'user';

export interface AdRevision {
  timestamp: number;
  title: string;
  description: string;
  requirements?: string;
  phone?: string;
  salary?: string;
  workType?: string;
}

export interface Ad {
  id: string;
  type: AdType;
  status: AdStatus;
  rejectReason?: string;
  
  // Vacancy status for employer ads
  vacancyStatus?: JobVacancyStatus;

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
  phoneVerificationStatus?: PhoneVerificationStatus;
  managementCode: string; // unique private code e.g. SQ-XXXXXX (generated once, never public)
  
  // Payment info for publishing (3,000 IQD for jobs / 1,500 IQD for seekers)
  fee?: number;
  paymentStatus?: 'pending' | 'approved' | 'rejected';
  paymentOrderNumber?: string;
  payerName?: string;
  receiptUrl?: string;
  receiptHash?: string;

  // Owner info (linked Google Account)
  userId?: string;
  userEmail?: string;
  userName?: string;

  // Audit, revisions & policy
  previousVersions?: AdRevision[];
  isDiscriminatoryFlagged?: boolean;
  confirmedAge18?: boolean;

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
  phoneNumber?: string;
  phoneVerified?: boolean;
  role: UserRole;
  status?: UserModerationStatus;
  accountStatus?: 'active' | 'suspended';
  createdAt: number;
  updatedAt?: number;
  lastLoginAt: number;
  adsCount?: number;
  savedAds?: string[];
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'ad_approved' | 'ad_rejected' | 'payment_confirmed' | 'payment_rejected' | 'new_applicant' | 'application_status' | 'system';
  relatedId?: string;
  read: boolean;
  createdAt: number;
}

export interface ApplicantProfileSnapshot {
  name: string;
  phone?: string;
  qualification?: string;
  experience?: string;
  skills?: string;
  description?: string;
  hasCv: boolean;
  cvFileName?: string;
}

export interface Application {
  id: string;
  adId: string;
  jobTitle: string;
  jobOwnerId?: string;
  employerPhone: string;
  employerCode?: string;
  applicantUserId?: string;
  applicantName: string;
  applicantPhone: string;
  qualification: string;
  experience: string;
  skills: string;
  notes?: string;
  cvUrl?: string;
  cvFileName?: string;
  profileSnapshot?: ApplicantProfileSnapshot;
  orderNumber?: string;
  receiptUrl?: string;
  receiptHash?: string;
  paymentStatus?: 'pending' | 'approved' | 'rejected';
  status: ApplicationStatus;
  statusUpdatedAt?: number;
  statusNotes?: string;
  createdAt: number;
  appliedAt?: number;
}

export interface UserWallet {
  userId: string;
  userEmail?: string;
  userName?: string;
  balance: number; // in Iraqi Dinars (IQD)
  contactCredits: number;
  applyCredits: number;
  createdAt?: number;
  updatedAt: number;
}

export type WalletTransactionType =
  | 'wallet_topup'
  | 'ad_publish'
  | 'job_application'
  | 'contact_credit_purchase'
  | 'contact_usage'
  | 'refund'
  | 'admin_credit'
  | 'admin_debit'
  | 'adjustment'
  | 'credit_purchase'
  | 'contact_unlock'
  | 'job_apply';

export interface WalletTransaction {
  id: string;
  userId: string;
  type: WalletTransactionType;
  amount: number; // in Iraqi Dinars (IQD)
  balanceBefore?: number;
  balanceAfter?: number;
  creditsDelta?: number;
  creditType?: 'contact' | 'apply';
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  referenceId?: string; // e.g. orderNumber, adId, paymentId
  relatedTargetId?: string; // backward compat
  description?: string;
  notes?: string;
  performedBy?: string; // 'user' | admin email / uid
  createdAt: number;
}

export interface ContactEntitlement {
  id: string; // ${userId}_${workerAdId}
  userId: string;
  workerAdId: string;
  unlockedAt: number;
}

export interface RefundRecord {
  id: string;
  originalPaymentId?: string;
  userId: string;
  userName?: string;
  amountOrCredits: number;
  type: 'money' | 'contact_credit' | 'apply_credit';
  reason: string;
  adminEmail: string;
  createdAt: number;
}

export interface BalanceRecord {
  managementCode: string;
  userId?: string;
  phone?: string;
  contactCredits: number; // for employer: 1 credit = 1 contact unlock
  applyCredits: number;   // for seeker: 1 credit = 1 job application
  updatedAt: number;
}

export interface BalanceTransaction {
  id: string;
  managementCode: string;
  userId?: string;
  type: 'contact_credit' | 'apply_credit';
  amount: number;
  reason: string;
  createdAt: number;
}

export type PaymentMethodType = 
  | 'zain_cash' 
  | 'qi_card' 
  | 'supercell' 
  | 'fastpay' 
  | 'asiacell' 
  | 'cash_transfer' 
  | 'wallet_balance'
  | 'other';

export type JobAlertFrequency = 'instant' | 'daily' | 'weekly';

export interface JobAlert {
  id: string;
  email: string;
  keyword?: string;
  jobType?: string;
  province?: string;
  district?: string;
  minSalary?: number;
  frequency: JobAlertFrequency;
  active: boolean;
  userId?: string;
  userName?: string;
  createdAt: number;
  updatedAt?: number;
  lastNotifiedAt?: number;
  matchCount?: number;
}

export interface PaymentRecord {
  id: string;
  orderNumber: string; // e.g. PAY-482910
  userId?: string;
  userEmail?: string;
  userName: string;
  phone: string;
  operationType: 'publish_ad' | 'additional_publish' | 'contact_credit' | 'apply_credit' | 'wallet_topup';
  amount: number; // in Iraqi Dinars (IQD)
  paymentMethod?: PaymentMethodType;
  senderPhone?: string;
  transferNumber?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  managementCode?: string;
  adId?: string;
  receiptUrl?: string; // image screenshot / PDF
  receiptHash?: string;
  isDuplicateSuspect?: boolean;
  notes?: string;
  createdAt: number;
  reviewedAt?: number;
  reviewedBy?: string;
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
  reporterUserId?: string;
  reporterIpOrFingerprint?: string;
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
