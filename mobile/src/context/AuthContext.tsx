import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiClient } from "../api/apiClient";
import { secureTokenStorage } from "../api/secureTokenStorage";
import {
  fetchCurrentUser,
  mobileLogin,
  mobileLogout,
  type AuthUser,
} from "../api/authApi";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      apiClient.setStorage(secureTokenStorage);
      const tokens = await apiClient.hydrateTokens();
      if (tokens.accessToken || tokens.refreshToken) {
        const current = await fetchCurrentUser();
        setUser(current);
      } else {
        setUser(null);
      }
    } catch {
      await apiClient.clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
    return apiClient.onUnauthorized(() => {
      setUser(null);
    });
  }, [bootstrap]);

  const login = useCallback(async (email: string, password: string) => {
    const loggedIn = await mobileLogin(email, password);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const logout = useCallback(async () => {
    await mobileLogout();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const current = await fetchCurrentUser();
    setUser(current);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, logout, refreshUser }),
    [user, loading, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
