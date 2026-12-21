import { ArrowRight, Check, Clock, MessageSquare, Sparkles, Video } from 'lucide-react';
import { CareerGuidancePlan, PlanId, SiteSettings } from '../../types';
import { buildGuidancePlans, SHARED_PLAN_QA_MESSAGE } from '../../data/plans';
import { Reveal } from './Reveal';

interface PlansSectionProps {
  settings: SiteSettings;
  onSelectPlan: (planId: PlanId) => void;
}

export function PlansSection({ settings, onSelectPlan }: PlansSectionProps) {
  const plans: CareerGuidancePlan[] = buildGuidancePlans(settings);
  const std = plans[0];
  const prem = plans[1];

  const mobileBullets: Record<PlanId, string[]> = {
    standard: ['Career Direction', 'Resume Review', 'Job Search Tips', 'Q&A Support'],
    premium: ['Deep Guidance', 'Mock Interview', 'Resume + Profile', '15-Day Follow-up'],
  };

  return (
    <section id="plans" className="border-y border-[var(--border)] bg-white py-12 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-3 sm:px-6">
        <Reveal className="mb-6 max-w-3xl text-center sm:mb-8 sm:text-left">
          <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-[2px] text-[var(--gold-text)] sm:mb-2 sm:text-[11px]">
            TRANSPARENT SESSION PLANS
          </p>
          <h2
            className="font-display text-2xl font-semibold tracking-tight text-[var(--navy)] sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Choose Your Career Guidance Plan
          </h2>
          <p className="mt-2 hidden text-sm leading-relaxed text-[var(--muted)] sm:block sm:text-base">
            Pick between our two transparent mentorship packs — the ₹{std.priceInr} Standard Pack
            for focused direction and resume tips, or the ₹{prem.priceInr} Premium Pack for deep
            60-minute coaching, mock interview practice, and 15-day follow-up support.
          </p>
        </Reveal>

        {/* MOBILE SIDE-BY-SIDE PRICING CARDS (below md) */}
        <div className="grid grid-cols-2 items-stretch gap-2.5 pt-3 md:hidden">
          {plans.map((plan) => {
            const isPremium = Boolean(plan.recommended);
            return (
              <div
                key={plan.id}
                className={`relative flex flex-col justify-between rounded-2xl p-3.5 transition ${
                  isPremium
                    ? 'border-2 border-[var(--gold)] bg-gradient-to-b from-[#161233] to-[var(--navy)] text-white shadow-[0_14px_30px_-10px_rgba(16,28,58,0.45)]'
                    : 'border border-[var(--border)] bg-[var(--ivory)] text-[var(--navy)] shadow-xs'
                }`}
              >
                {isPremium && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--gold)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--navy)] shadow-sm">
                    Most Popular
                  </span>
                )}

                <div>
                  <div
                    className={`mt-1 text-center text-xs font-extrabold uppercase tracking-wider ${
                      isPremium ? 'text-[var(--gold)]' : 'text-[var(--navy)]'
                    }`}
                  >
                    {plan.shortName}
                  </div>

                  <div className="mt-2 text-center">
                    <span
                      className={`font-mono-num text-3xl font-extrabold tracking-tight ${
                        isPremium ? 'text-white' : 'text-[var(--navy)]'
                      }`}
                    >
                      ₹{plan.priceInr}
                    </span>
                  </div>

                  <div
                    className={`mx-auto mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded-full py-1 text-[10px] font-bold ${
                      isPremium
                        ? 'bg-white/10 text-[var(--gold)]'
                        : 'bg-[var(--lavender)] text-[var(--navy)]'
                    }`}
                  >
                    <Clock size={10} />
                    {plan.durationMinutes} Minutes
                  </div>

                  <ul
                    className={`mt-3.5 space-y-2 border-t pt-3 text-[11px] font-medium ${
                      isPremium
                        ? 'border-white/15 text-white/90'
                        : 'border-[var(--border)] text-[var(--charcoal)]'
                    }`}
                  >
                    {mobileBullets[plan.id].map((item) => (
                      <li key={item} className="flex items-start gap-1.5 leading-tight">
                        <Check
                          size={12}
                          className={`mt-0.5 shrink-0 ${
                            isPremium ? 'text-[var(--gold)]' : 'text-emerald-600'
                          }`}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan.id)}
                  className={`mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-extrabold transition active:scale-[0.98] ${
                    isPremium
                      ? 'bg-[var(--gold)] text-[var(--navy)] shadow-xs'
                      : 'bg-[var(--navy)] text-white'
                  }`}
                >
                  Book Now
                  <ArrowRight size={13} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Shared Candidate Q&A Callout (tablet/desktop) */}
        <Reveal delayMs={60} className="hidden md:block">
          <div className="mb-10 flex flex-col justify-between gap-4 rounded-2xl border border-[var(--lavender-mid)] bg-[var(--lavender)] p-5 sm:p-6 md:flex-row md:items-center">
            <div className="flex max-w-3xl items-start gap-3.5">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--navy)] text-[var(--gold)]">
                <MessageSquare size={18} />
              </div>
              <div>
                <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--navy)]">
                  Included in Both Plans · Live Doubt Clearing &amp; Practical Solutions
                </div>
                <p className="text-sm font-medium leading-relaxed text-[var(--navy)] sm:text-[15px]">
                  “{SHARED_PLAN_QA_MESSAGE}”
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                  Standard keeps Q&amp;A focused within your {std.durationMinutes}-minute session,
                  while Premium adds deeper mock-interview coaching and 15-day follow-up support.
                </p>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Dual Plan Cards (tablet/desktop) */}
        <div className="hidden grid-cols-1 items-stretch gap-6 md:grid lg:grid-cols-2 lg:gap-8">
          {plans.map((plan, idx) => {
            const isRecommended = Boolean(plan.recommended);
            return (
              <Reveal key={plan.id} delayMs={idx * 90} className="h-full">
                <div
                  className={`group flex h-full flex-col justify-between rounded-2xl p-7 transition-all duration-300 hover:-translate-y-1 sm:p-9 ${
                    isRecommended
                      ? 'relative border-2 border-[var(--navy)] bg-white shadow-[0_16px_42px_-12px_rgba(16,28,58,0.18)] hover:shadow-[0_22px_48px_-12px_rgba(16,28,58,0.24)]'
                      : 'editorial-shadow border border-[var(--border)] bg-[var(--ivory)] hover:border-[var(--gold)]'
                  }`}
                >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                        {plan.name}
                      </span>
                      <div className="mt-0.5 text-[11px] font-medium text-[var(--muted)]">
                        {plan.id === 'standard'
                          ? 'Best for quick career clarity & resume review'
                          : 'Best for mock interviews, English confidence & job switch'}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                        isRecommended
                          ? 'bg-[var(--navy)] text-[var(--gold)]'
                          : 'bg-[var(--gold-soft)] text-[var(--navy)]'
                      }`}
                    >
                      {isRecommended && <Sparkles size={11} />}
                      {plan.badgeLabel}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono-num text-4xl font-bold tracking-tight text-[var(--navy)] sm:text-5xl">
                      ₹{plan.priceInr}
                    </span>
                    <span className="text-sm font-semibold text-[var(--muted)]">Only</span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{plan.summary}</p>

                  <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-xs font-semibold text-[var(--navy)]">
                    <span className="inline-flex items-center gap-2">
                      <Clock size={15} className="text-[var(--gold)]" />
                      Duration: {plan.durationMinutes} Minutes
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <Video size={15} className="text-[var(--gold)]" />
                      Format: {plan.format}
                    </span>
                  </div>

                  <div className="mt-6 border-t border-[var(--border)] pt-5">
                    <div className="mb-3.5 text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
                      What’s Included
                    </div>
                    <ul className="space-y-3 text-sm text-[var(--charcoal)]">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${
                              isRecommended
                                ? 'bg-[var(--navy)] text-[var(--gold)]'
                                : 'bg-[var(--lavender)] text-[var(--navy)]'
                            }`}
                          >
                            <Check size={13} />
                          </span>
                          <span className="leading-snug">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 rounded-xl border border-[var(--lavender-mid)] bg-[var(--lavender)]/70 p-3.5 text-xs leading-relaxed text-[var(--charcoal)]">
                    <strong className="text-[var(--navy)]">Ask Questions &amp; Clear Doubts:</strong>{' '}
                    {plan.qaNote}
                  </div>
                </div>

                <div className="mt-8 border-t border-[var(--border)] pt-6">
                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan.id)}
                    className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-6 py-3.5 text-sm font-bold transition ${
                      isRecommended
                        ? 'bg-[var(--gold)] text-[var(--navy)] shadow-xs hover:brightness-105'
                        : 'bg-[var(--navy)] text-white hover:bg-[var(--navy-light)]'
                    }`}
                  >
                    {plan.ctaLabel}
                    <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                  <p className="mt-2 text-center text-[11px] text-[var(--muted)]">
                    Slot booking via UPI QR + video room link sent via email
                  </p>
                </div>
              </div>
              </Reveal>
            );
          })}
        </div>

        {/* Plan Comparison Table (tablet/desktop) */}
        <Reveal delayMs={120} className="hidden md:block">
          <div className="editorial-shadow mt-10 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--ivory)]">
          <div className="flex flex-col justify-between gap-2 border-b border-[var(--border)] bg-white px-6 py-4 sm:flex-row sm:items-center">
            <h3 className="font-display text-lg font-semibold text-[var(--navy)]">
              Plan Comparison at a Glance
            </h3>
            <span className="text-xs text-[var(--muted)]">
              Both plans are live 1:1 personalised guidance sessions
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-white/70 text-[var(--muted)]">
                  <th className="px-5 py-3.5 font-semibold">Feature / Support</th>
                  <th className="whitespace-nowrap px-5 py-3.5 font-bold text-[var(--navy)]">
                    Standard · ₹{std.priceInr} ({std.durationMinutes}m)
                  </th>
                  <th className="whitespace-nowrap px-5 py-3.5 font-bold text-[var(--navy)]">
                    Premium · ₹{prem.priceInr} ({prem.durationMinutes}m)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-[var(--charcoal)]">
                <tr>
                  <td className="px-5 py-3.5 font-medium text-[var(--muted)]">
                    Session Format &amp; Duration
                  </td>
                  <td className="px-5 py-3.5">{std.durationMinutes}-minute Live 1:1 Video</td>
                  <td className="px-5 py-3.5 font-semibold text-[var(--navy)]">
                    60-minute Live 1:1 Video
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 font-medium text-[var(--muted)]">
                    Q&amp;A &amp; Job-Search Doubt Clearing
                  </td>
                  <td className="px-5 py-3.5">Focused Q&amp;A within your session</td>
                  <td className="px-5 py-3.5 font-semibold text-[var(--navy)]">
                    In-depth Q&amp;A, personalized solutions + 15-day support
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 font-medium text-[var(--muted)]">
                    Resume &amp; Job Applications
                  </td>
                  <td className="px-5 py-3.5">Resume improvement &amp; job application guidance</td>
                  <td className="px-5 py-3.5 font-semibold text-[var(--navy)]">
                    Full resume review, job strategy &amp; suitable job platforms
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 font-medium text-[var(--muted)]">
                    Interview &amp; Communication
                  </td>
                  <td className="px-5 py-3.5">
                    Interview preparation tips &amp; communication suggestions
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-[var(--navy)]">
                    Mock interview practice, English confidence &amp; exercises
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-3.5 font-medium text-[var(--muted)]">
                    Post-Session Support
                  </td>
                  <td className="px-5 py-3.5 text-[var(--muted)]">
                    Summary action steps in session
                  </td>
                  <td className="px-5 py-3.5 font-bold text-[var(--navy)]">
                    15-day follow-up support for job search &amp; interview prep
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        </Reveal>
      </div>
    </section>
  );
}
