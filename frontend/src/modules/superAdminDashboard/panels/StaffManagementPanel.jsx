import { useCallback, useEffect, useState } from "react";
import { UserPlus, Trash, KeyRound, ShieldOff, Ban } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { MODULAR_ADMIN_SECTIONS } from "@/lib/constants";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import PasswordInput from "@/components/ui/PasswordInput";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { validateEmail, validatePassword } from "@/lib/validation";

export default function StaffManagementPanel() {
  const toast = useToast();
  const { user: currentUser } = useAuth();
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", role: "ADMIN" });
  const [confirmAction, setConfirmAction] = useState(null);
  const [resetPassword, setResetPassword] = useState("");
  const [resetPasswordError, setResetPasswordError] = useState("");
  const [errors, setErrors] = useState({});

  const load = useCallback(async () => {
    try {
      const res = await api.get("/superadmin/staff");
      setStaff(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load staff list.");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const createStaff = async (e) => {
    e.preventDefault();
    const trimmedName = form.fullName.trim();
    const nextErrors = {
      fullName: trimmedName.length < 2 ? "Full name must be at least 2 characters." : "",
      email: validateEmail(form.email),
      password: validatePassword(form.password, { requireStrength: true }),
    };
    if (nextErrors.fullName || nextErrors.email || nextErrors.password) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    try {
      await api.post("/superadmin/staff", {
        fullName: trimmedName,
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      toast.success(`${form.role} account created.`);
      setForm({ fullName: "", email: "", password: "", role: "ADMIN" });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const togglePermission = (staffId, permKey) => {
    setStaff((prev) =>
      prev.map((member) => {
        if (member.id !== staffId) return member;
        const perms = new Set(member.permissions || []);
        if (perms.has(permKey)) perms.delete(permKey);
        else perms.add(permKey);
        return { ...member, permissions: Array.from(perms) };
      })
    );
  };

  const savePermissions = async (member) => {
    try {
      await api.put(`/superadmin/staff/${member.id}/permissions`, {
        permissions: member.permissions || [],
      });
      toast.success(`Permissions synced for ${member.email}`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openConfirm = (type, member) => {
    setResetPassword("");
    setResetPasswordError("");
    setConfirmAction({ type, member });
  };

  const runConfirmed = async () => {
    if (!confirmAction) return;
    const { type, member } = confirmAction;
    if (type === "RESET_PW") {
      const pwErr = validatePassword(resetPassword, { requireStrength: true });
      if (pwErr) {
        setResetPasswordError(pwErr);
        return;
      }
      setResetPasswordError("");
    }
    const isCurrentlySuspended = member.isActive === false || Boolean(member.suspended);
    try {
      if (type === "DELETE") {
        await api.delete(`/superadmin/staff/${member.id}`);
      } else if (type === "SUSPEND") {
        await api.patch(`/superadmin/staff/${member.id}/status`, {
          isActive: isCurrentlySuspended,
        });
      } else if (type === "RESET_2FA") {
        await api.post(`/superadmin/staff/${member.id}/reset-2fa`, {});
      } else if (type === "RESET_PW") {
        await api.post(`/superadmin/staff/${member.id}/reset-password`, {
          newPassword: resetPassword,
        });
      }
      toast.success("Action completed.");
      setConfirmAction(null);
      setResetPassword("");
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Staff & Role Management (13-Tickbox Matrix)</h2>

      <form noValidate onSubmit={createStaff} className="grid items-start gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-5">
        <div>
          <input
            type="text"
            placeholder="Full Name *"
            value={form.fullName}
            onChange={(e) => {
              setForm({ ...form, fullName: e.target.value });
              setErrors((p) => ({ ...p, fullName: "" }));
            }}
            className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.fullName))} bg-board px-3 py-2 text-sm text-chalk focus:outline-none`}
          />
          <FieldError message={errors.fullName} />
        </div>
        <div>
          <input
            type="email"
            placeholder="Staff Email *"
            value={form.email}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value });
              setErrors((p) => ({ ...p, email: "" }));
            }}
            className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.email))} bg-board px-3 py-2 text-sm text-chalk focus:outline-none`}
          />
          <FieldError message={errors.email} />
        </div>
        <PasswordInput
          bgClass="bg-board"
          className="py-2"
          placeholder="Initial Password *"
          value={form.password}
          onChange={(e) => {
            setForm({ ...form, password: e.target.value });
            setErrors((p) => ({ ...p, password: "" }));
          }}
          error={errors.password}
        />
        <select
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        >
          <option value="ADMIN">Admin</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="JUDGE">Judge</option>
        </select>
        <button type="submit" className={buttonClasses("primary", "gap-1.5 text-xs")}>
          <UserPlus className="size-3.5" /> Appoint Staff
        </button>
      </form>

      <div className="space-y-4">
        {staff.map((m) => {
          const isSuspended = m.isActive === false || Boolean(m.suspended);
          const isSelf = currentUser?.id && String(currentUser.id) === String(m.id);
          return (
            <div key={m.id} className="rounded-sm border border-chalk/15 bg-ink p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-sm bg-evidence/20 px-2 py-0.5 font-display text-[10px] uppercase text-tape">
                      {m.role}
                    </span>
                    {isSelf && (
                      <span className="rounded-sm bg-chalk/10 px-2 py-0.5 text-[10px] uppercase text-muted">
                        You
                      </span>
                    )}
                    {isSuspended && (
                      <span className="rounded-sm bg-evidence/30 px-2 py-0.5 text-[10px] uppercase text-evidence-glow">
                        Suspended
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-medium text-chalk">
                    {m.fullName ? `${m.fullName} — ` : ""}{m.email}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => openConfirm("SUSPEND", m)}
                    className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-muted hover:text-chalk disabled:opacity-40"
                  >
                    <Ban className="size-3.5" /> {isSuspended ? "Unsuspend" : "Suspend"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openConfirm("RESET_PW", m)}
                    className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-muted hover:text-chalk"
                  >
                    <KeyRound className="size-3.5" /> Reset PW
                  </button>
                  {m.role === "ADMIN" && (
                    <button
                      type="button"
                      onClick={() => openConfirm("RESET_2FA", m)}
                      className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-tape"
                    >
                      <ShieldOff className="size-3.5" /> Reset 2FA
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isSelf}
                    onClick={() => openConfirm("DELETE", m)}
                    className="inline-flex items-center gap-1 rounded-sm border border-evidence/50 px-2.5 py-1 text-xs text-evidence-glow disabled:opacity-40"
                  >
                    <Trash className="size-3.5" /> Delete
                  </button>
                </div>
              </div>

              {m.role === "ADMIN" && (
                <div className="mt-4 border-t border-chalk/10 pt-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {MODULAR_ADMIN_SECTIONS.map((sec) => {
                      const checked = (m.permissions || []).includes(sec.key);
                      return (
                        <label key={sec.key} className="flex items-center gap-2 text-xs text-chalk/85">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePermission(m.id, sec.key)}
                            className="accent-evidence"
                          />
                          <span>{sec.short}</span>
                        </label>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => savePermissions(m)}
                    className={buttonClasses("primary", "mt-4 px-4 py-1.5 text-xs")}
                  >
                    Save 13-Panel Permissions
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title="Confirm Staff Action"
      >
        {confirmAction && (
          <div className="space-y-4 text-sm">
            <p>
              Are you sure you want to perform{" "}
              <strong>
                {confirmAction.type === "SUSPEND"
                  ? confirmAction.member.isActive === false || confirmAction.member.suspended
                    ? "UNSUSPEND"
                    : "SUSPEND"
                  : confirmAction.type}
              </strong>{" "}
              on <strong className="text-tape">{confirmAction.member.email}</strong>?
            </p>
            {confirmAction.type === "RESET_PW" && (
              <div>
                <label className="mb-1 block text-xs uppercase text-muted">New Password *</label>
                <PasswordInput
                  bgClass="bg-board"
                  className="py-2"
                  placeholder="Enter new strong password"
                  value={resetPassword}
                  onChange={(e) => {
                    setResetPassword(e.target.value);
                    setResetPasswordError("");
                  }}
                  error={resetPasswordError}
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmAction(null)} className={buttonClasses("ghost", "text-xs")}>
                Cancel
              </button>
              <button type="button" onClick={runConfirmed} className={buttonClasses("primary", "text-xs")}>
                Confirm
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
