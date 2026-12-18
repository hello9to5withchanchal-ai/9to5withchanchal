import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User } from 'lucide-react';
import { apiRequest } from '../api/client';
import brandLogoImg from '../assets/images/brand_logo.png';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      navigate('/admin');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await apiRequest<{ message: string; dev_reset_token?: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        }
      );
      if (res.dev_reset_token) {
        navigate(`/admin/reset-password?token=${encodeURIComponent(res.dev_reset_token)}`);
      } else {
        setInfoMsg(res.message);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to request password reset.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--cream)] p-4">
      <div className="w-full max-w-md rounded-[26px] border border-[var(--border)] bg-white p-8 shadow-[0_20px_60px_rgba(50,29,72,0.1)]">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 inline-flex overflow-hidden rounded-2xl bg-[#221638] px-4 py-2.5 shadow-md">
            <img
              src={brandLogoImg}
              alt="9to5withChanchal"
              className="h-14 w-auto object-contain"
            />
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--purple-light)]">
            9TO5WITHCHANCHAL CRM
          </div>
          <h1 className="font-display mt-1 text-3xl font-bold text-[var(--purple)]">
            {forgotMode ? 'Reset Password' : 'Admin Sign In'}
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {forgotMode
              ? 'Enter your admin ID to receive a password reset link.'
              : 'Authorized access only for candidates, bookings, payments & CMS.'}
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div className="mb-4 rounded-xl bg-[var(--lavender-light)] px-4 py-3 text-xs font-medium text-[var(--purple)]">
            {infoMsg}
          </div>
        )}

        <form onSubmit={forgotMode ? handleForgot : handleLogin} className="grid gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--purple)]">
              Admin ID
            </label>
            <div className="relative">
              <User
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="chanchal"
                className="w-full rounded-xl border border-[#e8ddec] bg-[var(--cream)] py-3 pl-10 pr-3.5 text-sm outline-none focus:border-[var(--purple-light)]"
              />
            </div>
          </div>

          {!forgotMode && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--purple)]">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-[#e8ddec] bg-[var(--cream)] px-3.5 py-3 text-sm outline-none focus:border-[var(--purple-light)]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex cursor-pointer items-center justify-center rounded-full bg-[var(--purple)] px-6 py-3.5 text-sm font-bold text-white shadow-[0_7px_20px_rgba(50,29,72,0.16)] transition hover:bg-[var(--purple-light)] disabled:opacity-60"
          >
            {loading ? 'Please wait...' : forgotMode ? 'Send Reset Link' : 'Sign In to Dashboard'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              setForgotMode((prev) => !prev);
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className="cursor-pointer border-0 bg-transparent font-semibold text-[var(--purple-light)] hover:underline"
          >
            {forgotMode ? '← Back to Login' : 'Forgot Password?'}
          </button>
          <Link to="/" className="font-semibold text-[var(--muted)] hover:text-[var(--purple)]">
            ← Public Website
          </Link>
        </div>
      </div>
    </div>
  );
}
