import { useEffect, useState } from 'react';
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

const NAV_LINKS = [
  { id: 'plans', label: 'Plans', mobileLabel: 'Session Plans (₹149 / ₹249)' },
  { id: 'about', label: 'About', mobileLabel: 'Meet Chanchal' },
  { id: 'schedule', label: 'Book Session', mobileLabel: 'Book Your Session' },
  { id: 'services', label: 'Services', mobileLabel: 'How We Help' },
  { id: 'jobs', label: 'Job Reels', mobileLabel: 'Job Reels & Updates' },
  { id: 'reviews', label: 'Reviews', mobileLabel: 'Client Reviews' },
  { id: 'faq', label: 'FAQs', mobileLabel: 'FAQs' },
];

export function Navbar({ settings, currentUser, onStartBooking }: NavbarProps) {
  const [open, setOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const sectionIds = ['plans', 'about', 'schedule', 'services', 'jobs', 'reviews', 'faq'];
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      setScrollProgress(docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0);

      let current = '';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 140 && rect.bottom > 140) {
          current = id;
          break;
        }
      }
      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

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
        <div className="flex items-center justify-center gap-2 border-b border-white/10 bg-[var(--navy)] px-3 py-1.5 text-[11px] text-white sm:gap-3 sm:px-4 sm:py-2 sm:text-xs">
          <p className="truncate font-medium tracking-wide">
            <span className="font-bold text-[var(--gold)]">LIVE 1:1 MENTORSHIP</span>
            <span className="mx-1.5 text-white/40 sm:mx-2">·</span>
            <span className="hidden sm:inline">Career Guidance, Resume &amp; Interview Prep Starting at </span>
            <span className="sm:hidden">Sessions at </span>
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

      <header className="sticky top-0 z-40 h-[62px] border-b border-[var(--border)] bg-[rgba(250,249,246,0.96)] backdrop-blur-md sm:h-[72px]">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          {/* Zone 1: Brand */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              closeAndScroll('home');
            }}
            aria-label={`${settings.brand_name} Home`}
            className="shrink-0"
          >
            <BrandMark brandName={settings.brand_name} logoUrl={settings.logo_url} />
          </a>

          {/* Zone 2: Single-line Navigation with active scroll-spy */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-5 text-[13px] font-semibold text-[var(--charcoal)] md:flex lg:gap-6"
          >
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    closeAndScroll(link.id);
                  }}
                  className={`relative whitespace-nowrap py-1 transition hover:text-[var(--navy)] ${
                    isActive ? 'font-bold text-[var(--navy)]' : ''
                  }`}
                >
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[var(--gold)] transition-transform duration-200 ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Instagram + Primary Action + Mobile Trigger */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <a
              href={instagramHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Follow on Instagram"
              title="Follow @9to5withChanchal on Instagram"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-white text-[var(--charcoal)] transition hover:border-[var(--gold)] hover:bg-[var(--gold-soft)]/50 hover:text-[var(--navy)] sm:inline-flex"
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
              className="inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[var(--navy)] px-3 py-2 text-[11px] font-bold text-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--navy-light)] sm:px-4 sm:py-2.5 sm:text-[13px]"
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

        {/* Reading / Scroll Progress Bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-transparent"
        >
          <div
            className="h-full bg-gradient-to-r from-[var(--navy)] via-[var(--gold)] to-[var(--gold)] transition-[width] duration-150 ease-out"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        {/* Mobile Drawer Backdrop + Menu */}
        {open && (
          <>
            <div
              onClick={() => setOpen(false)}
              aria-hidden="true"
              className="fixed inset-x-0 top-[62px] bottom-0 z-30 bg-[var(--navy)]/40 backdrop-blur-[2px] md:hidden"
            />
            <div className="animate-modal-in relative z-40 border-b border-[var(--border)] bg-white px-4 py-4 shadow-xl md:hidden">
              <div className="flex flex-col gap-1">
                {NAV_LINKS.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        closeAndScroll(item.id);
                      }}
                      className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-[var(--lavender)] font-bold text-[var(--navy)]'
                          : 'text-[var(--navy)] hover:bg-[var(--ivory)]'
                      }`}
                    >
                      {item.mobileLabel}
                    </a>
                  );
                })}
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--navy)] hover:bg-[var(--ivory)]"
                >
                  <Instagram size={16} className="text-[var(--gold-text)]" />
                  Follow @9to5withChanchal
                </a>
                <Link
                  to={currentUser ? '/account' : '/login'}
                  onClick={() => setOpen(false)}
                  className="mt-1 inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-3 py-2.5 text-sm font-bold text-[var(--navy)]"
                >
                  <User size={15} />
                  {currentUser
                    ? `My Account (${currentUser.full_name.split(' ')[0]})`
                    : 'Sign In / Create Account'}
                </Link>
              </div>
            </div>
          </>
        )}
      </header>
    </>
  );
}
