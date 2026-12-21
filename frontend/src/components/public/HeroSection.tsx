import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Sparkles,
  Star,
  Users,
  Video,
} from 'lucide-react';
import { SiteSettings } from '../../types';
import { resolveAssetUrl } from '../../api/client';
import { DEFAULT_CHANCHAL_PORTRAIT, PREMIUM_PACK_PRICE, STANDARD_PACK_PRICE } from '../../data/plans';

interface HeroSectionProps {
  settings: SiteSettings;
  openSlotsCount: number;
  reviewCount?: number;
  averageRating?: number | null;
  onBookClick: () => void;
  onEnquiryClick: () => void;
}

export function HeroSection({
  settings,
  openSlotsCount,
  reviewCount = 0,
  averageRating = null,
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
  const hasReviews = reviewCount > 0 && averageRating !== null;

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[var(--ivory)] pb-10 pt-3 sm:pt-6 lg:pb-20 lg:pt-14"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 -top-24 hidden h-[420px] w-[420px] rounded-full bg-[var(--lavender)] opacity-75 blur-3xl lg:block"
      />

      <div className="relative mx-auto max-w-6xl px-3 sm:px-6">
        {/* MOBILE-FIRST PREMIUM HERO CARD (shown below lg) */}
        <div className="animate-fade-up relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#161233] via-[#101C3A] to-[#0E1730] px-5 pb-6 pt-6 text-white shadow-[0_20px_48px_-14px_rgba(16,28,58,0.45)] lg:hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[var(--plum)]/45 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-[var(--gold)]/15 blur-3xl"
          />

          {/* Top badge */}
          <div className="relative mb-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)]/45 bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[1.5px] text-[var(--gold)] backdrop-blur-xs">
            <Sparkles size={11} />
            {settings.hero_tag || '1-on-1 Career Guidance'}
          </div>

          {/* Headline + Portrait row */}
          <div className="relative grid grid-cols-12 items-end gap-3">
            <div className="col-span-7 pb-1">
              <h1 className="font-display text-[1.85rem] font-semibold leading-[1.08] tracking-tight text-white">
                Your Career.
                <br />
                Your Future.
                <br />
                <span className="text-[var(--gold)]">Our Guidance.</span>
              </h1>
              <p className="mt-3 text-[13px] leading-snug text-white/80">
                Personalized Career Guidance, Resume &amp; Interview Support by Chanchal
              </p>
            </div>

            <div className="col-span-5 flex justify-end">
              <div className="relative h-44 w-full max-w-[148px] overflow-hidden rounded-2xl border-2 border-[var(--gold)]/55 bg-[#221638] shadow-xl">
                <img
                  src={portraitSrc}
                  alt="Chanchal — Career Mentor at 9to5withChanchal"
                  className="h-full w-full object-cover object-top"
                  onError={() => setImgFailed(true)}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center bg-gradient-to-t from-[var(--navy)]/90 via-[var(--navy)]/30 to-transparent pb-2 pt-8">
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-white backdrop-blur-xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    LIVE 1:1
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Key Benefits with Icons */}
          <div className="relative mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/5 px-2 py-3 text-center backdrop-blur-xs">
            {[
              { icon: Users, label: '1:1 Guidance' },
              { icon: FileText, label: 'Resume Support' },
              { icon: MessageSquare, label: 'Interview Prep' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex flex-col items-center gap-1.5 px-1">
                <span className="grid h-8 w-8 place-items-center rounded-xl border border-[var(--gold)]/35 bg-[var(--gold)]/15 text-[var(--gold)]">
                  <Icon size={15} />
                </span>
                <span className="text-[11px] font-semibold leading-tight text-white/90">
                  {label}
                </span>
              </div>
            ))}
          </div>

          {/* Single Bold Gold CTA */}
          <button
            type="button"
            onClick={onBookClick}
            className="relative mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[var(--gold)] px-5 py-3.5 text-sm font-extrabold text-[var(--navy)] shadow-[0_10px_24px_rgba(216,177,90,0.28)] transition active:scale-[0.99]"
          >
            Book Your Session Now
            <ArrowRight size={17} />
          </button>

          {/* Compact Trust Element (Strictly Truthful Data) */}
          <div className="relative mt-3.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-white/80">
            {hasReviews ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex items-center gap-0.5 text-[var(--gold)]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={11}
                      fill={i < Math.round(averageRating) ? 'currentColor' : 'none'}
                    />
                  ))}
                </span>
                <strong className="font-mono-num text-white">
                  {averageRating.toFixed(1)}/5
                </strong>
                <span>({reviewCount} verified {reviewCount === 1 ? 'review' : 'reviews'})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-[var(--gold)]" />
                <span className="font-semibold text-white">
                  ₹{stdPrice} (30m) &amp; ₹{premPrice} (60m)
                </span>
                <span className="text-white/40">·</span>
                <span>
                  {openSlotsCount > 0 ? `${openSlotsCount} open slots` : 'In-app live video'}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* DESKTOP TWO-COLUMN EDITORIAL HERO (lg and up) */}
        <div className="hidden grid-cols-1 items-stretch gap-8 lg:grid lg:grid-cols-12 lg:gap-10">
          {/* Left Editorial + Navy/Gold Hero Card */}
          <div className="animate-fade-up editorial-shadow flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-white p-11 lg:col-span-7">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--gold)]/55 bg-[var(--gold-soft)] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[1.6px] text-[var(--navy)]">
                <Sparkles size={13} className="text-[var(--gold)]" />
                {settings.hero_tag || '1-on-1 Career Guidance'}
              </div>

              <h1
                className="font-display mb-5 font-semibold leading-[1.08] tracking-tight text-[var(--navy)]"
                style={{
                  fontSize: 'clamp(2.4rem, 4.2vw, 3.45rem)',
                  textWrap: 'balance',
                }}
              >
                {settings.hero_heading}
              </h1>

              <p className="mb-6 max-w-xl text-[17px] leading-relaxed text-[var(--muted)]">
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
              <div className="flex flex-wrap gap-3 border-t border-[var(--border)] pt-6">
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
            <div className="editorial-shadow group relative h-full min-h-[480px] overflow-hidden rounded-2xl border-2 border-white bg-gradient-to-br from-[var(--lavender)] to-[var(--gold-soft)]">
              <img
                src={portraitSrc}
                alt="Chanchal — Career Mentor at 9to5withChanchal"
                className="h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                onError={() => setImgFailed(true)}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[var(--navy)]/45 to-transparent" />
            </div>

            <div className="animate-float-slow absolute -bottom-4 left-5 right-5 flex items-center justify-between rounded-2xl border border-[var(--gold)]/55 bg-white px-4 py-3 shadow-[0_12px_32px_rgba(16,28,58,0.12)]">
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

        {/* Unified 4-Column Session Overview Bar (desktop) */}
        <div
          style={{ animationDelay: '180ms' }}
          className="animate-fade-up editorial-shadow mt-8 hidden grid-cols-4 divide-x divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-white lg:grid"
        >
          <div className="px-6 py-4">
            <div className="text-xs text-[var(--muted)]">Session Format</div>
            <div className="mt-1 text-sm font-semibold text-[var(--navy)]">
              Live 1:1 In-App Video
            </div>
          </div>
          <div className="px-6 py-4">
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
          <div className="px-6 py-4">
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
      </div>
    </section>
  );
}
