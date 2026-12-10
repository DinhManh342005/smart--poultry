import { useCallback, useEffect, useState } from "react";
import { DEMO_DASHBOARD, fetchLiveDashboard, type DashboardModel } from "@/api/dashboard";
import { useAuth } from "@/auth/AuthContext";

export type DashboardStatus = "loading" | "data" | "empty" | "error";
export type DashboardSource = "live" | "demo";

export interface DashboardState {
  status: DashboardStatus;
  model: DashboardModel | null;
  error: string | null;
  source: DashboardSource;
  loadLive: () => void;
  loadDemo: () => void;
}

export function useDashboard(): DashboardState {
  const { token } = useAuth();
  // "Xem bản demo (không cần backend)" stores the literal token "demo"; that
  // session must never hit the API, it starts straight on sample data.
  const isDemoSession = token === "demo";

  const [status, setStatus] = useState<DashboardStatus>(isDemoSession ? "data" : "loading");
  const [model, setModel] = useState<DashboardModel | null>(isDemoSession ? DEMO_DASHBOARD : null);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<DashboardSource>(isDemoSession ? "demo" : "live");

  const loadLive = useCallback(() => {
    setStatus("loading");
    setError(null);
    fetchLiveDashboard()
      .then((data) => {
        setModel(data);
        setSource("live");
        setStatus("data");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Không kết nối được backend");
        setStatus("error");
      });
  }, []);

  const loadDemo = useCallback(() => {
    setModel(DEMO_DASHBOARD);
    setSource("demo");
    setStatus("data");
  }, []);

  useEffect(() => {
    if (isDemoSession) {
      return;
    }
    let cancelled = false;
    fetchLiveDashboard()
      .then((data) => {
        if (cancelled) {
          return;
        }
        setModel(data);
        setSource("live");
        setStatus("data");
      })
      .catch((err) => {
        if (cancelled) {
          return;
        }
        setError(err instanceof Error ? err.message : "Không kết nối được backend");
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [isDemoSession]);

  return { status, model, error, source, loadLive, loadDemo };
}
