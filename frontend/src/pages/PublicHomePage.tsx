import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { JobVacancy, PlanId, SiteBundle, Testimonial, TimeSlot, UserAccount } from '../types';
import brandEmblemImg from '../assets/images/brand_emblem.webp';
import { Navbar } from '../components/public/Navbar';
import { HeroSection } from '../components/public/HeroSection';
import { PlansSection } from '../components/public/PlansSection';
import { AboutChanchalSection } from '../components/public/AboutChanchalSection';
import { ServicesAndAudience } from '../components/public/ServicesAndAudience';
import { SchedulePreviewSection } from '../components/public/SchedulePreviewSection';
import { JobsSection } from '../components/public/JobsSection';
import { TestimonialsSection } from '../components/public/TestimonialsSection';
import { FaqSection } from '../components/public/FaqSection';
import { FooterAndPolicies } from '../components/public/FooterAndPolicies';

export function PublicHomePage() {
  const [siteBundle, setSiteBundle] = useState<SiteBundle | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [jobs, setJobs] = useState<JobVacancy[]>([]);
  const [reviews, setReviews] = useState<Testimonial[]>([]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('standard');
  const [selectedService, setSelectedService] = useState('One-to-One Live Career Guidance');

  const refreshSlots = useCallback(async () => {
    const slotData = await apiRequest<TimeSlot[]>('/api/public/slots');
    setSlots(slotData);
  }, []);

  const loadSiteData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bundle, slotData, jobData, reviewData, userData] = await Promise.all([
        apiRequest<SiteBundle>('/api/public/site'),
        apiRequest<TimeSlot[]>('/api/public/slots'),
        apiRequest<JobVacancy[]>('/api/public/jobs'),
        apiRequest<Testimonial[]>('/api/public/testimonials'),
        apiRequest<UserAccount>('/api/user/auth/me').catch(() => null),
      ]);
      setSiteBundle(bundle);
      setSlots(slotData);
      setJobs(jobData);
      setReviews(reviewData);
      setCurrentUser(userData);
      if (bundle.services.length > 0) {
        setSelectedService(bundle.services[0].title);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load website content.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSiteData();
  }, [loadSiteData]);

  const jumpToBookingForm = (opts?: { planId?: PlanId; serviceTitle?: string }) => {
    if (opts?.planId) setSelectedPlanId(opts.planId);
    if (opts?.serviceTitle) setSelectedService(opts.serviceTitle);
    const el = document.getElementById('schedule');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--ivory)]">
        {/* Skeleton Navbar */}
        <div className="h-[62px] border-b border-[var(--border)] bg-white/90 px-4 sm:h-[72px]">
          <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img
                src={brandEmblemImg}
                alt="9to5withChanchal"
                className="h-9 w-9 rounded-full object-cover shadow-xs"
              />
              <div className="h-5 w-32 animate-pulse rounded-lg bg-[var(--canvas-100)]" />
            </div>
            <div className="hidden items-center gap-5 md:flex">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-3.5 w-14 animate-pulse rounded bg-[var(--canvas-100)]" />
              ))}
            </div>
            <div className="h-9 w-28 animate-pulse rounded-xl bg-[var(--navy)]/15" />
          </div>
        </div>

        {/* Skeleton Hero */}
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 lg:pt-14">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-3xl border border-[var(--border)] bg-white p-8 lg:col-span-7 lg:p-11">
              <div className="mb-5 h-7 w-44 animate-pulse rounded-full bg-[var(--gold-soft)]" />
              <div className="h-12 w-11/12 animate-pulse rounded-xl bg-[var(--canvas-100)]" />
              <div className="mt-3 h-12 w-3/4 animate-pulse rounded-xl bg-[var(--canvas-100)]" />
              <div className="mt-6 h-4 w-full animate-pulse rounded bg-[var(--canvas-100)]" />
              <div className="mt-2 h-4 w-5/6 animate-pulse rounded bg-[var(--canvas-100)]" />
              <div className="mt-8 flex flex-wrap gap-3">
                <div className="h-12 w-48 animate-pulse rounded-xl bg-[var(--navy)]/15" />
                <div className="h-12 w-40 animate-pulse rounded-xl bg-[var(--canvas-100)]" />
              </div>
            </div>
            <div className="hidden min-h-[460px] animate-pulse rounded-3xl bg-gradient-to-br from-[var(--lavender)] to-[var(--gold-soft)] lg:col-span-5 lg:block" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !siteBundle?.settings) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ivory)] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-[var(--border)] bg-white p-8 shadow-sm">
          <img
            src={brandEmblemImg}
            alt="9to5withChanchal"
            className="mx-auto mb-4 h-16 w-16 rounded-full border border-[var(--border)] object-cover"
          />
          <h1 className="font-display text-2xl font-semibold text-[var(--navy)]">
            Unable to Load Page
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {error || 'Could not load site settings right now. Please try again.'}
          </p>
          <button
            type="button"
            onClick={() => void loadSiteData()}
            className="mt-5 inline-flex cursor-pointer items-center justify-center rounded-xl bg-[var(--navy)] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[var(--navy-light)]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const openSlotsCount = slots.filter((s) => s.is_available && !s.is_booked).length;
  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviewCount
      : null;

  return (
    <div className="animate-page-in min-h-screen bg-[var(--ivory)]">
      <Navbar
        settings={siteBundle.settings}
        currentUser={currentUser}
        onStartBooking={() => jumpToBookingForm({ planId: 'standard' })}
      />

      <main>
        <HeroSection
          settings={siteBundle.settings}
          openSlotsCount={openSlotsCount}
          reviewCount={reviewCount}
          averageRating={averageRating}
          onBookClick={() => jumpToBookingForm({ planId: 'standard' })}
          onEnquiryClick={() => jumpToBookingForm({ planId: 'standard' })}
        />

        {/* Compact 3-Step How It Works Strip */}
        <section
          aria-label="How booking works"
          className="border-t border-[var(--border)] bg-[var(--canvas-100)]/70 py-5"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 px-4 sm:grid-cols-3 sm:gap-4 sm:px-6">
            {[
              { step: '01', title: 'Pick Your Plan', desc: 'Standard (30m) or Premium (60m)' },
              { step: '02', title: 'Book a Live Slot', desc: 'Choose IST time & confirm via UPI' },
              { step: '03', title: 'Join 1:1 Video Call', desc: 'Right on this site — no extra app' },
            ].map((item) => (
              <div
                key={item.step}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-white px-4 py-3 shadow-xs"
              >
                <span className="font-mono-num grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[var(--navy)] text-xs font-bold text-[var(--gold)]">
                  {item.step}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--navy)] sm:text-sm">
                    {item.title}
                  </div>
                  <div className="truncate text-[11px] text-[var(--muted)]">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <PlansSection
          settings={siteBundle.settings}
          onSelectPlan={(planId) => jumpToBookingForm({ planId })}
        />

        <AboutChanchalSection
          settings={siteBundle.settings}
          reviewCount={reviewCount}
          averageRating={averageRating}
        />

        <SchedulePreviewSection
          settings={siteBundle.settings}
          services={siteBundle.services}
          slots={slots}
          upiConfigured={siteBundle.upi_configured}
          googleClientId={siteBundle.google_client_id || ''}
          currentUser={currentUser}
          onUserAuthenticated={setCurrentUser}
          selectedPlanId={selectedPlanId}
          onChangePlanId={setSelectedPlanId}
          selectedService={selectedService}
          onChangeService={setSelectedService}
          onSlotsRefresh={refreshSlots}
        />

        <ServicesAndAudience
          settings={siteBundle.settings}
          services={siteBundle.services}
          onSelectService={(serviceTitle) =>
            jumpToBookingForm({ planId: selectedPlanId, serviceTitle })
          }
          onBookPlan={(planId) => jumpToBookingForm({ planId })}
        />

        <JobsSection jobs={jobs} settings={siteBundle.settings} />

        <TestimonialsSection reviews={reviews} />

        <FaqSection faqs={siteBundle.faqs} settings={siteBundle.settings} />
      </main>

      <FooterAndPolicies
        settings={siteBundle.settings}
        onStartBooking={() => jumpToBookingForm({ planId: 'standard' })}
      />
    </div>
  );
}
