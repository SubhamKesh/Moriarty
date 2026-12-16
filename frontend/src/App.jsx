import ErrorBoundary from "@/components/ErrorBoundary";
import { useEffect } from "react";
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