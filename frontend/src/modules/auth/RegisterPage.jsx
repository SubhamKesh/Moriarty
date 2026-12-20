import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { UserPlus, MailCheck, RefreshCw } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import PasswordInput from "@/components/ui/PasswordInput";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { validateConfirmPassword, validateEmail, validateOtp, validatePassword } from "@/lib/validation";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [referralCode] = useState(() => {
    const fromUrl = String(searchParams.get("ref") || "").trim().toUpperCase();
    if (fromUrl) {
      try {
        window.sessionStorage.setItem("moriarty_referral_code", fromUrl);
      } catch {}
      return fromUrl;
    }
    try {
      return String(window.sessionStorage.getItem("moriarty_referral_code") || "").trim().toUpperCase();
    } catch {
      return "";
    }
  });
  const toast = useToast();
  const { setUser, refreshAuth } = useAuth();

  const [step, setStep] = useState("SIGNUP"); // SIGNUP | OTP
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [errors, setErrors] = useState({});
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    const nextErrors = {
      email: validateEmail(email),
      password: validatePassword(password, { requireStrength: true }),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    };
    if (nextErrors.email || nextErrors.password || nextErrors.confirmPassword) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await api.post("/auth/register", { email: email.trim(), password, ...(referralCode ? { referralCode } : {}) }, { skipAuthRedirect: true });
      toast.success("Verification OTP sent to your email!");
      setStep("OTP");
      setCooldown(60);
    } catch (err) {
      toast.error(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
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
      const u = res?.user || (await refreshAuth());
      if (u) setUser(u);
      toast.success("Email verified! Complete your onboarding profile.");
      navigate("/register/onboarding", { replace: true });
    } catch (err) {
      toast.error(err.message || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    try {
      await api.post("/auth/resend-otp", { email: email.trim() }, { skipAuthRedirect: true });
      toast.success("A new 6-digit OTP has been sent.");
      setCooldown(60);
    } catch (err) {
      toast.error(err.message || "Could not resend OTP.");
    }
  };

  return (
    <>
      <Navbar />
      <main className="flex min-h-screen items-center bg-ink pt-24 pb-16">
        <Container className="max-w-md">
          <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6 shadow-2xl md:p-8">
            <p className="font-display text-xs uppercase tracking-[0.25em] text-tape">
              Participant Registration
            </p>
            <h1 className="mt-2 font-display text-3xl text-chalk">
              {step === "SIGNUP" ? "Create Account" : "Verify Your Email"}
            </h1>

            {step === "SIGNUP" ? (
              <form noValidate onSubmit={handleSignup} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError("email");
                    }}
                    placeholder="you@college.edu"
                    aria-invalid={Boolean(errors.email)}
                    className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.email))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                  />
                  <FieldError message={errors.email} />
                </div>

                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    Password (min 8 chars, letters & numbers)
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

                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    Confirm Password
                  </label>
                  <PasswordInput
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      clearError("confirmPassword");
                    }}
                    error={errors.confirmPassword}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={buttonClasses("primary", "w-full gap-2 disabled:opacity-60")}
                >
                  <UserPlus className="size-4" />
                  {loading ? "Creating account..." : "Send Verification OTP"}
                </button>

                <div className="flex items-center justify-between pt-2 text-xs text-muted">
                  <Link to="/login" className="hover:text-chalk">
                    Already registered? Login
                  </Link>
                  <Link to="/forgot-password" className="text-tape hover:underline">
                    Forgot password?
                  </Link>
                </div>
              </form>
            ) : (
              <form noValidate onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
                <p className="text-sm text-muted">
                  We sent a 6-digit verification code to <strong className="text-chalk">{email}</strong>.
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
                  {loading ? "Verifying..." : "Verify & Start Onboarding"}
                </button>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={cooldown > 0}
                    onClick={handleResend}
                    className="inline-flex items-center gap-1.5 text-tape disabled:opacity-45"
                  >
                    <RefreshCw className="size-3.5" />
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep("SIGNUP");
                      setErrors({});
                    }}
                    className="text-muted hover:text-chalk"
                  >
                    Change email
                  </button>
                </div>
              </form>
            )}
          </div>
        </Container>
      </main>
    </>
  );
}
