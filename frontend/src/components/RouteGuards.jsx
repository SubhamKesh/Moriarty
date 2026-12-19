import { lazy, Suspense } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { ROLES } from "@/lib/constants";

const MaintenancePage = lazy(() => import("@/modules/public/MaintenancePage"));

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink text-chalk">
      <p className="font-display text-sm tracking-widest text-tape">VERIFYING CREDENTIALS...</p>
    </div>
  );
}

export function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}

export function RequireRole({ allowedRoles = [], children }) {
  const { isAuthenticated, role, loading, getDashboardRoute } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!allowedRoles.includes(role)) {
    return <Navigate to={getDashboardRoute()} replace />;
  }
  return children;
}

export function RequireSectionPermission({ sectionKey, children }) {
  const { role, permissions } = useAuth();
  if (role === "SUPER_ADMIN" || permissions.includes(sectionKey)) {
    return children;
  }
  return (
    <div className="rounded-sm border border-evidence/40 bg-[#1a0d0f] p-6 text-center">
      <p className="font-display text-lg text-chalk">Access Restricted</p>
      <p className="mt-2 text-sm text-muted">
        You do not have permission for this section. Ask a Super Admin to enable it.
      </p>
    </div>
  );
}

export function MaintenanceGate({ children, allowIfPublicSubpages = false }) {
  const { maintenance, loading: bootLoading } = useBootstrap();
  const { role, loading: authLoading } = useAuth();

  if (bootLoading || authLoading) return <LoadingScreen />;

  const isSuperAdmin = role === ROLES.SUPER_ADMIN;
  const subpageAllowed = allowIfPublicSubpages && maintenance?.allowPublicSubpages !== false;

  if (maintenance?.isEnabled && !isSuperAdmin && !subpageAllowed) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <MaintenancePage />
      </Suspense>
    );
  }

  return children;
}

export function RedirectIfAuthenticated({ children }) {
  const { isAuthenticated, loading, getDashboardRoute } = useAuth();
  if (loading) return <LoadingScreen />;
  if (isAuthenticated) {
    return <Navigate to={getDashboardRoute()} replace />;
  }
  return children;
}
