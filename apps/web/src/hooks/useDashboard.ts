import { useCallback, useEffect, useState } from "react";
import {
  DEMO_DASHBOARD,
  EmptyDashboardError,
  fetchLiveDashboard,
  type DashboardModel,
} from "@/api/dashboard";
import { useAuth } from "@/auth/AuthContext";

export type DashboardStatus = "loading" | "data" | "empty" | "error";
export type DashboardSource = "live" | "demo";

export interface DashboardState {
  status: DashboardStatus;
  model: DashboardModel | null;
  error: string | null;
  source: DashboardSource;
  refreshing: boolean;
  loadLive: () => void;
  loadDemo: () => void;
  refresh: () => void;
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
  const [refreshing, setRefreshing] = useState(false);

  const loadLive = useCallback(() => {
    setError(null);
    setStatus((current) => (current === "data" ? current : "loading"));
    fetchLiveDashboard()
      .then((data) => {
        setModel(data);
        setSource("live");
        setStatus("data");
      })
      .catch((err) => {
        if (err instanceof EmptyDashboardError) {
          setStatus("empty");
          return;
        }
        setError(err instanceof Error ? err.message : "Không kết nối được backend");
        setStatus("error");
      });
  }, []);

  const loadDemo = useCallback(() => {
    setModel(DEMO_DASHBOARD);
    setSource("demo");
    setStatus("data");
  }, []);

  const refresh = useCallback(() => {
    if (isDemoSession) {
      setModel(DEMO_DASHBOARD);
      return;
    }
    setRefreshing(true);
    fetchLiveDashboard()
      .then((data) => {
        setModel(data);
        setSource("live");
        setStatus("data");
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Không kết nối được backend");
      })
      .finally(() => setRefreshing(false));
  }, [isDemoSession]);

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
        if (err instanceof EmptyDashboardError) {
          setStatus("empty");
          return;
        }
        setError(err instanceof Error ? err.message : "Không kết nối được backend");
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [isDemoSession]);

  return { status, model, error, source, refreshing, loadLive, loadDemo, refresh };
}
