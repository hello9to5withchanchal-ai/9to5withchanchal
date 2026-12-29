import { useEffect, useRef, useState } from 'react';
import { apiRequest, setUserToken } from '../api/client';
import type { UserAccount } from '../types';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

const GSI_SCRIPT_ID = 'google-identity-services-script';

interface GoogleSignInButtonProps {
  clientId: string;
  onSuccess: (user: UserAccount) => void;
  onError?: (message: string) => void;
  text?: 'signin_with' | 'signup_with' | 'continue_with';
}

export function GoogleSignInButton({
  clientId,
  onSuccess,
  onError,
  text = 'continue_with',
}: GoogleSignInButtonProps) {
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const [busy, setBusy] = useState(false);
  const [scriptError, setScriptError] = useState(false);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    const trimmed = clientId.trim();
    if (!trimmed) return;

    let cancelled = false;

    const initGoogleButton = () => {
      if (cancelled || !buttonRef.current || !window.google?.accounts?.id) return;
      buttonRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: trimmed,
        callback: async (response) => {
          if (!response.credential) {
            onErrorRef.current?.('Google did not return a sign-in token. Please try again.');
            return;
          }
          setBusy(true);
          try {
            const res = await apiRequest<{ user: UserAccount; access_token?: string }>(
              '/api/user/auth/google',
              {
                method: 'POST',
                body: JSON.stringify({ credential: response.credential }),
              }
            );
            if (res.access_token) {
              setUserToken(res.access_token);
            }
            onSuccessRef.current(res.user);
          } catch (err) {
            onErrorRef.current?.(
              err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.'
            );
          } finally {
            setBusy(false);
          }
        },
      });
      const containerWidth = Math.min(Math.max(buttonRef.current.offsetWidth || 280, 220), 380);
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        text,
        shape: 'pill',
        width: containerWidth,
      });
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return () => {
        cancelled = true;
      };
    }

    let script = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = GSI_SCRIPT_ID;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => initGoogleButton();
    const handleError = () => {
      if (!cancelled) setScriptError(true);
    };

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleError);

    return () => {
      cancelled = true;
      script?.removeEventListener('load', handleLoad);
      script?.removeEventListener('error', handleError);
    };
  }, [clientId, text]);

  if (!clientId.trim() || scriptError) {
    return null;
  }

  return (
    <div className="flex w-full flex-col items-center">
      <div
        ref={buttonRef}
        className={`flex min-h-[44px] w-full justify-center ${busy ? 'pointer-events-none opacity-60' : ''}`}
      />
      {busy && (
        <p className="mt-1.5 text-[11px] font-medium text-[var(--muted)]">
          Verifying Google account...
        </p>
      )}
    </div>
  );
}
