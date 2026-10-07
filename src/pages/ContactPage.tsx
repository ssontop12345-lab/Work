import React, { useState } from 'react';
import { PlatformSettings } from '../types';
import { buildWhatsAppLink } from '../utils/phoneUtils';
import { PhoneCall, MessageCircle, Send, CheckCircle, Mail, MapPin } from 'lucide-react';

interface ContactPageProps {
  settings: PlatformSettings;
}

export const ContactPage: React.FC<ContactPageProps> = ({ settings }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const adminWhatsAppUrl = buildWhatsAppLink(
    settings.adminWhatsapp,
    `مرحباً إدارة سوق الشغل، لدي استفسار من: ${name || 'مستخدم المنصة'}...`
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const link = buildWhatsAppLink(
      settings.adminWhatsapp,
      `استفسار عبر موقع سوق الشغل:\nالاسم: ${name}\nالهاتف: ${phone}\nالرسالة: ${message}`
    );
    window.open(link, '_blank');
    setSent(true);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
          <PhoneCall className="w-4 h-4 text-emerald-600" />
          <span>الدعم الفني والاستفسارات</span>
        </div>
        <h1 className="text-3xl font-black text-slate-900">
          تواصل معنا
        </h1>
        <p className="text-slate-500 text-xs sm:text-sm">
          فريق إدارة منصة سوق الشغل في خدمتكم لمساعدتكم والإجابة على أي استفسار
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Direct WhatsApp Box */}
        <div className="md:col-span-1 bg-white rounded-2xl border border-emerald-200 p-6 shadow-xs flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MessageCircle className="w-6 h-6" />
            </div>
            
            <h2 className="text-lg font-black text-slate-900">واتساب الإدارة المباشر</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              تواصل معنا مباشرة عبر واتساب للإبلاغ عن مشكلة، إرسال وصل شحن الرصيد، أو طلب مساعدة.
            </p>

            <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-mono dir-ltr font-bold text-slate-900">07859918520</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>بغداد / تغطية جميع المحافظات</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-mono">support@souq.iq</span>
              </div>
            </div>
          </div>

          {settings.adminWhatsapp ? (
            <a
              href={adminWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-xs transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>فتح واتساب الإدارة</span>
            </a>
          ) : (
            <div className="text-center text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-200">
              يمكنكم مراسلة الإدارة عبر نموذج الاستفسار المباشر.
            </div>
          )}
        </div>

        {/* Message form */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
          
          <h2 className="text-base font-bold text-slate-900 mb-4">
            أرسل استفسارك مباشرة:
          </h2>

          {sent ? (
            <div className="text-center py-8 space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">تم فتح المحادثة بنجاح</h3>
              <p className="text-xs text-slate-500">
                شكراً لتواصلك معنا، سنرد على رسالتك في أقرب وقت.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">اسمك الكامل:</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: يوسف ماجد"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">رقم هاتفك:</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="07XXXXXXXXX"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs font-mono text-left focus:outline-hidden focus:border-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">الرسالة أو الاستفسار:</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اكتب استفسارك أو مشكلتك بالتفصيل..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs focus:outline-hidden focus:border-emerald-600 leading-relaxed"
                />
              </div>

              <button
                type="submit"
                className="bg-slate-900 hover:bg-black text-white font-bold text-xs sm:text-sm py-2.5 px-6 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>إرسال عبر واتساب</span>
              </button>
            </form>
          )}

        </div>

      </div>

    </div>
  );
};
