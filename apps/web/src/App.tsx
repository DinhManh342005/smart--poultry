import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { AiInsightsPage } from "./pages/AiInsightsPage";
import { AlertsPage } from "./pages/AlertsPage";
import { CareAndKnowledgePage } from "./pages/CareAndKnowledgePage";
import { ControlPage } from "./pages/ControlPage";
import { Layout } from "./components/Layout";
import { SceneTransitionOverlay } from "./components/SceneTransitionOverlay";
import { captureBrandLogoRect, type LogoMorphSnapshot } from "./lib/logoMorph";
import { isMotionReduced } from "./lib/motion";
import { useHashRoute } from "./hooks/useHashRoute";
import { DashboardPage } from "./pages/DashboardPage";
import { FarmsPage } from "./pages/FarmsPage";
import { FlockDetailPage } from "./pages/FlockDetailPage";
import { FlocksPage } from "./pages/FlocksPage";
import { HouseDetailPage } from "./pages/HouseDetailPage";
import { IotMonitoringPage } from "./pages/IotMonitoringPage";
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
    return <FarmsPage initialFarmId={query.get("farmId")} />;
  }

  if (first === "houses") {
    const houseId = segments[1];
    return houseId ? (
      <HouseDetailPage houseId={houseId} />
    ) : (
      <FarmsPage initialFarmId={query.get("farmId")} />
    );
  }

  if (first === "flocks") {
    const flockId = segments[1];
    return flockId ? <FlockDetailPage flockId={flockId} /> : <FlocksPage />;
  }

  if (first === "care") {
    return <CareAndKnowledgePage />;
  }

  if (first === "control") {
    return <ControlPage />;
  }

  if (first === "iot" || first === "devices") {
    return <IotMonitoringPage />;
  }

  if (first === "alerts") {
    return <AlertsPage />;
  }

  if (first === "camera" || first === "ai") {
    return <AiInsightsPage />;
  }

  if (first === "reports") {
    return <ReportsPage />;
  }

  if (first === "settings") {
    return <DashboardPage />;
  }

  return <DashboardPage />;
}

function prefersReducedMotion(): boolean {
  return (
    isMotionReduced() ||
    (typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}

function Router() {
  const route = useHashRoute();
  const { token } = useAuth();
  const [morphSnapshot, setMorphSnapshot] = useState<LogoMorphSnapshot | null>(null);
  const [enteringMode, setEnteringMode] = useState<"morph" | "fade" | null>(null);

  const handleBeforeEnterApp = useCallback((snapshot: LogoMorphSnapshot | null) => {
    if (prefersReducedMotion() || !snapshot) {
      setMorphSnapshot(null);
      setEnteringMode("fade");
      return;
    }
    setMorphSnapshot(snapshot);
    setEnteringMode("morph");
  }, []);

  const handleBeforeLogout = useCallback(() => {
    if (prefersReducedMotion()) {
      setMorphSnapshot(null);
      setEnteringMode("fade");
      return;
    }
    const fromRect = captureBrandLogoRect();
    if (fromRect) {
      setMorphSnapshot({ direction: "to-login", fromRect, panelWidth: null });
      setEnteringMode("morph");
    } else {
      setMorphSnapshot(null);
      setEnteringMode("fade");
    }
  }, []);

  const handleMorphComplete = useCallback(() => {
    setMorphSnapshot(null);
  }, []);

  useEffect(() => {
    if (!enteringMode) return;
    const ms = enteringMode === "fade" ? 220 : 480;
    const timer = window.setTimeout(() => setEnteringMode(null), ms);
    return () => window.clearTimeout(timer);
  }, [enteringMode]);

  const { path, query } = parseRoute(route);
  const segments = path.split("/").filter(Boolean);

  if (!token) {
    return (
      <div
        className={
          enteringMode === "morph"
            ? "login-morph-enter"
            : enteringMode === "fade"
              ? "scene-fade-enter"
              : undefined
        }
      >
        <LoginPage onBeforeEnterApp={handleBeforeEnterApp} />
        {morphSnapshot && morphSnapshot.direction === "to-login" ? (
          <SceneTransitionOverlay snapshot={morphSnapshot} onComplete={handleMorphComplete} />
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={
        enteringMode === "morph"
          ? "app-morph-enter"
          : enteringMode === "fade"
            ? "scene-fade-enter"
            : undefined
      }
    >
      <Layout onBeforeLogout={handleBeforeLogout}>
        {renderAuthenticatedPage(segments, query)}
      </Layout>
      {morphSnapshot && morphSnapshot.direction === "to-app" ? (
        <SceneTransitionOverlay snapshot={morphSnapshot} onComplete={handleMorphComplete} />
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
