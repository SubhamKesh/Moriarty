import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import PasswordInput from "@/components/ui/PasswordInput";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { validateEmail, validateOtp, validatePassword } from "@/lib/validation";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState("REQUEST"); // REQUEST | RESET
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  const requestOtp = async (e) => {
    e.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setErrors({ email: emailErr });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email: email.trim() }, { skipAuthRedirect: true });
      toast.success("Password reset OTP sent to your email.");
      setStep("RESET");
    } catch (err) {
      toast.error(err.message || "Could not send reset OTP.");
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    const nextErrors = {
      otp: validateOtp(otp, "Reset OTP"),
      newPassword: validatePassword(newPassword, { requireStrength: true }),
    };
    if (nextErrors.otp || nextErrors.newPassword) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await api.post(
        "/auth/reset-password",
        { email: email.trim(), otp: otp.trim(), newPassword },
        { skipAuthRedirect: true }
      );
      toast.success("Password updated! Please log in.");
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(err.message || "Invalid OTP or reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="flex min-h-screen items-center bg-ink pt-24 pb-16">
        <Container className="max-w-md">
          <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6 shadow-2xl md:p-8">
            <p className="font-display text-xs uppercase tracking-[0.25em] text-tape">
              Account Recovery
            </p>
            <h1 className="mt-2 font-display text-3xl text-chalk">Reset Password</h1>

            {step === "REQUEST" ? (
              <form noValidate onSubmit={requestOtp} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    Registered Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError("email");
                    }}
                    placeholder="you@example.com"
                    className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.email))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                  />
                  <FieldError message={errors.email} />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className={buttonClasses("primary", "w-full disabled:opacity-60")}
                >
                  {loading ? "Sending..." : "Send Reset OTP"}
                </button>
              </form>
            ) : (
              <form noValidate onSubmit={resetPassword} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    6-Digit OTP
                  </label>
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
                    className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.otp))} bg-ink px-3.5 py-2.5 text-center font-display text-xl tracking-[0.35em] text-chalk focus:outline-none`}
                  />
                  <FieldError message={errors.otp} />
                </div>
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    New Password (min 8 chars, letters & numbers)
                  </label>
                  <PasswordInput
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      clearError("newPassword");
                    }}
                    error={errors.newPassword}
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className={buttonClasses("primary", "w-full disabled:opacity-60")}
                >
                  {loading ? "Updating..." : "Reset Password"}
                </button>
              </form>
            )}

            <p className="mt-5 text-center text-xs text-muted">
              <Link to="/login" className="text-tape hover:underline">
                Back to Login
              </Link>
            </p>
          </div>
        </Container>
      </main>
    </>
  );
}
