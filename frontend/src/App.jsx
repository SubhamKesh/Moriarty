import ErrorBoundary from "@/components/ErrorBoundary";
import SeoHead from "@/components/SeoHead";
import { lazy, Suspense, useEffect, useRef } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { BootstrapProvider } from "@/context/BootstrapContext";
import { ToastProvider } from "@/components/ui/Toast";
import { RequireAuth, RequireRole, RedirectIfAuthenticated, MaintenanceGate } from "@/components/RouteGuards";
import { ROLES } from "@/lib/constants";
import { instantJump } from "@/lib/instantJump";

import Landing from "@/pages/Landing";

const FaqPage = lazy(() => import("@/modules/public/FaqPage"));
const NoticesPage = lazy(() => import("@/modules/public/NoticesPage"));
const TermsPage = lazy(() => import("@/modules/public/TermsPage"));
const HowToReachPage = lazy(() => import("@/modules/public/HowToReachPage"));
const GalleryPage = lazy(() => import("@/modules/public/GalleryPage"));
const ChapterOrganisersPage = lazy(() => import("@/modules/public/ChapterOrganisersPage"));
const NotFoundPage = lazy(() => import("@/modules/public/NotFoundPage"));

const LoginPage = lazy(() => import("@/modules/auth/LoginPage"));
const RegisterPage = lazy(() => import("@/modules/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("@/modules/auth/ForgotPasswordPage"));
const ChangePasswordPage = lazy(() => import("@/modules/auth/ChangePasswordPage"));

const OnboardingWizard = lazy(() => import("@/modules/userPortal/OnboardingWizard"));
const UserDashboard = lazy(() => import("@/modules/userPortal/UserDashboard"));
const PaymentPage = lazy(() => import("@/modules/userPortal/PaymentPage"));
const PaymentPendingPage = lazy(() => import("@/modules/userPortal/PaymentPendingPage"));
const SubmitPptPage = lazy(() => import("@/modules/userPortal/SubmitPptPage"));
const Round2SelectedPage = lazy(() => import("@/modules/userPortal/Round2SelectedPage"));
const OfflineRoundPage = lazy(() => import("@/modules/userPortal/OfflineRoundPage"));
const FinalResultsPage = lazy(() => import("@/modules/userPortal/FinalResultsPage"));

const JudgeDashboard = lazy(() => import("@/modules/judgePortal/JudgeDashboard"));
const AdminShell = lazy(() => import("@/modules/adminDashboard/AdminShell"));
const SuperAdminShell = lazy(() => import("@/modules/superAdminDashboard/SuperAdminShell"));

const HOME_SCROLL_KEY = "moriarty_home_scroll_y";

function readSavedHomeScroll() {
  try {
    const raw = window.sessionStorage.getItem(HOME_SCROLL_KEY);
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

function saveHomeScroll(y) {
  try {
    window.sessionStorage.setItem(HOME_SCROLL_KEY, String(Math.max(0, Math.round(y))));
  } catch {
    // ignore storage errors
  }
}

function clearSavedHomeScroll() {
  try {
    window.sessionStorage.removeItem(HOME_SCROLL_KEY);
  } catch {
    // ignore storage errors
  }
}

let handledInitialReload = false;
function isPageReload() {
  try {
    const nav = window.performance?.getEntriesByType?.("navigation")?.[0];
    return nav?.type === "reload";
  } catch {
    return false;
  }
}

function ScrollManager() {
  const { pathname, hash } = useLocation();
  const isRestoringRef = useRef(false);

  // Disable native browser scrollRestoration so mobile & desktop browsers don't override our exact restore
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  // Continuously save scroll position while user is on the main landing page
  useEffect(() => {
    if (pathname !== "/") return;

    const onScroll = () => {
      if (isRestoringRef.current) return;
      if (document.documentElement.dataset.heroIntro === "playing") return;
      if (document.body.style.overflow === "hidden") return;
      saveHomeScroll(window.scrollY);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  // Restore scroll position when returning to "/", scroll to hash if provided, or top for subpages
  useEffect(() => {
    if (pathname !== "/") {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return;
    }

    if (hash) {
      handledInitialReload = true;
      let attempts = 0;
      let rafId = 0;
      let settleTimer = 0;
      let userInteracted = false;

      const onInteract = () => {
        userInteracted = true;
      };
      window.addEventListener("wheel", onInteract, { passive: true, once: true });
      window.addEventListener("touchstart", onInteract, { passive: true, once: true });

      const jumpToHash = () => {
        if (userInteracted) return;
        if (instantJump({ selector: hash })) {
          // Re-align once instantly after GSAP ScrollTrigger finishes calculating pin spacers
          settleTimer = window.setTimeout(() => {
            if (!userInteracted) instantJump({ selector: hash });
          }, 240);
          return;
        }
        if (attempts < 15) {
          attempts += 1;
          rafId = window.requestAnimationFrame(jumpToHash);
        }
      };

      rafId = window.requestAnimationFrame(jumpToHash);
      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(settleTimer);
        window.removeEventListener("wheel", onInteract);
        window.removeEventListener("touchstart", onInteract);
      };
    }

    // On a full page reload of "/" (with no hash), reset scroll to top so the intro video plays cleanly from start
    if (!handledInitialReload) {
      handledInitialReload = true;
      if (isPageReload()) {
        clearSavedHomeScroll();
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        return;
      }
    }

    const savedY = readSavedHomeScroll();
    if (savedY <= 0) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return;
    }

    isRestoringRef.current = true;
    let cancelled = false;
    let userInteracted = false;

    const onUserInteract = () => {
      userInteracted = true;
      isRestoringRef.current = false;
    };

    window.addEventListener("wheel", onUserInteract, { passive: true, once: true });
    window.addEventListener("touchstart", onUserInteract, { passive: true, once: true });

    const applyScroll = () => {
      if (cancelled || userInteracted) return;
      window.scrollTo({ top: savedY, left: 0, behavior: "instant" });
    };

    const raf1 = window.requestAnimationFrame(() => {
      applyScroll();
      window.requestAnimationFrame(applyScroll);
    });

    const t1 = window.setTimeout(applyScroll, 120);
    const t2 = window.setTimeout(() => {
      applyScroll();
      isRestoringRef.current = false;
    }, 300);

    return () => {
      cancelled = true;
      isRestoringRef.current = false;
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("wheel", onUserInteract);
      window.removeEventListener("touchstart", onUserInteract);
    };
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <BootstrapProvider>
              <SeoHead />
              <ScrollManager />
              <Suspense fallback={<div className="min-h-screen bg-[#0c0c0e]" />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route
                    path="/organisers/:chapter"
                    element={
                      <MaintenanceGate allowIfPublicSubpages>
                        <ChapterOrganisersPage />
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/faq"
                    element={
                      <MaintenanceGate allowIfPublicSubpages>
                        <FaqPage />
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/notices"
                    element={
                      <MaintenanceGate allowIfPublicSubpages>
                        <NoticesPage />
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/terms"
                    element={
                      <MaintenanceGate allowIfPublicSubpages>
                        <TermsPage />
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/how-to-reach"
                    element={
                      <MaintenanceGate allowIfPublicSubpages>
                        <HowToReachPage />
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/gallery"
                    element={
                      <MaintenanceGate allowIfPublicSubpages>
                        <GalleryPage />
                      </MaintenanceGate>
                    }
                  />

                  <Route
                    path="/login"
                    element={
                      <MaintenanceGate>
                        <RedirectIfAuthenticated>
                          <LoginPage />
                        </RedirectIfAuthenticated>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/superadmin/login"
                    element={
                      <RedirectIfAuthenticated>
                        <LoginPage />
                      </RedirectIfAuthenticated>
                    }
                  />
                  <Route
                    path="/register"
                    element={
                      <MaintenanceGate>
                        <RedirectIfAuthenticated>
                          <RegisterPage />
                        </RedirectIfAuthenticated>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/forgot-password"
                    element={
                      <MaintenanceGate>
                        <ForgotPasswordPage />
                      </MaintenanceGate>
                    }
                  />

                  <Route
                    path="/register/onboarding"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <OnboardingWizard />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/onboarding"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <OnboardingWizard />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/dashboard"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <UserDashboard />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/payment"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <PaymentPage />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/payment-pending"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <PaymentPendingPage />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/submit-ppt"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <SubmitPptPage />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/round-2"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <Round2SelectedPage />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/offline-round"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <OfflineRoundPage />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/final-results"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.USER]}>
                          <FinalResultsPage />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />

                  <Route
                    path="/change-password"
                    element={
                      <MaintenanceGate>
                        <RequireAuth>
                          <ChangePasswordPage />
                        </RequireAuth>
                      </MaintenanceGate>
                    }
                  />

                  <Route
                    path="/judge/dashboard"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.JUDGE]}>
                          <JudgeDashboard />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/judge"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.JUDGE]}>
                          <JudgeDashboard />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />

                  <Route
                    path="/admin/dashboard"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.ADMIN, ROLES.SUPER_ADMIN]}>
                          <AdminShell />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <MaintenanceGate>
                        <RequireRole allowedRoles={[ROLES.ADMIN, ROLES.SUPER_ADMIN]}>
                          <AdminShell />
                        </RequireRole>
                      </MaintenanceGate>
                    }
                  />

                  <Route
                    path="/superadmin/dashboard"
                    element={
                      <RequireRole allowedRoles={[ROLES.SUPER_ADMIN]}>
                        <SuperAdminShell />
                      </RequireRole>
                    }
                  />
                  <Route
                    path="/superadmin"
                    element={
                      <RequireRole allowedRoles={[ROLES.SUPER_ADMIN]}>
                        <SuperAdminShell />
                      </RequireRole>
                    }
                  />

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
            </BootstrapProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}