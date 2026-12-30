import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from '@/utils/apiFetch';

export type PanelRole = 'ADMIN' | 'STAFF';

export interface PanelUser {
  id: string;
  name: string;
  email: string;
  role: PanelRole;
  contact_number?: string;
}

const ROLE_RIGHTS: Record<PanelRole, string[]> = {
  ADMIN: [
    'viewDashboard',
    'manageProducts',
    'manageBlog',
    'manageOrders',
    'manageLeads',
    'manageContent',
    'manageSettings',
    'getUsers',
    'manageUsers',
    'viewSystemLogs',
  ],
  STAFF: ['viewDashboard', 'manageOrders', 'manageLeads'],
};

interface AuthContextValue {
  user: PanelUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasRight: (right?: string) => boolean;
  sendOtp: (
    email: string,
  ) => Promise<{ message: string; cooldownSeconds?: number; challengeId?: string }>;
  verifyOtp: (email: string, otp: string, challengeId: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PanelUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ data: { user: PanelUser } }>('/auth/me');
      setUser(res.data.user);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
    const onUnauthorized = () => {
      clearTokens();
      setUser(null);
    };
    window.addEventListener('lapshield:unauthorized', onUnauthorized);
    return () => window.removeEventListener('lapshield:unauthorized', onUnauthorized);
  }, [refreshMe]);

  const sendOtp = async (email: string) => {
    const res = await apiFetch<{
      message: string;
      data?: { cooldownSeconds?: number; challengeId?: string };
    }>('/auth/send-otp', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email }),
    });
    return {
      message: res.message || 'OTP sent successfully to your registered email.',
      cooldownSeconds: res.data?.cooldownSeconds,
      challengeId: res.data?.challengeId,
    };
  };

  const verifyOtp = async (email: string, otp: string, challengeId: string) => {
    const res = await apiFetch<{
      data: {
        user: PanelUser;
        tokens: { access_token: string; refresh_token: string };
      };
    }>('/auth/verify-otp', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({ email, otp, challengeId }),
    });
    const { access_token, refresh_token } = res.data.tokens;
    if (!access_token || !refresh_token) {
      throw new Error('Invalid authentication response from server.');
    }
    setTokens(access_token, refresh_token);
    setUser(res.data.user);
  };

  const logout = async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await apiFetch('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
      }
    } catch {
      // ignore logout error
    } finally {
      clearTokens();
      setUser(null);
    }
  };

  const hasRight = useCallback(
    (right?: string) => {
      if (!right) return true;
      if (!user) return false;
      return (ROLE_RIGHTS[user.role] || []).includes(right);
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        hasRight,
        sendOtp,
        verifyOtp,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
