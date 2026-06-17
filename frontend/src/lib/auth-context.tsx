'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from './api';
import {
  getAuthState,
  setAuthState,
  subscribe,
  type AuthState,
  type MeUser,
} from './auth';

interface AuthContextValue {
  state: AuthState | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState | null>(() => getAuthState());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const unsub = subscribe(() => setState(getAuthState()));
    return unsub;
  }, []);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const tokens = await api.post<{
        accessToken: string;
        refreshToken: string;
      }>('/auth/login', { email, password });

      // Establecer tokens provisionales para que la petición /auth/me vaya firmada
      setAuthState({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: null,
      });

      try {
        const me = await api.get<MeUser>('/auth/me');
        setAuthState({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          user: me,
        });
      } catch (e) {
        // Si falla la obtención del perfil, limpiar el estado para no dejar tokens huérfanos
        setAuthState(null);
        throw e;
      }
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    setAuthState(null);
  };

  const refreshMe = async () => {
    if (!state) return;
    try {
      const me = await api.get<MeUser>('/auth/me');
      // No podemos usar setAuthState (callback) porque el store externo no lo soporta
      setState((current) => (current ? { ...current, user: me } : current));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setAuthState(null);
      }
    }
  };

  return (
    <AuthContext.Provider value={{ state, loading, login, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
