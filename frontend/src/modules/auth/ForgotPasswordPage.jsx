import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState("REQUEST"); // REQUEST | RESET
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const requestOtp = async (e) => {
    e.preventDefault();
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
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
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
              <form onSubmit={requestOtp} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    Registered Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none"
                  />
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
              <form onSubmit={resetPassword} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    6-Digit OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-center font-display text-xl tracking-[0.35em] text-chalk"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-muted">
                    New Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk"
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
