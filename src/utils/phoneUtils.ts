/**
 * Iraqi phone number and utility helpers
 */

// Accepts 07XXXXXXXXX (11 digits) or +9647XXXXXXXXX or 9647XXXXXXXXX
export function validateIraqiPhone(phone: string): boolean {
  const clean = phone.replace(/[\s\-\(\)]/g, '');
  // Matches 07[3-9]XXXXXXXX (11 digits) or 9647[3-9]XXXXXXXX (12 digits) or +9647...
  return /^((\+?964)|0)?7[3-9]\d{8}$/.test(clean);
}

// Normalizes to 9647XXXXXXXXX for WhatsApp API
export function normalizeIraqiPhone(phone: string): string {
  let clean = phone.replace(/[\s\-\(\)\+]/g, '');
  if (clean.startsWith('0')) {
    clean = '964' + clean.slice(1);
  } else if (!clean.startsWith('964') && clean.startsWith('7')) {
    clean = '964' + clean;
  }
  return clean;
}

// Formats for display masked: 0770•••••••
export function maskPhone(phone: string): string {
  const normalized = normalizeIraqiPhone(phone);
  // local format: 07XX...
  const local = '0' + normalized.slice(3);
  if (local.length < 5) return '07•••••••••';
  return local.slice(0, 4) + '•••••••';
}

// Formats full local format: 07XXXXXXXXX
export function formatLocalPhone(phone: string): string {
  const normalized = normalizeIraqiPhone(phone);
  return '0' + normalized.slice(3);
}

// Build WhatsApp click link
export function buildWhatsAppLink(phone: string, text?: string): string {
  const normalized = normalizeIraqiPhone(phone);
  const encodedText = text ? encodeURIComponent(text) : '';
  return `https://wa.me/${normalized}${encodedText ? `?text=${encodedText}` : ''}`;
}

// Generate unique management code: SQ-XXXXXXXX
export function generateManagementCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = 'SQ-';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Generate unique publish code: PUB-XXXX-XXXX
export function generatePublishCodeString(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i++) {
    part1 += chars.charAt(Math.floor(Math.random() * chars.length));
    part2 += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `PUB-${part1}-${part2}`;
}

// Generate unique order/request number: REQ-XXXXXX or PAY-XXXXXX
export function generateOrderNumber(prefix = 'REQ'): string {
  const digits = '0123456789';
  let num = '';
  for (let i = 0; i < 6; i++) {
    num += digits.charAt(Math.floor(Math.random() * digits.length));
  }
  return `${prefix}-${num}`;
}
