import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { AiInsightsPage } from "./pages/AiInsightsPage";
import { AlertsPage } from "./pages/AlertsPage";
import { ControlPage } from "./pages/ControlPage";
import { Layout } from "./components/Layout";
import { useHashRoute } from "./hooks/useHashRoute";
import { DashboardPage } from "./pages/DashboardPage";
import { DevicesPage } from "./pages/DevicesPage";
import { FarmsPage } from "./pages/FarmsPage";
import { FlockDetailPage } from "./pages/FlockDetailPage";
import { FlocksPage } from "./pages/FlocksPage";
import { HouseDetailPage } from "./pages/HouseDetailPage";
import { HousesPage } from "./pages/HousesPage";
import { LoginPage } from "./pages/LoginPage";
import { ReportsPage } from "./pages/ReportsPage";

interface ParsedRoute {
  path: string;
  query: URLSearchParams;
}

function parseRoute(route: string): ParsedRoute {
  const [path = "/", queryString = ""] = route.split("?");
  return { path, query: new URLSearchParams(queryString) };
}

function renderAuthenticatedPage(segments: string[], query: URLSearchParams): ReactNode {
  const first = segments[0];

  if (first === "farms") {
    return <FarmsPage />;
  }

  if (first === "houses") {
    const houseId = segments[1];
    return houseId ? (
      <HouseDetailPage houseId={houseId} />
    ) : (
      <HousesPage farmId={query.get("farmId")} />
    );
  }

  if (first === "flocks") {
    const flockId = segments[1];
    return flockId ? <FlockDetailPage flockId={flockId} /> : <FlocksPage />;
  }

  if (first === "control") {
    return <ControlPage />;
  }

  if (first === "devices") {
    return <DevicesPage />;
  }

  if (first === "alerts") {
    return <AlertsPage />;
  }

  if (first === "ai") {
    return <AiInsightsPage />;
  }

  if (first === "reports") {
    return <ReportsPage />;
  }

  return <DashboardPage />;
}

function Router() {
  const route = useHashRoute();
  const { token } = useAuth();
  const prevTokenRef = useRef<string | null>(token);
  const [enteringApp, setEnteringApp] = useState(false);
  const [fromLogout, setFromLogout] = useState(false);
  const handleEnterApp = useCallback(() => setEnteringApp(true), []);

  useEffect(() => {
    const prev = prevTokenRef.current;
    prevTokenRef.current = token;
    if (prev && !token) {
      const start = window.setTimeout(() => setFromLogout(true), 0);
      const end = window.setTimeout(() => setFromLogout(false), 460);
      return () => {
        window.clearTimeout(start);
        window.clearTimeout(end);
      };
    }
    return undefined;
  }, [token]);

  useEffect(() => {
    if (!enteringApp) return;
    const timer = window.setTimeout(() => setEnteringApp(false), 440);
    return () => window.clearTimeout(timer);
  }, [enteringApp]);

  const { path, query } = parseRoute(route);
  const segments = path.split("/").filter(Boolean);

  if (!token) {
    return <LoginPage onEnterApp={handleEnterApp} fromLogout={fromLogout} />;
  }

  return (
    <div className={enteringApp ? "app-enter-portal" : undefined}>
      <Layout>{renderAuthenticatedPage(segments, query)}</Layout>
      {enteringApp ? (
        <div aria-hidden="true" className="scene-curtain pointer-events-none fixed inset-0 z-50" />
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router />
    </AuthProvider>
  );
}
