import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck, Copy, Check, KeyRound, MailCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import PasswordInput from "@/components/ui/PasswordInput";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { validateEmail, validateOtp, validateRequired } from "@/lib/validation";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const MaintenancePage = lazy(() => import("@/modules/public/MaintenancePage"));

export default function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { setUser, refreshAuth, getDashboardRoute } = useAuth();
  const { maintenance } = useBootstrap();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showMaintenance, setShowMaintenance] = useState(false);

  useEffect(() => {
    setShowMaintenance(false);
  }, [location.key]);

  const [step, setStep] = useState("CREDENTIALS"); // CREDENTIALS | OTP_VERIFY | MFA_SETUP | MFA_VERIFY
  const [otp, setOtp] = useState("");
  const [mfaData, setMfaData] = useState({
    challengeToken: "",
    qrSvg: "",
    manualSecretKey: "",
    remainingAttempts: null,
  });
  const [totpCode, setTotpCode] = useState("");
  const [copied, setCopied] = useState(false);

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  const routeAfterAuth = async (res) => {
    const userObj = res?.user || (await refreshAuth());
    if (userObj) setUser(userObj);
    const dest = res?.dashboardRoute || getDashboardRoute(userObj);
    navigate(dest, { replace: true });
  };

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      email: validateEmail(email),
      password: validateRequired(password, "Password"),
    };
    if (nextErrors.email || nextErrors.password) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const res = await api.post(
        "/auth/login",
        { email: email.trim(), password },
        { skipAuthRedirect: true }
      );

      const mfaStatus =
        res?.mfaStatus ||
        (res?.mfa_required ? (res?.mfa_setup_required ? "SETUP_REQUIRED" : "VERIFY_REQUIRED") : null);

      if (mfaStatus === "SETUP_REQUIRED") {
        setMfaData({
          challengeToken: res.challengeToken || res.challenge_token || "",
          qrSvg: res.qrSvg || res.qr_svg || res.qrDataUrl || "",
          manualSecretKey: res.manualSecretKey || res.manual_secret_key || res.secret || "",
          remainingAttempts: res.remainingAttempts ?? null,
        });
        setStep("MFA_SETUP");
        return;
      }

      if (mfaStatus === "VERIFY_REQUIRED") {
        setMfaData({
          challengeToken: res.challengeToken || res.challenge_token || "",
          qrSvg: "",
          manualSecretKey: "",
          remainingAttempts: res.remainingAttempts ?? 5,
        });
        setStep("MFA_VERIFY");
        return;
      }

      toast.success("Welcome back!");
      await routeAfterAuth(res);
    } catch (err) {
      if (err.code === "MAINTENANCE_MODE") {
        setShowMaintenance(true);
      } else if (err.code === "EMAIL_NOT_VERIFIED") {
        toast.info("Please verify your email with the 6-digit OTP first.");
        setStep("OTP_VERIFY");
      } else {
        toast.error(err.message || "Invalid email or password.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    const otpErr = validateOtp(otp, "Email OTP");
    if (otpErr) {
      setErrors({ otp: otpErr });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const res = await api.post(
        "/auth/verify-email-otp",
        { email: email.trim(), otp: otp.trim() },
        { skipAuthRedirect: true }
      );
      toast.success("Email verified!");
      await routeAfterAuth(res);
    } catch (err) {
      toast.error(err.message || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleTotpSubmit = async (e) => {
    e.preventDefault();
    const totpErr = validateOtp(totpCode, "Authenticator 2FA code");
    if (totpErr) {
      setErrors({ totpCode: totpErr });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const endpoint = step === "MFA_SETUP" ? "/auth/mfa/confirm-setup" : "/auth/mfa/verify";
      const res = await api.post(
        endpoint,
        { challengeToken: mfaData.challengeToken, code: totpCode.trim() },
        { skipAuthRedirect: true }
      );
      toast.success("2FA verified!");
      await routeAfterAuth(res);
    } catch (err) {
      if (err.code === "MAINTENANCE_MODE") {
        setShowMaintenance(true);
        return;
      }
      if (err.data?.remainingAttempts !== undefined) {
        setMfaData((prev) => ({ ...prev, remainingAttempts: err.data.remainingAttempts }));
      }
      toast.error(err.message || "Invalid 6-digit authenticator code.");
    } finally {
      setLoading(false);
    }
  };

  const copySecret = () => {
    if (!mfaData.manualSecretKey) return;
    navigator.clipboard?.writeText(mfaData.manualSecretKey);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (showMaintenance && maintenance?.isEnabled) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-ink" />}>
        <MaintenancePage />
      </Suspense>
    );
  }

  return (
    <>
      <Navbar />
      <main className="flex min-h-screen items-center bg-ink pt-24 pb-16">
        <Container className="max-w-md">
          <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6 shadow-2xl md:p-8">
            <p className="font-display text-xs uppercase tracking-[0.25em] text-tape">
              Unified Portal Access
            </p>
            <h1 className="mt-2 font-display text-3xl text-chalk">
              {step === "CREDENTIALS" && "Sign In"}
              {step === "OTP_VERIFY" && "Verify Email"}
              {step === "MFA_SETUP" && "Set Up Authenticator 2FA"}
              {step === "MFA_VERIFY" && "Two-Factor Verification"}
            </h1>

            {step === "CREDENTIALS" && (
              <form noValidate onSubmit={handleCredentialsSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError("email");
                    }}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(errors.email)}
                    className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.email))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                  />
                  <FieldError message={errors.email} />
                </div>

                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    Password
                  </label>
                  <PasswordInput
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearError("password");
                    }}
                    error={errors.password}
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <Link to="/forgot-password" className="text-tape hover:underline">
                    Forgot password?
                  </Link>
                  <Link to="/register" className="text-muted hover:text-chalk">
                    New participant? Register
                  </Link>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={buttonClasses("primary", "w-full gap-2 disabled:opacity-60")}
                >
                  <KeyRound className="size-4" aria-hidden="true" />
                  {loading ? "Signing in..." : "Login"}
                </button>
              </form>
            )}

            {step === "OTP_VERIFY" && (
              <form noValidate onSubmit={handleOtpSubmit} className="mt-6 space-y-4">
                <p className="text-sm text-muted">
                  Enter the 6-digit OTP sent to <strong className="text-chalk">{email}</strong>.
                </p>
                <div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, ""));
                      clearError("otp");
                    }}
                    placeholder="000000"
                    className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.otp))} bg-ink px-4 py-3 text-center font-display text-2xl tracking-[0.4em] text-chalk focus:outline-none`}
                  />
                  <FieldError message={errors.otp} />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className={buttonClasses("primary", "w-full gap-2 disabled:opacity-60")}
                >
                  <MailCheck className="size-4" />
                  {loading ? "Verifying..." : "Verify & Continue"}
                </button>
              </form>
            )}

            {(step === "MFA_SETUP" || step === "MFA_VERIFY") && (
              <form noValidate onSubmit={handleTotpSubmit} className="mt-6 space-y-4">
                {step === "MFA_SETUP" && (
                  <div className="space-y-3 rounded-sm border border-chalk/15 bg-ink p-4">
                    <p className="text-xs text-muted">
                      Scan this QR code in Google Authenticator, Authy, or 1Password, or copy the setup key below.
                    </p>
                    {mfaData.qrSvg && (
                      <div className="flex justify-center rounded-sm bg-white p-3">
                        <img src={mfaData.qrSvg} alt="Authenticator App QR Code" className="h-44 w-44 object-contain" />
                      </div>
                    )}
                    {mfaData.manualSecretKey && (
                      <div className="flex items-center justify-between gap-2 rounded-sm border border-chalk/15 bg-board px-3 py-2">
                        <code className="truncate text-xs text-tape">{mfaData.manualSecretKey}</code>
                        <button type="button" onClick={copySecret} className="inline-flex items-center gap-1 text-xs text-chalk hover:text-tape">
                          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                          {copied ? "Copied" : "Copy"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <p className="text-xs text-muted">
                  Enter the 6-digit code from your Authenticator app (expires in 5 minutes).
                  {mfaData.remainingAttempts !== null && (
                    <span className="ml-1 text-tape">Remaining attempts: {mfaData.remainingAttempts}</span>
                  )}
                </p>

                <div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => {
                      setTotpCode(e.target.value.replace(/\D/g, ""));
                      clearError("totpCode");
                    }}
                    placeholder="123456"
                    className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.totpCode))} bg-ink px-4 py-3 text-center font-display text-2xl tracking-[0.4em] text-chalk focus:outline-none`}
                  />
                  <FieldError message={errors.totpCode} />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={buttonClasses("primary", "w-full gap-2 disabled:opacity-60")}
                >
                  <ShieldCheck className="size-4" />
                  {loading ? "Verifying 2FA..." : "Confirm 6-Digit Code"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep("CREDENTIALS");
                    setTotpCode("");
                    setErrors({});
                  }}
                  className="w-full text-center text-xs text-muted hover:text-chalk"
                >
                  Back to Login
                </button>
              </form>
            )}
          </div>
        </Container>
      </main>
    </>
  );
}
