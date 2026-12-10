import { useCallback, useEffect, useState } from "react";
import { DEMO_DASHBOARD, fetchLiveDashboard, type DashboardModel } from "@/api/dashboard";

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
  const [status, setStatus] = useState<DashboardStatus>("loading");
  const [model, setModel] = useState<DashboardModel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<DashboardSource>("live");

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
  }, []);

  return { status, model, error, source, loadLive, loadDemo };
}
