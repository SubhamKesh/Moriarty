import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Crown, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { MODULAR_ADMIN_SECTIONS, SUPER_ADMIN_SECTIONS } from "@/lib/constants";
import { ADMIN_PANEL_MAP } from "@/modules/adminDashboard/panels/panelMap";
import StaffManagementPanel from "./panels/StaffManagementPanel";
import PaymentSettingsPanel from "./panels/PaymentSettingsPanel";
import UserProfilesPanel from "./panels/UserProfilesPanel";
import JudgeControlPanel from "./panels/JudgeControlPanel";
import SectionsAuditPanel from "./panels/SectionsAuditPanel";
import GalleryPanel from "@/modules/adminDashboard/panels/GalleryPanel";
import SponsorsPanel from "@/modules/adminDashboard/panels/SponsorsPanel";

const SUPER_PANEL_MAP = {
  staff_management: StaffManagementPanel,
  payment_settings: PaymentSettingsPanel,
  user_profiles: UserProfilesPanel,
  judge_control: JudgeControlPanel,
  gallery: GalleryPanel,
  sponsors: SponsorsPanel,
  sections_audit: SectionsAuditPanel,
};

export default function SuperAdminShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeKey, setActiveKey] = useState("staff_management");

  const ActivePanel = SUPER_PANEL_MAP[activeKey] || ADMIN_PANEL_MAP[activeKey] || null;

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen flex-col bg-ink text-chalk lg:flex-row">
      <aside className="w-full shrink-0 border-b border-chalk/10 bg-board p-5 lg:w-72 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between lg:block">
          <div>
            <p className="flex items-center gap-2 font-display text-lg text-tape">
              <Crown className="size-4" /> Super Admin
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

        <div className="mt-6">
          <p className="mb-2 font-display text-[10px] uppercase tracking-widest text-tape">
            Super Admin Exclusive
          </p>
          <nav className="flex flex-wrap gap-1 lg:flex-col">
            {SUPER_ADMIN_SECTIONS.map((sec) => (
              <button
                key={sec.key}
                type="button"
                onClick={() => setActiveKey(sec.key)}
                className={`rounded-sm px-3 py-2 text-left text-xs transition ${
                  activeKey === sec.key
                    ? "bg-evidence font-display text-chalk"
                    : "text-muted hover:bg-ink hover:text-chalk"
                }`}
              >
                {sec.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-6 border-t border-chalk/10 pt-4">
          <p className="mb-2 font-display text-[10px] uppercase tracking-widest text-muted">
            13 Modular Admin Panels
          </p>
          <nav className="flex flex-wrap gap-1 lg:flex-col">
            {MODULAR_ADMIN_SECTIONS.map((sec) => (
              <button
                key={sec.key}
                type="button"
                onClick={() => setActiveKey(sec.key)}
                className={`rounded-sm px-3 py-1.5 text-left text-xs transition ${
                  activeKey === sec.key
                    ? "bg-evidence font-display text-chalk"
                    : "text-muted hover:bg-ink hover:text-chalk"
                }`}
              >
                {sec.label}
              </button>
            ))}
          </nav>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-10">
        {ActivePanel && <ActivePanel />}
      </main>
    </div>
  );
}
