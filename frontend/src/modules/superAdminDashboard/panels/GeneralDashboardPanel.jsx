import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileSpreadsheet,
  Gavel,
  Gift,
  GraduationCap,
  IndianRupee,
  Info,
  LayoutDashboard,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wrench,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import Modal from "@/components/ui/Modal";

function formatNumber(n) {
  return Number(n || 0).toLocaleString("en-IN");
}

function formatInr(n) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`;
}

function formatPct(num, den) {
  if (!den) return "0%";
  return `${Math.round((Number(num || 0) / Number(den)) * 100)}%`;
}

function formatRelativeTime(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 14) return `${diffDay}d ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function formatActionLabel(action) {
  return String(action || "ACTION")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function TrendChart({ data14d, dataAll, range }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const visibleData = useMemo(() => {
    if (range === "ALL") {
      return Array.isArray(dataAll) && dataAll.length > 0 ? dataAll : (Array.isArray(data14d) ? data14d : []);
    }
    const list = Array.isArray(data14d) ? data14d : [];
    return range === 7 ? list.slice(-7) : list;
  }, [data14d, dataAll, range]);

  const periodUsers = useMemo(
    () => visibleData.reduce((acc, d) => acc + Number(d.participants || 0), 0),
    [visibleData]
  );
  const periodTeams = useMemo(
    () => visibleData.reduce((acc, d) => acc + Number(d.teams || 0), 0),
    [visibleData]
  );

  const maxParticipants = Math.max(1, ...visibleData.map((d) => Number(d.participants || 0)));
  const maxTeams = Math.max(1, ...visibleData.map((d) => Number(d.teams || 0)));
  const maxVal = Math.max(maxParticipants, maxTeams, 4);

  const count = visibleData.length;
  const angleLabels = count > 7;
  const width = 580;
  const height = angleLabels ? 208 : 192;
  const padLeft = 32;
  const padRight = 16;
  const padTop = 16;
  const padBottom = angleLabels ? 44 : 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const stepX = count > 0 ? plotW / count : plotW;
  const barW = Math.max(6, Math.min(28, stepX * 0.52));

  const yFor = (v) => padTop + plotH - (Number(v || 0) / maxVal) * plotH;
  const xCenter = (i) => padLeft + stepX * i + stepX / 2;

  const teamPoints = visibleData
    .map((d, i) => `${xCenter(i).toFixed(1)},${yFor(d.teams).toFixed(1)}`)
    .join(" ");

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    y: padTop + plotH * (1 - ratio),
    label: Math.round(maxVal * ratio),
  }));

  const hoveredItem = hoveredIdx !== null ? visibleData[hoveredIdx] : null;
  const showEveryLabel = count <= 22;
  const labelStride = showEveryLabel ? 1 : Math.ceil(count / 16);

  return (
    <div className="relative">
      <div className="mb-2 flex min-h-[20px] flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-evidence/85" />
            Participants ({formatNumber(periodUsers)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 bg-tape" />
            Teams ({formatNumber(periodTeams)})
          </span>
        </div>
        {hoveredItem ? (
          <span className="font-mono text-[11px] text-chalk">
            {hoveredItem.label}: <span className="text-evidence-glow">{hoveredItem.participants} users</span> ·{" "}
            <span className="text-tape">{hoveredItem.teams} teams</span>
          </span>
        ) : (
          <span className="text-[11px] text-muted/80">Hover or tap bars for daily count</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full select-none overflow-visible"
        role="img"
        aria-label="Daily registration and team creation trend"
      >
        {/* Horizontal gridlines */}
        {gridTicks.map((t, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={t.y}
              y2={t.y}
              stroke="rgba(244,241,234,0.08)"
              strokeDasharray={idx === 0 ? undefined : "3 3"}
            />
            <text
              x={padLeft - 6}
              y={t.y + 3}
              textAnchor="end"
              fill="#9b958b"
              fontSize="9.5"
              fontFamily="monospace"
            >
              {t.label}
            </text>
          </g>
        ))}

        {/* Participant Bars */}
        {visibleData.map((d, i) => {
          const cx = xCenter(i);
          const barY = yFor(d.participants);
          const barH = Math.max(2, padTop + plotH - barY);
          const isHovered = hoveredIdx === i;
          const showLabel = i % labelStride === 0 || i === count - 1;
          return (
            <g
              key={d.date}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(isHovered ? null : i)}
              className="cursor-pointer"
            >
              {/* Invisible hit column */}
              <rect
                x={padLeft + stepX * i}
                y={padTop}
                width={stepX}
                height={plotH + padBottom}
                fill={isHovered ? "rgba(244,241,234,0.04)" : "transparent"}
              />
              <rect
                x={cx - barW / 2}
                y={d.participants > 0 ? barY : padTop + plotH - 2}
                width={barW}
                height={d.participants > 0 ? barH : 2}
                rx="2"
                fill={isHovered ? "#ff5d63" : "rgba(158, 28, 32, 0.82)"}
              />
              {/* X-axis label (every date shown up to 22 days) */}
              {showLabel &&
                (angleLabels ? (
                  <text
                    x={cx}
                    y={padTop + plotH + 14}
                    textAnchor="end"
                    transform={`rotate(-35 ${cx} ${padTop + plotH + 14})`}
                    fill={isHovered ? "#f4f1ea" : "#9b958b"}
                    fontSize="8.5"
                    fontFamily="monospace"
                  >
                    {d.label}
                  </text>
                ) : (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    fill={isHovered ? "#f4f1ea" : "#9b958b"}
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {d.label}
                  </text>
                ))}
            </g>
          );
        })}

        {/* Team Polyline */}
        {visibleData.length > 1 && (
          <polyline
            fill="none"
            stroke="#c8b183"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={teamPoints}
            className="pointer-events-none"
          />
        )}

        {/* Team Dots */}
        {visibleData.map((d, i) => (
          <circle
            key={`dot-${d.date}`}
            cx={xCenter(i)}
            cy={yFor(d.teams)}
            r={hoveredIdx === i ? 4.2 : 2.6}
            fill="#141214"
            stroke="#c8b183"
            strokeWidth="2"
            className="pointer-events-none"
          />
        ))}
      </svg>
    </div>
  );
}

function PaymentDonut({ approved, pending, unpaid, rejected }) {
  const total = approved + pending + unpaid + rejected;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    { key: "approved", label: "Approved", value: approved, color: "#10b981", badge: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" },
    { key: "pending", label: "Pending", value: pending, color: "#f59e0b", badge: "text-amber-300 border-amber-500/30 bg-amber-500/10" },
    { key: "unpaid", label: "Unpaid", value: unpaid, color: "#71717a", badge: "text-zinc-300 border-zinc-500/30 bg-zinc-500/10" },
    { key: "rejected", label: "Rejected", value: rejected, color: "#f43f5e", badge: "text-rose-400 border-rose-500/30 bg-rose-500/10" },
  ];

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90" role="img" aria-label="Payment status distribution">
          <circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke="rgba(244,241,234,0.08)"
            strokeWidth="16"
          />
          {total > 0 &&
            segments.map((seg) => {
              if (!seg.value) return null;
              const segLen = (seg.value / total) * circumference;
              const dashArray = `${Math.max(0, segLen - 1.5)} ${circumference}`;
              const dashOffset = -cumulativeOffset;
              cumulativeOffset += segLen;
              return (
                <circle
                  key={seg.key}
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="16"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-2xl font-bold text-chalk">{formatNumber(total)}</span>
          <span className="text-[10px] uppercase tracking-wider text-muted">Teams</span>
        </div>
      </div>

      <div className="grid w-full grid-cols-2 gap-2.5">
        {segments.map((seg) => (
          <div
            key={seg.key}
            className="rounded-sm border border-chalk/10 bg-ink/80 px-3 py-2"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: seg.color }} />
                {seg.label}
              </span>
              <span className="font-mono text-[10px] text-muted">
                {formatPct(seg.value, total)}
              </span>
            </div>
            <p className="mt-1 font-display text-lg font-semibold text-chalk">
              {formatNumber(seg.value)}
            </p>
          </div>
        ))}
      </div>

    </div>
  );
}

export default function GeneralDashboardPanel({ onNavigateTab }) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [trendRange, setTrendRange] = useState(14);
  const [showInfo, setShowInfo] = useState(false);

  const loadOverview = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const res = await api.get("/superadmin/overview");
        setData(res);
      } catch (err) {
        const msg = err?.message || "Failed to load Super Admin overview.";
        setError(msg);
        if (isManualRefresh) toast.error(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  const jumpTo = (tabKey) => {
    if (typeof onNavigateTab === "function") {
      onNavigateTab(tabKey);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-8 w-56 animate-pulse rounded-sm bg-board" />
          <div className="h-8 w-28 animate-pulse rounded-sm bg-board" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-sm border border-chalk/10 bg-board" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-sm border border-chalk/10 bg-board" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-sm border border-chalk/10 bg-board lg:col-span-7" />
          <div className="h-64 animate-pulse rounded-sm border border-chalk/10 bg-board lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-sm border border-evidence/40 bg-board p-6 text-center">
        <AlertTriangle className="mx-auto size-8 text-evidence-glow" />
        <h2 className="mt-3 font-display text-lg text-chalk">Unable to load General Dashboard</h2>
        <p className="mt-1 text-sm text-muted">{error}</p>
        <button
          type="button"
          onClick={() => loadOverview(false)}
          className="mt-4 inline-flex items-center gap-2 rounded-sm bg-evidence px-4 py-2 text-xs font-display uppercase tracking-wider text-chalk hover:bg-evidence/90"
        >
          <RefreshCw className="size-3.5" /> Retry
        </button>
      </div>
    );
  }

  const status = data?.systemStatus || {};
  const alerts = data?.alerts || {};
  const kpis = data?.kpis || {};
  const funnel = data?.stageFunnel || {};
  const colleges = data?.topColleges || [];
  const referrals = data?.referrals || {};
  const auditLogs = data?.recentAuditLogs || [];

  const totalTeams = Number(kpis.totalTeams || 0);
  const totalParticipants = Number(kpis.totalParticipants || 0);
  const maxCollegeCount = Math.max(1, ...colleges.map((c) => Number(c.count || 0)));

  const attentionCards = [
    {
      key: "pendingPayments",
      label: "Pending Payments",
      count: Number(alerts.pendingPayments || 0),
      sub: "Awaiting UTR verification",
      targetTab: "registrations",
      icon: CreditCard,
      accent: alerts.pendingPayments > 0 ? "border-amber-500/40 bg-amber-500/5 hover:border-amber-400/70" : "border-chalk/10 bg-board hover:border-chalk/25",
      countColor: alerts.pendingPayments > 0 ? "text-amber-300" : "text-chalk",
    },
    {
      key: "gcettbFreeQueue",
      label: "GCETTB Free Queue",
      count: Number(alerts.gcettbFreeQueue || 0),
      sub: "Eligible teams pending approval",
      targetTab: "user_profiles",
      icon: GraduationCap,
      accent: alerts.gcettbFreeQueue > 0 ? "border-sky-500/40 bg-sky-500/5 hover:border-sky-400/70" : "border-chalk/10 bg-board hover:border-chalk/25",
      countColor: alerts.gcettbFreeQueue > 0 ? "text-sky-300" : "text-chalk",
    },
    {
      key: "openInquiries",
      label: "Open Inquiries",
      count: Number(alerts.openInquiries || 0),
      sub: "Unresolved contact messages",
      targetTab: "inquiries",
      icon: MessageSquare,
      accent: alerts.openInquiries > 0 ? "border-rose-500/40 bg-rose-500/5 hover:border-rose-400/70" : "border-chalk/10 bg-board hover:border-chalk/25",
      countColor: alerts.openInquiries > 0 ? "text-rose-300" : "text-chalk",
    },
    {
      key: "unscoredPpts",
      label: "Unscored PPTs",
      count: Number(alerts.unscoredPpts || 0),
      sub: "Submitted decks awaiting scores",
      targetTab: "judge_control",
      icon: Gavel,
      accent: alerts.unscoredPpts > 0 ? "border-violet-500/40 bg-violet-500/5 hover:border-violet-400/70" : "border-chalk/10 bg-board hover:border-chalk/25",
      countColor: alerts.unscoredPpts > 0 ? "text-violet-300" : "text-chalk",
    },
  ];

  const funnelStages = [
    { label: "Onboarding", count: Number(funnel.onboarding || 0), color: "bg-zinc-400" },
    { label: "Registered / Locked", count: Number(funnel.registered || 0), color: "bg-sky-400" },
    { label: "Round 1 (PPT)", count: Number(funnel.firstRound || 0), color: "bg-amber-400" },
    { label: "Round 2 Selected", count: Number(funnel.round2Selected || 0), color: "bg-violet-400" },
    { label: "Offline Finale", count: Number(funnel.offlineSelected || 0), color: "bg-emerald-400" },
    ...(Number(funnel.notSelected || 0) > 0
      ? [{ label: "Not Selected", count: Number(funnel.notSelected || 0), color: "bg-rose-400" }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Header & Live System Status Bar */}
      <div className="flex flex-col gap-4 border-b border-chalk/10 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <LayoutDashboard className="size-5 text-tape" />
            <h1 className="font-display text-2xl font-bold tracking-wide text-chalk">
              General Dashboard
            </h1>
            <button
              type="button"
              onClick={() => setShowInfo(true)}
              title="Dashboard guide"
              aria-label="Dashboard guide"
              className="inline-flex size-6 items-center justify-center rounded-full border border-chalk/20 text-muted transition hover:border-tape hover:text-tape"
            >
              <Info className="size-3.5" />
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">
            Live command overview of Moriarty 2K27 registrations, payments, judging, and platform health.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => jumpTo("site_settings")}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-medium transition ${
              status.registrationOpen
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400/60"
                : "border-zinc-500/35 bg-zinc-500/10 text-zinc-300 hover:border-zinc-400/60"
            }`}
          >
            <span className={`size-1.5 rounded-full ${status.registrationOpen ? "bg-emerald-400" : "bg-zinc-400"}`} />
            Registration: {status.registrationOpen ? "OPEN" : "CLOSED"}
          </button>

          <button
            type="button"
            onClick={() => jumpTo("site_settings")}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-medium transition ${
              status.pptSubmissionOpen
                ? "border-sky-500/35 bg-sky-500/10 text-sky-300 hover:border-sky-400/60"
                : "border-zinc-500/35 bg-zinc-500/10 text-zinc-300 hover:border-zinc-400/60"
            }`}
          >
            <span className={`size-1.5 rounded-full ${status.pptSubmissionOpen ? "bg-sky-400" : "bg-zinc-400"}`} />
            PPT Portal: {status.pptSubmissionOpen ? "OPEN" : "CLOSED"}
          </button>

          <button
            type="button"
            onClick={() => jumpTo("maintenance_mode")}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-medium transition ${
              status.maintenanceEnabled
                ? "border-evidence/60 bg-evidence/20 text-evidence-glow hover:border-evidence"
                : "border-chalk/15 bg-board text-muted hover:text-chalk"
            }`}
          >
            <Wrench className="size-3" />
            Maintenance: {status.maintenanceEnabled ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={() => loadOverview(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-sm border border-chalk/20 bg-board px-3 py-1 text-xs text-chalk transition hover:border-tape/60 hover:text-tape disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing" : "Refresh"}
          </button>
        </div>
      </div>

      {/* Section 1: Needs Attention Quick-Jump Strip */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <p className="font-display text-[11px] uppercase tracking-widest text-tape">
            Needs Attention
          </p>
          {data?.generatedAt && (
            <span className="inline-flex items-center gap-1 text-[11px] text-muted">
              <Clock className="size-3" /> Updated {formatRelativeTime(data.generatedAt)}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {attentionCards.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => jumpTo(item.targetTab)}
                className={`group flex items-start justify-between rounded-sm border p-4 text-left transition ${item.accent}`}
              >
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-muted">
                    <Icon className="size-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  <p className={`mt-2 font-display text-2xl font-bold ${item.countColor}`}>
                    {formatNumber(item.count)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">{item.sub}</p>
                </div>
                <ArrowRight className="mt-0.5 size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-chalk" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Core KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-sm border border-chalk/10 bg-board p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Verified Participants</span>
            <Users className="size-4 text-tape" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-chalk">
              {formatNumber(totalParticipants)}
            </span>
            {Number(kpis.newParticipants7d || 0) > 0 && (
              <span className="rounded-xs bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                +{formatNumber(kpis.newParticipants7d)} (7d)
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-muted">
            In teams: <span className="text-chalk">{formatNumber(kpis.inTeamUsers ?? Math.max(0, totalParticipants - Number(kpis.unassignedUsers || 0)))}</span> · No team:{" "}
            <span className="text-chalk">{formatNumber(kpis.unassignedUsers)}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            Onboarded: <span className="text-chalk">{formatNumber(kpis.onboardedParticipants)}</span> (
            {formatPct(kpis.onboardedParticipants, totalParticipants)}) · Pending:{" "}
            <span className="text-chalk">{formatNumber(Math.max(0, totalParticipants - Number(kpis.onboardedParticipants || 0)))}</span>
          </p>
          {Number(kpis.unverifiedSignups || 0) > 0 && (
            <p className="mt-1 text-[11px] text-muted/75">
              +{formatNumber(kpis.unverifiedSignups)} unverified OTP signups excluded
            </p>
          )}
        </div>

        <div className="rounded-sm border border-chalk/10 bg-board p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Total Teams</span>
            <ShieldCheck className="size-4 text-tape" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-chalk">
              {formatNumber(totalTeams)}
            </span>
            <span className="font-mono text-[11px] text-muted">
              {formatNumber(kpis.lockedTeams)} locked
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className="rounded-xs border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[11px] text-sky-300">
              SW {formatNumber(kpis.softwareTeams)}
            </span>
            <span className="rounded-xs border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[11px] text-amber-300">
              HW {formatNumber(kpis.hardwareTeams)}
            </span>
          </div>
        </div>

        <div className="rounded-sm border border-chalk/10 bg-board p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Verified Revenue</span>
            <IndianRupee className="size-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-emerald-300">
              {formatInr(kpis.verifiedRevenueInr)}
            </span>
          </div>
          <p className="mt-2 text-xs text-muted">
            <span className="text-chalk">{formatNumber(kpis.approvedPayments)}</span> of{" "}
            {formatNumber(totalTeams)} teams approved ({formatPct(kpis.approvedPayments, totalTeams)})
          </p>
        </div>

        <div className="rounded-sm border border-chalk/10 bg-board p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>PPT Submissions</span>
            <FileSpreadsheet className="size-4 text-tape" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-chalk">
              {formatNumber(kpis.pptSubmitted)}
            </span>
            <span className="text-xs text-muted">
              / {formatNumber(kpis.pptEligible)} eligible
            </span>
          </div>
          <p className="mt-2 text-xs text-muted">
            Evaluated by judges:{" "}
            <span className="text-chalk">{formatNumber(kpis.pptEvaluated)}</span> (
            {formatPct(kpis.pptEvaluated, kpis.pptSubmitted)})
          </p>
        </div>
      </div>

      {/* Section 3: Trend Chart & Payment Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-sm border border-chalk/10 bg-board p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-chalk">
                <TrendingUp className="size-4 text-tape" /> Registration & Team Trend
              </h2>
              <p className="mt-0.5 text-xs text-muted">Daily participant signups vs new teams formed</p>
            </div>
            <div className="inline-flex rounded-sm border border-chalk/15 bg-ink p-0.5 text-[11px]">
              {[
                { key: 7, label: "7D" },
                { key: 14, label: "14D" },
                { key: "ALL", label: "All" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setTrendRange(opt.key)}
                  className={`rounded-xs px-2.5 py-1 font-mono transition ${
                    trendRange === opt.key
                      ? "bg-evidence text-chalk"
                      : "text-muted hover:text-chalk"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <TrendChart data14d={data?.trend14d} dataAll={data?.trendAll} range={trendRange} />
        </div>

        <div className="flex flex-col justify-between rounded-sm border border-chalk/10 bg-board p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-chalk">
                <CreditCard className="size-4 text-tape" /> Payment Status
              </h2>
              <p className="mt-0.5 text-xs text-muted">Verification split across all registered teams</p>
            </div>
            <button
              type="button"
              onClick={() => jumpTo("registrations")}
              className="text-[11px] text-tape hover:underline"
            >
              Manage →
            </button>
          </div>
          <PaymentDonut
            approved={Number(kpis.approvedPayments || 0)}
            pending={Number(kpis.pendingPayments || 0)}
            unpaid={Number(kpis.unpaidTeams || 0)}
            rejected={Number(kpis.rejectedPayments || 0)}
          />
        </div>
      </div>

      {/* Section 4: Stage Funnel & Top Participating Colleges */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-sm border border-chalk/10 bg-board p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-chalk">
                <Award className="size-4 text-tape" /> Hackathon Stage Funnel
              </h2>
              <p className="mt-0.5 text-xs text-muted">Team progression from onboarding to offline finale</p>
            </div>
            <button
              type="button"
              onClick={() => jumpTo("round_results_control")}
              className="text-[11px] text-tape hover:underline"
            >
              Rounds →
            </button>
          </div>

          <div className="space-y-3.5">
            {funnelStages.map((stage) => {
              const pct = totalTeams > 0 ? Math.round((stage.count / totalTeams) * 100) : 0;
              return (
                <div key={stage.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-chalk">{stage.label}</span>
                    <span className="font-mono text-muted">
                      <span className="text-chalk">{formatNumber(stage.count)}</span> ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-ink">
                    <div
                      className={`h-full rounded-full transition-all ${stage.color}`}
                      style={{ width: `${Math.max(stage.count > 0 ? 3 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-sm border border-chalk/10 bg-board p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-chalk">
                <Building2 className="size-4 text-tape" /> Top Participating Colleges
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {formatNumber(data?.totalColleges || 0)} unique institutions represented
              </p>
            </div>
            <button
              type="button"
              onClick={() => jumpTo("user_profiles")}
              className="text-[11px] text-tape hover:underline"
            >
              All Users →
            </button>
          </div>

          {colleges.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">No college data recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {colleges.map((col, idx) => {
                const widthPct = Math.round((Number(col.count || 0) / maxCollegeCount) * 100);
                return (
                  <div key={`${col.name}-${idx}`}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5 truncate text-chalk">
                        <span className="truncate">{col.name}</span>
                        {col.isGcettb && (
                          <span className="shrink-0 rounded-xs border border-sky-500/35 bg-sky-500/15 px-1.5 py-0.2 text-[9px] font-display uppercase tracking-wider text-sky-300">
                            Host
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-mono text-chalk">{formatNumber(col.count)}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink">
                      <div
                        className={`h-full rounded-full ${col.isGcettb ? "bg-sky-400" : "bg-tape/80"}`}
                        style={{ width: `${Math.max(4, widthPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Section 5: Community & Judging, Referrals, Recent Audit */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Community & Operations */}
        <div className="rounded-sm border border-chalk/10 bg-board p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-chalk">
                <CheckCircle2 className="size-4 text-tape" /> Community & Ops
              </h2>
              <p className="mt-0.5 text-[11px] text-muted">
                % of {formatNumber(totalParticipants)} verified participants
              </p>
            </div>
            <button
              type="button"
              onClick={() => jumpTo("staff_management")}
              className="text-[11px] text-tape hover:underline"
            >
              Staff →
            </button>
          </div>

          <div className="space-y-3">
            {[
              { label: "GDG Chapter Members", value: kpis.gdgMembers, den: totalParticipants, bar: "bg-emerald-400" },
              { label: "WhatsApp Channel Joined", value: kpis.whatsappJoined, den: totalParticipants, bar: "bg-sky-400" },
              { label: "Discord Server Joined", value: kpis.discordJoined, den: totalParticipants, bar: "bg-violet-400" },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-muted">{row.label}</span>
                  <span className="font-mono text-chalk">
                    {formatNumber(row.value)} ({formatPct(row.value, row.den)})
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink">
                  <div
                    className={`h-full rounded-full ${row.bar}`}
                    style={{
                      width: `${row.den ? Math.round((Number(row.value || 0) / row.den) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-chalk/10 pt-4 text-center">
            <div className="rounded-sm bg-ink/80 p-2">
              <p className="font-display text-lg font-bold text-chalk">{formatNumber(kpis.activeJudges)}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Judges</p>
            </div>
            <div className="rounded-sm bg-ink/80 p-2">
              <p className="font-display text-lg font-bold text-chalk">{formatNumber(kpis.activeAdmins)}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Admins</p>
            </div>
            <div className="rounded-sm bg-ink/80 p-2">
              <p className="font-display text-lg font-bold text-chalk">{formatNumber(kpis.totalNotices)}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Notices</p>
            </div>
          </div>
        </div>

        {/* Referral Snapshot */}
        <div className="rounded-sm border border-chalk/10 bg-board p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-chalk">
              <Gift className="size-4 text-tape" /> Referral Snapshot
            </h2>
            <button
              type="button"
              onClick={() => jumpTo("referral_dashboard")}
              className="text-[11px] text-tape hover:underline"
            >
              Open →
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-2.5">
              <p className="font-display text-lg font-bold text-emerald-300">
                {formatNumber(referrals.totalQualified)}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Credited</p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-2.5">
              <p className="font-display text-lg font-bold text-chalk">
                {formatNumber(referrals.totalReferrers)}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Referrers</p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-2.5">
              <p
                className={`font-display text-lg font-bold ${
                  Number(referrals.flaggedReferrals || 0) > 0 ? "text-rose-400" : "text-chalk"
                }`}
              >
                {formatNumber(referrals.flaggedReferrals)}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-muted">Flagged</p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <p className="text-[10px] font-display uppercase tracking-widest text-muted">
              Top Referrers
            </p>
            {(!referrals.topReferrers || referrals.topReferrers.length === 0) ? (
              <p className="py-4 text-center text-xs text-muted">No credited referrals yet.</p>
            ) : (
              referrals.topReferrers.slice(0, 3).map((ref, i) => (
                <div
                  key={ref.id}
                  className="flex items-center justify-between gap-2 rounded-sm border border-chalk/10 bg-ink/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-chalk">
                      <span className="mr-1.5 font-mono text-tape">#{i + 1}</span>
                      {ref.fullName}
                    </p>
                    <p className="truncate text-[10px] text-muted">{ref.college}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono">
                    <p className="text-xs text-emerald-300">{ref.qualifiedCount} refs</p>
                    <p className="text-[10px] text-muted">{ref.points} pts</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Audit Activity */}
        <div className="rounded-sm border border-chalk/10 bg-board p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-chalk">
              <Activity className="size-4 text-tape" /> Recent Audit Activity
            </h2>
            <button
              type="button"
              onClick={() => jumpTo("sections_audit")}
              className="text-[11px] text-tape hover:underline"
            >
              Full Log →
            </button>
          </div>

          {auditLogs.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">No audit activity recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-sm border border-chalk/10 bg-ink/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-chalk">
                      {formatActionLabel(log.action)}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-muted">
                      {formatRelativeTime(log.createdAt)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                    <span className="truncate">{log.actorEmail}</span>
                    <span className="shrink-0 rounded-xs border border-chalk/15 px-1.5 py-0.2 font-mono text-[9px] uppercase text-tape">
                      {log.sectionKey}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={showInfo}
        onClose={() => setShowInfo(false)}
        title="Dashboard Metric Guide"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3 text-xs leading-relaxed text-muted">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3">
              <p className="font-display text-[11px] uppercase tracking-wider text-chalk">
                Verified Participants
              </p>
              <p className="mt-1">
                Email OTP-verified accounts (<span className="font-mono text-chalk/90">role = USER</span>). Unverified drop-offs are excluded and shown in the card footnote.
              </p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3">
              <p className="font-display text-[11px] uppercase tracking-wider text-chalk">
                In Teams vs Onboarded
              </p>
              <p className="mt-1">
                <span className="text-chalk/90">In teams + No team</span> = total verified. <span className="text-chalk/90">Onboarded</span> = completed Step 4 (Community &amp; Terms).
              </p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3">
              <p className="font-display text-[11px] uppercase tracking-wider text-chalk">
                Trend Chart (IST)
              </p>
              <p className="mt-1">
                Daily counts in IST (UTC+05:30). Bars = verified signups; line = teams created. Use <span className="text-chalk/90">All</span> for the full history from day 1.
              </p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3">
              <p className="font-display text-[11px] uppercase tracking-wider text-chalk">
                GCETTB Free Queue
              </p>
              <p className="mt-1">
                Unapproved teams where every member is from GCETTB (eligible for ₹0 bypass approval in User Details).
              </p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3">
              <p className="font-display text-[11px] uppercase tracking-wider text-chalk">
                Revenue &amp; Payments
              </p>
              <p className="mt-1">
                Sum of expected INR for <span className="text-emerald-300">APPROVED</span> teams only. GCETTB free approvals add ₹0.
              </p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3">
              <p className="font-display text-[11px] uppercase tracking-wider text-chalk">
                PPT Eligible
              </p>
              <p className="mt-1">
                All formed teams. Round 1 submission is free and auto-locks the team roster on upload.
              </p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3">
              <p className="font-display text-[11px] uppercase tracking-wider text-chalk">
                Community &amp; Ops
              </p>
              <p className="mt-1">
                % of verified participants. Earlier signups missing a Discord flag fall back to WhatsApp status. Notices counts published only.
              </p>
            </div>
            <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3">
              <p className="font-display text-[11px] uppercase tracking-wider text-chalk">
                Quick Jumps
              </p>
              <p className="mt-1">
                Every alert card, status pill, and <span className="text-tape">→</span> link navigates straight to that management panel.
              </p>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
