import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Lock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  User,
  Video,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { GoogleSignInButton } from '../GoogleSignInButton';
import {
  Booking,
  PlanId,
  ServiceItem,
  SiteSettings,
  TimeSlot,
  UserAccount,
} from '../../types';
import {
  buildGuidancePlans,
  EDUCATION_OPTIONS,
  getPlanById,
} from '../../data/plans';
import {
  buildWhatsAppUrl,
  formatDateDisplay,
  formatTime12h,
  getTodayIsoDate,
} from '../../lib/formatters';
import { Reveal } from './Reveal';

interface UpiOrder {
  booking_id: number;
  order_id: string;
  upi_id: string;
  payee_name: string;
  amount_inr: number;
  currency: string;
  upi_uri: string;
  qr_data_url: string;
}

interface SchedulePreviewSectionProps {
  settings: SiteSettings;
  services: ServiceItem[];
  slots: TimeSlot[];
  upiConfigured: boolean;
  googleClientId?: string;
  currentUser?: UserAccount | null;
  onUserAuthenticated?: (user: UserAccount | null) => void;
  selectedPlanId: PlanId;
  onChangePlanId: (planId: PlanId) => void;
  selectedService: string;
  onChangeService: (service: string) => void;
  onSlotsRefresh: () => Promise<void>;
}

function formatCalendarDayTile(isoDate: string): { dow: string; day: string; monthLabel: string } {
  const d = new Date(`${isoDate}T00:00:00`);
  return {
    dow: d.toLocaleDateString('en-IN', { weekday: 'short' }),
    day: String(d.getDate()),
    monthLabel: d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
  };
}

function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

function formatMonthKey(monthKey: string): string {
  const d = new Date(`${monthKey}-01T00:00:00`);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function SchedulePreviewSection({
  settings,
  services,
  slots,
  upiConfigured,
  googleClientId = '',
  currentUser,
  onUserAuthenticated,
  selectedPlanId,
  onChangePlanId,
  selectedService,
  onChangeService,
  onSlotsRefresh,
}: SchedulePreviewSectionProps) {
  const plans = useMemo(() => buildGuidancePlans(settings), [settings]);
  const activePlan = useMemo(
    () => getPlanById(plans, selectedPlanId),
    [plans, selectedPlanId]
  );

  const todayIso = getTodayIsoDate();

  const futureSlots = useMemo(
    () => slots.filter((s) => s.slot_date >= todayIso && s.is_available && !s.is_booked),
    [slots, todayIso]
  );

  const slotsByDate = useMemo(() => {
    const map = new Map<string, TimeSlot[]>();
    for (const s of futureSlots) {
      const list = map.get(s.slot_date) ?? [];
      list.push(s);
      map.set(s.slot_date, list);
    }
    return map;
  }, [futureSlots]);

  const sortedDates = useMemo(
    () => Array.from(slotsByDate.keys()).sort(),
    [slotsByDate]
  );

  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [mobileStep, setMobileStep] = useState<1 | 2>(1);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('');

  const availableMonths = useMemo(() => {
    const keys = Array.from(new Set(sortedDates.map(getMonthKey))).sort();
    return keys;
  }, [sortedDates]);

  const activeMonthKey = useMemo(() => {
    if (selectedMonthKey && availableMonths.includes(selectedMonthKey)) return selectedMonthKey;
    return availableMonths[0] ?? '';
  }, [selectedMonthKey, availableMonths]);

  const activeMonthIndex = availableMonths.indexOf(activeMonthKey);

  const visibleDates = useMemo(() => {
    if (!activeMonthKey) return sortedDates;
    return sortedDates.filter((d) => getMonthKey(d) === activeMonthKey);
  }, [sortedDates, activeMonthKey]);

  const isSlotBookableForPlan = (slot: TimeSlot, plan: PlanId): boolean =>
    plan === 'premium' ? slot.can_book_60 !== false : slot.can_book_30 !== false;

  const getSlotEndForPlan = (slot: TimeSlot, plan: PlanId, durationMinutes: number): string => {
    if (plan === 'premium' && slot.end_time_60) return slot.end_time_60;
    if (plan === 'standard' && slot.end_time_30) return slot.end_time_30;
    const [sh, sm] = slot.start_time.split(':').map(Number);
    const endTotal = sh * 60 + sm + durationMinutes;
    return `${String(Math.floor(endTotal / 60) % 24).padStart(2, '0')}:${String(
      endTotal % 60
    ).padStart(2, '0')}`;
  };

  const activeDate = useMemo(() => {
    if (selectedDate && slotsByDate.has(selectedDate)) return selectedDate;
    return sortedDates[0] ?? '';
  }, [selectedDate, slotsByDate, sortedDates]);

  const slotsForDate = activeDate ? slotsByDate.get(activeDate) ?? [] : [];

  const effectiveSlotId = useMemo(() => {
    if (
      selectedSlotId &&
      futureSlots.some(
        (s) => s.id === selectedSlotId && isSlotBookableForPlan(s, activePlan.id)
      )
    ) {
      return selectedSlotId;
    }
    return slotsForDate.find((s) => isSlotBookableForPlan(s, activePlan.id))?.id ?? null;
  }, [selectedSlotId, futureSlots, slotsForDate, activePlan.id]);

  const selectedSlotObj = useMemo(
    () => futureSlots.find((s) => s.id === effectiveSlotId) ?? null,
    [futureSlots, effectiveSlotId]
  );

  const count30ForDate = slotsForDate.filter((s) => isSlotBookableForPlan(s, 'standard')).length;
  const count60ForDate = slotsForDate.filter((s) => isSlotBookableForPlan(s, 'premium')).length;

  // Candidate Form State
  const [fullName, setFullName] = useState(currentUser?.full_name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [education, setEducation] = useState('');
  const [careerProblem, setCareerProblem] = useState('');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setFullName((prev) => prev || currentUser.full_name || '');
    setPhone((prev) => prev || currentUser.phone || '');
    setEmail(currentUser.email || '');
  }, [currentUser]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [upiOrder, setUpiOrder] = useState<UpiOrder | null>(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [copiedUpiId, setCopiedUpiId] = useState(false);
  const [copiedAmount, setCopiedAmount] = useState(false);
  const [pendingVerification, setPendingVerification] = useState<{
    booking: Booking;
    utr: string;
    message: string;
  } | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [lastPaymentId, setLastPaymentId] = useState('');
  const [copiedMeetLink, setCopiedMeetLink] = useState(false);

  const isPopupOpen =
    isFormModalOpen ||
    Boolean(upiOrder) ||
    Boolean(pendingVerification) ||
    Boolean(confirmedBooking);

  const openBookingPopup = () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setIsFormModalOpen(true);
  };

  const closeBookingPopup = () => {
    if (loading) return;
    if (upiOrder) {
      setUpiOrder(null);
      setErrorMsg(null);
      setIsFormModalOpen(false);
      return;
    }
    if (confirmedBooking) {
      setConfirmedBooking(null);
      setSelectedSlotId(null);
    }
    if (pendingVerification) {
      setPendingVerification(null);
      setSelectedSlotId(null);
    }
    setErrorMsg(null);
    setIsFormModalOpen(false);
  };

  useEffect(() => {
    if (!isPopupOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading && !upiOrder) {
        closeBookingPopup();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isPopupOpen, loading, upiOrder, confirmedBooking, pendingVerification]);

  const detailsReady =
    fullName.trim().length >= 2 &&
    phone.trim().length >= 8 &&
    email.includes('@') &&
    education.trim().length >= 2 &&
    careerProblem.trim().length >= 10;

  const validateDetails = (): boolean => {
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return false;
    }
    if (phone.trim().length < 8) {
      setErrorMsg('Please enter a valid 10-digit WhatsApp / mobile number.');
      return false;
    }
    if (!email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return false;
    }
    if (education.trim().length < 2) {
      setErrorMsg('Please choose or type your education / career stage.');
      return false;
    }
    if (careerProblem.trim().length < 10) {
      setErrorMsg('Please share a brief note on your career goal or concern (at least 10 characters).');
      return false;
    }
    return true;
  };

  const handleSaveEnquiryOnly = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!currentUser) {
      setErrorMsg('Please sign in first to save your enquiry.');
      return;
    }
    if (!validateDetails()) return;

    setLoading(true);
    try {
      const res = await apiRequest<{ enquiry_id: number; candidate_id: number; message: string }>(
        '/api/public/enquiries',
        {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName,
            phone,
            email: currentUser.email,
            education,
            career_problem: careerProblem,
            service_interest: `${activePlan.name} (₹${activePlan.priceInr}) — ${selectedService}`,
            source: 'enquiry_form',
          }),
        }
      );
      setInfoMsg(res.message);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save enquiry.';
      if (/authentication required|invalid or expired user session/i.test(message)) {
        onUserAuthenticated?.(null);
      }
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleBookAndPay = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!currentUser) {
      setErrorMsg('Please sign in first to book a session.');
      return;
    }
    if (!validateDetails()) return;
    if (!effectiveSlotId) {
      setErrorMsg('Please select an available date and time slot, or save an enquiry.');
      return;
    }
    if (!acceptedPolicy) {
      setErrorMsg('Please accept the Cancellation & Rescheduling Policy before proceeding.');
      return;
    }

    setLoading(true);
    try {
      const booking = await apiRequest<Booking>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          slot_id: effectiveSlotId,
          plan_id: activePlan.id,
          service_name: `${activePlan.name} — ${selectedService}`,
          full_name: fullName,
          phone,
          email: currentUser.email,
          education,
          career_problem: careerProblem,
        }),
      });

      const order = await apiRequest<UpiOrder>(
        `/api/payments/upi/create-order?booking_id=${booking.id}`,
        { method: 'POST' }
      );
      setUpiOrder(order);
      setUtrNumber('');
      setLoading(false);
    } catch (err) {
      setLoading(false);
      await onSlotsRefresh();
      const message = err instanceof Error ? err.message : 'Unable to initiate session booking.';
      if (/authentication required|invalid or expired user session/i.test(message)) {
        onUserAuthenticated?.(null);
      }
      setErrorMsg(message);
    }
  };

  const handleSubmitUpiPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!upiOrder) return;
    const cleanUtr = utrNumber.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{12,22}$/.test(cleanUtr)) {
      setErrorMsg(
        'Please enter a valid 12-digit UPI Reference / UTR number (12–22 letters/digits, no spaces).'
      );
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await apiRequest<{
        status: string;
        order_id: string;
        utr_number: string;
        message: string;
        booking?: Booking | null;
      }>('/api/payments/upi/submit', {
        method: 'POST',
        body: JSON.stringify({
          booking_id: upiOrder.booking_id,
          order_id: upiOrder.order_id,
          utr_number: cleanUtr,
        }),
      });

      if (res.status === 'Confirmed' && res.booking) {
        setConfirmedBooking(res.booking);
        setLastPaymentId(res.utr_number);
        setUpiOrder(null);
      } else if (res.booking) {
        setPendingVerification({
          booking: res.booking,
          utr: res.utr_number,
          message: res.message,
        });
        setUpiOrder(null);
      }
      await onSlotsRefresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not submit UPI reference.';
      if (/authentication required|invalid or expired user session/i.test(message)) {
        onUserAuthenticated?.(null);
      }
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp_number,
    `Hi Chanchal! I'd like to book the ${activePlan.name} (₹${activePlan.priceInr}). Name: ${fullName || 'Candidate'}`
  );

  const meetFullUrl = confirmedBooking?.meet_room_code
    ? `${window.location.origin}/meet/${confirmedBooking.meet_room_code}`
    : '';

  return (
    <section id="schedule" className="border-b border-[var(--border)] bg-white py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--gold-text)]">
              SESSION BOOKING &amp; LIVE SLOTS
            </p>
            <h2
              className="font-display text-3xl font-semibold tracking-tight text-[var(--navy)] sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              Reserve your 1-on-1 career session
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Choose your pack (₹{plans[0].priceInr} or ₹{plans[1].priceInr}), tap an available date &amp; time slot, and confirm
              your live video session in under a minute.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-xs font-bold text-[var(--navy)] md:self-auto">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-600" />
            </span>
            {futureSlots.length} Open Slots Available
          </div>
        </Reveal>

        <div className="space-y-4 sm:space-y-6">
          {/* MOBILE INTERACTIVE STEPPER (Plan > Date & Time > Details Popup) */}
          <div className="flex items-center justify-between gap-1 rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-1.5 lg:hidden">
            {(
              [
                { num: 1 as const, label: 'Plan', done: true },
                { num: 2 as const, label: 'Date & Time', done: Boolean(selectedSlotObj) },
                { num: 3 as const, label: 'Details', done: detailsReady },
              ] as const
            ).map((step, idx) => {
              const active = step.num !== 3 && mobileStep === step.num;
              const completed =
                (step.num === 1 && mobileStep === 2) ||
                (step.num === 2 && Boolean(selectedSlotObj) && mobileStep !== 2);
              return (
                <div key={step.num} className="flex flex-1 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (step.num === 3) {
                        openBookingPopup();
                      } else {
                        setMobileStep(step.num);
                      }
                    }}
                    className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-bold transition ${
                      active
                        ? 'bg-[var(--navy)] text-white shadow-xs'
                        : completed
                        ? 'bg-white text-emerald-700'
                        : 'text-[var(--muted)] hover:text-[var(--navy)]'
                    }`}
                  >
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-extrabold ${
                        active
                          ? 'bg-[var(--gold)] text-[var(--navy)]'
                          : completed
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[var(--lavender)] text-[var(--navy)]'
                      }`}
                    >
                      {completed && !active ? <Check size={11} /> : step.num}
                    </span>
                    <span className="truncate">{step.label}</span>
                  </button>
                  {idx < 2 && (
                    <ChevronRight size={13} className="shrink-0 text-[var(--muted)]/60" />
                  )}
                </div>
              );
            })}
          </div>

          {/* DESKTOP 3-STEP PROGRESS BAR */}
          <div className="hidden grid-cols-3 gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-3 lg:grid">
            {[
              {
                num: 1,
                title: 'Pack Chosen',
                sub: `${activePlan.shortName} · ₹${activePlan.priceInr} (${activePlan.durationMinutes}m)`,
                done: true,
              },
              {
                num: 2,
                title: 'Date & Time Slot',
                sub: selectedSlotObj
                  ? `${formatDateDisplay(selectedSlotObj.slot_date)} · ${formatTime12h(
                      selectedSlotObj.start_time
                    )}`
                  : 'Tap an available slot',
                done: Boolean(selectedSlotObj),
              },
              {
                num: 3,
                title: 'Your Details & Pay',
                sub: detailsReady ? 'Details ready in popup' : 'Opens in a quick popup',
                done: detailsReady,
              },
            ].map((item) => (
              <div
                key={item.num}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                  item.done
                    ? 'border-emerald-200 bg-white'
                    : 'border-[var(--border)] bg-white/60'
                }`}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    item.done
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--lavender)] text-[var(--navy)]'
                  }`}
                >
                  {item.done ? <Check size={14} /> : item.num}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--navy)]">{item.title}</div>
                  <div className="truncate text-[11px] text-[var(--muted)]">{item.sub}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            {/* LEFT COLUMN: PLAN & SLOT PICKER */}
            <div className="space-y-6 lg:col-span-7">
              {/* STEP 1: PACK & FOCUS */}
              <div
                className={`editorial-shadow rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-4 sm:p-6 ${
                  mobileStep === 1 ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--navy)]">
                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-[var(--navy)] text-[11px] font-bold text-[var(--gold)]">
                      1
                    </span>
                    Select a Plan
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--muted)] sm:text-xs">
                    Live 1:1 Video
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {plans.map((plan) => {
                    const selected = activePlan.id === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => onChangePlanId(plan.id)}
                        className={`flex cursor-pointer flex-col justify-between rounded-xl border-2 p-3 text-left transition sm:p-4 ${
                          selected
                            ? 'border-[var(--gold)] bg-[var(--gold-soft)]/70 shadow-sm lg:border-[var(--navy)] lg:bg-white'
                            : 'border-[var(--border)] bg-white/80 hover:border-[var(--gold)]'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="text-xs font-extrabold text-[var(--navy)]">
                              {plan.shortName}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase sm:px-2 sm:text-[10px] ${
                                plan.recommended
                                  ? 'bg-[var(--navy)] text-[var(--gold)]'
                                  : 'bg-[var(--lavender)] text-[var(--navy)]'
                              }`}
                            >
                              {plan.recommended ? 'Popular' : 'Starter'}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-baseline gap-1">
                            <span className="font-mono-num text-xl font-extrabold text-[var(--navy)] sm:text-2xl">
                              ₹{plan.priceInr}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] font-semibold text-[var(--muted)]">
                            {plan.durationMinutes} Minutes
                          </div>
                          <p className="mt-1.5 hidden text-[11px] leading-relaxed text-[var(--muted)] sm:block">
                            {plan.id === 'standard'
                              ? 'Career direction, resume tips & focused Q&A.'
                              : 'Mock interview, English confidence & 15-day support.'}
                          </p>
                        </div>
                        <div className="mt-2.5 flex items-center gap-1 text-[10px] font-bold text-[var(--navy)] sm:mt-3 sm:text-[11px]">
                          {selected ? (
                            <>
                              <Check size={12} className="text-emerald-700" /> Selected
                            </>
                          ) : (
                            'Tap to choose'
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4">
                  <label className="mb-1.5 block text-xs font-bold text-[var(--navy)]">
                    Focus Area / Topic
                  </label>
                  <select
                    value={selectedService}
                    onChange={(e) => onChangeService(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-white px-3.5 py-2.5 text-sm font-medium text-[var(--navy)] outline-none focus:border-[var(--navy)]"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.title}>
                        {s.icon} {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setMobileStep(2)}
                  className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--navy)] px-5 py-3 text-sm font-bold text-white shadow-xs transition active:scale-[0.99] lg:hidden"
                >
                  Continue to Date &amp; Time
                  <ArrowRight size={16} className="text-[var(--gold)]" />
                </button>
              </div>

              {/* STEP 2: CALENDAR STRIP & REAL AVAILABLE TIME SLOTS */}
              <div
                className={`editorial-shadow rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-4 sm:p-6 ${
                  mobileStep === 2 ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[var(--navy)]">
                    <span className="grid h-6 w-6 place-items-center rounded-lg bg-[var(--navy)] text-[11px] font-bold text-[var(--gold)]">
                      2
                    </span>
                    Select Date &amp; Time (IST)
                  </span>
                  {selectedSlotObj && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 sm:text-[11px]">
                      Selected ✓
                    </span>
                  )}
                </div>

                {futureSlots.length === 0 ? (
                  <div className="rounded-xl border border-[var(--border)] bg-white p-5 text-center">
                    <CalendarClock size={24} className="mx-auto mb-2 text-[var(--navy)]" />
                    <p className="text-sm font-bold text-[var(--navy)]">
                      No open slots published right now
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Click <strong>Save My Enquiry</strong> — we will notify you as soon as new slots open.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Calendar Month Header + Horizontal Day Strip */}
                    <div className="rounded-2xl border border-[var(--border)] bg-white p-3.5">
                      <div className="mb-3 flex items-center justify-between">
                        <button
                          type="button"
                          disabled={activeMonthIndex <= 0}
                          onClick={() => {
                            if (activeMonthIndex > 0) {
                              const prevMonth = availableMonths[activeMonthIndex - 1];
                              setSelectedMonthKey(prevMonth);
                              const firstDate = sortedDates.find((d) => getMonthKey(d) === prevMonth);
                              if (firstDate) setSelectedDate(firstDate);
                            }
                          }}
                          aria-label="Previous month"
                          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[var(--border)] text-[var(--navy)] transition hover:border-[var(--gold)] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <div className="text-xs font-extrabold text-[var(--navy)] sm:text-sm">
                          {activeMonthKey ? formatMonthKey(activeMonthKey) : 'Available Dates'}
                        </div>
                        <button
                          type="button"
                          disabled={
                            activeMonthIndex < 0 ||
                            activeMonthIndex >= availableMonths.length - 1
                          }
                          onClick={() => {
                            if (activeMonthIndex < availableMonths.length - 1) {
                              const nextMonth = availableMonths[activeMonthIndex + 1];
                              setSelectedMonthKey(nextMonth);
                              const firstDate = sortedDates.find((d) => getMonthKey(d) === nextMonth);
                              if (firstDate) setSelectedDate(firstDate);
                            }
                          }}
                          aria-label="Next month"
                          className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-[var(--border)] text-[var(--navy)] transition hover:border-[var(--gold)] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>

                      <div className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1">
                        {visibleDates.map((iso) => {
                          const daySlots = slotsByDate.get(iso) ?? [];
                          const compatibleCount = daySlots.filter((s) =>
                            isSlotBookableForPlan(s, activePlan.id)
                          ).length;
                          const isSelected = activeDate === iso;
                          const tile = formatCalendarDayTile(iso);
                          const isToday = iso === todayIso;
                          return (
                            <button
                              key={iso}
                              type="button"
                              onClick={() => {
                                setSelectedDate(iso);
                                const first = daySlots.find((s) =>
                                  isSlotBookableForPlan(s, activePlan.id)
                                );
                                if (first) setSelectedSlotId(first.id);
                              }}
                              className={`flex min-w-[64px] shrink-0 snap-start cursor-pointer flex-col items-center rounded-xl border-2 px-2.5 py-2.5 transition ${
                                isSelected
                                  ? 'border-[var(--navy)] bg-[var(--navy)] text-white shadow-sm'
                                  : 'border-[var(--border)] bg-[var(--ivory)] text-[var(--navy)] hover:border-[var(--gold)]'
                              }`}
                            >
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider ${
                                  isSelected ? 'text-[var(--gold)]' : 'text-[var(--muted)]'
                                }`}
                              >
                                {isToday ? 'Today' : tile.dow}
                              </span>
                              <span className="font-mono-num mt-0.5 text-lg font-extrabold leading-none">
                                {tile.day}
                              </span>
                              <span
                                className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                                  isSelected
                                    ? 'bg-white/15 text-white'
                                    : compatibleCount > 0
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    isSelected
                                      ? 'bg-[var(--gold)]'
                                      : compatibleCount > 0
                                      ? 'bg-emerald-600'
                                      : 'bg-amber-500'
                                  }`}
                                />
                                {compatibleCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Plain-Language Availability Banner + Next Available Shortcut */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-950">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                        <span className="inline-block h-2 w-2 rounded-full bg-emerald-600" />
                        <span>
                          <strong>{activeDate ? formatDateDisplay(activeDate) : ''}</strong>:
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-bold text-[var(--navy)]">
                          {count30ForDate} × 30m
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-bold text-[var(--navy)]">
                          {count60ForDate} × 60m
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextSlot = futureSlots.find((s) =>
                            isSlotBookableForPlan(s, activePlan.id)
                          );
                          if (!nextSlot) return;
                          setSelectedMonthKey(getMonthKey(nextSlot.slot_date));
                          setSelectedDate(nextSlot.slot_date);
                          setSelectedSlotId(nextSlot.id);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--navy)] px-2.5 py-1 text-[10px] font-bold text-[var(--gold)] transition hover:bg-[var(--navy-light)]"
                      >
                        <Sparkles size={11} />
                        Next Available
                      </button>
                    </div>

                    {/* Time Slots Grid (grouped by Morning / Afternoon / Evening when 4+ slots) */}
                    <div>
                      <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                        <span>
                          {activePlan.durationMinutes}-min Slots ({activePlan.shortName})
                        </span>
                        {activeDate && (
                          <span className="normal-case text-[var(--navy)]">
                            {formatDateDisplay(activeDate)}
                          </span>
                        )}
                      </div>
                      {(() => {
                        const renderSlotCard = (slot: TimeSlot) => {
                          const canBookCurrent = isSlotBookableForPlan(slot, activePlan.id);
                          const canBook30 = isSlotBookableForPlan(slot, 'standard');
                          const canBook60 = isSlotBookableForPlan(slot, 'premium');
                          const isSel = canBookCurrent && effectiveSlotId === slot.id;
                          const calcEnd = getSlotEndForPlan(
                            slot,
                            activePlan.id,
                            activePlan.durationMinutes
                          );

                          if (!canBookCurrent) {
                            return (
                              <div
                                key={slot.id}
                                className="flex flex-col justify-between gap-2 rounded-xl border border-dashed border-[var(--border)] bg-white/60 px-3.5 py-3 text-left"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 opacity-75">
                                    <Clock size={15} className="text-[var(--muted)]" />
                                    <div>
                                      <div className="tabular-nums text-xs font-bold text-[var(--navy)]">
                                        {formatTime12h(slot.start_time)} – {formatTime12h(getSlotEndForPlan(slot, 'standard', 30))}
                                      </div>
                                      <div className="text-[11px] text-[var(--muted)]">
                                        Fits 30-min pack only
                                      </div>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onChangePlanId('standard');
                                      setSelectedSlotId(slot.id);
                                    }}
                                    className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--ivory)] px-2.5 py-1 text-[10px] font-bold text-[var(--navy)] hover:border-[var(--gold)]"
                                  >
                                    Use 30m (₹{plans[0].priceInr})
                                  </button>
                                </div>
                              </div>
                            );
                          }

                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => setSelectedSlotId(slot.id)}
                              className={`flex cursor-pointer flex-col justify-between gap-1.5 rounded-xl border-2 px-3.5 py-3 text-left transition active:scale-[0.99] ${
                                isSel
                                  ? 'border-[var(--navy)] bg-white shadow-xs'
                                  : 'border-[var(--border)] bg-white/90 hover:border-[var(--gold)]'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <Clock
                                    size={15}
                                    className={isSel ? 'text-[var(--gold-text)]' : 'text-[var(--muted)]'}
                                  />
                                  <div>
                                    <div className="tabular-nums text-xs font-bold text-[var(--navy)]">
                                      {formatTime12h(slot.start_time)} – {formatTime12h(calcEnd)}
                                    </div>
                                    <div className="text-[11px] text-[var(--muted)]">
                                      {activePlan.durationMinutes} mins · IST
                                    </div>
                                  </div>
                                </div>
                                {isSel ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--navy)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold)]">
                                    <Check size={11} /> Selected
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                    Available
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between border-t border-[var(--border)]/70 pt-1.5 text-[10px] font-medium text-[var(--muted)]">
                                <span>
                                  Works for: {canBook30 && canBook60 ? '30m & 60m' : canBook30 ? '30m pack' : '60m pack'}
                                </span>
                                <span className="font-semibold text-emerald-700">No clash</span>
                              </div>
                            </button>
                          );
                        };

                        if (slotsForDate.length < 4) {
                          return (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
                              {slotsForDate.map(renderSlotCard)}
                            </div>
                          );
                        }

                        const groups = [
                          {
                            label: 'Morning (Before 12 PM)',
                            items: slotsForDate.filter((s) => Number(s.start_time.split(':')[0]) < 12),
                          },
                          {
                            label: 'Afternoon (12 PM – 5 PM)',
                            items: slotsForDate.filter((s) => {
                              const h = Number(s.start_time.split(':')[0]);
                              return h >= 12 && h < 17;
                            }),
                          },
                          {
                            label: 'Evening (5 PM Onwards)',
                            items: slotsForDate.filter((s) => Number(s.start_time.split(':')[0]) >= 17),
                          },
                        ].filter((g) => g.items.length > 0);

                        return (
                          <div className="space-y-3.5">
                            {groups.map((group) => (
                              <div key={group.label}>
                                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[var(--muted)]">
                                  <span>{group.label}</span>
                                  <span>{group.items.length} slot{group.items.length > 1 ? 's' : ''}</span>
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
                                  {group.items.map(renderSlotCard)}
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex gap-2 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileStep(1)}
                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-xs font-bold text-[var(--navy)]"
                  >
                    <ArrowLeft size={14} />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={openBookingPopup}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--gold)] px-4 py-3 text-sm font-extrabold text-[var(--navy)] shadow-xs transition hover:brightness-105 active:scale-[0.99]"
                  >
                    {effectiveSlotId ? 'Continue to Details & Pay' : 'Fill Enquiry Form'}
                    <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: INLINE STICKY SUMMARY (OPENS POPUP) */}
            <div className="hidden lg:sticky lg:top-24 lg:col-span-5 lg:block">
              <div className="editorial-shadow overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
                <div className="bg-[var(--navy)] px-6 py-5 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--gold)]">
                      <Sparkles size={12} /> Booking Summary
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold">
                      {activePlan.durationMinutes} mins
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-white">
                      {activePlan.name}
                    </h3>
                    <span className="font-mono-num text-2xl font-bold text-[var(--gold)]">
                      ₹{activePlan.priceInr}
                    </span>
                  </div>
                </div>

                <div className="space-y-5 p-6">
                  <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--ivory)] p-4 text-xs">
                    <div className="flex justify-between gap-3">
                      <span className="text-[var(--muted)]">Focus Topic</span>
                      <span className="text-right font-semibold text-[var(--navy)]">
                        {selectedService}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[var(--muted)]">Date &amp; Slot</span>
                      <span className="text-right font-bold text-[var(--navy)]">
                        {selectedSlotObj
                          ? `${formatDateDisplay(selectedSlotObj.slot_date)} · ${formatTime12h(
                              selectedSlotObj.start_time
                            )}–${formatTime12h(
                              getSlotEndForPlan(
                                selectedSlotObj,
                                activePlan.id,
                                activePlan.durationMinutes
                              )
                            )}`
                          : 'No open slot selected'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[var(--muted)]">Slot Status</span>
                      <span
                        className={`text-right font-bold ${
                          selectedSlotObj ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {selectedSlotObj
                          ? 'Available · Break gap clear'
                          : 'Choose an open slot'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-[var(--muted)]">How You Join</span>
                      <span className="text-right font-semibold text-[var(--navy)]">
                        Direct link on this website
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-[var(--border)] pt-2.5 text-sm">
                      <span className="font-bold text-[var(--navy)]">Total Payable</span>
                      <span className="font-mono-num font-extrabold text-[var(--navy)]">
                        ₹{activePlan.priceInr}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={openBookingPopup}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--gold)] px-6 py-3.5 text-sm font-extrabold text-[var(--navy)] shadow-sm transition hover:brightness-105"
                    >
                      {effectiveSlotId
                        ? 'Continue to Details & Pay'
                        : 'Save My Enquiry (No Slot Yet)'}
                      <ArrowRight size={16} />
                    </button>

                    <div className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-1.5 text-[11px] font-semibold text-emerald-800">
                      <ShieldCheck size={13} className="text-emerald-600" />
                      {currentUser
                        ? 'Signed in · Confirmed within 5 mins'
                        : 'Sign in required to book & track history'}
                    </div>

                    {whatsappUrl && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 pt-1 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        <MessageCircle size={14} /> Have a quick doubt? Chat on WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CENTERED POPUP MODAL: DETAILS, UPI PAYMENT & CONFIRMATION */}
      {isPopupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Booking Details and Payment"
          onClick={(e) => {
            if (e.target === e.currentTarget && !loading && !upiOrder) {
              closeBookingPopup();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101C3A]/65 p-3 backdrop-blur-sm sm:p-6"
        >
          <div className="animate-modal-in relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 bg-[var(--navy)] px-5 py-4 text-white sm:px-6">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[1.8px] text-[var(--gold)] sm:text-[11px]">
                  <Sparkles size={12} />
                  {confirmedBooking
                    ? 'Booking Confirmed'
                    : pendingVerification
                    ? 'Payment Submitted'
                    : upiOrder
                    ? 'Scan & Pay via UPI'
                    : !currentUser
                    ? 'Sign In Required'
                    : 'Step 3 · Your Details & Payment'}
                </div>
                <h3 className="font-display mt-0.5 truncate text-lg font-semibold text-white sm:text-xl">
                  {confirmedBooking
                    ? `You're booked, ${confirmedBooking.candidate?.full_name || fullName}!`
                    : pendingVerification
                    ? 'Verification in Progress'
                    : upiOrder
                    ? `Pay ₹${upiOrder.amount_inr} to Confirm Slot`
                    : !currentUser
                    ? 'Sign in to Continue Booking'
                    : `${activePlan.name} · ₹${activePlan.priceInr}`}
                </h3>
                {!confirmedBooking && !pendingVerification && !upiOrder && (
                  <p className="mt-0.5 truncate text-[11px] text-white/75">
                    {selectedSlotObj
                      ? `${formatDateDisplay(selectedSlotObj.slot_date)} · ${formatTime12h(
                          selectedSlotObj.start_time
                        )}–${formatTime12h(
                          getSlotEndForPlan(
                            selectedSlotObj,
                            activePlan.id,
                            activePlan.durationMinutes
                          )
                        )} (${activePlan.durationMinutes}m IST)`
                      : 'No slot selected — you can save an enquiry'}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={closeBookingPopup}
                aria-label="Close popup"
                className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="overflow-y-auto p-5 sm:p-6">
              {confirmedBooking ? (
                <div className="text-center">
                  <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                    <CheckCircle2 size={30} />
                  </div>
                  <div className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">
                    PAYMENT VERIFIED · SLOT CONFIRMED
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--muted)] sm:text-sm">
                    Confirmation details have been sent to {confirmedBooking.candidate?.email || email}.
                  </p>

                  <div className="mx-auto mt-5 max-w-md rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-4 text-left text-xs">
                    <div className="flex justify-between py-1.5">
                      <span className="text-[var(--muted)]">Booking ID</span>
                      <span className="font-mono-num font-bold text-[var(--navy)]">
                        #{confirmedBooking.id}
                      </span>
                    </div>
                    {lastPaymentId && (
                      <div className="flex justify-between py-1.5">
                        <span className="text-[var(--muted)]">Payment ID</span>
                        <span className="font-mono-num font-bold text-[var(--navy)]">
                          {lastPaymentId}
                        </span>
                      </div>
                    )}
                    {confirmedBooking.slot && (
                      <div className="flex justify-between py-1.5">
                        <span className="text-[var(--muted)]">Date &amp; Time</span>
                        <span className="font-bold text-[var(--navy)]">
                          {formatDateDisplay(confirmedBooking.slot.slot_date)} ·{' '}
                          {formatTime12h(confirmedBooking.slot.start_time)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between py-1.5">
                      <span className="text-[var(--muted)]">Pack Paid</span>
                      <span className="font-mono-num font-bold text-emerald-700">
                        ₹{confirmedBooking.amount_inr}
                      </span>
                    </div>

                    {confirmedBooking.meet_room_code && (
                      <div className="mt-3.5 space-y-2.5 border-t border-[var(--border)] pt-3.5">
                        <div className="flex items-center gap-1.5 font-bold text-[var(--navy)]">
                          <Video size={15} className="text-[var(--gold)]" />
                          In-App Live Video Room Ready
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Link
                            to={`/meet/${confirmedBooking.meet_room_code}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--navy-light)]"
                          >
                            Open Live Meet Room →
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(meetFullUrl);
                              setCopiedMeetLink(true);
                              setTimeout(() => setCopiedMeetLink(false), 2000);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border)] bg-white px-3.5 py-2.5 text-xs font-bold text-[var(--navy)]"
                          >
                            <Copy size={13} />
                            {copiedMeetLink ? 'Copied!' : 'Copy Room Link'}
                          </button>
                          <Link
                            to={currentUser ? '/account' : '/login'}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-white px-3.5 py-2.5 text-xs font-bold text-[var(--navy)] hover:border-[var(--gold)]"
                          >
                            {currentUser ? 'View in My Account →' : 'Sign In to Track Bookings →'}
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={closeBookingPopup}
                    className="mt-5 cursor-pointer rounded-xl border border-[var(--border)] bg-white px-5 py-2.5 text-xs font-bold text-[var(--navy)] hover:border-[var(--gold)]"
                  >
                    Done · Close Window
                  </button>
                </div>
              ) : pendingVerification ? (
                <div className="text-center">
                  <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-amber-100 text-amber-700">
                    <Clock size={30} />
                  </div>
                  <div className="text-xs font-extrabold uppercase tracking-[2px] text-amber-800">
                    PAYMENT SUBMITTED · VERIFYING
                  </div>
                  <h4 className="font-display mt-1.5 text-xl font-bold text-[var(--navy)]">
                    Confirmation Email Within 5 Minutes
                  </h4>
                  <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--muted)] sm:text-sm">
                    {pendingVerification.message}
                  </p>

                  <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-4 text-left text-xs">
                    <div className="flex justify-between py-1.5">
                      <span className="text-[var(--muted)]">Booking ID</span>
                      <span className="font-mono-num font-bold text-[var(--navy)]">
                        #{pendingVerification.booking.id}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-[var(--muted)]">UPI Reference (UTR)</span>
                      <span className="font-mono font-bold text-[var(--navy)]">
                        {pendingVerification.utr}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-[var(--muted)]">Amount</span>
                      <span className="font-mono-num font-bold text-emerald-700">
                        ₹{pendingVerification.booking.amount_inr}
                      </span>
                    </div>
                    {pendingVerification.booking.slot && (
                      <div className="flex justify-between py-1.5">
                        <span className="text-[var(--muted)]">Held Slot</span>
                        <span className="font-bold text-[var(--navy)]">
                          {formatDateDisplay(pendingVerification.booking.slot.slot_date)} ·{' '}
                          {formatTime12h(pendingVerification.booking.slot.start_time)}
                        </span>
                      </div>
                    )}
                    <div className="mt-3.5 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3.5">
                      <Link
                        to={currentUser ? '/account' : '/login'}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--navy-light)]"
                      >
                        {currentUser ? 'Track Status in My Account →' : 'Sign In to Track Status →'}
                      </Link>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeBookingPopup}
                    className="mt-5 cursor-pointer rounded-xl border border-[var(--border)] bg-white px-5 py-2.5 text-xs font-bold text-[var(--navy)] hover:border-[var(--gold)]"
                  >
                    Done · Close Window
                  </button>
                </div>
              ) : upiOrder ? (
                <div>
                  <p className="text-center text-xs text-[var(--muted)]">
                    Scan with Google Pay, PhonePe, Paytm, or BHIM. Amount ₹{upiOrder.amount_inr} is locked automatically.
                  </p>

                  {errorMsg && (
                    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                      {errorMsg}
                    </div>
                  )}

                  <div className="mt-4 flex flex-col items-center rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-4 sm:p-5">
                    <img
                      src={upiOrder.qr_data_url}
                      alt={`UPI QR Code for ₹${upiOrder.amount_inr}`}
                      className="h-48 w-48 rounded-xl border border-[var(--border)] bg-white p-2 sm:h-52 sm:w-52"
                    />
                    <div className="mt-2.5 text-xs font-bold text-[var(--navy)]">
                      {upiOrder.payee_name}
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-semibold text-[var(--charcoal)]">
                      {upiOrder.upi_id}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(upiOrder.upi_id);
                          setCopiedUpiId(true);
                          setTimeout(() => setCopiedUpiId(false), 2000);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] bg-white px-3 py-1.5 text-[11px] font-bold text-[var(--navy)] hover:border-[var(--gold)]"
                      >
                        <Copy size={11} />
                        {copiedUpiId ? 'UPI ID Copied!' : 'Copy UPI ID'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(String(upiOrder.amount_inr));
                          setCopiedAmount(true);
                          setTimeout(() => setCopiedAmount(false), 2000);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border)] bg-white px-3 py-1.5 text-[11px] font-bold text-[var(--navy)] hover:border-[var(--gold)]"
                      >
                        <Copy size={11} />
                        {copiedAmount ? 'Amount Copied!' : `Copy Exact Amount (₹${upiOrder.amount_inr})`}
                      </button>
                    </div>
                    <p className="mt-2.5 max-w-xs text-center text-[11px] text-[var(--muted)]">
                      On mobile? Screenshot this QR and upload it from your gallery inside GPay / PhonePe / Paytm, or copy the UPI ID &amp; exact amount above.
                    </p>
                    <a
                      href={upiOrder.upi_uri}
                      className="mt-2.5 inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-extrabold text-[var(--gold)] shadow-xs transition hover:bg-[var(--navy-light)] sm:hidden"
                    >
                      Open UPI App to Pay ₹{upiOrder.amount_inr}
                      <ArrowRight size={14} />
                    </a>
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                      <ShieldCheck size={13} className="text-emerald-600" />
                      Secure Payment · GPay, PhonePe, Paytm, BHIM
                    </div>
                  </div>

                  <form onSubmit={handleSubmitUpiPayment} className="mt-4 space-y-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-[var(--navy)]">
                        Enter 12-Digit UPI Reference / UTR Number *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={12}
                        maxLength={22}
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value.replace(/\s+/g, '').toUpperCase())}
                        placeholder="e.g. 435218940123"
                        className="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-3 font-mono text-base text-[var(--charcoal)] outline-none focus:border-[var(--navy)] sm:text-sm"
                      />
                      <p className="mt-1 text-[11px] text-[var(--muted)]">
                        Enter the 12-digit UTR / UPI Ref ID (not a PhonePe/Paytm T26... order ID). Confirmation email &amp; meeting link arrive within 5 minutes of verification.
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--gold)] px-5 py-3.5 text-sm font-extrabold text-[var(--navy)] shadow-sm transition hover:brightness-105 disabled:opacity-60"
                      >
                        {loading ? 'Submitting...' : 'I Have Paid — Submit for Confirmation'}
                        <ArrowRight size={16} />
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setUpiOrder(null);
                          setErrorMsg(null);
                        }}
                        className="cursor-pointer rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-xs font-bold text-[var(--muted)] hover:text-[var(--navy)]"
                      >
                        Back
                      </button>
                    </div>
                  </form>
                </div>
              ) : !currentUser ? (
                <div className="space-y-4 py-2 text-center">
                  <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--lavender)] text-[var(--navy)]">
                    <Lock size={26} />
                  </div>
                  <div>
                    <h4 className="font-display text-xl font-bold text-[var(--navy)]">
                      Please Sign In First
                    </h4>
                    <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--muted)] sm:text-sm">
                      To book your session, save an enquiry, and track your booking &amp; payment
                      history (including live video links), please sign in with your verified email.
                    </p>
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                      {errorMsg}
                    </div>
                  )}

                  <div className="mx-auto max-w-sm space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-4">
                    {googleClientId && (
                      <>
                        <GoogleSignInButton
                          clientId={googleClientId}
                          text="continue_with"
                          onSuccess={(user) => {
                            setErrorMsg(null);
                            onUserAuthenticated?.(user);
                          }}
                          onError={(msg) => setErrorMsg(msg)}
                        />
                        <div className="relative text-center">
                          <div className="absolute inset-x-0 top-1/2 border-t border-[var(--border)]" />
                          <span className="relative bg-[var(--ivory)] px-2.5 text-[11px] font-medium text-[var(--muted)]">
                            or
                          </span>
                        </div>
                      </>
                    )}

                    <Link
                      to="/login?next=%2F%23schedule"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--navy)] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--navy-light)]"
                    >
                      Sign In / Create Account with Email
                      <ArrowRight size={16} />
                    </Link>

                    <p className="text-[11px] text-[var(--muted)]">
                      Your selected plan ({activePlan.shortName} · ₹{activePlan.priceInr}) is saved
                      and ready once you sign in.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBookAndPay} className="space-y-4">
                  {/* Compact Selected Slot Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-3.5 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-[var(--muted)]">Focus: </span>
                      <span className="font-bold text-[var(--navy)]">{selectedService}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFormModalOpen(false);
                        setMobileStep(2);
                      }}
                      className="cursor-pointer text-[11px] font-bold text-[var(--navy)] underline decoration-[var(--gold)] underline-offset-2"
                    >
                      Change Plan / Slot
                    </button>
                  </div>

                  {errorMsg && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                      {errorMsg}
                    </div>
                  )}
                  {infoMsg && (
                    <div className="rounded-xl border border-[var(--lavender-mid)] bg-[var(--lavender)] px-3.5 py-2.5 text-xs font-semibold text-[var(--navy)]">
                      {infoMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[var(--navy)]">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User
                          size={14}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                        />
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g., Aarav Sharma"
                          className={`w-full rounded-xl border bg-white py-2.5 pl-9 pr-3.5 text-base text-[var(--navy)] outline-none sm:text-sm ${
                            fullName.trim().length >= 2
                              ? 'border-emerald-300 focus:border-emerald-500'
                              : 'border-[var(--border)] focus:border-[var(--navy)]'
                          }`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-[var(--navy)]">
                        WhatsApp / Mobile Number *
                      </label>
                      <div className="flex overflow-hidden rounded-xl border border-[var(--border)] bg-white focus-within:border-[var(--navy)]">
                        <span className="flex items-center border-r border-[var(--border)] bg-[var(--canvas-100)] px-3 text-xs font-bold text-[var(--muted)]">
                          +91
                        </span>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="9876543210"
                          className="w-full px-3 py-2.5 text-base text-[var(--navy)] outline-none sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-[var(--navy)]">
                        Email Address *
                      </label>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <ShieldCheck size={11} /> Account Email
                      </span>
                    </div>
                    <input
                      type="email"
                      required
                      readOnly
                      value={currentUser.email}
                      className="w-full cursor-not-allowed rounded-xl border border-[var(--border)] bg-[var(--canvas-100)] px-3.5 py-2.5 text-base font-medium text-[var(--charcoal)] outline-none sm:text-sm"
                    />
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      Locked to your signed-in account so your receipt and live session link always match.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[var(--navy)]">
                      Current Stage / Education *
                    </label>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {EDUCATION_OPTIONS.map((stage) => {
                        const active = education === stage;
                        return (
                          <button
                            key={stage}
                            type="button"
                            onClick={() => setEducation(stage)}
                            className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                              active
                                ? 'border-[var(--navy)] bg-[var(--navy)] text-white'
                                : 'border-[var(--border)] bg-white text-[var(--charcoal)] hover:border-[var(--gold)]'
                            }`}
                          >
                            {stage}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="text"
                      required
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      placeholder="Or type your degree / current role (e.g., B.Tech CSE 2026 / Analyst)"
                      className="w-full rounded-xl border border-[var(--border)] bg-white px-3.5 py-2.5 text-base text-[var(--navy)] outline-none focus:border-[var(--navy)] sm:text-sm"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-[var(--navy)]">
                        What help do you need in this session? *
                      </label>
                      <span
                        className={`text-[11px] font-semibold ${
                          careerProblem.trim().length >= 10
                            ? 'text-emerald-700'
                            : 'text-[var(--muted)]'
                        }`}
                      >
                        {careerProblem.trim().length}/10 min chars
                      </span>
                    </div>
                    <textarea
                      required
                      minLength={10}
                      rows={3}
                      value={careerProblem}
                      onChange={(e) => setCareerProblem(e.target.value)}
                      placeholder="Share your target job role, resume struggles, interview fears, or job switch questions..."
                      className="w-full rounded-xl border border-[var(--border)] bg-white px-3.5 py-2.5 text-base text-[var(--navy)] outline-none focus:border-[var(--navy)] sm:text-sm"
                    />
                  </div>

                  {/* Payment Method Badge */}
                  <div
                    className={`flex items-center justify-between rounded-xl border-2 px-3.5 py-2.5 ${
                      upiConfigured
                        ? 'border-[var(--navy)] bg-[var(--lavender)]/50'
                        : 'border-[var(--border)] bg-white/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <QrCode size={16} className="shrink-0 text-[var(--navy)]" />
                      <div>
                        <div className="text-xs font-bold text-[var(--navy)]">UPI QR Code</div>
                        <div className="text-[10px] text-[var(--muted)]">
                          {upiConfigured
                            ? 'GPay, PhonePe, Paytm, BHIM · Confirmed in 5 mins'
                            : 'Not configured'}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[var(--navy)]">
                      {upiConfigured ? 'Active' : 'Disabled'}
                    </span>
                  </div>

                  {!upiConfigured && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                      UPI ID is not configured yet in Admin CMS. You can save your enquiry below and Chanchal will reach out to confirm your slot.
                    </div>
                  )}

                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--muted)]">
                    <input
                      type="checkbox"
                      checked={acceptedPolicy}
                      onChange={(e) => setAcceptedPolicy(e.target.checked)}
                      className="mt-0.5 accent-[var(--navy)]"
                    />
                    <span>
                      I understand that career guidance provides mentorship and direction (not a job
                      guarantee), and I agree to the Cancellation &amp; Rescheduling Policy.
                    </span>
                  </label>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={loading || !effectiveSlotId || !upiConfigured}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--gold)] px-6 py-3.5 text-sm font-extrabold text-[var(--navy)] shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {loading
                        ? 'Generating QR...'
                        : `Pay ₹${activePlan.priceInr} via UPI QR`}
                      <ArrowRight size={16} />
                    </button>

                    <div className="relative py-0.5 text-center">
                      <div className="absolute inset-x-0 top-1/2 border-t border-[var(--border)]" />
                      <span className="relative bg-white px-2.5 text-[11px] font-medium text-[var(--muted)]">
                        Not ready to pay yet?
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleSaveEnquiryOnly}
                      className="w-full cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-4 py-2.5 text-xs font-bold text-[var(--navy)] transition hover:border-[var(--gold)] disabled:opacity-60"
                    >
                      Save My Enquiry Only (Book Later)
                    </button>

                    <div className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-1.5 text-[11px] font-semibold text-emerald-800">
                      <ShieldCheck size={13} className="text-emerald-600" />
                      Secure Payment · Confirmed Within 5 Mins
                    </div>

                    {whatsappUrl && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 pt-1 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        <MessageCircle size={14} /> Have a quick doubt? Chat on WhatsApp
                      </a>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
