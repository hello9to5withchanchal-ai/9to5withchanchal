import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';

export function AdminResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      setDone(true);
      setTimeout(() => navigate('/admin/login'), 1500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--ivory)] p-4">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-white p-8 shadow-[0_20px_50px_rgba(16,28,58,0.08)]">
        <h1 className="font-display mb-2 text-2xl font-bold text-[var(--navy)]">
          Set New Admin Password
        </h1>
        <p className="mb-5 text-xs text-[var(--muted)]">
          Choose a strong password (minimum 5 characters).
        </p>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}
        {done ? (
          <div className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            Password updated! Redirecting to login...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--purple)]">
                Reset Token
              </label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--navy)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--purple)]">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={5}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--navy)]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer rounded-xl bg-[var(--navy)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--navy-light)]"
            >
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        <div className="mt-4 text-center text-xs">
          <Link to="/admin/login" className="font-semibold text-[var(--purple-light)]">
            ← Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
