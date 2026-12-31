import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BellRing,
  CalendarCheck,
  CalendarClock,
  IndianRupee,
  MessageSquare,
  Users,
  Video,
} from 'lucide-react';
import { AnalyticsData } from '../../types';

interface AdminOverviewTabProps {
  analytics: AnalyticsData | null;
  onNavigateTab: (tab: string) => void;
}

export function AdminOverviewTab({ analytics, onNavigateTab }: AdminOverviewTabProps) {
  if (!analytics) {
    return <div className="py-10 text-center text-sm text-[var(--muted)]">Loading analytics...</div>;
  }

  const statCards = [
    {
      label: 'Total Enquiries',
      value: analytics.cards.total_enquiries,
      targetTab: 'candidates',
      hint: 'View Candidate CRM →',
      icon: MessageSquare,
      accent: 'bg-[var(--lavender-light)] text-[var(--purple)]',
    },
    {
      label: 'Total Bookings',
      value: analytics.cards.total_bookings,
      targetTab: 'bookings',
      hint: 'View Bookings & Calendar →',
      icon: CalendarCheck,
      accent: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: "Today's Sessions",
      value: analytics.cards.today_sessions,
      targetTab: 'bookings',
      hint: "Open Today's Schedule →",
      icon: CalendarClock,
      accent: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Upcoming Sessions',
      value: analytics.cards.upcoming_sessions,
      targetTab: 'bookings',
      hint: 'Manage Upcoming Slots →',
      icon: Users,
      accent: 'bg-purple-50 text-purple-700',
    },
    {
      label: 'Pending Follow-ups',
      value: analytics.cards.pending_followups,
      targetTab: 'candidates',
      hint: 'Follow up in CRM →',
      icon: BellRing,
      accent: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Total Revenue',
      value: `₹${analytics.cards.total_revenue.toLocaleString('en-IN')}`,
      targetTab: 'payments',
      hint: 'View Payments & Revenue →',
      icon: IndianRupee,
      accent: 'bg-emerald-50 text-emerald-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.targetTab)}
              className="group flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[var(--border)] bg-white p-5 text-left shadow-[0_4px_20px_rgba(50,29,72,0.03)] transition hover:-translate-y-0.5 hover:border-[var(--purple-light)] hover:shadow-[0_10px_28px_rgba(50,29,72,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--purple-light)]"
            >
              <div>
                <div className="text-xs font-semibold text-[var(--muted)]">{card.label}</div>
                <div className="mt-1 text-2xl font-extrabold text-[var(--purple)]">
                  {card.value}
                </div>
                <div className="mt-1.5 text-[11px] font-semibold text-[var(--purple-light)] opacity-80 transition group-hover:opacity-100 group-hover:underline">
                  {card.hint}
                </div>
              </div>
              <div
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl transition group-hover:scale-105 ${card.accent}`}
              >
                <Icon size={22} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Revenue Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[0_4px_20px_rgba(50,29,72,0.03)]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[var(--purple)]">Weekly Revenue (Last 7 Days)</h3>
              <p className="text-xs text-[var(--muted)]">Verified session payments</p>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.weekly_revenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee5f2" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#786e7d' }} />
                <YAxis tick={{ fontSize: 11, fill: '#786e7d' }} />
                <Tooltip formatter={(val) => [`₹${val}`, 'Revenue']} />
                <Bar dataKey="revenue" fill="#321d48" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[0_4px_20px_rgba(50,29,72,0.03)]">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[var(--purple)]">Monthly Revenue (Last 6 Months)</h3>
            <p className="text-xs text-[var(--muted)]">Real database totals</p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.monthly_revenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee5f2" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#786e7d' }} />
                <YAxis tick={{ fontSize: 11, fill: '#786e7d' }} />
                <Tooltip formatter={(val) => [`₹${val}`, 'Revenue']} />
                <Bar dataKey="revenue" fill="#75538f" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Today's & Upcoming Schedule */}
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--purple)]">
              Today&apos;s &amp; Upcoming Sessions
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('bookings')}
              className="cursor-pointer border-0 bg-transparent text-xs font-bold text-[var(--purple-light)] hover:underline"
            >
              Manage Calendar →
            </button>
          </div>

          {analytics.upcoming_sessions.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--muted)]">
              No confirmed upcoming sessions yet.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.upcoming_sessions.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl bg-[var(--cream)] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[var(--purple)]">{b.candidate?.full_name}</div>
                    <div className="text-[var(--muted)]">{b.service_name}</div>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <div>
                      <div className="font-bold text-[var(--purple)]">
                        {b.slot?.slot_date} · {b.slot?.start_time}
                      </div>
                      <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        {b.status}
                      </span>
                    </div>
                    {b.meet_room_code && (
                      <Link
                        to={`/meet/${b.meet_room_code}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--purple)] px-2.5 py-1.5 text-[11px] font-bold text-white"
                      >
                        <Video size={12} /> Meet
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Enquiries */}
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--purple)]">Recent Enquiries</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('candidates')}
              className="cursor-pointer border-0 bg-transparent text-xs font-bold text-[var(--purple-light)] hover:underline"
            >
              Open CRM →
            </button>
          </div>

          {analytics.recent_enquiries.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--muted)]">No enquiries received yet.</p>
          ) : (
            <div className="space-y-3">
              {analytics.recent_enquiries.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between rounded-xl bg-[var(--cream)] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[var(--purple)]">{e.candidate_name}</div>
                    <div className="text-[var(--muted)]">
                      {e.education} · {e.phone}
                    </div>
                  </div>
                  <span className="rounded-full bg-[var(--lavender)] px-2.5 py-1 text-[11px] font-bold text-[var(--purple)]">
                    {e.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Follow-ups Required */}
        <div className="rounded-2xl border border-[var(--border)] bg-white p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--purple)]">
              Follow-ups Required (Enquiries Without Completed Booking)
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('candidates')}
              className="cursor-pointer border-0 bg-transparent text-xs font-bold text-[var(--purple-light)] hover:underline"
            >
              View All Leads →
            </button>
          </div>

          {analytics.followups_required.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--muted)]">
              All candidate follow-ups are up to date.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {analytics.followups_required.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--cream)] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[var(--purple)]">{c.full_name}</div>
                    <div className="text-[var(--muted)]">
                      {c.phone} · {c.education}
                    </div>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
