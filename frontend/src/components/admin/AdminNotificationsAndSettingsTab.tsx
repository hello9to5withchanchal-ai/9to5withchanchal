import { FormEvent, useState } from 'react';
import { Bell, CheckCheck, KeyRound, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { NotificationItem } from '../../types';

export function AdminNotificationsTab({
  notifications,
  onRefresh,
}: {
  notifications: NotificationItem[];
  onRefresh: () => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const markAllRead = async () => {
    setErrorMsg(null);
    try {
      await apiRequest('/api/admin/notifications/mark-read', { method: 'POST' });
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to mark notifications read.');
    }
  };

  const deleteNotification = async (id: number) => {
    setBusyId(id);
    setErrorMsg(null);
    try {
      await apiRequest(`/api/admin/notifications/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete notification.');
    } finally {
      setBusyId(null);
    }
  };

  const clearAll = async () => {
    if (!window.confirm('Delete all notifications and delivery logs? This cannot be undone.')) {
      return;
    }
    setClearing(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/admin/notifications', { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to clear notifications.');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--purple)]">
            Notifications &amp; Automated Delivery Log
          </h3>
          <p className="text-xs text-[var(--muted)]">
            Tracks in-app alerts, email confirmations, and WhatsApp notifications.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={clearing || notifications.length === 0}
            onClick={() => void markAllRead()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--purple)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <CheckCheck size={14} /> Mark All Read
          </button>
          {notifications.length > 0 && (
            <button
              type="button"
              disabled={clearing}
              onClick={() => void clearAll()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              <Trash2 size={14} /> {clearing ? 'Clearing...' : 'Clear All'}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="space-y-2.5">
        {notifications.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center text-xs text-[var(--muted)]">
            No notifications logged yet.
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 text-xs ${
                !n.is_read && n.channel === 'in_app'
                  ? 'border-[var(--purple-light)] bg-[var(--lavender-light)]'
                  : 'border-[var(--border)] bg-white'
              }`}
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Bell size={13} className="text-[var(--purple)]" />
                  <span className="font-bold text-[var(--purple)]">{n.subject || n.event_type}</span>
                  <span className="rounded bg-[var(--cream)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--purple)]">
                    {n.channel} · {n.recipient_type}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[var(--muted)]">
                    Status: <strong>{n.delivery_status}</strong> ·{' '}
                    {new Date(n.created_at).toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    disabled={busyId === n.id || clearing}
                    onClick={() => void deleteNotification(n.id)}
                    aria-label="Delete notification"
                    title="Delete notification"
                    className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-red-200 bg-white p-1.5 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              <p className="whitespace-pre-line text-[var(--muted)]">{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminSettingsTab({ adminEmail, adminName }: { adminEmail: string; adminName: string }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to change password.');
    }
  };

  return (
    <div className="max-w-lg space-y-5 text-xs">
      <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
        <h3 className="mb-2 text-base font-bold text-[var(--purple)]">Admin Account</h3>
        <div className="space-y-1 text-[var(--muted)]">
          <div>
            Name: <strong className="text-[var(--purple)]">{adminName}</strong>
          </div>
          <div>
            Admin ID: <strong className="text-[var(--purple)]">{adminEmail}</strong>
          </div>
        </div>
      </div>

      <form
        onSubmit={handlePasswordChange}
        className="space-y-4 rounded-2xl border border-[var(--border)] bg-white p-5"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--purple)]">
          <KeyRound size={16} /> Change Admin Password
        </div>

        {msg && <div className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">{msg}</div>}
        {errMsg && <div className="rounded-xl bg-red-50 p-3 font-semibold text-red-700">{errMsg}</div>}

        <div>
          <label className="mb-1 block font-bold">Current Password</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block font-bold">New Password (min 5 chars)</label>
          <input
            type="password"
            required
            minLength={5}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-lg border border-[#e8ddec] bg-[var(--cream)] px-3 py-2"
          />
        </div>
        <button
          type="submit"
          className="cursor-pointer rounded-full bg-[var(--purple)] px-6 py-2.5 font-bold text-white"
        >
          Update Password
        </button>
      </form>
    </div>
  );
}
