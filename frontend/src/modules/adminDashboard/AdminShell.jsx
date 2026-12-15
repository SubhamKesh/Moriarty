import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, Shield } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { MODULAR_ADMIN_SECTIONS } from "@/lib/constants";
import { ADMIN_PANEL_MAP } from "./panels/panelMap";

export default function AdminShell() {
  const { user, permissions, logout } = useAuth();
  const navigate = useNavigate();

  const allowedSections = useMemo(
    () => MODULAR_ADMIN_SECTIONS.filter((s) => permissions.includes(s.key)),
    [permissions]
  );

  const [activeKey, setActiveKey] = useState(allowedSections[0]?.key || "");
  const effectiveKey = allowedSections.some((s) => s.key === activeKey)
    ? activeKey
    : allowedSections[0]?.key || "";
  const ActivePanel = effectiveKey ? ADMIN_PANEL_MAP[effectiveKey] : null;

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen flex-col bg-ink text-chalk lg:flex-row">
      <aside className="w-full shrink-0 border-b border-chalk/10 bg-board p-5 lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between lg:block">
          <div>
            <p className="flex items-center gap-2 font-display text-lg text-chalk">
              <Shield className="size-4 text-tape" /> Admin Portal
            </p>
            <p className="mt-0.5 truncate text-xs text-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-muted hover:text-chalk lg:mt-4"
          >
            <LogOut className="size-3.5" /> Logout
          </button>
        </div>

        <nav className="mt-5 flex flex-wrap gap-1.5 lg:flex-col">
          {allowedSections.map((sec) => (
            <button
              key={sec.key}
              type="button"
              onClick={() => setActiveKey(sec.key)}
              className={`rounded-sm px-3 py-2 text-left text-xs transition ${
                effectiveKey === sec.key
                  ? "bg-evidence font-display text-chalk"
                  : "text-muted hover:bg-ink hover:text-chalk"
              }`}
            >
              {sec.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 p-6 md:p-10">
        {ActivePanel ? (
          <ActivePanel />
        ) : (
          <div className="mx-auto max-w-md rounded-sm border border-chalk/15 bg-board p-8 text-center">
            <p className="font-display text-lg text-chalk">No Panels Enabled Yet</p>
            <p className="mt-2 text-sm text-muted">
              A Super Admin has not enabled any modular sections for your account yet. Contact a Super Admin to grant permissions.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
