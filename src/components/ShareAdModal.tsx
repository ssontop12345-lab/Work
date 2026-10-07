import React, { useState } from 'react';
import { Ad } from '../types';
import { 
  X, 
  Share2, 
  Copy, 
  Check, 
  MessageCircle, 
  Send, 
  Facebook, 
  Globe 
} from 'lucide-react';

interface ShareAdModalProps {
  ad: Ad | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ShareAdModal: React.FC<ShareAdModalProps> = ({
  ad,
  isOpen,
  onClose
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen || !ad) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://souq.iq';
  const sharePath = ad.type === 'job' ? `/job/${ad.id}` : `/seeker/${ad.id}`;
  const shareUrl = `${origin}${sharePath}`;

  const isJob = ad.type === 'job';
  const shareTitle = `${isJob ? 'فرصة عمل:' : 'باحث عن عمل:'} ${ad.title}`;
  const shareSummary = `${shareTitle} — ${ad.province} (${ad.district}) عبر منصة سوق الشغل`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      const input = document.getElementById('share-url-input') as HTMLInputElement;
      if (input) {
        input.select();
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareSummary,
          url: shareUrl
        });
      } catch {
        // User cancelled or unsupported
      }
    } else {
      handleCopyLink();
    }
  };

  const whatsappShareUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `${shareSummary}\n\nرابط الإعلان:\n${shareUrl}`
  )}`;

  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(
    shareUrl
  )}&text=${encodeURIComponent(shareSummary)}`;

  const facebookShareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    shareUrl
  )}`;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative text-right space-y-5"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2 text-slate-800">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">مشاركة الإعلان</h3>
              <p className="text-xs text-slate-500">شارك هذا الإعلان عبر شبكات التواصل والروابط المباشرة</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Ad summary snippet */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
              isJob ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'
            }`}>
              {isJob ? 'وظيفة شاغرة' : 'سيرة ذاتية'}
            </span>
            <span className="text-xs font-bold text-slate-800 truncate">{ad.title}</span>
          </div>
          <p className="text-xs text-slate-500 line-clamp-2">
            {ad.description}
          </p>
          <div className="text-[11px] text-slate-400 pt-1">
            📍 {ad.province} — {ad.district}
          </div>
        </div>

        {/* Social Share Buttons */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 block">
            المشاركة السريعة عبر التطبيقات:
          </label>
          <div className="grid grid-cols-3 gap-2">
            {/* WhatsApp */}
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs transition-colors"
            >
              <MessageCircle className="w-5 h-5 text-emerald-600" />
              <span>واتساب</span>
            </a>

            {/* Telegram */}
            <a
              href={telegramShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 font-bold text-xs transition-colors"
            >
              <Send className="w-5 h-5 text-sky-600" />
              <span>تيليغرام</span>
            </a>

            {/* Facebook */}
            <a
              href={facebookShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-bold text-xs transition-colors"
            >
              <Facebook className="w-5 h-5 text-blue-600" />
              <span>فيسبوك</span>
            </a>
          </div>
        </div>

        {/* Copy Link Input */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 block">
            رابط الإعلان المباشر:
          </label>
          <div className="flex items-center gap-2">
            <input
              id="share-url-input"
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-600 font-mono text-left select-all focus:outline-hidden focus:border-emerald-500"
            />
            <button
              onClick={handleCopyLink}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition-colors ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ</span>
                </>
              )}
            </button>
          </div>
          {copied && (
            <p className="text-xs text-emerald-600 font-bold animate-in fade-in">
              ✓ تم نسخ رابط الإعلان إلى الحافظة بنجاح!
            </p>
          )}
        </div>

        {/* Native Mobile Share if supported */}
        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <button
            onClick={handleNativeShare}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <Globe className="w-4 h-4 text-slate-600" />
            <span>مشاركة عبر قائمة تطبيقات الهاتف</span>
          </button>
        )}

        <div className="text-[11px] text-slate-400 text-center border-t border-slate-100 pt-3">
          🔒 هذا الرابط آمن وعام ولا يحتوي على أي بيانات شخصية أو رموز إدارة خاصة.
        </div>
      </div>
    </div>
  );
};
