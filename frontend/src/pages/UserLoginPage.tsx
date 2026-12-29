import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api/client';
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
  const [googleClientId, setGoogleClientId] = useState('');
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
            Sign In with Google
          </h1>
          <p className="mt-2 max-w-sm text-xs leading-relaxed text-[var(--muted)]">
            A verified Google account is required to book sessions, submit enquiries, receive
            confirmation emails, and track your bookings &amp; live meeting links.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-5 text-center">
          {googleClientId ? (
            <GoogleSignInButton
              clientId={googleClientId}
              text="continue_with"
              onSuccess={() => navigate(nextPath, { replace: true })}
              onError={(msg) => setErrorMsg(msg)}
            />
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-medium text-amber-900">
              Google Sign-In is currently unavailable. Please contact support or try again shortly.
            </div>
          )}

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
            <ShieldCheck size={13} className="text-emerald-600" />
            Verified email only · No password needed
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs">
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
