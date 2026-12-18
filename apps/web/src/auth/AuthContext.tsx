import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, setAuthToken, setUnauthorizedHandler } from "../api/client";
import type { AuthUserSummary, LoginResponse, UserProfile } from "../api/types";
import { navigate } from "../hooks/useHashRoute";

interface AuthSession {
  token: string;
  refreshToken?: string;
  user: AuthUserSummary;
  houseAssignments?: string[];
}

interface AuthContextValue {
  token: string | null;
  user: AuthUserSummary | null;
  isDemo: boolean;
  /** True khi người dùng chỉ có vai trò STAFF (không phải ADMIN / FARM_MANAGER / Demo). */
  isStaffOnly: boolean;
  /** Danh sách houseId được gán cho tài khoản hiện tại (`null` nếu chưa tải xong hoặc không giới hạn). */
  houseAssignments: string[] | null;
  /** Kiểm tra quyền truy cập/thao tác trên 1 chuồng theo vai trò và danh sách chuồng được gán. */
  canAccessHouse: (houseId?: string | null) => boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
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
      return {
        token: parsed.token,
        ...(typeof parsed.refreshToken === "string" ? { refreshToken: parsed.refreshToken } : {}),
        user: parsed.user,
        ...(Array.isArray(parsed.houseAssignments)
          ? {
              houseAssignments: parsed.houseAssignments.filter(
                (id): id is string => typeof id === "string",
              ),
            }
          : {}),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: AuthSession): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Bỏ qua lỗi quota lưu trữ trình duyệt.
  }
}

function isStaffOnlyRoles(roles?: AuthUserSummary["roles"], isDemo = false): boolean {
  if (isDemo || !roles || roles.length === 0) return false;
  return roles.includes("STAFF") && !roles.includes("ADMIN") && !roles.includes("FARM_MANAGER");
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
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  // Tự động xóa phiên và đưa về /login khi API trả 401 UNAUTHORIZED (chống spam request lặp).
  useEffect(() => {
    setUnauthorizedHandler((reason) => {
      setSession(null);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      setSessionNotice(reason);
      navigate("/login");
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Đồng bộ houseAssignments từ /users/me cho phiên live (cần để siết phạm vi chuồng của STAFF).
  useEffect(() => {
    if (!session || session.token === "demo") return;
    let cancelled = false;
    api
      .get<UserProfile>("/users/me")
      .then((profile) => {
        if (cancelled) return;
        const assignments = Array.isArray(profile.houseAssignments) ? profile.houseAssignments : [];
        setSession((prev) => {
          if (!prev || prev.token !== session.token) return prev;
          const next: AuthSession = {
            ...prev,
            user: {
              id: profile.id,
              username: profile.username,
              roles: profile.roles,
            },
            houseAssignments: assignments,
          };
          writeStoredSession(next);
          return next;
        });
      })
      .catch(() => {
        // Nếu 401 thì unauthorizedHandler đã xử lý; các lỗi tạm thời khác giữ phiên hiện tại.
      });
    return () => {
      cancelled = true;
    };
  }, [session?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (username: string, password: string) => {
    const data = await api.post<LoginResponse>("/auth/login", { username, password });
    setAuthToken(data.accessToken);
    setSessionNotice(null);

    let houseAssignments: string[] | undefined;
    try {
      const profile = await api.get<UserProfile>("/users/me");
      if (Array.isArray(profile.houseAssignments)) {
        houseAssignments = profile.houseAssignments;
      }
    } catch {
      // Nếu /users/me tạm lỗi, effect phía trên sẽ thử đồng bộ lại.
    }

    const next: AuthSession = {
      token: data.accessToken,
      ...(data.refreshToken ? { refreshToken: data.refreshToken } : {}),
      user: data.user,
      ...(houseAssignments !== undefined ? { houseAssignments } : {}),
    };
    setSession(next);
    writeStoredSession(next);
  }, []);

  const demoLogin = useCallback(() => {
    const next: AuthSession = {
      token: "demo",
      user: { id: "demo-user", username: "demo", roles: ["ADMIN"] },
    };
    setAuthToken("demo");
    setSessionNotice(null);
    setSession(next);
    writeStoredSession(next);
  }, []);

  const logout = useCallback(() => {
    if (session?.token && session.token !== "demo") {
      const payload = session.refreshToken ? { refreshToken: session.refreshToken } : undefined;
      void api.post("/auth/logout", payload).catch(() => undefined);
    }
    setAuthToken(null);
    setSessionNotice(null);
    setSession(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, [session]);

  const isDemo = session?.token === "demo";
  const isStaffOnly = isStaffOnlyRoles(session?.user.roles, isDemo);
  const houseAssignments = useMemo(() => {
    if (!isStaffOnly) return null;
    return session?.houseAssignments ?? null;
  }, [isStaffOnly, session?.houseAssignments]);

  const canAccessHouse = useCallback(
    (houseId?: string | null) => {
      if (!isStaffOnly) return true;
      if (houseAssignments === null) return false;
      if (!houseId) return false;
      return houseAssignments.includes(houseId);
    },
    [isStaffOnly, houseAssignments],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      token: session?.token ?? null,
      user: session?.user ?? null,
      isDemo,
      isStaffOnly,
      houseAssignments,
      canAccessHouse,
      sessionNotice,
      clearSessionNotice,
      login,
      demoLogin,
      logout,
    }),
    [
      session,
      isDemo,
      isStaffOnly,
      houseAssignments,
      canAccessHouse,
      sessionNotice,
      clearSessionNotice,
      login,
      demoLogin,
      logout,
    ],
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
