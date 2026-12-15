import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { api, setAuthToken } from "../api/client";
import type { AuthUserSummary, LoginResponse } from "../api/types";

interface AuthSession {
  token: string;
  user: AuthUserSummary;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUserSummary | null;
  isDemo: boolean;
  login: (username: string, password: string) => Promise<void>;
  demoLogin: () => void;
  logout: () => void;
}

const STORAGE_KEY = "smart-poultry.auth";

function readStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (typeof parsed.token === "string" && parsed.token.length > 0 && parsed.user) {
      return { token: parsed.token, user: parsed.user };
    }
    return null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => {
    const stored = readStoredSession();
    if (stored) {
      setAuthToken(stored.token);
    }
    return stored;
  });

  const login = useCallback(async (username: string, password: string) => {
    const data = await api.post<LoginResponse>("/auth/login", { username, password });
    const next: AuthSession = { token: data.accessToken, user: data.user };
    setAuthToken(data.accessToken);
    setSession(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const demoLogin = useCallback(() => {
    const next: AuthSession = {
      token: "demo",
      user: { id: "demo-user", username: "demo", roles: ["ADMIN"] },
    };
    setAuthToken("demo");
    setSession(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const logout = useCallback(() => {
    if (session?.token && session.token !== "demo") {
      void api.post("/auth/logout").catch(() => undefined);
    }
    setAuthToken(null);
    setSession(null);
    localStorage.removeItem(STORAGE_KEY);
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token: session?.token ?? null,
      user: session?.user ?? null,
      isDemo: session?.token === "demo",
      login,
      demoLogin,
      logout,
    }),
    [session, login, demoLogin, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth phải được dùng bên trong <AuthProvider>");
  }
  return ctx;
}
