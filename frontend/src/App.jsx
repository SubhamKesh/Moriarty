import ErrorBoundary from "@/components/ErrorBoundary";
import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { BootstrapProvider } from "@/context/BootstrapContext";
import { ToastProvider } from "@/components/ui/Toast";
import { RequireRole, RedirectIfAuthenticated } from "@/components/RouteGuards";
import { ROLES } from "@/lib/constants";

import Landing from "@/pages/Landing";

const FaqPage = lazy(() => import("@/modules/public/FaqPage"));
const NoticesPage = lazy(() => import("@/modules/public/NoticesPage"));
const TermsPage = lazy(() => import("@/modules/public/TermsPage"));
const HowToReachPage = lazy(() => import("@/modules/public/HowToReachPage"));
const GalleryPage = lazy(() => import("@/modules/public/GalleryPage"));
const ChapterOrganisersPage = lazy(() => import("@/modules/public/ChapterOrganisersPage"));

const LoginPage = lazy(() => import("@/modules/auth/LoginPage"));
const RegisterPage = lazy(() => import("@/modules/auth/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("@/modules/auth/ForgotPasswordPage"));

const OnboardingWizard = lazy(() => import("@/modules/userPortal/OnboardingWizard"));
const UserDashboard = lazy(() => import("@/modules/userPortal/UserDashboard"));
const PaymentPage = lazy(() => import("@/modules/userPortal/PaymentPage"));
const SubmitPptPage = lazy(() => import("@/modules/userPortal/SubmitPptPage"));

const JudgeDashboard = lazy(() => import("@/modules/judgePortal/JudgeDashboard"));
const AdminShell = lazy(() => import("@/modules/adminDashboard/AdminShell"));
const SuperAdminShell = lazy(() => import("@/modules/superAdminDashboard/SuperAdminShell"));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo(0, 0);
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
              <ScrollToTop />
              <Suspense fallback={<div className="min-h-screen bg-[#0c0c0e]" />}>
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
              </Suspense>
            </BootstrapProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}