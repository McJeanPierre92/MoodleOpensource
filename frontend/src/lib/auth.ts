// Auth store con localStorage. Sincroniza tokens con la API client.

import { configureAuth } from './api';

const STORAGE_KEY = 'moodle_opensource_auth';

export interface AuthState {
  accessToken: string;
  refreshToken: string;
  user: MeUser | null;
}

export interface MeUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  organizations: Array<{
    id: string;
    name: string;
    slug: string;
    role: string;
  }>;
  effectivePermissions: string[];
}

let state: AuthState | null = null;
const listeners = new Set<() => void>();

function readStorage(): AuthState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthState;
  } catch {
    return null;
  }
}

function writeStorage(s: AuthState | null) {
  if (typeof window === 'undefined') return;
  if (s) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

if (typeof window !== 'undefined') {
  state = readStorage();
}

configureAuth({
  getAccess: () => state?.accessToken ?? null,
  getRefresh: () => state?.refreshToken ?? null,
  setTokens: (access, refresh) => {
    if (state) {
      state = { ...state, accessToken: access, refreshToken: refresh };
      writeStorage(state);
    }
  },
});

export function getAuthState(): AuthState | null {
  return state;
}

export function setAuthState(next: AuthState | null) {
  state = next;
  writeStorage(next);
  // DEBUG temporal
  if (typeof window !== 'undefined') {
    // eslint-disable-next-line no-console
    console.log('[auth] setAuthState', { hasState: !!state, hasUser: !!state?.user, key: STORAGE_KEY, inStorage: !!localStorage.getItem(STORAGE_KEY) });
  }
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function hasPermission(perm: string): boolean {
  const perms = state?.user?.effectivePermissions ?? [];
  return perms.includes('*') || perms.includes(perm);
}

export function hasAnyPermission(perms: string[]): boolean {
  return perms.some((p) => hasPermission(p));
}
