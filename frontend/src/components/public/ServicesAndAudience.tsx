import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { PlanId, ServiceItem, SiteSettings } from '../../types';
import {
  DEFAULT_MENTORSHIP_IMAGE,
  PREMIUM_PACK_PRICE,
  SERVICE_OUTCOMES,
  STANDARD_PACK_PRICE,
  WHO_CAN_JOIN_ITEMS,
} from '../../data/plans';
import { Reveal } from './Reveal';

interface ServicesAndAudienceProps {
  settings: SiteSettings;
  services: ServiceItem[];
  onSelectService: (serviceTitle: string) => void;
  onBookPlan: (planId: PlanId) => void;
}

export function ServicesAndAudience({
  settings,
  services,
  onSelectService,
  onBookPlan,
}: ServicesAndAudienceProps) {
  const stdPrice = settings.session_charge_inr || STANDARD_PACK_PRICE;
  const premPrice = PREMIUM_PACK_PRICE;

  return (
    <>
      {/* VALUE STRIP */}
      <section className="border-b border-[var(--border)] bg-[var(--canvas-100)] py-4">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 text-center text-xs font-semibold text-[var(--navy)] sm:px-6 md:flex md:flex-wrap md:justify-around md:text-sm">
          <span>🎯 Career Direction</span>
          <span>📄 Resume Improvement</span>
          <span>🎤 Interview Confidence</span>
          <span>💼 Job Search Strategy</span>
        </div>
      </section>

      {/* SERVICES SECTION (Hybrid Numbered Editorial + Emoji Icons) */}
      <section id="services" className="bg-[var(--ivory)] py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--gold-text)]">
                WHAT WE HELP WITH
              </p>
              <h2
                className="font-display text-3xl font-semibold tracking-tight text-[var(--navy)] sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Practical mentorship built around your next step
              </h2>
            </div>
            <p className="max-w-sm text-sm text-[var(--muted)]">
              Focused 1-on-1 guidance tailored to your background, resume gaps, and target roles.
            </p>
          </Reveal>

          <div
            className={`grid grid-cols-1 gap-6 md:grid-cols-2 ${
              services.length <= 2 ? '' : 'lg:grid-cols-3'
            }`}
          >
            {services.map((service, idx) => {
              const outcome = SERVICE_OUTCOMES[service.title] || 'Actionable clarity';
              return (
                <Reveal key={service.id} delayMs={idx * 60}>
                  <article className="editorial-shadow group flex h-full flex-col justify-between rounded-2xl border border-[var(--border)] bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-[var(--gold)]">
                    <div>
                      <div className="mb-4 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--lavender)] text-xl transition-transform duration-300 group-hover:scale-105">
                            {service.icon}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[var(--navy)]">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        </div>
                        <span className="truncate rounded-full bg-[var(--gold-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--navy)]">
                          {outcome}
                        </span>
                      </div>
                      <h3 className="font-display mb-2 text-lg font-semibold leading-snug text-[var(--navy)]">
                        {service.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[var(--muted)]">
                        {service.description}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-[var(--border)] pt-4">
                      <button
                        type="button"
                        onClick={() => onSelectService(service.title)}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-bold text-[var(--navy)] transition group-hover:text-[var(--navy-light)]"
                      >
                        Book This Session
                        <ArrowUpRight size={15} className="text-[var(--gold)]" />
                      </button>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* WHO CAN JOIN (8-Card Numbered Editorial Grid on Soft Lavender) */}
      <section id="audience" className="border-y border-[var(--border)] bg-[var(--lavender)] py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--navy)]">
                WHO CAN JOIN?
              </p>
              <h2
                className="font-display text-3xl font-semibold tracking-tight text-[var(--navy)] sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                Designed for every stage from college to career transition
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onBookPlan('standard')}
              className="self-start whitespace-nowrap rounded-xl bg-[var(--navy)] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[var(--navy-light)] md:self-auto cursor-pointer"
            >
              Book Session
            </button>
          </Reveal>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WHO_CAN_JOIN_ITEMS.map((item, idx) => (
              <Reveal key={item.title} delayMs={idx * 40}>
                <div className="editorial-shadow h-full rounded-2xl border border-white/80 bg-white p-5 transition hover:-translate-y-0.5 hover:border-[var(--gold)]">
                  <div className="font-mono-num mb-2 text-xs font-bold text-[var(--gold-text)]">
                    {String(idx + 1).padStart(2, '0')}
                  </div>
                  <h3 className="mb-1.5 text-base font-bold text-[var(--navy)]">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-[var(--muted)]">{item.detail}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* MOTIVATION SPLIT BANNER (Dark Navy + Mentorship Photo + Gold CTA) */}
      <section className="bg-[var(--navy)] py-16 text-white lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[var(--navy-light)] lg:col-span-5 lg:max-w-none">
              <img
                src={DEFAULT_MENTORSHIP_IMAGE}
                alt="One-on-one career mentorship session"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
            </div>

            <Reveal className="flex flex-col justify-center py-2 lg:col-span-7 lg:pl-6">
              <p className="mb-3 text-[11px] font-extrabold uppercase tracking-[2.2px] text-[var(--gold)]">
                {settings.motivation_label || 'YOUR NEXT CHAPTER STARTS HERE'}
              </p>
              <h2
                className="font-display mb-4 text-3xl font-semibold leading-[1.12] text-white sm:text-4xl lg:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                {settings.motivation_heading || 'Degree Zali Ahe, Ata Career Ghadvuya!'}
              </h2>
              <p className="mb-8 text-base leading-relaxed text-white/80 sm:text-lg">
                {settings.motivation_text}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onBookPlan('standard')}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--gold)] px-5 py-3.5 text-sm font-extrabold text-[var(--navy)] shadow-lg transition hover:brightness-105"
                >
                  Book Standard · ₹{stdPrice}
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => onBookPlan('premium')}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  Book Premium · ₹{premPrice}
                  <ArrowRight size={16} className="text-[var(--gold)]" />
                </button>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
