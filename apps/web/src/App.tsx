import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { Layout } from "./components/Layout";
import { SceneTransitionOverlay } from "./components/SceneTransitionOverlay";
import { Spinner } from "./components/ui/spinner";
import { captureBrandLogoRect, type LogoMorphSnapshot } from "./lib/logoMorph";
import { isMotionReduced } from "./lib/motion";
import { useHashRoute } from "./hooks/useHashRoute";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";

const FarmsPage = lazy(() =>
  import("./pages/FarmsPage").then((m) => ({ default: m.FarmsPage })),
);
const HouseDetailPage = lazy(() =>
  import("./pages/HouseDetailPage").then((m) => ({ default: m.HouseDetailPage })),
);
const FlocksPage = lazy(() =>
  import("./pages/FlocksPage").then((m) => ({ default: m.FlocksPage })),
);
const FlockDetailPage = lazy(() =>
  import("./pages/FlockDetailPage").then((m) => ({ default: m.FlockDetailPage })),
);
const CareAndKnowledgePage = lazy(() =>
  import("./pages/CareAndKnowledgePage").then((m) => ({ default: m.CareAndKnowledgePage })),
);
const IotMonitoringPage = lazy(() =>
  import("./pages/IotMonitoringPage").then((m) => ({ default: m.IotMonitoringPage })),
);
const ControlPage = lazy(() =>
  import("./pages/ControlPage").then((m) => ({ default: m.ControlPage })),
);
const AlertsPage = lazy(() =>
  import("./pages/AlertsPage").then((m) => ({ default: m.AlertsPage })),
);
const CameraVisionPage = lazy(() =>
  import("./pages/CameraVisionPage").then((m) => ({ default: m.CameraVisionPage })),
);
const AiInsightsPage = lazy(() =>
  import("./pages/AiInsightsPage").then((m) => ({ default: m.AiInsightsPage })),
);
const ReportsPage = lazy(() =>
  import("./pages/ReportsPage").then((m) => ({ default: m.ReportsPage })),
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);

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

  if (first === "camera") {
    return <CameraVisionPage />;
  }

  if (first === "ai") {
    return <AiInsightsPage />;
  }

  if (first === "reports") {
    return <ReportsPage />;
  }

  if (first === "settings") {
    return <SettingsPage />;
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
        <Suspense
          fallback={
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Spinner />
              Đang tải trang…
            </div>
          }
        >
          {renderAuthenticatedPage(segments, query)}
        </Suspense>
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
