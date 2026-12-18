import { FormEvent, useState } from 'react';
import { Bell, CheckCheck, KeyRound } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { NotificationItem } from '../../types';

export function AdminNotificationsTab({
  notifications,
  onRefresh,
}: {
  notifications: NotificationItem[];
  onRefresh: () => Promise<void>;
}) {
  const markAllRead = async () => {
    await apiRequest('/api/admin/notifications/mark-read', { method: 'POST' });
    await onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-[var(--purple)]">
            Notifications &amp; Automated Delivery Log
          </h3>
          <p className="text-xs text-[var(--muted)]">
            Tracks in-app alerts, email confirmations, and WhatsApp notifications.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--purple)] px-4 py-2 text-xs font-bold text-white"
        >
          <CheckCheck size={14} /> Mark All Read
        </button>
      </div>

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
                <div className="flex items-center gap-2">
                  <Bell size={13} className="text-[var(--purple)]" />
                  <span className="font-bold text-[var(--purple)]">{n.subject || n.event_type}</span>
                  <span className="rounded bg-[var(--cream)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--purple)]">
                    {n.channel} · {n.recipient_type}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--muted)]">
                  Status: <strong>{n.delivery_status}</strong> ·{' '}
                  {new Date(n.created_at).toLocaleString('en-IN')}
                </span>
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
