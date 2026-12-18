import { useState } from 'react';
import { ArrowRight, ArrowUpRight, CheckCircle2, Clock, Sparkles, Video } from 'lucide-react';
import { SiteSettings } from '../../types';
import { resolveAssetUrl } from '../../api/client';
import { DEFAULT_CHANCHAL_PORTRAIT, PREMIUM_PACK_PRICE, STANDARD_PACK_PRICE } from '../../data/plans';

interface HeroSectionProps {
  settings: SiteSettings;
  openSlotsCount: number;
  onBookClick: () => void;
  onEnquiryClick: () => void;
}

export function HeroSection({
  settings,
  openSlotsCount,
  onBookClick,
  onEnquiryClick,
}: HeroSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const portraitSrc =
    settings.profile_photo_url && !imgFailed
      ? resolveAssetUrl(settings.profile_photo_url)
      : DEFAULT_CHANCHAL_PORTRAIT;

  const stdPrice = settings.session_charge_inr || STANDARD_PACK_PRICE;
  const premPrice = PREMIUM_PACK_PRICE;

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[var(--ivory)] pb-16 pt-10 md:pb-20 md:pt-14"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 -top-24 h-[420px] w-[420px] rounded-full bg-[var(--lavender)] opacity-75 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Editorial + Navy/Gold Hero Card */}
          <div className="animate-fade-up editorial-shadow flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-white p-6 sm:p-10 lg:col-span-7 lg:p-11">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--gold)]/55 bg-[var(--gold-soft)] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[1.6px] text-[var(--navy)]">
                <Sparkles size={13} className="text-[var(--gold)]" />
                {settings.hero_tag || '1-on-1 Career Guidance'}
              </div>

              <h1
                className="font-display mb-5 font-semibold leading-[1.08] tracking-tight text-[var(--navy)]"
                style={{
                  fontSize: 'clamp(2.2rem, 4.2vw, 3.45rem)',
                  textWrap: 'balance',
                }}
              >
                {settings.hero_heading}
              </h1>

              <p className="mb-6 max-w-xl text-[15px] leading-relaxed text-[var(--muted)] sm:text-[17px]">
                {settings.hero_description}
              </p>

              {/* Session Highlight Pill */}
              <div className="mb-6 inline-flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[var(--gold)]/60 bg-[var(--ivory)] px-4 py-2.5 text-xs font-semibold text-[var(--navy)]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={14} className="text-[var(--gold)]" />
                  30 mins / 60 mins
                </span>
                <span className="text-[var(--border)]">|</span>
                <span className="inline-flex items-center gap-1.5">
                  <Video size={14} className="text-[var(--gold)]" />
                  Live In-App Video Room
                </span>
                <span className="text-[var(--border)]">|</span>
                <span className="font-mono-num rounded-full bg-[var(--lavender)] px-2.5 py-0.5 text-xs font-bold text-[var(--navy)]">
                  ₹{stdPrice} / ₹{premPrice} Packs
                </span>
              </div>
            </div>

            <div>
              <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-6 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={onBookClick}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--navy)] px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(16,28,58,0.16)] transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--navy-light)]"
                >
                  Book Your Session · ₹{stdPrice}
                  <ArrowRight size={16} className="text-[var(--gold)]" />
                </button>

                <button
                  type="button"
                  onClick={onEnquiryClick}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-6 py-3.5 text-sm font-bold text-[var(--navy)] transition duration-200 hover:border-[var(--gold)] hover:bg-[var(--gold-soft)]/50"
                >
                  Ask a Question / Enquire
                </button>
              </div>

              <p className="mt-3 text-xs text-[var(--muted)]">
                Instant confirmation · Join your 1-on-1 video call directly on this website (no extra app needed).
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[var(--muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[var(--gold)]" /> Personalised Roadmap
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[var(--gold)]" /> Resume &amp; Interview Prep
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[var(--gold)]" /> Honest Guidance
                </span>
              </div>
            </div>
          </div>

          {/* Right Portrait Showcase Card */}
          <div
            style={{ animationDelay: '100ms' }}
            className="animate-fade-up relative lg:col-span-5"
          >
            <div className="editorial-shadow group relative h-full min-h-[380px] overflow-hidden rounded-2xl border-2 border-white bg-gradient-to-br from-[var(--lavender)] to-[var(--gold-soft)] lg:min-h-[480px]">
              <img
                src={portraitSrc}
                alt="Chanchal — Career Mentor at 9to5withChanchal"
                className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                onError={() => setImgFailed(true)}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[var(--navy)]/45 to-transparent" />
            </div>

            <div className="animate-float-slow absolute -bottom-4 left-4 right-4 flex items-center justify-between rounded-2xl border border-[var(--gold)]/55 bg-white px-4 py-3 shadow-[0_12px_32px_rgba(16,28,58,0.12)] sm:left-5 sm:right-5">
              <div>
                <div className="text-xs font-bold text-[var(--navy)]">
                  {settings.hero_floating_text || "Let's build your career together!"}
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  {openSlotsCount > 0
                    ? `${openSlotsCount} live slots available to book`
                    : 'Submit an enquiry for upcoming slots'}
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-[var(--navy)]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                </span>
                LIVE 1:1
              </span>
            </div>
          </div>
        </div>

        {/* Unified 4-Column Session Overview Bar */}
        <div
          style={{ animationDelay: '180ms' }}
          className="animate-fade-up editorial-shadow mt-8 grid grid-cols-2 divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0"
        >
          <div className="px-6 py-4">
            <div className="text-xs text-[var(--muted)]">Session Format</div>
            <div className="mt-1 text-sm font-semibold text-[var(--navy)]">
              Live 1:1 In-App Video
            </div>
          </div>
          <div className="border-l border-[var(--border)] px-6 py-4 lg:border-l-0">
            <div className="text-xs text-[var(--muted)]">Session Durations</div>
            <div className="tabular-nums mt-1 text-sm font-semibold text-[var(--navy)]">
              30 Min &amp; 60 Min Plans
            </div>
          </div>
          <div className="px-6 py-4">
            <div className="text-xs text-[var(--muted)]">Guidance Packs</div>
            <a
              href="#plans"
              className="font-mono-num mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[var(--navy)] hover:text-[var(--navy-light)]"
            >
              ₹{stdPrice} Standard · ₹{premPrice} Premium
            </a>
          </div>
          <div className="border-l border-[var(--border)] px-6 py-4 lg:border-l-0">
            <div className="text-xs text-[var(--muted)]">Live Slots</div>
            <a
              href="#schedule"
              className="tabular-nums mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[var(--navy)] transition hover:text-[var(--navy-light)]"
            >
              {openSlotsCount} Open Slots
              <ArrowUpRight size={14} className="text-[var(--gold)]" />
            </a>
          </div>
        </div>

        {/* How Booking Works in 3 Simple Steps */}
        <div
          style={{ animationDelay: '240ms' }}
          className="animate-fade-up mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {[
            {
              step: 'Step 1',
              title: 'Pick your pack',
              desc: `Choose 30-min Standard (₹${stdPrice}) or 60-min Premium (₹${premPrice}).`,
            },
            {
              step: 'Step 2',
              title: 'Choose date & time',
              desc: 'Tap any open IST time slot that fits your schedule.',
            },
            {
              step: 'Step 3',
              title: 'Pay & join live call',
              desc: 'Get an instant room link to join 1-on-1 right in your browser.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-white/80 px-4 py-3 text-xs"
            >
              <span className="shrink-0 rounded-lg bg-[var(--lavender)] px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--navy)]">
                {item.step}
              </span>
              <div>
                <div className="font-bold text-[var(--navy)]">{item.title}</div>
                <div className="text-[11px] leading-snug text-[var(--muted)]">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
