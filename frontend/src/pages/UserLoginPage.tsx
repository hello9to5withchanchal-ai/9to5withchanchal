import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Lock, Mail, Phone, User } from 'lucide-react';
import { apiRequest, setUserToken } from '../api/client';
import { BrandMark } from '../components/BrandMark';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { SiteBundle, UserAccount } from '../types';

function getSafeNextPath(raw: string | null): string {
  if (!raw) return '/account';
  if (!raw.startsWith('/') || raw.startsWith('//')) return '/account';
  return raw;
}

export function UserLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [googleClientId, setGoogleClientId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      apiRequest<UserAccount>('/api/user/auth/me').catch(() => null),
      apiRequest<SiteBundle>('/api/public/site').catch(() => null),
    ])
      .then(([user, bundle]) => {
        if (!mounted) return;
        if (bundle?.google_client_id) {
          setGoogleClientId(bundle.google_client_id);
        }
        if (user) {
          navigate(nextPath, { replace: true });
        }
      })
      .finally(() => {
        if (mounted) setCheckingAuth(false);
      });
    return () => {
      mounted = false;
    };
  }, [navigate, nextPath]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res =
        mode === 'login'
          ? await apiRequest<{ access_token?: string }>('/api/user/auth/login', {
              method: 'POST',
              body: JSON.stringify({ email, password }),
            })
          : await apiRequest<{ access_token?: string }>('/api/user/auth/register', {
              method: 'POST',
              body: JSON.stringify({
                full_name: fullName,
                email,
                phone,
                password,
              }),
            });
      if (res.access_token) {
        setUserToken(res.access_token);
      }
      navigate(nextPath);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--ivory)] text-sm font-medium text-[var(--muted)]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--navy)]" />
        <span>Checking account session...</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--ivory)] px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-white p-7 shadow-[0_20px_50px_rgba(30,27,75,0.08)] sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link to="/" className="mb-4">
            <BrandMark brandName="9to5withChanchal" />
          </Link>
          <h1 className="font-display text-2xl font-bold text-[var(--navy)] sm:text-3xl">
            {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
          </h1>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {mode === 'login'
              ? 'Sign in to view your booked meetings, video links & payment history.'
              : 'Use the same email you book with to track your sessions and receipts.'}
          </p>
        </div>

        {googleClientId && (
          <div className="mb-5">
            <GoogleSignInButton
              clientId={googleClientId}
              text="continue_with"
              onSuccess={() => navigate(nextPath, { replace: true })}
              onError={(msg) => setErrorMsg(msg)}
            />
            <div className="relative mt-4 text-center">
              <div className="absolute inset-x-0 top-1/2 border-t border-[var(--border)]" />
              <span className="relative bg-white px-2.5 text-[11px] font-medium text-[var(--muted)]">
                or continue with email
              </span>
            </div>
          </div>
        )}

        {/* Mode Toggle */}
        <div className="mb-5 grid grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--ivory)] p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`cursor-pointer rounded-lg py-2 transition ${
              mode === 'login'
                ? 'bg-[var(--navy)] text-white shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--navy)]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`cursor-pointer rounded-lg py-2 transition ${
              mode === 'register'
                ? 'bg-[var(--navy)] text-white shadow-xs'
                : 'text-[var(--muted)] hover:text-[var(--navy)]'
            }`}
          >
            Create Account
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--navy)]">
                  Full Name
                </label>
                <div className="relative">
                  <User
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                  />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--charcoal)] outline-none focus:border-[var(--navy)]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[var(--navy)]">
                  Phone / WhatsApp Number
                </label>
                <div className="relative">
                  <Phone
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--charcoal)] outline-none focus:border-[var(--navy)]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--navy)]">
              Email Address
            </label>
            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--charcoal)] outline-none focus:border-[var(--navy)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--navy)]">
              Password
            </label>
            <div className="relative">
              <Lock
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
              />
              <input
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--ivory)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--charcoal)] outline-none focus:border-[var(--navy)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--navy)] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--navy-light)] disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In to My Account'
                : 'Create Account'}
            <ArrowRight size={16} />
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs">
          <Link
            to="/"
            className="font-semibold text-[var(--muted)] transition hover:text-[var(--navy)]"
          >
            ← Back to Website
          </Link>
          <Link
            to="/#schedule"
            className="font-semibold text-[var(--navy)] hover:underline"
          >
            Book a Session →
          </Link>
        </div>
      </div>
    </div>
  );
}
