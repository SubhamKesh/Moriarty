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

function formatLastLogin(ts) {
  if (!ts) return "Never logged in";
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? String(ts) : `Last login: ${d.toLocaleString()}`;
}

export default function StaffManagementPanel() {
  const toast = useToast();
  const { user: currentUser } = useAuth();
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", role: "ADMIN" });
  const [creating, setCreating] = useState(false);
  const [savingPermId, setSavingPermId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [runningAction, setRunningAction] = useState(false);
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
    if (creating) return;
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
    setCreating(true);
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
    } finally {
      setCreating(false);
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

  const setAllPermissions = (staffId, enableAll) => {
    const nextPerms = enableAll ? MODULAR_ADMIN_SECTIONS.map((sec) => sec.key) : [];
    setStaff((prev) =>
      prev.map((member) => (member.id === staffId ? { ...member, permissions: nextPerms } : member))
    );
  };

  const savePermissions = async (member) => {
    if (savingPermId) return;
    setSavingPermId(member.id);
    try {
      await api.put(`/superadmin/staff/${member.id}/permissions`, {
        permissions: member.permissions || [],
      });
      toast.success(`Permissions synced for ${member.email}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPermId(null);
    }
  };

  const openConfirm = (type, member) => {
    setResetPassword("");
    setResetPasswordError("");
    setConfirmAction({ type, member });
  };

  const runConfirmed = async () => {
    if (!confirmAction || runningAction) return;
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
    setRunningAction(true);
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
    } finally {
      setRunningAction(false);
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
        <button
          type="submit"
          disabled={creating}
          className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
        >
          <UserPlus className="size-3.5" /> {creating ? "Appointing..." : "Appoint Staff"}
        </button>
      </form>

      <div className="space-y-4">
        {staff.map((m) => {
          const isSuspended = m.isActive === false || Boolean(m.suspended);
          const isSelf = currentUser?.id && String(currentUser.id) === String(m.id);
          const uses2fa = m.role === "ADMIN" || m.role === "SUPER_ADMIN";
          return (
            <div key={m.id} className="rounded-sm border border-chalk/15 bg-ink p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-sm bg-evidence/20 px-2 py-0.5 font-display text-[10px] uppercase text-tape">
                      {m.role}
                    </span>
                    {isSelf && (
                      <span className="rounded-sm bg-chalk/10 px-2 py-0.5 text-[10px] uppercase text-muted">
                        You
                      </span>
                    )}
                    {uses2fa && (
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[10px] uppercase ${
                          m.totpEnabled
                            ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
                            : "border-amber-500/40 bg-amber-950/30 text-tape"
                        }`}
                      >
                        {m.totpEnabled ? "2FA Active" : "2FA Not Set"}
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
                  <p className="mt-0.5 text-[11px] text-muted">{formatLastLogin(m.lastLoginAt)}</p>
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
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-wider text-muted">
                      Panel Access ({(m.permissions || []).length} / {MODULAR_ADMIN_SECTIONS.length} enabled)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAllPermissions(m.id, true)}
                        className="rounded-sm border border-chalk/20 px-2 py-0.5 text-[11px] text-tape hover:border-tape"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllPermissions(m.id, false)}
                        className="rounded-sm border border-chalk/20 px-2 py-0.5 text-[11px] text-muted hover:text-chalk"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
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
                    disabled={savingPermId === m.id}
                    onClick={() => savePermissions(m)}
                    className={buttonClasses("primary", "mt-4 px-4 py-1.5 text-xs disabled:opacity-50")}
                  >
                    {savingPermId === m.id ? "Saving..." : "Save 13-Panel Permissions"}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Modal
        open={Boolean(confirmAction)}
        onClose={() => !runningAction && setConfirmAction(null)}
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
              <button
                type="button"
                disabled={runningAction}
                onClick={() => setConfirmAction(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={runningAction}
                onClick={runConfirmed}
                className={buttonClasses("primary", "text-xs disabled:opacity-50")}
              >
                {runningAction ? "Processing..." : "Confirm"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
