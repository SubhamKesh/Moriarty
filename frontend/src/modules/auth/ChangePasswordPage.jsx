import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Container from "@/components/ui/Container";
import PasswordInput from "@/components/ui/PasswordInput";
import { FieldError } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { validatePassword, validateConfirmPassword } from "@/lib/validation";

/**
 * Forced password change for staff/judge accounts created or reset by a Super Admin
 * (users.must_change_password = 1). Backend: POST /auth/change-password.
 */
export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, setUser, refreshAuth, logout, getDashboardRoute } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const clearError = (field) =>
    setErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));

  const onSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      currentPassword: currentPassword ? "" : "Current password is required.",
      newPassword: validatePassword(newPassword, { requireStrength: true }),
      confirm: validateConfirmPassword(newPassword, confirm),
    };
    if (nextErrors.currentPassword || nextErrors.newPassword || nextErrors.confirm) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const res = await api.post("/auth/change-password", { currentPassword, newPassword });
      toast.success("Password updated.");
      const fresh = (await refreshAuth()) || res?.user || null;
      if (fresh) setUser(fresh);
      navigate(res?.dashboardRoute || getDashboardRoute(fresh || user), { replace: true });
    } catch (err) {
      toast.error(err.message || "Could not change password.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-ink text-chalk">
      <Container className="flex min-h-screen items-center justify-center py-12">
        <form
          onSubmit={onSubmit}
          noValidate
          className="w-full max-w-md space-y-5 rounded-sm border border-[#c8b183]/25 bg-board p-8"
        >
          <div>
            <h1 className="font-display text-2xl text-chalk">Set a new password</h1>
            <p className="mt-1 text-sm text-muted">
              {user?.email ? `${user.email} — ` : ""}you must change your temporary password before continuing.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Current password</label>
            <PasswordInput
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                clearError("currentPassword");
              }}
              error={errors.currentPassword}
              autoComplete="current-password"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">New password</label>
            <PasswordInput
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                clearError("newPassword");
              }}
              error={errors.newPassword}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Confirm new password</label>
            <PasswordInput
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
                clearError("confirm");
              }}
              error={errors.confirm}
              autoComplete="new-password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={buttonClasses("primary", "w-full px-4 py-2.5 text-sm")}
          >
            {loading ? "Updating..." : "Update password"}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full text-center text-xs text-muted hover:text-chalk"
          >
            Log out
          </button>
        </form>
      </Container>
    </div>
  );
}
