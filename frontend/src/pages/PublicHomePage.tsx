import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { JobVacancy, PlanId, SiteBundle, Testimonial, TimeSlot, UserAccount } from '../types';
import brandEmblemImg from '../assets/images/brand_emblem.png';
import { Navbar } from '../components/public/Navbar';
import { HeroSection } from '../components/public/HeroSection';
import { PlansSection } from '../components/public/PlansSection';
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

  useEffect(() => {
    let active = true;
    const minSplashDelay = new Promise((resolve) => window.setTimeout(resolve, 1000));
    (async () => {
      try {
        const [[bundle, slotData, jobData, reviewData, userData]] = await Promise.all([
          Promise.all([
            apiRequest<SiteBundle>('/api/public/site'),
            apiRequest<TimeSlot[]>('/api/public/slots'),
            apiRequest<JobVacancy[]>('/api/public/jobs'),
            apiRequest<Testimonial[]>('/api/public/testimonials'),
            apiRequest<UserAccount>('/api/user/auth/me').catch(() => null),
          ]),
          minSplashDelay,
        ]);
        if (!active) return;
        setSiteBundle(bundle);
        setSlots(slotData);
        setJobs(jobData);
        setReviews(reviewData);
        setCurrentUser(userData);
        if (bundle.services.length > 0) {
          setSelectedService(bundle.services[0].title);
        }
      } catch (err) {
        await minSplashDelay;
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load website content.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const jumpToBookingForm = (opts?: { planId?: PlanId; serviceTitle?: string }) => {
    if (opts?.planId) setSelectedPlanId(opts.planId);
    if (opts?.serviceTitle) setSelectedService(opts.serviceTitle);
    const el = document.getElementById('schedule');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--navy)] px-6 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[var(--plum)]/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[var(--gold)]/20 blur-3xl"
        />

        <div className="animate-logo-reveal relative flex flex-col items-center text-center">
          {/* Animated emblem with orbiting Gold spinner */}
          <div className="relative mb-6 grid h-24 w-24 place-items-center">
            <div className="animate-pulse-ring absolute inset-0 rounded-full bg-[var(--gold)]/20 blur-md" />
            <div className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-[var(--gold)] border-r-[var(--gold)]/60" />
            <img
              src={brandEmblemImg}
              alt="9to5withChanchal"
              className="relative h-20 w-20 rounded-full border border-white/15 object-cover shadow-xl"
            />
          </div>

          <div className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            9to5<span className="font-normal text-[#C5B9DE]">with</span>
            <span className="text-[var(--gold)]">Chanchal</span>
          </div>

          <p className="mt-2.5 flex items-center justify-center gap-1 text-xs font-medium tracking-wide text-white/75 sm:text-sm">
            <span>Loading career guidance platform</span>
            <span className="inline-flex gap-0.5 text-[var(--gold)]">
              <span className="animate-bounce" style={{ animationDelay: '0ms' }}>.</span>
              <span className="animate-bounce" style={{ animationDelay: '150ms' }}>.</span>
              <span className="animate-bounce" style={{ animationDelay: '300ms' }}>.</span>
            </span>
          </p>

          {/* Animated Gold shimmer bar */}
          <div className="mt-5 h-1 w-48 overflow-hidden rounded-full bg-white/15">
            <div className="animate-progress-slide h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[var(--gold)] to-transparent" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !siteBundle?.settings) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ivory)] p-6 text-center">
        <div className="max-w-md rounded-2xl border border-[var(--border)] bg-white p-8 shadow-sm">
          <h1 className="font-display text-2xl font-semibold text-[var(--navy)]">
            Backend Connection Needed
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {error || 'Could not load site settings from FastAPI.'}
          </p>
        </div>
      </div>
    );
  }

  const openSlotsCount = slots.filter((s) => s.is_available && !s.is_booked).length;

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
          onBookClick={() => jumpToBookingForm({ planId: 'standard' })}
          onEnquiryClick={() => jumpToBookingForm({ planId: 'standard' })}
        />

        <PlansSection
          settings={siteBundle.settings}
          onSelectPlan={(planId) => jumpToBookingForm({ planId })}
        />

        <ServicesAndAudience
          settings={siteBundle.settings}
          services={siteBundle.services}
          onSelectService={(serviceTitle) =>
            jumpToBookingForm({ planId: selectedPlanId, serviceTitle })
          }
          onBookPlan={(planId) => jumpToBookingForm({ planId })}
        />

        <SchedulePreviewSection
          settings={siteBundle.settings}
          services={siteBundle.services}
          slots={slots}
          upiConfigured={siteBundle.upi_configured}
          currentUser={currentUser}
          selectedPlanId={selectedPlanId}
          onChangePlanId={setSelectedPlanId}
          selectedService={selectedService}
          onChangeService={setSelectedService}
          onSlotsRefresh={refreshSlots}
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
