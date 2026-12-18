import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Menu, User, X } from 'lucide-react';
import { SiteSettings, UserAccount } from '../../types';
import { BrandMark } from '../BrandMark';
import { isSafeHttpUrl } from '../../lib/formatters';

interface NavbarProps {
  settings: SiteSettings;
  currentUser: UserAccount | null;
  onStartBooking: () => void;
}

export function Navbar({ settings, currentUser, onStartBooking }: NavbarProps) {
  const [open, setOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const closeAndScroll = (id: string) => {
    setOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const instagramHref = isSafeHttpUrl(settings.instagram_url)
    ? settings.instagram_url
    : 'https://www.instagram.com/9to5withchanchal/';

  return (
    <>
      {!bannerDismissed && (
        <div className="bg-[var(--navy)] px-4 py-2 text-xs text-white flex items-center justify-center gap-3 border-b border-white/10">
          <p className="truncate font-medium tracking-wide">
            <span className="font-bold text-[var(--gold)]">LIVE 1:1 MENTORSHIP</span>
            <span className="mx-2 text-white/40">·</span>
            Career Guidance, Resume &amp; Interview Prep Starting at{' '}
            <span className="font-mono-num font-bold text-[var(--gold)]">
              ₹149 &amp; ₹249
            </span>
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="shrink-0 cursor-pointer text-white/70 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 h-[72px] border-b border-[var(--border)] bg-[rgba(250,249,246,0.94)] backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Zone 1: Brand */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              closeAndScroll('home');
            }}
            aria-label={`${settings.brand_name} Home`}
          >
            <BrandMark brandName={settings.brand_name} logoUrl={settings.logo_url} />
          </a>

          {/* Zone 2: Single-line Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-5 text-[13px] font-semibold text-[var(--charcoal)] md:flex lg:gap-7"
          >
            <a
              href="#plans"
              onClick={(e) => {
                e.preventDefault();
                closeAndScroll('plans');
              }}
              className="whitespace-nowrap transition hover:text-[var(--navy)] hover:underline decoration-[var(--gold)] decoration-2 underline-offset-4"
            >
              Packs &amp; Pricing
            </a>
            <a
              href="#services"
              onClick={(e) => {
                e.preventDefault();
                closeAndScroll('services');
              }}
              className="whitespace-nowrap transition hover:text-[var(--navy)] hover:underline decoration-[var(--gold)] decoration-2 underline-offset-4"
            >
              How We Help
            </a>
            <a
              href="#schedule"
              onClick={(e) => {
                e.preventDefault();
                closeAndScroll('schedule');
              }}
              className="whitespace-nowrap transition hover:text-[var(--navy)] hover:underline decoration-[var(--gold)] decoration-2 underline-offset-4"
            >
              Book Session
            </a>
            <a
              href="#jobs"
              onClick={(e) => {
                e.preventDefault();
                closeAndScroll('jobs');
              }}
              className="whitespace-nowrap transition hover:text-[var(--navy)] hover:underline decoration-[var(--gold)] decoration-2 underline-offset-4"
            >
              Job Reels
            </a>
            <a
              href="#reviews"
              onClick={(e) => {
                e.preventDefault();
                closeAndScroll('reviews');
              }}
              className="whitespace-nowrap transition hover:text-[var(--navy)] hover:underline decoration-[var(--gold)] decoration-2 underline-offset-4"
            >
              Reviews
            </a>
            <a
              href="#faq"
              onClick={(e) => {
                e.preventDefault();
                closeAndScroll('faq');
              }}
              className="whitespace-nowrap transition hover:text-[var(--navy)] hover:underline decoration-[var(--gold)] decoration-2 underline-offset-4"
            >
              FAQs
            </a>
          </nav>

          {/* Zone 3: Instagram + Primary Action + Mobile Trigger */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <a
              href={instagramHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow on Instagram"
              title="Follow @9to5withChanchal on Instagram"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-white text-[var(--charcoal)] transition hover:border-[var(--gold)] hover:bg-[var(--gold-soft)]/50 hover:text-[var(--navy)]"
            >
              <Instagram size={17} />
            </a>

            <Link
              to={currentUser ? '/account' : '/login'}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-xs font-bold text-[var(--navy)] transition hover:border-[var(--gold)] hover:bg-[var(--ivory)] sm:inline-flex"
            >
              <User size={14} />
              {currentUser ? 'My Account' : 'Sign In'}
            </Link>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onStartBooking();
              }}
              className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[var(--navy)] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--navy-light)] sm:px-4 sm:py-2.5 sm:text-[13px]"
            >
              Book from ₹149
            </button>

            <button
              type="button"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[var(--border)] bg-white text-[var(--navy)] md:hidden"
              onClick={() => setOpen((prev) => !prev)}
              aria-label="Toggle navigation"
              aria-expanded={open}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {open && (
          <div className="border-b border-[var(--border)] bg-white px-5 py-4 shadow-lg md:hidden">
            <div className="flex flex-col gap-1">
              {[
                { id: 'plans', label: 'Packs & Pricing (₹149 / ₹249)' },
                { id: 'services', label: 'How We Help' },
                { id: 'schedule', label: 'Book Your Session' },
                { id: 'jobs', label: 'Job Reels & Updates' },
                { id: 'reviews', label: 'Candidate Reviews' },
                { id: 'faq', label: 'FAQs' },
              ].map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    closeAndScroll(item.id);
                  }}
                  className="rounded-lg px-2 py-2.5 text-sm font-semibold text-[var(--navy)] hover:bg-[var(--ivory)]"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to={currentUser ? '/account' : '/login'}
                onClick={() => setOpen(false)}
                className="mt-1 inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--ivory)] px-3 py-2.5 text-sm font-bold text-[var(--navy)]"
              >
                <User size={15} />
                {currentUser ? `My Account (${currentUser.full_name.split(' ')[0]})` : 'Sign In / Create Account'}
              </Link>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
