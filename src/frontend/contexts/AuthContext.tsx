import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setMemoryAuthToken } from '../services/api';
import { User, UserSettings } from '../types';

interface AuthContextValue {
  user: User | null;
  settings: UserSettings | null;
  theme: 'dark' | 'light';
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    university?: string;
    major?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  setThemeLocal: (theme: 'dark' | 'light') => void;
  updateUserLocal: (user: User) => void;
  updateSettingsLocal: (settings: UserSettings) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function applyThemeToDocument(theme: 'dark' | 'light') {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [loading, setLoading] = useState(true);

  const applyAuthData = useCallback((data: { token?: string; user: User; settings?: UserSettings }) => {
    if (data.token) {
      setMemoryAuthToken(data.token);
    }
    setUser(data.user);
    if (data.settings) {
      setSettings(data.settings);
      setTheme(data.settings.theme);
      applyThemeToDocument(data.settings.theme);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiRequest<{ token: string; user: User; settings: UserSettings }>('/api/auth/me');
      applyAuthData(data);
    } catch {
      setMemoryAuthToken(null);
      setUser(null);
      setSettings(null);
    } finally {
      setLoading(false);
    }
  }, [applyAuthData]);

  useEffect(() => {
    applyThemeToDocument('dark');
    void refreshSession();
  }, [refreshSession]);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ token: string; user: User; settings: UserSettings }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    applyAuthData(data);
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    university?: string;
    major?: string;
  }) => {
    const data = await apiRequest<{ token: string; user: User; settings: UserSettings }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    applyAuthData(data);
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setMemoryAuthToken(null);
      setUser(null);
      setSettings(null);
      setTheme('dark');
      applyThemeToDocument('dark');
    }
  };

  const setThemeLocal = useCallback((nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    applyThemeToDocument(nextTheme);
  }, []);

  const updateUserLocal = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  const updateSettingsLocal = useCallback((nextSettings: UserSettings) => {
    setSettings(nextSettings);
    setTheme(nextSettings.theme);
    applyThemeToDocument(nextSettings.theme);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        theme,
        loading,
        login,
        register,
        logout,
        refreshSession,
        setThemeLocal,
        updateUserLocal,
        updateSettingsLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
