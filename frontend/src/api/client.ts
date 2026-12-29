const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const ADMIN_TOKEN_KEY = 'chanchal_admin_token';
const USER_TOKEN_KEY = 'chanchal_user_token';

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors (e.g. restricted private browsing)
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function getAdminToken(): string | null {
  return readStorage(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string): void {
  if (token) writeStorage(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  removeStorage(ADMIN_TOKEN_KEY);
}

export function getUserToken(): string | null {
  return readStorage(USER_TOKEN_KEY);
}

export function setUserToken(token: string): void {
  if (token) writeStorage(USER_TOKEN_KEY, token);
}

export function clearUserToken(): void {
  removeStorage(USER_TOKEN_KEY);
}

const PUBLIC_AUTH_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/user/auth/login',
  '/api/user/auth/register',
  '/api/user/auth/google',
]);

function isUserProtectedPath(cleanPath: string): boolean {
  return (
    cleanPath.startsWith('/api/user') ||
    cleanPath.startsWith('/api/bookings') ||
    cleanPath.startsWith('/api/payments') ||
    cleanPath === '/api/public/enquiries'
  );
}

function getAuthHeader(path: string): Record<string, string> {
  const cleanPath = path.split('?')[0];
  if (PUBLIC_AUTH_PATHS.has(cleanPath)) return {};

  let token: string | null = null;
  if (cleanPath.startsWith('/api/admin') || cleanPath.startsWith('/api/auth')) {
    token = getAdminToken();
  } else if (isUserProtectedPath(cleanPath)) {
    token = getUserToken();
  } else if (cleanPath.startsWith('/api/meet')) {
    token = getAdminToken() || getUserToken();
  }

  return token ? { Authorization: `Bearer ${token}` } : {};
}

function clearStaleTokenOn401(path: string): void {
  const cleanPath = path.split('?')[0];
  if (PUBLIC_AUTH_PATHS.has(cleanPath)) return;

  if (cleanPath.startsWith('/api/admin') || cleanPath.startsWith('/api/auth')) {
    clearAdminToken();
  } else if (isUserProtectedPath(cleanPath)) {
    clearUserToken();
  }
}

export function resolveAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${API_BASE}${url}`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...getAuthHeader(path),
    ...(options.headers as Record<string, string> | undefined),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    if (response.status === 401) {
      clearStaleTokenOn401(path);
    }
    let message = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (typeof errBody.detail === 'string') {
        message = errBody.detail;
      } else if (Array.isArray(errBody.detail)) {
        message = errBody.detail
          .map((d: { msg?: string }) => d.msg || 'Validation error')
          .join(', ');
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function apiDownload(path: string, fallbackFilename: string): Promise<void> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: getAuthHeader(path),
    credentials: 'include',
  });

  if (!response.ok) {
    if (response.status === 401) {
      clearStaleTokenOn401(path);
    }
    throw new Error(`Download failed (${response.status})`);
  }

  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fallbackFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
}

export { API_BASE };
