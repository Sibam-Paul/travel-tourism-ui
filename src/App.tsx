import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api, subscribeSlowServer } from "@/lib/api";
import { AuthProvider, getHomeRouteForRole, useAuth } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Navbar } from "@/components/Navbar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthPage } from "@/features/auth/AuthPage";
import { ExploreDestinationsPage } from "@/features/tourist/ExploreDestinationsPage";
import type { UserRole } from "@/types";

const DestinationMarketplacePage = lazy(() =>
  import("@/features/tourist/DestinationMarketplacePage").then((m) => ({
    default: m.DestinationMarketplacePage,
  }))
);
const PackageDetailPage = lazy(() =>
  import("@/features/tourist/PackageDetailPage").then((m) => ({
    default: m.PackageDetailPage,
  }))
);
const MyTravelPlansPage = lazy(() =>
  import("@/features/tourist/MyTravelPlansPage").then((m) => ({
    default: m.MyTravelPlansPage,
  }))
);
const AgencyDashboardPage = lazy(() =>
  import("@/features/agency/AgencyDashboardPage").then((m) => ({
    default: m.AgencyDashboardPage,
  }))
);
const AdminOverviewPage = lazy(() =>
  import("@/features/admin/AdminOverviewPage").then((m) => ({
    default: m.AdminOverviewPage,
  }))
);
const AdminUsersPage = lazy(() =>
  import("@/features/admin/AdminUsersPage").then((m) => ({
    default: m.AdminUsersPage,
  }))
);
const AdminDestinationsPage = lazy(() =>
  import("@/features/admin/AdminDestinationsPage").then((m) => ({
    default: m.AdminDestinationsPage,
  }))
);
const AdminPackagesPage = lazy(() =>
  import("@/features/admin/AdminPackagesPage").then((m) => ({
    default: m.AdminPackagesPage,
  }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="flex min-h-[40dvh] items-center justify-center text-sm text-ink-muted">
      Loading view...
    </div>
  );
}

function RoleRoute({ allowedRole, children }: { allowedRole: UserRole; children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas text-sm text-ink-muted">
        Loading workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== allowedRole) return <Navigate to={getHomeRouteForRole(user.role)} replace />;

  return (
    <div className="min-h-dvh bg-canvas text-ink transition-colors duration-150">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
        <Suspense fallback={<RouteFallback />}>{children}</Suspense>
      </main>
    </div>
  );
}

function AuthRouteShell() {
  return (
    <div className="relative min-h-dvh bg-canvas text-ink transition-colors duration-150">
      <div className="absolute right-4 top-4 z-40 sm:right-6 sm:top-5">
        <ThemeToggle variant="segmented" />
      </div>
      <main>
        <AuthPage />
      </main>
    </div>
  );
}

export default function App() {
  const [serverWaking, setServerWaking] = useState(false);

  useEffect(() => {
    const unsub = subscribeSlowServer(setServerWaking);
    api.get("/health/").catch(() => {});
    return unsub;
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BrowserRouter>
              {serverWaking && (
                <div
                  role="status"
                  className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-200"
                >
                  Waking up API server (free-tier cold start takes ~20-40s on first request).
                </div>
              )}
              <Routes>
                <Route path="/login" element={<AuthRouteShell />} />

                {/* Tourist Storefront */}
                <Route
                  path="/explore"
                  element={
                    <RoleRoute allowedRole="TOURIST">
                      <ExploreDestinationsPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/destinations/:slug"
                  element={
                    <RoleRoute allowedRole="TOURIST">
                      <DestinationMarketplacePage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/packages/:id"
                  element={
                    <RoleRoute allowedRole="TOURIST">
                      <PackageDetailPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/my-plans"
                  element={
                    <RoleRoute allowedRole="TOURIST">
                      <MyTravelPlansPage />
                    </RoleRoute>
                  }
                />

                {/* Agency Operations */}
                <Route
                  path="/agency/dashboard"
                  element={
                    <RoleRoute allowedRole="AGENCY">
                      <AgencyDashboardPage />
                    </RoleRoute>
                  }
                />

                {/* Platform Admin CMS */}
                <Route
                  path="/admin/dashboard"
                  element={
                    <RoleRoute allowedRole="ADMIN">
                      <AdminOverviewPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <RoleRoute allowedRole="ADMIN">
                      <AdminUsersPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/admin/destinations"
                  element={
                    <RoleRoute allowedRole="ADMIN">
                      <AdminDestinationsPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/admin/packages"
                  element={
                    <RoleRoute allowedRole="ADMIN">
                      <AdminPackagesPage />
                    </RoleRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
