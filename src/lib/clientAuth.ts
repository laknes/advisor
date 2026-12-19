export const AUTH_TOKEN_KEY = 'portfolio_advisor_token';
export const AUTH_USER_KEY = 'portfolio_advisor_user';

export interface StoredUser {
  id?: string;
  email?: string;
  name?: string | null;
  phone?: string | null;
  phoneVerified?: boolean;
  isAdmin?: boolean;
}

export function getStoredToken() {
  if (typeof window === 'undefined') return '';
  // Remove legacy readable bearer tokens; the server now owns the session cookie.
  localStorage.removeItem(AUTH_TOKEN_KEY);
  return getStoredUser() ? 'cookie-session' : '';
}

export function getAuthHeaders(): Record<string, string> {
  return {};
}

export function getStoredUser(): StoredUser | null {
  if (typeof window === 'undefined') return null;

  const raw = localStorage.getItem(AUTH_USER_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function storeAuth(_token: string, user: StoredUser) {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event('auth-changed'));
}

export function clearStoredAuth() {
  if (typeof window === 'undefined') return;
  void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  window.dispatchEvent(new Event('auth-changed'));
}
