import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, setAuthToken } from '../lib/api';
import { connectSocket, disconnectSocket } from '../lib/socket';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  digitalIdQr: string;
  loading: boolean;
  theme: 'light' | 'dark';
  unreadCount: number;
  toggleTheme: () => void;
  setSession: (token: string, user: User) => Promise<void>;
  refreshSession: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [digitalIdQr, setDigitalIdQr] = useState('');
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('campusone_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('campusone_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await api.get<{ unreadCount: number }>('/hub/notifications');
      setUnreadCount(res.data.unreadCount);
    } catch {
      // ignore when unauthenticated
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await api.get<{ token: string; user: User; digitalIdQr?: string }>('/auth/me');
      setAuthToken(res.data.token);
      setUser(res.data.user);
      setDigitalIdQr(res.data.digitalIdQr || '');
      const sock = connectSocket();
      sock.off('notification:new');
      sock.on('notification:new', () => {
        setUnreadCount((c) => c + 1);
      });
      await refreshUnreadCount();
    } catch {
      setAuthToken(null);
      setUser(null);
      setDigitalIdQr('');
      disconnectSocket();
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    void refreshSession();
    return () => {
      disconnectSocket();
    };
  }, [refreshSession]);

  const setSession = useCallback(
    async (token: string, nextUser: User) => {
      setAuthToken(token);
      setUser(nextUser);
      await refreshSession();
    },
    [refreshSession]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAuthToken(null);
      setUser(null);
      setDigitalIdQr('');
      setUnreadCount(0);
      disconnectSocket();
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        digitalIdQr,
        loading,
        theme,
        unreadCount,
        toggleTheme,
        setSession,
        refreshSession,
        refreshUnreadCount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
