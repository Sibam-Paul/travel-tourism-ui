import { useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api, subscribeSlowServer } from "@/lib/api";
import { AuthProvider, getHomeRouteForRole, useAuth } from "@/context/AuthContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Navbar } from "@/components/Navbar";
import { AuthPage } from "@/features/auth/AuthPage";
import { ExploreDestinationsPage } from "@/features/tourist/ExploreDestinationsPage";
import { DestinationMarketplacePage } from "@/features/tourist/DestinationMarketplacePage";
import { PackageDetailPage } from "@/features/tourist/PackageDetailPage";
import { MyTravelPlansPage } from "@/features/tourist/MyTravelPlansPage";
import { AgencyDashboardPage } from "@/features/agency/AgencyDashboardPage";
import { AdminOverviewPage } from "@/features/admin/AdminOverviewPage";
import { AdminUsersPage } from "@/features/admin/AdminUsersPage";
import { AdminDestinationsPage } from "@/features/admin/AdminDestinationsPage";
import { AdminPackagesPage } from "@/features/admin/AdminPackagesPage";
import type { UserRole } from "@/types";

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

function RoleRoute({ allowedRole, children }: { allowedRole: UserRole; children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== allowedRole) return <Navigate to={getHomeRouteForRole(user.role)} replace />;

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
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
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            {serverWaking && (
              <div className="bg-amber-600 px-4 py-2 text-center text-xs font-medium text-white">
                Waking up API server (free-tier cold start takes ~20–40s on first request)...
              </div>
            )}
            <Routes>
              <Route path="/login" element={<AuthPage />} />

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
    </ErrorBoundary>
  );
}