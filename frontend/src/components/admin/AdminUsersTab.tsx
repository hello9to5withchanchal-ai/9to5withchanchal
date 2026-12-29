import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { AdminUserAccount } from '../../types';

interface UsersListResponse {
  counts: {
    total: number;
    active: number;
    suspended: number;
    blocked: number;
  };
  users: AdminUserAccount[];
}

const SUSPEND_PRESETS = [
  { label: '24 Hours', hours: 24 },
  { label: '3 Days', hours: 72 },
  { label: '7 Days', hours: 168 },
  { label: '30 Days', hours: 720 },
  { label: 'Custom', hours: 0 },
];

const STATUS_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'suspended', label: 'Suspended' },
  { id: 'blocked', label: 'Blocked' },
];

function formatDateTimeIst(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminUsersTab() {
  const [users, setUsers] = useState<AdminUserAccount[]>([]);
  const [counts, setCounts] = useState({ total: 0, active: 0, suspended: 0, blocked: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<'suspend' | 'block' | null>(null);
  const [targetUser, setTargetUser] = useState<AdminUserAccount | null>(null);
  const [presetHours, setPresetHours] = useState(24);
  const [customUntil, setCustomUntil] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('q', search.trim());
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const data = await apiRequest<UsersListResponse>(`/api/admin/users?${qs.toString()}`);
      setUsers(data.users);
      setCounts(data.counts);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load user accounts.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openActionModal = (user: AdminUserAccount, mode: 'suspend' | 'block') => {
    setTargetUser(user);
    setModalMode(mode);
    setPresetHours(24);
    setCustomUntil('');
    setReason(user.restriction_reason || '');
    setErrorMsg(null);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalMode(null);
    setTargetUser(null);
  };

  const handleActivate = async (user: AdminUserAccount) => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/admin/users/${user.id}/access`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'activate' }),
      });
      setSuccessMsg(`${user.full_name} (${user.email}) is now Active again.`);
      await loadUsers();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to restore user account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (user: AdminUserAccount) => {
    const confirmed = window.confirm(
      `Delete user account for ${user.full_name} (${user.email})?\n\nThis immediately removes their login account and signs them out. Linked booking & payment records are kept for accounting (you can delete leads/bookings from Candidate CRM).`
    );
    if (!confirmed) return;

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/api/admin/users/${user.id}`, { method: 'DELETE' });
      setSuccessMsg(`Deleted user account for ${user.full_name} (${user.email}).`);
      await loadUsers();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete user account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetUser || !modalMode) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    let payload: Record<string, unknown>;
    if (modalMode === 'block') {
      payload = { action: 'block', reason: reason.trim() };
    } else if (presetHours === 0) {
      if (!customUntil) {
        setErrorMsg('Please select a suspension end date and time.');
        return;
      }
      const parsed = new Date(customUntil);
      if (Number.isNaN(parsed.getTime()) || parsed <= new Date()) {
        setErrorMsg('Suspension end time must be in the future.');
        return;
      }
      payload = {
        action: 'suspend',
        suspended_until: parsed.toISOString(),
        reason: reason.trim(),
      };
    } else {
      payload = {
        action: 'suspend',
        duration_hours: presetHours,
        reason: reason.trim(),
      };
    }

    setSubmitting(true);
    try {
      await apiRequest(`/api/admin/users/${targetUser.id}/access`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setSuccessMsg(
        modalMode === 'block'
          ? `${targetUser.full_name} has been blocked permanently.`
          : `${targetUser.full_name} has been temporarily suspended.`
      );
      setModalMode(null);
      setTargetUser(null);
      await loadUsers();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update user access.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Pills */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Users', value: counts.total, tone: 'text-[var(--navy)] bg-white' },
          { label: 'Active', value: counts.active, tone: 'text-emerald-700 bg-emerald-50/70' },
          { label: 'Suspended', value: counts.suspended, tone: 'text-amber-800 bg-amber-50/80' },
          { label: 'Blocked', value: counts.blocked, tone: 'text-red-700 bg-red-50/80' },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border border-[var(--border)] px-4 py-3.5 shadow-xs ${card.tone}`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
              {card.label}
            </div>
            <div className="font-mono-num mt-1 text-2xl font-extrabold">{card.value}</div>
          </div>
        ))}
      </div>

      {/* Banners */}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 size={14} /> {successMsg}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-white p-4 shadow-xs">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email or phone..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--cream)] py-2 pl-9 pr-3 text-xs outline-none focus:border-[var(--purple-light)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                statusFilter === f.id
                  ? 'bg-[var(--purple)] text-white'
                  : 'border border-[var(--border)] bg-[var(--cream)] text-[var(--purple)] hover:border-[var(--gold)]'
              }`}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadUsers()}
            title="Refresh list"
            className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--navy)] hover:border-[var(--gold)]"
          >
            <RefreshCw size={12} /> Refresh
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-xs font-medium text-[var(--muted)]">
            Loading user accounts...
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-xs font-medium text-[var(--muted)]">
            No user accounts found matching your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--cream)] text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Sign-In</th>
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3">Joined (IST)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {users.map((u) => {
                  const isRestricted = u.effective_status !== 'Active';
                  return (
                    <tr key={u.id} className="hover:bg-[var(--cream)]/50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-[var(--navy)]">{u.full_name}</div>
                        <div className="text-[11px] text-[var(--muted)]">{u.email}</div>
                        {u.phone && (
                          <div className="font-mono text-[11px] text-[var(--muted)]">{u.phone}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            u.auth_provider === 'google'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-[var(--lavender)] text-[var(--navy)]'
                          }`}
                        >
                          {u.auth_provider === 'google' ? 'Google' : 'Email'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--navy)]">
                          {u.bookings_count} booking{u.bookings_count === 1 ? '' : 's'}
                        </div>
                        <div className="text-[11px] text-emerald-700">
                          ₹{u.total_paid_inr} paid ({u.payments_count} tx)
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-[var(--muted)]">
                        {formatDateTimeIst(u.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        {u.effective_status === 'Blocked' ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                              <Ban size={11} /> Blocked
                            </span>
                            {u.restriction_reason && (
                              <div className="mt-1 max-w-[190px] truncate text-[10px] text-red-600" title={u.restriction_reason}>
                                {u.restriction_reason}
                              </div>
                            )}
                          </div>
                        ) : u.effective_status === 'Suspended' ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                              <Clock size={11} /> Suspended
                            </span>
                            <div className="mt-1 text-[10px] text-amber-800">
                              Until {formatDateTimeIst(u.suspended_until)}
                            </div>
                            {u.restriction_reason && (
                              <div className="max-w-[190px] truncate text-[10px] text-[var(--muted)]" title={u.restriction_reason}>
                                {u.restriction_reason}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            <ShieldCheck size={11} /> Active
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => openActionModal(u, 'suspend')}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                          >
                            <Clock size={12} /> Suspend
                          </button>
                          {u.effective_status !== 'Blocked' && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => openActionModal(u, 'block')}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                            >
                              <Ban size={12} /> Block
                            </button>
                          )}
                          {isRestricted && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void handleActivate(u)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                            >
                              <ShieldCheck size={12} /> Restore
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleDelete(u)}
                            title="Delete user account"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Suspend / Block Modal */}
      {modalMode && targetUser && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleSubmitModal}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-2xl"
          >
            <div
              className={`flex items-start justify-between gap-3 px-5 py-4 text-white ${
                modalMode === 'block' ? 'bg-red-700' : 'bg-amber-700'
              }`}
            >
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} />
                <div>
                  <h3 className="text-sm font-extrabold">
                    {modalMode === 'block' ? 'Block User Permanently' : 'Temporarily Suspend User'}
                  </h3>
                  <p className="text-[11px] opacity-90">
                    {targetUser.full_name} · {targetUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="cursor-pointer rounded-full p-1 hover:bg-white/15"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <p className="text-[var(--muted)]">
                {modalMode === 'block'
                  ? 'This user will be signed out of all booking, enquiry, payment, and Meet actions until you manually restore them.'
                  : 'This user will be unable to sign in, book, submit enquiries, pay, or join Meet rooms until the suspension expires.'}
              </p>

              {modalMode === 'suspend' && (
                <div className="space-y-2">
                  <label className="block font-bold text-[var(--navy)]">Suspend Duration</label>
                  <div className="flex flex-wrap gap-1.5">
                    {SUSPEND_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setPresetHours(p.hours)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[11px] font-bold transition ${
                          presetHours === p.hours
                            ? 'border-amber-700 bg-amber-700 text-white'
                            : 'border-[var(--border)] bg-[var(--cream)] text-[var(--navy)] hover:border-amber-500'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  {presetHours === 0 && (
                    <input
                      type="datetime-local"
                      required
                      value={customUntil}
                      onChange={(e) => setCustomUntil(e.target.value)}
                      className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--cream)] px-3 py-2 text-xs outline-none focus:border-amber-600"
                    />
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block font-bold text-[var(--navy)]">
                  Reason (optional — shown to user)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g., Repeated spam bookings or fake UTR submissions"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--cream)] px-3 py-2 text-xs outline-none focus:border-[var(--navy)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={closeModal}
                  className="cursor-pointer rounded-xl border border-[var(--border)] bg-white px-4 py-2 font-bold text-[var(--navy)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`cursor-pointer rounded-xl px-4 py-2 font-bold text-white shadow-sm disabled:opacity-60 ${
                    modalMode === 'block'
                      ? 'bg-red-700 hover:bg-red-800'
                      : 'bg-amber-700 hover:bg-amber-800'
                  }`}
                >
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'block'
                    ? 'Confirm Block'
                    : 'Confirm Suspension'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
