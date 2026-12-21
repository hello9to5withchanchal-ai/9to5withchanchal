import { useState } from 'react';
import { Award, Clock, Star, Video } from 'lucide-react';
import { SiteSettings } from '../../types';
import { resolveAssetUrl } from '../../api/client';
import { DEFAULT_CHANCHAL_PORTRAIT, STANDARD_PACK_PRICE } from '../../data/plans';
import { Reveal } from './Reveal';

interface AboutChanchalSectionProps {
  settings: SiteSettings;
  reviewCount?: number;
  averageRating?: number | null;
}

export function AboutChanchalSection({
  settings,
  reviewCount = 0,
  averageRating = null,
}: AboutChanchalSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const portraitSrc =
    settings.profile_photo_url && !imgFailed
      ? resolveAssetUrl(settings.profile_photo_url)
      : DEFAULT_CHANCHAL_PORTRAIT;

  const stdPrice = settings.session_charge_inr || STANDARD_PACK_PRICE;
  const hasReviews = reviewCount > 0 && averageRating !== null;

  return (
    <section
      id="about"
      className="border-b border-[var(--border)] bg-[var(--ivory)] py-12 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-3 sm:px-6">
        <Reveal>
          <div className="editorial-shadow overflow-hidden rounded-3xl border border-[var(--border)] bg-white p-5 sm:p-8 lg:p-10">
            <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 md:gap-8">
              {/* Heading + Intro row */}
              <div className="md:col-span-4">
                <div className="flex items-center gap-4 md:block">
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--gold)]/60 bg-[var(--lavender)] shadow-md sm:h-28 sm:w-28 md:h-64 md:w-full">
                    <img
                      src={portraitSrc}
                      alt="Chanchal — Career Coach at 9to5withChanchal"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-top"
                      onError={() => setImgFailed(true)}
                    />
                  </div>
                  <div className="md:hidden">
                    <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[var(--gold-text)]">
                      Your Mentor
                    </p>
                    <h2 className="font-display mt-0.5 text-2xl font-semibold tracking-tight text-[var(--navy)]">
                      Meet Chanchal
                    </h2>
                    <p className="mt-0.5 text-xs font-semibold text-[var(--muted)]">
                      Career Coach · Job Guidance Mentor
                    </p>
                  </div>
                </div>
              </div>

              <div className="md:col-span-8">
                <div className="hidden md:block">
                  <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--gold-text)]">
                    Your Mentor
                  </p>
                  <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--navy)] sm:text-4xl">
                    Meet Chanchal
                  </h2>
                  <p className="mt-1 text-sm font-semibold text-[var(--muted)]">
                    Career Coach · Job Guidance Mentor
                  </p>
                </div>

                <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--charcoal)] sm:text-base md:mt-4">
                  Hi, I&apos;m Chanchal! I help students, freshers, and working professionals find
                  the right career direction, build stronger ATS-friendly resumes, and prepare for
                  interviews with practical clarity and confidence.
                </p>

                <div className="mt-3.5 flex flex-wrap gap-2">
                  {[
                    'English · Hindi · Marathi',
                    'ATS Resume Review',
                    'Mock Interviews',
                    'Job Switch Planning',
                  ].map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-[var(--lavender-mid)] bg-[var(--lavender)]/70 px-3 py-1 text-[11px] font-semibold text-[var(--navy)]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>

                {/* 3 Info / Stat Cards (Truthful Live Data) */}
                <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
                  <div className="flex flex-col items-center rounded-2xl border border-[var(--gold)]/35 bg-[var(--gold-soft)]/60 px-2 py-3 text-center sm:px-4 sm:py-4">
                    <Video size={18} className="mb-1 text-[var(--navy)]" />
                    <div className="font-mono-num text-sm font-extrabold text-[var(--navy)] sm:text-lg">
                      1:1 Live
                    </div>
                    <div className="mt-0.5 text-[10px] font-semibold leading-tight text-[var(--muted)] sm:text-xs">
                      In-App Video
                    </div>
                  </div>

                  <div className="flex flex-col items-center rounded-2xl border border-[var(--gold)]/35 bg-[var(--gold-soft)]/60 px-2 py-3 text-center sm:px-4 sm:py-4">
                    <Clock size={18} className="mb-1 text-[var(--navy)]" />
                    <div className="font-mono-num text-sm font-extrabold text-[var(--navy)] sm:text-lg">
                      30 / 60m
                    </div>
                    <div className="mt-0.5 text-[10px] font-semibold leading-tight text-[var(--muted)] sm:text-xs">
                      Session Plans
                    </div>
                  </div>

                  <div className="flex flex-col items-center rounded-2xl border border-[var(--gold)]/35 bg-[var(--gold-soft)]/60 px-2 py-3 text-center sm:px-4 sm:py-4">
                    {hasReviews ? (
                      <>
                        <Star
                          size={18}
                          className="mb-1 text-[var(--gold)]"
                          fill="currentColor"
                        />
                        <div className="font-mono-num text-sm font-extrabold text-[var(--navy)] sm:text-lg">
                          {averageRating.toFixed(1)}/5
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold leading-tight text-[var(--muted)] sm:text-xs">
                          {reviewCount} {reviewCount === 1 ? 'Review' : 'Reviews'}
                        </div>
                      </>
                    ) : (
                      <>
                        <Award size={18} className="mb-1 text-[var(--navy)]" />
                        <div className="font-mono-num text-sm font-extrabold text-[var(--navy)] sm:text-lg">
                          ₹{stdPrice}+
                        </div>
                        <div className="mt-0.5 text-[10px] font-semibold leading-tight text-[var(--muted)] sm:text-xs">
                          Clear Pricing
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
