import { Link } from "react-router-dom";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { ROLES } from "@/lib/constants";

export default function MaintenanceBanner() {
  const { maintenance } = useBootstrap();
  const { role } = useAuth();

  if (!maintenance?.isEnabled) return null;

  if (role === ROLES.SUPER_ADMIN) {
    return (
      <div className="border-b border-tape/40 bg-[#1f1708] px-4 py-1.5 text-xs text-tape">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-display tracking-wide">
            <ShieldCheck className="size-4 shrink-0" />
            MAINTENANCE MODE ACTIVE — Viewing with Super Admin full access bypass
          </span>
          <Link
            to="/superadmin/dashboard"
            className="rounded-sm border border-tape/50 px-2.5 py-0.5 font-display text-[11px] uppercase tracking-wider text-tape transition hover:bg-tape hover:text-ink"
          >
            Manage Maintenance
          </Link>
        </div>
      </div>
    );
  }

  if (!maintenance.showLandingBanner) return null;

  return (
    <div className="border-b border-evidence/40 bg-[#1a0d0f] px-4 py-2.5 text-xs text-chalk">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-2 text-center">
        <AlertTriangle className="size-4 shrink-0 text-tape" />
        <span>
          <strong className="font-display text-tape">{maintenance.title || "Scheduled Maintenance"}:</strong>{" "}
          Portal login, registration, and dashboards are temporarily unavailable while we perform updates.
        </span>
      </div>
    </div>
  );
}
