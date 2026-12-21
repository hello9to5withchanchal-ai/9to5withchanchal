import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  Check,
  Copy,
  CreditCard,
  LogOut,
  Plus,
  User,
  Video,
} from 'lucide-react';
import { apiRequest, clearUserToken } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { formatDateDisplay, formatTime12h } from '../lib/formatters';
import { UserDashboard } from '../types';

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'Confirmed':
    case 'Success':
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Pending':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Failed':
    case 'Cancelled':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'Refunded':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    default:
      return 'bg-[var(--ivory)] text-[var(--navy)] border-[var(--border)]';
  }
}

export function UserAccountPage() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<UserDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'meetings' | 'payments'>('meetings');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    apiRequest<UserDashboard>('/api/user/dashboard')
      .then((data) => {
        if (mounted) setDashboard(data);
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('authentication') || msg.toLowerCase().includes('session')) {
          navigate('/login', { replace: true });
        } else {
          setErrorMsg(msg || 'Could not load your account details.');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/user/auth/logout', { method: 'POST' });
    } catch {
      // clear local token and redirect even if logout request fails
    } finally {
      clearUserToken();
      navigate('/');
    }
  };

  const handleCopyMeetLink = (meetingId: number, roomCode: string) => {
    const url = `${window.location.origin}/meet/${roomCode}`;
    navigator.clipboard.writeText(url);
    setCopiedId(meetingId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--ivory)]">
        <div className="h-16 border-b border-[var(--border)] bg-white px-4">
          <div className="mx-auto flex h-full max-w-5xl items-center justify-between">
            <div className="h-8 w-36 animate-pulse rounded-xl bg-[var(--canvas-100)]" />
            <div className="h-8 w-28 animate-pulse rounded-xl bg-[var(--gold-soft)]" />
          </div>
        </div>
        <div className="mx-auto max-w-5xl space-y-4 px-4 py-8">
          <div className="h-24 animate-pulse rounded-3xl border border-[var(--border)] bg-white" />
          <div className="h-10 w-64 animate-pulse rounded-xl bg-[var(--canvas-100)]" />
          <div className="h-28 animate-pulse rounded-2xl border border-[var(--border)] bg-white" />
          <div className="h-28 animate-pulse rounded-2xl border border-[var(--border)] bg-white" />
        </div>
      </div>
    );
  }

  if (errorMsg || !dashboard) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ivory)] p-4">
        <div className="max-w-md rounded-2xl border border-[var(--border)] bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-medium text-red-700">{errorMsg || 'Session expired.'}</p>
          <Link
            to="/login"
            className="mt-4 inline-flex rounded-xl bg-[var(--navy)] px-5 py-2.5 text-xs font-bold text-white"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  const { user, meetings, payments } = dashboard;
  const confirmedCount = meetings.filter((m) => m.status === 'Confirmed' || m.status === 'Completed').length;
  const totalPaidInr = payments
    .filter((p) => p.status === 'Success')
    .reduce((sum, p) => sum + p.amount_inr, 0);

  return (
    <div className="min-h-screen bg-[var(--ivory)]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="9to5withChanchal Home">
            <BrandMark brandName="9to5withChanchal" />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/#schedule"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--gold)] px-3.5 py-2 text-xs font-extrabold text-[var(--navy)] transition hover:brightness-105"
            >
              <Plus size={14} />
              Book Session
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-xs font-semibold text-[var(--charcoal)] transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Profile + Summary Strip */}
        <div className="rounded-3xl border border-[var(--border)] bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--navy)] text-white">
                <User size={22} />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold text-[var(--navy)]">
                  {user.full_name}
                </h1>
                <p className="text-xs text-[var(--muted)]">
                  {user.email}
                  {user.phone ? ` · ${user.phone}` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--ivory)] px-4 py-2.5">
                <div className="text-[11px] font-semibold text-[var(--muted)]">Confirmed Meetings</div>
                <div className="font-mono-num text-lg font-extrabold text-[var(--navy)]">
                  {confirmedCount}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--ivory)] px-4 py-2.5">
                <div className="text-[11px] font-semibold text-[var(--muted)]">Total Paid</div>
                <div className="font-mono-num text-lg font-extrabold text-[var(--navy)]">
                  ₹{totalPaidInr}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex items-center gap-2 border-b border-[var(--border)] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('meetings')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'meetings'
                ? 'bg-[var(--navy)] text-white'
                : 'bg-white text-[var(--charcoal)] border border-[var(--border)] hover:border-[var(--navy)]'
            }`}
          >
            <CalendarClock size={15} />
            My Meetings ({meetings.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              activeTab === 'payments'
                ? 'bg-[var(--navy)] text-white'
                : 'bg-white text-[var(--charcoal)] border border-[var(--border)] hover:border-[var(--navy)]'
            }`}
          >
            <CreditCard size={15} />
            Payment History ({payments.length})
          </button>
        </div>

        {/* Meetings Tab */}
        {activeTab === 'meetings' && (
          <div className="mt-5 space-y-3.5">
            {meetings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-white p-10 text-center">
                <CalendarClock size={28} className="mx-auto text-[var(--muted)]" />
                <h2 className="mt-3 text-sm font-bold text-[var(--navy)]">No meetings booked yet</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Pick a 30-min or 60-min slot to schedule your 1:1 career guidance session.
                </p>
                <Link
                  to="/#schedule"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-5 py-2.5 text-xs font-bold text-white"
                >
                  Book Your First Session →
                </Link>
              </div>
            ) : (
              meetings.map((m) => {
                const canJoin = m.status === 'Confirmed' && Boolean(m.meet_room_code);
                return (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border)] bg-white p-5 shadow-xs sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[var(--navy)]">
                          {m.service_name}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(
                            m.status
                          )}`}
                        >
                          {m.status}
                        </span>
                      </div>

                      <div className="text-xs text-[var(--charcoal)]">
                        {m.slot_date ? formatDateDisplay(m.slot_date) : 'Date pending'}
                        {m.start_time && (
                          <>
                            {' · '}
                            <span className="font-semibold">
                              {formatTime12h(m.start_time)}
                              {m.end_time ? ` – ${formatTime12h(m.end_time)}` : ''}
                            </span>
                            {` (${m.duration_minutes} mins)`}
                          </>
                        )}
                      </div>

                      <div className="text-[11px] text-[var(--muted)]">
                        Booking #{m.id} · Session Fee: ₹{m.amount_inr}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canJoin ? (
                        <>
                          <Link
                            to={`/meet/${m.meet_room_code}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--navy)] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[var(--navy-light)]"
                          >
                            <Video size={14} />
                            Join Live Session
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleCopyMeetLink(m.id, m.meet_room_code)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-3 py-2.5 text-xs font-semibold text-[var(--navy)] transition hover:border-[var(--gold)]"
                          >
                            {copiedId === m.id ? <Check size={14} /> : <Copy size={14} />}
                            {copiedId === m.id ? 'Copied' : 'Copy Link'}
                          </button>
                        </>
                      ) : m.status === 'Pending' ? (
                        <span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                          Awaiting payment confirmation
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Payment History Tab */}
        {activeTab === 'payments' && (
          <div className="mt-5">
            {payments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-white p-10 text-center">
                <CreditCard size={28} className="mx-auto text-[var(--muted)]" />
                <h2 className="mt-3 text-sm font-bold text-[var(--navy)]">No payment records yet</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Your UPI payment receipts and reference IDs will appear here once you book a session.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--ivory)] text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Session</th>
                        <th className="px-4 py-3">Order / Payment ID</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {payments.map((p) => (
                        <tr key={p.id} className="hover:bg-[var(--ivory)]/50">
                          <td className="whitespace-nowrap px-4 py-3.5 text-[var(--charcoal)]">
                            {new Date(p.paid_at || p.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-[var(--navy)]">
                              {p.service_name || `Booking #${p.booking_id}`}
                            </div>
                            {p.slot_date && (
                              <div className="text-[11px] text-[var(--muted)]">
                                {formatDateDisplay(p.slot_date)}
                                {p.start_time ? ` · ${formatTime12h(p.start_time)}` : ''}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[11px]">
                            <div className="font-semibold text-[var(--navy)]">
                              {p.razorpay_payment_id || '—'}
                            </div>
                            <div className="text-[var(--muted)]">{p.razorpay_order_id}</div>
                            {p.failure_reason && (
                              <div className="mt-0.5 text-red-600">{p.failure_reason}</div>
                            )}
                            {p.refund_id && (
                              <div className="mt-0.5 text-slate-600">Refund: {p.refund_id}</div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono-num font-bold text-[var(--navy)]">
                            ₹{p.amount_inr}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(
                                p.status
                              )}`}
                            >
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
