import ErrorBoundary from "@/components/ErrorBoundary";
import { useEffect, useRef } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { BootstrapProvider } from "@/context/BootstrapContext";
import { ToastProvider } from "@/components/ui/Toast";
import { RequireRole, RedirectIfAuthenticated } from "@/components/RouteGuards";
import { ROLES } from "@/lib/constants";

import Landing from "@/pages/Landing";
import FaqPage from "@/modules/public/FaqPage";
import NoticesPage from "@/modules/public/NoticesPage";
import TermsPage from "@/modules/public/TermsPage";
import HowToReachPage from "@/modules/public/HowToReachPage";
import GalleryPage from "@/modules/public/GalleryPage";
import ChapterOrganisersPage from "@/modules/public/ChapterOrganisersPage";

import LoginPage from "@/modules/auth/LoginPage";
import RegisterPage from "@/modules/auth/RegisterPage";
import ForgotPasswordPage from "@/modules/auth/ForgotPasswordPage";

import OnboardingWizard from "@/modules/userPortal/OnboardingWizard";
import UserDashboard from "@/modules/userPortal/UserDashboard";
import PaymentPage from "@/modules/userPortal/PaymentPage";
import SubmitPptPage from "@/modules/userPortal/SubmitPptPage";

import JudgeDashboard from "@/modules/judgePortal/JudgeDashboard";
import AdminShell from "@/modules/adminDashboard/AdminShell";
import SuperAdminShell from "@/modules/superAdminDashboard/SuperAdminShell";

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
      let attempts = 0;
      let rafId = 0;
      const scrollToHash = () => {
        const el = document.querySelector(hash);
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
          return;
        }
        if (attempts < 10) {
          attempts += 1;
          rafId = window.requestAnimationFrame(scrollToHash);
        }
      };
      rafId = window.requestAnimationFrame(scrollToHash);
      return () => window.cancelAnimationFrame(rafId);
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
              <ScrollManager />
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/organisers/:chapter" element={<ChapterOrganisersPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/notices" element={<NoticesPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/how-to-reach" element={<HowToReachPage />} />
                <Route path="/gallery" element={<GalleryPage />} />

                <Route
                  path="/login"
                  element={
                    <RedirectIfAuthenticated>
                      <LoginPage />
                    </RedirectIfAuthenticated>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <RedirectIfAuthenticated>
                      <RegisterPage />
                    </RedirectIfAuthenticated>
                  }
                />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                <Route
                  path="/register/onboarding"
                  element={
                    <RequireRole allowedRoles={[ROLES.USER]}>
                      <OnboardingWizard />
                    </RequireRole>
                  }
                />
                <Route
                  path="/onboarding"
                  element={
                    <RequireRole allowedRoles={[ROLES.USER]}>
                      <OnboardingWizard />
                    </RequireRole>
                  }
                />
                <Route
                  path="/dashboard"
                  element={
                    <RequireRole allowedRoles={[ROLES.USER]}>
                      <UserDashboard />
                    </RequireRole>
                  }
                />
                <Route
                  path="/payment"
                  element={
                    <RequireRole allowedRoles={[ROLES.USER]}>
                      <PaymentPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/submit-ppt"
                  element={
                    <RequireRole allowedRoles={[ROLES.USER]}>
                      <SubmitPptPage />
                    </RequireRole>
                  }
                />

                <Route
                  path="/judge/dashboard"
                  element={
                    <RequireRole allowedRoles={[ROLES.JUDGE]}>
                      <JudgeDashboard />
                    </RequireRole>
                  }
                />
                <Route
                  path="/judge"
                  element={
                    <RequireRole allowedRoles={[ROLES.JUDGE]}>
                      <JudgeDashboard />
                    </RequireRole>
                  }
                />

                <Route
                  path="/admin/dashboard"
                  element={
                    <RequireRole allowedRoles={[ROLES.ADMIN, ROLES.SUPER_ADMIN]}>
                      <AdminShell />
                    </RequireRole>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <RequireRole allowedRoles={[ROLES.ADMIN, ROLES.SUPER_ADMIN]}>
                      <AdminShell />
                    </RequireRole>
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

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BootstrapProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}