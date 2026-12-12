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

function Router() {
  const route = useHashRoute();
  const { token } = useAuth();
  const { path, query } = parseRoute(route);
  const segments = path.split("/").filter(Boolean);

  if (!token) {
    return <LoginPage />;
  }

  const first = segments[0];

  if (first === "farms") {
    return (
      <Layout>
        <FarmsPage />
      </Layout>
    );
  }

  if (first === "houses") {
    const houseId = segments[1];
    if (houseId) {
      return (
        <Layout>
          <HouseDetailPage houseId={houseId} />
        </Layout>
      );
    }
    return (
      <Layout>
        <HousesPage farmId={query.get("farmId")} />
      </Layout>
    );
  }

  if (first === "flocks") {
    const flockId = segments[1];
    if (flockId) {
      return (
        <Layout>
          <FlockDetailPage flockId={flockId} />
        </Layout>
      );
    }
    return (
      <Layout>
        <FlocksPage />
      </Layout>
    );
  }

  if (first === "control") {
    return (
      <Layout>
        <ControlPage />
      </Layout>
    );
  }

  if (first === "devices") {
    return (
      <Layout>
        <DevicesPage />
      </Layout>
    );
  }

  if (first === "alerts") {
    return (
      <Layout>
        <AlertsPage />
      </Layout>
    );
  }

  if (first === "ai") {
    return (
      <Layout>
        <AiInsightsPage />
      </Layout>
    );
  }

  if (first === "reports") {
    return (
      <Layout>
        <ReportsPage />
      </Layout>
    );
  }

  return (
    <Layout>
      <DashboardPage />
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router />
    </AuthProvider>
  );
}
