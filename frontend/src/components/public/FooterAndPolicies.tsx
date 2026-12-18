import { useState } from 'react';
import { Calendar, Instagram, Mail, MessageCircle, X } from 'lucide-react';
import { SiteSettings } from '../../types';
import { BrandMark } from '../BrandMark';
import { PREMIUM_PACK_PRICE, STANDARD_PACK_PRICE } from '../../data/plans';
import { buildWhatsAppUrl, isSafeHttpUrl } from '../../lib/formatters';

interface FooterAndPoliciesProps {
  settings: SiteSettings;
  onStartBooking: () => void;
}

type PolicyType = 'cancellation' | 'privacy' | 'terms' | null;

export function FooterAndPolicies({ settings, onStartBooking }: FooterAndPoliciesProps) {
  const [policyModal, setPolicyModal] = useState<PolicyType>(null);
  const stdPrice = settings.session_charge_inr || STANDARD_PACK_PRICE;

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsapp_number,
    'Hello Chanchal! I would like to know more about career guidance sessions.'
  );

  const instagramHref = isSafeHttpUrl(settings.instagram_url)
    ? settings.instagram_url
    : 'https://www.instagram.com/9to5withchanchal/';

  const policyTitle =
    policyModal === 'cancellation'
      ? 'Cancellation & Rescheduling Policy'
      : policyModal === 'privacy'
      ? 'Privacy Policy'
      : 'Terms of Service';

  const policyBody =
    policyModal === 'cancellation'
      ? settings.cancellation_policy
      : policyModal === 'privacy'
      ? settings.privacy_policy
      : settings.terms_of_service;

  return (
    <>
      <footer className="border-t border-white/10 bg-[var(--navy)] py-12 text-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 border-b border-white/10 pb-8 md:grid-cols-3">
            <div>
              <BrandMark brandName={settings.brand_name} logoUrl={settings.logo_url} dark />
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/75">
                Structured 1-on-1 career guidance, resume mentorship, and interview confidence for
                students, freshers, and working professionals.
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="mb-2 font-bold text-[var(--gold)]">Contact &amp; Booking</div>
              {settings.contact_email && (
                <a
                  href={`mailto:${settings.contact_email}`}
                  className="flex items-center gap-2 text-white/80 hover:text-white"
                >
                  <Mail size={15} className="text-[var(--gold)]" />
                  {settings.contact_email}
                </a>
              )}
              <button
                type="button"
                onClick={onStartBooking}
                className="flex cursor-pointer items-center gap-2 text-white/80 hover:text-white"
              >
                <Calendar size={15} className="text-[var(--gold)]" />
                Book 1-on-1 Session (₹{stdPrice} / ₹{PREMIUM_PACK_PRICE})
              </button>
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-white/80 hover:text-white"
              >
                <Instagram size={15} className="text-[var(--gold)]" />
                @9to5withChanchal
              </a>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="mb-2 font-bold text-[var(--gold)]">Policies</div>
              <button
                type="button"
                onClick={() => setPolicyModal('privacy')}
                className="block cursor-pointer text-white/80 hover:text-white"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setPolicyModal('terms')}
                className="block cursor-pointer text-white/80 hover:text-white"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => setPolicyModal('cancellation')}
                className="block cursor-pointer text-white/80 hover:text-white"
              >
                Cancellation &amp; Rescheduling Policy
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 pt-6 text-xs text-white/65 sm:flex-row">
            <span>
              © {new Date().getFullYear()} {settings.brand_name}. All rights reserved.
            </span>
            <span>
              Career guidance does not guarantee employment or placement. Charges are clearly
              disclosed prior to payment.
            </span>
          </div>
        </div>
      </footer>

      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp Inquiry"
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-bold text-white shadow-lg transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 sm:bottom-5 sm:right-5 sm:text-sm"
        >
          <MessageCircle size={17} />
          <span>WhatsApp Inquiry</span>
        </a>
      ) : (
        <button
          type="button"
          onClick={onStartBooking}
          aria-label="Enquire Now"
          className="fixed bottom-4 right-4 z-40 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--navy)] px-4 py-3 text-xs font-bold text-white shadow-lg transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--navy-light)] sm:bottom-5 sm:right-5 sm:text-sm"
        >
          <MessageCircle size={17} className="text-[var(--gold)]" />
          <span>Enquire Now</span>
        </button>
      )}

      {policyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--navy)]/50 p-4 backdrop-blur-xs">
          <div className="animate-modal-in relative w-full max-w-lg rounded-2xl border border-[var(--border)] bg-white p-6 shadow-2xl md:p-8">
            <button
              type="button"
              onClick={() => setPolicyModal(null)}
              className="absolute right-4 top-4 cursor-pointer rounded-full p-2 text-[var(--muted)] hover:bg-[var(--ivory)]"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <h3 className="font-display mb-3 text-2xl font-semibold text-[var(--navy)]">
              {policyTitle}
            </h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--muted)]">
              {policyBody}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
