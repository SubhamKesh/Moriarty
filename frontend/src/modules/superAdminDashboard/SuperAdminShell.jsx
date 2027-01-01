import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Crown,
  LogOut,
  LayoutDashboard,
  Users,
  CreditCard,
  UserCheck,
  Gavel,
  Trophy,
  LayoutList,
  Wrench,
  ClipboardCheck,
  MessageSquare,
  Building2,
  Bell,
  Layers,
  Award,
  CalendarClock,
  Images,
  Handshake,
  HelpCircle,
  FileText,
  MapPin,
  Settings,
  Gift,
  Share2,
  Code2,
  ArrowUpDown,
  Mail,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { MODULAR_ADMIN_SECTIONS, SUPER_ADMIN_SECTIONS } from "@/lib/constants";
import { ADMIN_PANEL_MAP } from "@/modules/adminDashboard/panels/panelMap";
import GeneralDashboardPanel from "./panels/GeneralDashboardPanel";
import StaffManagementPanel from "./panels/StaffManagementPanel";
import PaymentSettingsPanel from "./panels/PaymentSettingsPanel";
import UserProfilesPanel from "./panels/UserProfilesPanel";
import JudgeControlPanel from "./panels/JudgeControlPanel";
import SectionsAuditPanel from "./panels/SectionsAuditPanel";
import MaintenancePanel from "./panels/MaintenancePanel";
import RoundResultsControlPanel from "./panels/RoundResultsControlPanel";

import SwagsPanel from "./panels/SwagsPanel";
import CollaboratorsPanel from "./panels/CollaboratorsPanel";
import LandingSectionOrderPanel from "./panels/LandingSectionOrderPanel";
import ReferralDashboardPanel from "./panels/ReferralDashboardPanel";
import ContactPanel from "./panels/ContactPanel";

const SUPER_PANEL_MAP = {
  general_dashboard: GeneralDashboardPanel,
  swags: SwagsPanel,
  collaborators: CollaboratorsPanel,
  staff_management: StaffManagementPanel,
  payment_settings: PaymentSettingsPanel,
  user_profiles: UserProfilesPanel,
  contact_panel: ContactPanel,
  referral_dashboard: ReferralDashboardPanel,
  judge_control: JudgeControlPanel,
  landing_order: LandingSectionOrderPanel,
  sections_audit: SectionsAuditPanel,
  maintenance_mode: MaintenancePanel,
  round_results_control: RoundResultsControlPanel,
};

const SECTION_ICONS = {
  general_dashboard: LayoutDashboard,
  staff_management: Users,
  payment_settings: CreditCard,
  user_profiles: UserCheck,
  contact_panel: Mail,
  referral_dashboard: Gift,
  judge_control: Gavel,
  swags: Gift,
  collaborators: Share2,
  round_results_control: Trophy,
  landing_order: ArrowUpDown,
  sections_audit: LayoutList,
  maintenance_mode: Wrench,
  registrations: ClipboardCheck,
  inquiries: MessageSquare,
  organisers: Building2,
  notices: Bell,
  themes: Layers,
  prizes: Award,
  timeline: CalendarClock,
  gallery: Images,
  sponsors: Handshake,
  faqs: HelpCircle,
  terms: FileText,
  how_to_reach: MapPin,
  developers: Code2,
  site_settings: Settings,
};

export default function SuperAdminShell() {
  const { user, logout } = useAuth();
  const { maintenance } = useBootstrap();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get("tab") || "general_dashboard";
  const activeKey =
    SUPER_PANEL_MAP[requestedTab] || ADMIN_PANEL_MAP[requestedTab]
      ? requestedTab
      : "general_dashboard";

  const setActiveKey = (key) => {
    setSearchParams({ tab: key }, { replace: true });
  };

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
          {maintenance?.isEnabled && (
            <button
              type="button"
              onClick={() => setActiveKey("maintenance_mode")}
              className="mb-3 flex w-full items-center justify-between rounded-sm border border-evidence/60 bg-evidence/20 px-3 py-2 text-left text-[11px] font-display uppercase tracking-wider text-chalk"
            >
              <span className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-evidence animate-pulse" />
                Maintenance ON
              </span>
              <span className="text-tape">Manage</span>
            </button>
          )}
          <p className="mb-2 font-display text-[10px] uppercase tracking-widest text-tape">
            Super Admin Exclusive
          </p>
          <nav className="flex flex-wrap gap-1 lg:flex-col">
            {SUPER_ADMIN_SECTIONS.map((sec) => {
              const Icon = SECTION_ICONS[sec.key];
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => setActiveKey(sec.key)}
                  className={`inline-flex items-center gap-2 rounded-sm px-3 py-2 text-left text-xs transition ${
                    activeKey === sec.key
                      ? "bg-evidence font-display text-chalk"
                      : "text-muted hover:bg-ink hover:text-chalk"
                  }`}
                >
                  {Icon && <Icon className="size-3.5 shrink-0 opacity-80" />}
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 border-t border-chalk/10 pt-4">
          <p className="mb-2 font-display text-[10px] uppercase tracking-widest text-muted">
            14 Modular Admin Panels
          </p>
          <nav className="flex flex-wrap gap-1 lg:flex-col">
            {MODULAR_ADMIN_SECTIONS.map((sec) => {
              const Icon = SECTION_ICONS[sec.key];
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => setActiveKey(sec.key)}
                  className={`inline-flex items-center gap-2 rounded-sm px-3 py-1.5 text-left text-xs transition ${
                    activeKey === sec.key
                      ? "bg-evidence font-display text-chalk"
                      : "text-muted hover:bg-ink hover:text-chalk"
                  }`}
                >
                  {Icon && <Icon className="size-3.5 shrink-0 opacity-75" />}
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-10">
        {ActivePanel && <ActivePanel onNavigateTab={setActiveKey} />}
      </main>
    </div>
  );
}
