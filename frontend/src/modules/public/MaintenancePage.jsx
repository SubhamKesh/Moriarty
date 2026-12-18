import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Clock, LogOut, Mail, RefreshCw, Wrench } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { FormattedMarkdown } from "@/lib/textFormat";

function formatRemaining(targetIso) {
  if (!targetIso) return null;
  const targetMs = new Date(targetIso).getTime();
  if (!Number.isFinite(targetMs)) return null;
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) return null;

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

export default function MaintenancePage() {
  const { maintenance, siteSettings, refresh } = useBootstrap();
  const { isAuthenticated, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [remaining, setRemaining] = useState(() => formatRemaining(maintenance?.expectedEndAt));

  useEffect(() => {
    setRemaining(formatRemaining(maintenance?.expectedEndAt));
    if (!maintenance?.expectedEndAt) return undefined;

    const id = window.setInterval(() => {
      setRemaining(formatRemaining(maintenance.expectedEndAt));
    }, 1000);
    return () => window.clearInterval(id);
  }, [maintenance?.expectedEndAt]);

  const handleCheckAgain = async () => {
    setChecking(true);
    try {
      await refresh();
    } finally {
      setChecking(false);
    }
  };

  const expectedLocalLabel = maintenance?.expectedEndAt
    ? new Date(maintenance.expectedEndAt).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;

  return (
    <div className="min-h-screen bg-ink text-chalk">
      <Navbar />
      <Container className="py-16 md:py-24">
        <div className="mx-auto max-w-2xl rounded-sm border border-chalk/15 bg-board p-7 shadow-2xl md:p-10">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-11 items-center justify-center rounded-sm border border-tape/40 bg-tape/10 text-tape">
              <Wrench className="size-5" />
            </span>
            <div>
              <p className="font-display text-[11px] uppercase tracking-[0.22em] text-tape">
                Portal Maintenance Mode
              </p>
              <h1 className="font-display text-2xl text-chalk md:text-3xl">
                {maintenance?.title || "Scheduled Maintenance"}
              </h1>
            </div>
          </div>

          <div className="mt-6 border-t border-chalk/10 pt-6 text-sm text-chalk/90">
            <FormattedMarkdown
              text={
                maintenance?.messageMd ||
                "The portal is temporarily unavailable while we perform scheduled maintenance. Please check back shortly."
              }
            />
          </div>

          {remaining && (
            <div className="mt-6 rounded-sm border border-tape/30 bg-ink/80 p-4">
              <p className="flex items-center gap-2 font-display text-xs uppercase tracking-widest text-tape">
                <Clock className="size-3.5" /> Estimated Time Remaining
              </p>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[
                  { label: "Days", value: remaining.days },
                  { label: "Hours", value: remaining.hours },
                  { label: "Mins", value: remaining.minutes },
                  { label: "Secs", value: remaining.seconds },
                ].map((unit) => (
                  <div key={unit.label} className="rounded-sm border border-chalk/10 bg-board py-2.5">
                    <p className="font-display text-xl text-chalk md:text-2xl">
                      {String(unit.value).padStart(2, "0")}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-muted">{unit.label}</p>
                  </div>
                ))}
              </div>
              {expectedLocalLabel && (
                <p className="mt-2.5 text-center text-xs text-muted">
                  Expected completion: <span className="text-chalk">{expectedLocalLabel}</span>
                </p>
              )}
            </div>
          )}

          {(maintenance?.contactNote || siteSettings?.contactEmail) && (
            <div className="mt-6 flex items-start gap-2.5 rounded-sm border border-chalk/10 bg-ink/50 px-4 py-3 text-xs text-muted">
              <Mail className="mt-0.5 size-4 shrink-0 text-tape" />
              <div className="space-y-1">
                {maintenance?.contactNote && <p className="text-chalk/90">{maintenance.contactNote}</p>}
                {siteSettings?.contactEmail && (
                  <p>
                    Need urgent help? Reach us at{" "}
                    <a
                      href={`mailto:${siteSettings.contactEmail}`}
                      className="text-tape underline underline-offset-2 hover:text-chalk"
                    >
                      {siteSettings.contactEmail}
                    </a>
                    .
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/" className={buttonClasses("primary", "inline-flex items-center gap-2 text-xs")}>
              <ArrowLeft className="size-3.5" /> Back to Landing Page
            </Link>
            <button
              type="button"
              onClick={handleCheckAgain}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-sm border border-chalk/20 px-4 py-2 text-xs text-chalk transition hover:border-tape hover:text-tape disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 ${checking ? "animate-spin" : ""}`} />
              {checking ? "Checking..." : "Check Status"}
            </button>
            {isAuthenticated && (
              <button
                type="button"
                onClick={logout}
                className="ml-auto inline-flex items-center gap-1.5 rounded-sm border border-chalk/15 px-3 py-2 text-xs text-muted transition hover:border-evidence hover:text-chalk"
              >
                <LogOut className="size-3.5" /> Sign Out
              </button>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}
