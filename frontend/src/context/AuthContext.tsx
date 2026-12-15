import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { User } from "../types";
import {
  authApi,
  registerUnauthorizedHandler,
  setCsrfToken,
} from "../services/api";

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, confirmPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);

  const refreshSession = useCallback(async () => {
    try {
      const response = await authApi.me();
      setUser(response.user);
      setSessionExpired(false);
    } catch {
      setUser(null);
      setCsrfToken(null);
    } finally {
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
      setCsrfToken(null);
      setSessionExpired(true);
    });
    return () => registerUnauthorizedHandler(null);
  }, []);

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await authApi.login(email, password);
    setUser(response.user);
    setSessionExpired(false);
  }, []);

  const register = useCallback(
    async (email: string, password: string, confirmPassword: string) => {
      const response = await authApi.register(email, password, confirmPassword);
      setUser(response.user);
      setSessionExpired(false);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local auth state even if network or expired cookie fails on logout
      setCsrfToken(null);
    } finally {
      setUser(null);
      setSessionExpired(false);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      sessionExpired,
      clearSessionExpired,
      login,
      register,
      logout,
      refreshSession,
    }),
    [
      user,
      isInitializing,
      sessionExpired,
      clearSessionExpired,
      login,
      register,
      logout,
      refreshSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
