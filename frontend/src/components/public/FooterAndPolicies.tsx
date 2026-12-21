import { useEffect, useState } from 'react';
import { ArrowRight, Calendar, Instagram, Mail, MessageCircle, X } from 'lucide-react';
import { SiteSettings } from '../../types';
import { BrandMark } from '../BrandMark';
import { PREMIUM_PACK_PRICE, STANDARD_PACK_PRICE } from '../../data/plans';
import { buildWhatsAppUrl, isSafeHttpUrl } from '../../lib/formatters';

interface FooterAndPoliciesProps {
  settings: SiteSettings;
  onStartBooking: () => void;
}

type PolicyType = 'cancellation' | 'privacy' | 'terms' | 'disclaimer' | null;

export function FooterAndPolicies({ settings, onStartBooking }: FooterAndPoliciesProps) {
  const [policyModal, setPolicyModal] = useState<PolicyType>(null);
  const [inScheduleView, setInScheduleView] = useState(false);
  const stdPrice = settings.session_charge_inr || STANDARD_PACK_PRICE;

  useEffect(() => {
    if (!policyModal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPolicyModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [policyModal]);

  useEffect(() => {
    const el = document.getElementById('schedule');
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => setInScheduleView(Boolean(entries[0]?.isIntersecting)),
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsapp_number,
    'Hello Chanchal! I would like to know more about career guidance sessions.'
  );

  const instagramHref = isSafeHttpUrl(settings.instagram_url)
    ? settings.instagram_url
    : 'https://www.instagram.com/9to5withchanchal/';

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const policyTitle =
    policyModal === 'cancellation'
      ? 'Cancellation & Refund Policy'
      : policyModal === 'privacy'
      ? 'Privacy Policy'
      : policyModal === 'disclaimer'
      ? 'Disclaimer'
      : 'Terms & Conditions';

  const policyBody =
    policyModal === 'cancellation'
      ? settings.cancellation_policy
      : policyModal === 'privacy'
      ? settings.privacy_policy
      : policyModal === 'disclaimer'
      ? `${settings.brand_name} provides 1-on-1 career guidance, resume review, interview preparation, and curated job update information purely for educational and mentorship purposes.\n\nCareer guidance sessions do not guarantee employment, interviews, or job placement. Final hiring decisions are made solely by respective employers. Please verify job posting eligibility and application details directly on the employer's official portal before applying.`
      : settings.terms_of_service;

  return (
    <>
      <footer className="border-t border-white/10 bg-[var(--navy)] pb-24 pt-12 text-white sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-b border-white/10 pb-8 md:grid-cols-12">
            {/* Brand + Socials */}
            <div className="col-span-2 md:col-span-4">
              <BrandMark brandName={settings.brand_name} logoUrl={settings.logo_url} dark />
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/75">
                Career Guidance | Resume | Interview Prep. Helping students, freshers &amp;
                professionals build confident careers.
              </p>
              <div className="mt-4 flex items-center gap-2.5">
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/5 text-white/85 transition hover:border-[var(--gold)] hover:text-[var(--gold)]"
                >
                  <Instagram size={16} />
                </a>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/5 text-white/85 transition hover:border-emerald-400 hover:text-emerald-400"
                  >
                    <MessageCircle size={16} />
                  </a>
                )}
              </div>
            </div>

            {/* Quick Links */}
            <div className="col-span-1 space-y-2.5 text-xs md:col-span-2">
              <div className="mb-2 font-bold text-[var(--gold)]">Quick Links</div>
              {[
                { id: 'home', label: 'Home' },
                { id: 'about', label: 'About' },
                { id: 'services', label: 'Services' },
                { id: 'plans', label: 'Plans' },
                { id: 'reviews', label: 'Reviews' },
              ].map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => scrollToSection(link.id)}
                  className="block cursor-pointer text-white/80 hover:text-white"
                >
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onStartBooking}
                className="block cursor-pointer font-semibold text-[var(--gold)] hover:underline"
              >
                Book Session
              </button>
            </div>

            {/* Important Policies */}
            <div className="col-span-1 space-y-2.5 text-xs md:col-span-3">
              <div className="mb-2 font-bold text-[var(--gold)]">Important</div>
              <button
                type="button"
                onClick={() => setPolicyModal('privacy')}
                className="block cursor-pointer text-left text-white/80 hover:text-white"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setPolicyModal('terms')}
                className="block cursor-pointer text-left text-white/80 hover:text-white"
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => setPolicyModal('cancellation')}
                className="block cursor-pointer text-left text-white/80 hover:text-white"
              >
                Cancellation &amp; Refund
              </button>
              <button
                type="button"
                onClick={() => setPolicyModal('disclaimer')}
                className="block cursor-pointer text-left text-white/80 hover:text-white"
              >
                Disclaimer
              </button>
            </div>

            {/* Contact Us */}
            <div className="col-span-2 space-y-2.5 text-xs md:col-span-3">
              <div className="mb-2 font-bold text-[var(--gold)]">Contact Us</div>
              {settings.contact_email && (
                <a
                  href={`mailto:${settings.contact_email}`}
                  className="flex items-center gap-2 break-all text-white/80 hover:text-white"
                >
                  <Mail size={15} className="shrink-0 text-[var(--gold)]" />
                  <span>{settings.contact_email}</span>
                </a>
              )}
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-white/80 hover:text-white"
                >
                  <MessageCircle size={15} className="shrink-0 text-[var(--gold)]" />
                  <span>WhatsApp Support</span>
                </a>
              )}
              <button
                type="button"
                onClick={onStartBooking}
                className="flex cursor-pointer items-center gap-2 text-left text-white/80 hover:text-white"
              >
                <Calendar size={15} className="shrink-0 text-[var(--gold)]" />
                <span>Book 1:1 (₹{stdPrice} / ₹{PREMIUM_PACK_PRICE})</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 pt-6 text-center text-xs text-white/65 sm:flex-row sm:text-left">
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

      {/* Mobile Sticky Bottom Action Bar (auto-hides inside #schedule) */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-white/95 px-3 py-2.5 shadow-[0_-8px_24px_rgba(16,28,58,0.08)] backdrop-blur-md transition-transform duration-250 sm:hidden ${
          inScheduleView ? 'translate-y-full pointer-events-none' : 'translate-y-0'
        }`}
      >
        <div className="mx-auto flex max-w-md items-center gap-2.5">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp Inquiry"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs transition active:scale-95"
            >
              <MessageCircle size={19} />
            </a>
          )}
          <button
            type="button"
            onClick={onStartBooking}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--navy)] px-4 text-xs font-extrabold text-white shadow-xs transition active:scale-[0.99]"
          >
            Book 1:1 Session · ₹{stdPrice}
            <ArrowRight size={15} className="text-[var(--gold)]" />
          </button>
        </div>
      </div>

      {/* Desktop Floating Action Button */}
      {whatsappHref ? (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp Inquiry"
          className="fixed bottom-5 right-5 z-40 hidden items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-lg transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 sm:inline-flex"
        >
          <MessageCircle size={18} />
          <span>WhatsApp Inquiry</span>
        </a>
      ) : (
        <button
          type="button"
          onClick={onStartBooking}
          aria-label="Enquire Now"
          className="fixed bottom-5 right-5 z-40 hidden cursor-pointer items-center gap-2 rounded-xl bg-[var(--navy)] px-4 py-3 text-sm font-bold text-white shadow-lg ring-1 ring-[var(--gold)]/40 transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--navy-light)] sm:inline-flex"
        >
          <MessageCircle size={17} className="text-[var(--gold)]" />
          <span>Book Now</span>
        </button>
      )}

      {policyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--navy)]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={policyTitle}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPolicyModal(null);
          }}
        >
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
