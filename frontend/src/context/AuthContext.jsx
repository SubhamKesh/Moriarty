import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setUnauthorizedHandler } from "@/lib/apiClient";
import { ROLE_DASHBOARD_ROUTES } from "@/lib/constants";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await api.get("/auth/me", { skipAuthRedirect: true });
      const resolved = data?.user || data || null;
      setUser(resolved);
      return resolved;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout", {}, { skipAuthRedirect: true });
    } catch {
      // Clear local session regardless of network state
    } finally {
      setUser(null);
    }
  }, []);

  const role = user?.role || null;
  const permissions = useMemo(
    () => (Array.isArray(user?.permissions) ? user.permissions : []),
    [user]
  );

  const getDashboardRoute = useCallback(
    (targetUser = user) => {
      if (!targetUser) return "/login";
      if (targetUser.dashboardRoute) return targetUser.dashboardRoute;
      if (targetUser.role === "USER" && targetUser.onboardingCompleted === false) {
        return "/register/onboarding";
      }
      return ROLE_DASHBOARD_ROUTES[targetUser.role] || "/dashboard";
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      role,
      permissions,
      loading,
      isAuthenticated: Boolean(user),
      setUser,
      refreshAuth,
      logout,
      getDashboardRoute,
    }),
    [user, role, permissions, loading, refreshAuth, logout, getDashboardRoute]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
