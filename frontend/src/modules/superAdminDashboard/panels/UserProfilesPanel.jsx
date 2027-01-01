import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Users,
  Mail,
  Building2,
  ExternalLink,
  ShieldCheck,
  Clock,
  Lock,
  Trash2,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

function statusBadgeClass(status) {
  if (status === "APPROVED") return "border-emerald-500/50 bg-emerald-950/60 text-emerald-300";
  if (status === "PENDING_VERIFICATION") return "border-amber-500/50 bg-amber-950/50 text-amber-200";
  if (status === "REJECTED") return "border-evidence/60 bg-evidence/20 text-evidence-glow";
  return "border-chalk/25 bg-ink text-muted";
}

function trackBadgeClass(track) {
  const t = String(track || "").toUpperCase();
  if (t === "SOFTWARE") return "border-sky-400/45 bg-sky-950/55 text-sky-200";
  if (t === "HARDWARE") return "border-amber-400/45 bg-amber-950/55 text-amber-200";
  return "border-chalk/20 bg-board text-muted";
}

const TEAM_ACCENTS = [
  {
    card: "border-sky-500/35 border-l-sky-400",
    header: "bg-sky-950/35 border-sky-500/20",
    iconBox: "border-sky-400/40 bg-sky-500/15 text-sky-300",
    title: "text-sky-100",
    pill: "border-sky-400/45 bg-sky-950/60 text-sky-200",
    dot: "bg-sky-400",
  },
  {
    card: "border-amber-500/35 border-l-amber-400",
    header: "bg-amber-950/30 border-amber-500/20",
    iconBox: "border-amber-400/40 bg-amber-500/15 text-amber-300",
    title: "text-amber-100",
    pill: "border-amber-400/45 bg-amber-950/60 text-amber-200",
    dot: "bg-amber-400",
  },
  {
    card: "border-emerald-500/35 border-l-emerald-400",
    header: "bg-emerald-950/30 border-emerald-500/20",
    iconBox: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
    title: "text-emerald-100",
    pill: "border-emerald-400/45 bg-emerald-950/60 text-emerald-200",
    dot: "bg-emerald-400",
  },
  {
    card: "border-violet-500/35 border-l-violet-400",
    header: "bg-violet-950/35 border-violet-500/20",
    iconBox: "border-violet-400/40 bg-violet-500/15 text-violet-300",
    title: "text-violet-100",
    pill: "border-violet-400/45 bg-violet-950/60 text-violet-200",
    dot: "bg-violet-400",
  },
  {
    card: "border-rose-500/35 border-l-rose-400",
    header: "bg-rose-950/30 border-rose-500/20",
    iconBox: "border-rose-400/40 bg-rose-500/15 text-rose-300",
    title: "text-rose-100",
    pill: "border-rose-400/45 bg-rose-950/60 text-rose-200",
    dot: "bg-rose-400",
  },
  {
    card: "border-cyan-500/35 border-l-cyan-400",
    header: "bg-cyan-950/35 border-cyan-500/20",
    iconBox: "border-cyan-400/40 bg-cyan-500/15 text-cyan-300",
    title: "text-cyan-100",
    pill: "border-cyan-400/45 bg-cyan-950/60 text-cyan-200",
    dot: "bg-cyan-400",
  },
  {
    card: "border-orange-500/35 border-l-orange-400",
    header: "bg-orange-950/30 border-orange-500/20",
    iconBox: "border-orange-400/40 bg-orange-500/15 text-orange-300",
    title: "text-orange-100",
    pill: "border-orange-400/45 bg-orange-950/60 text-orange-200",
    dot: "bg-orange-400",
  },
  {
    card: "border-fuchsia-500/35 border-l-fuchsia-400",
    header: "bg-fuchsia-950/35 border-fuchsia-500/20",
    iconBox: "border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-300",
    title: "text-fuchsia-100",
    pill: "border-fuchsia-400/45 bg-fuchsia-950/60 text-fuchsia-200",
    dot: "bg-fuchsia-400",
  },
];

const UNASSIGNED_ACCENT = {
  card: "border-dashed border-chalk/30 border-l-chalk/45",
  header: "bg-ink/90 border-chalk/15",
  iconBox: "border-chalk/25 bg-board text-muted",
  title: "text-chalk/85",
  pill: "border-dashed border-chalk/25 bg-ink text-muted",
  dot: "bg-chalk/40",
};

function hashIndex(seed, mod) {
  const str = String(seed || "");
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % mod;
}

function getTeamAccent(teamSeed) {
  if (!teamSeed) return UNASSIGNED_ACCENT;
  return TEAM_ACCENTS[hashIndex(teamSeed, TEAM_ACCENTS.length)];
}

function getPaymentGroupAccent(status) {
  if (status === "APPROVED") {
    return {
      card: "border-emerald-500/40 border-l-emerald-400",
      header: "bg-emerald-950/35 border-emerald-500/25",
      iconBox: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300",
      title: "text-emerald-200",
    };
  }
  if (status === "PENDING_VERIFICATION") {
    return {
      card: "border-amber-500/40 border-l-amber-400",
      header: "bg-amber-950/30 border-amber-500/25",
      iconBox: "border-amber-400/45 bg-amber-500/15 text-amber-300",
      title: "text-amber-200",
    };
  }
  if (status === "REJECTED") {
    return {
      card: "border-evidence/50 border-l-rose-400",
      header: "bg-rose-950/30 border-rose-500/25",
      iconBox: "border-rose-400/45 bg-rose-500/15 text-rose-300",
      title: "text-rose-200",
    };
  }
  return {
    card: "border-chalk/25 border-l-zinc-400",
    header: "bg-ink border-chalk/15",
    iconBox: "border-chalk/25 bg-board text-muted",
    title: "text-chalk",
  };
}

function getGroupStyle(grp, groupBy) {
  if (groupBy === "TEAM") {
    if (grp.isUnassigned) return UNASSIGNED_ACCENT;
    return getTeamAccent(grp.teamSeed || grp.key);
  }
  if (groupBy === "PAYMENT") {
    return getPaymentGroupAccent(grp.paymentStatus);
  }
  if (groupBy === "GDG") {
    if (grp.key === "gdg-yes") {
      return {
        card: "border-emerald-500/40 border-l-emerald-400",
        header: "bg-emerald-950/35 border-emerald-500/25",
        iconBox: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300",
        title: "text-emerald-200",
      };
    }
    return {
      card: "border-chalk/25 border-l-tape/70",
      header: "bg-ink border-chalk/15",
      iconBox: "border-chalk/25 bg-board text-tape",
      title: "text-chalk",
    };
  }
  return TEAM_ACCENTS[hashIndex(grp.key, TEAM_ACCENTS.length)];
}

function formatDateTime(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? String(ts) : d.toLocaleString();
}

function formatSocialEntries(socials) {
  if (!socials || typeof socials !== "object") return [];
  return Object.entries(socials)
    .filter(([, val]) => typeof val === "string" && val.trim().length > 0)
    .map(([key, val]) => {
      const trimmed = val.trim();
      const isUrl = /^https?:\/\//i.test(trimmed);
      return {
        key,
        label: key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        value: trimmed,
        href: isUrl ? trimmed : null,
      };
    });
}

function isDiscordJoined(u) {
  if (!u) return false;
  if (typeof u.discordJoined === "boolean") return u.discordJoined;
  if (typeof u.socials?.discordJoined === "boolean") return u.socials.discordJoined;
  return Boolean(u.whatsappJoined);
}

export default function UserProfilesPanel() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [groupBy, setGroupBy] = useState("TEAM"); // TEAM | COLLEGE | PAYMENT | GDG
  const [gdgFilter, setGdgFilter] = useState("ALL"); // ALL | YES | NO
  const [gdgSort, setGdgSort] = useState("DEFAULT"); // DEFAULT | GDG_FIRST | NON_GDG_FIRST
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [approveTarget, setApproveTarget] = useState(null);
  const [approving, setApproving] = useState(false);
  const [gcettbInfoOpen, setGcettbInfoOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/superadmin/users", {
        query: { page, limit: 50, q: search.trim() },
      });
      setUsers(res?.items || (Array.isArray(res) ? res : []));
      setTotalPages(Math.max(1, res?.totalPages || res?.meta?.totalPages || 1));
    } catch (err) {
      toast.error(err.message);
    }
  }, [page, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmGcettbApprove = async () => {
    if (!approveTarget || approving) return;
    setApproving(true);
    try {
      const res = await api.post(`/superadmin/users/${approveTarget.id}/gcettb-approve`);
      toast.success(
        `Approved ${res?.teamName || approveTarget.teamName || approveTarget.fullName} (GCETTB payment bypassed — PPT upload unlocked).`
      );
      setApproveTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Could not approve GCETTB team.");
    } finally {
      setApproving(false);
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/superadmin/users/${deleteTarget.id}`);
      toast.success(`Deleted ${deleteTarget.fullName || deleteTarget.email} from the database.`);
      if (detail?.user?.id === deleteTarget.id) setDetail(null);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Could not delete user.");
    } finally {
      setDeleting(false);
    }
  };

  const inspectUser = async (userId) => {
    setLoadingDetail(true);
    try {
      const res = await api.get(`/superadmin/users/${userId}`);
      setDetail(res);
    } catch (err) {
      toast.error(err.message || "Could not load user details.");
    } finally {
      setLoadingDetail(false);
    }
  };

  const groups = useMemo(() => {
    const filteredUsers = users
      .filter((u) => {
        const isGdg = Boolean(u.gdgChapterMember);
        if (gdgFilter === "YES") return isGdg;
        if (gdgFilter === "NO") return !isGdg;
        return true;
      })
      .sort((a, b) => {
        if (gdgSort === "GDG_FIRST") return Number(Boolean(b.gdgChapterMember)) - Number(Boolean(a.gdgChapterMember));
        if (gdgSort === "NON_GDG_FIRST") return Number(Boolean(a.gdgChapterMember)) - Number(Boolean(b.gdgChapterMember));
        return 0;
      });
    const map = new Map();
    for (const u of filteredUsers) {
      let key;
      let title;
      let subtitle = "";

      let meta = {};

      if (groupBy === "TEAM") {
        if (u.teamId) {
          key = `team-${u.teamId}`;
          title = u.teamName || `Team #${u.teamId}`;
          subtitle = "";
          meta = {
            isUnassigned: false,
            teamSeed: String(u.teamId || u.teamCode || u.teamName),
            teamCode: u.teamCode || "",
            track: u.track || "",
            paymentStatus: u.paymentStatus || "UNPAID",
          };
        } else {
          key = "team-unassigned";
          title = "Unassigned Participants (No Team Yet)";
          subtitle = "Users who have not created or joined a team";
          meta = { isUnassigned: true };
        }
      } else if (groupBy === "COLLEGE") {
        const college = (u.college || u.collegeName || "").trim() || "College Not Provided";
        key = `college-${college.toLowerCase()}`;
        title = college;
      } else if (groupBy === "GDG") {
        const isGdg = Boolean(u.gdgChapterMember);
        key = isGdg ? "gdg-yes" : "gdg-no";
        title = isGdg ? "GDG on Campus Chapter Members (Yes)" : "Non-GDG Participants (No)";
        subtitle = isGdg ? "Participants belonging to a GDG on Campus chapter" : "Participants not part of a GDG on Campus chapter";
      } else {
        const st = u.paymentStatus || "UNPAID";
        key = `pay-${st}`;
        title = `Payment Status: ${st.replace(/_/g, " ")}`;
        meta = { paymentStatus: st };
      }

      if (!map.has(key)) {
        map.set(key, { key, title, subtitle, ...meta, members: [] });
      }
      map.get(key).members.push(u);
    }
    return Array.from(map.values());
  }, [users, groupBy, gdgFilter, gdgSort]);

  const activeUser = detail?.user || detail?.profile || detail?.account || null;
  const activeTeam = detail?.team || null;
  const socialEntries = formatSocialEntries(activeUser?.socials);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-2xl text-chalk">User Details & Payment Status</h2>
            <button
              type="button"
              onClick={() => setGcettbInfoOpen((prev) => !prev)}
              aria-label="GCETTB free participation approval info"
              aria-expanded={gcettbInfoOpen}
              title="About the blue GCETTB Approve button"
              className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-sm border transition ${
                gcettbInfoOpen
                  ? "border-sky-400 bg-sky-500 text-[#0c0c0e]"
                  : "border-sky-400/55 bg-sky-500/15 text-sky-300 hover:border-sky-300 hover:bg-sky-500/25"
              }`}
            >
              <Info className="size-4" />
            </button>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Complete participant profiles, contact details, onboarding progress, and current payment status.
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-sm border border-chalk/15 bg-ink p-1 text-xs">
          {[
            { id: "TEAM", label: "By Team" },
            { id: "COLLEGE", label: "By College" },
            { id: "PAYMENT", label: "By Payment" },
            { id: "GDG", label: "By GDG Chapter" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setGroupBy(opt.id)}
              className={`rounded-sm px-2.5 py-1 font-display transition ${
                groupBy === opt.id ? "bg-evidence text-chalk" : "text-muted hover:text-chalk"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {gcettbInfoOpen && (
        <div className="flex items-start justify-between gap-3 rounded-sm border border-sky-400/50 bg-sky-950/35 px-4 py-3 text-xs text-chalk/90">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-sky-300">
              <CheckCircle2 className="size-3.5" /> Blue Approve Button ? GCETTB Free Participation
            </p>
            <p className="leading-relaxed text-paper/85">
              The blue <strong className="text-sky-200">Approve</strong> button automatically appears beside students and teams where{" "}
              <strong>every member is from GCETTB</strong> (Government College of Engineering and Textile Technology, Berhampore) and payment is not yet approved. Clicking it directly approves them for{" "}
              <strong>free participation</strong> (?0 waiver), locks their roster, bypasses the payment wall, and unlocks PPT upload immediately (excluded from Referral Benefit Points).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGcettbInfoOpen(false)}
            aria-label="Close GCETTB approval info"
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-sky-300/30 text-sky-200/80 transition hover:border-sky-300 hover:text-white"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, email, college, or team..."
            className="w-full rounded-sm border border-chalk/20 bg-ink py-2 pl-9 pr-3 text-sm text-chalk"
          />
        </div>
        <select
          aria-label="Filter by GDG on Campus Chapter"
          value={gdgFilter}
          onChange={(e) => setGdgFilter(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-chalk"
        >
          <option value="ALL">GDG Chapter: All</option>
          <option value="YES">GDG Chapter: Yes Only</option>
          <option value="NO">GDG Chapter: No Only</option>
        </select>
        <select
          aria-label="Sort by GDG on Campus Chapter"
          value={gdgSort}
          onChange={(e) => setGdgSort(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-chalk"
        >
          <option value="DEFAULT">Sort: Default</option>
          <option value="GDG_FIRST">Sort: GDG Members First</option>
          <option value="NON_GDG_FIRST">Sort: Non-GDG First</option>
        </select>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-sm border border-chalk/15 bg-board px-4 py-10 text-center text-sm text-muted">
          No user details found.
        </div>
      ) : (
        <div className="space-y-8">
          {groups.map((grp) => {
            const grpStyle = getGroupStyle(grp, groupBy);
            return (
            <div
              key={grp.key}
              className={`overflow-hidden rounded-md border border-l-4 bg-board shadow-md shadow-black/40 ${grpStyle.card}`}
            >
              <div className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 ${grpStyle.header}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <div className={`flex size-8 shrink-0 items-center justify-center rounded-sm border ${grpStyle.iconBox}`}>
                    {groupBy === "COLLEGE" ? (
                      <Building2 className="size-4" />
                    ) : groupBy === "PAYMENT" ? (
                      <ShieldCheck className="size-4" />
                    ) : (
                      <Users className="size-4" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-display text-sm font-semibold tracking-wide ${grpStyle.title}`}>
                        {grp.title}
                      </span>
                      {groupBy === "TEAM" && grp.teamCode && (
                        <span className="rounded-sm border border-chalk/20 bg-board/80 px-2 py-0.5 font-mono text-[11px] text-tape">
                          {grp.teamCode}
                        </span>
                      )}
                      {groupBy === "TEAM" && grp.track && (
                        <span className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${trackBadgeClass(grp.track)}`}>
                          {grp.track}
                        </span>
                      )}
                      <span className="rounded-sm border border-chalk/15 bg-board/80 px-2 py-0.5 text-[11px] text-chalk/80">
                        {grp.members.length} member{grp.members.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {grp.subtitle && (
                      <p className="mt-0.5 text-xs text-muted">{grp.subtitle}</p>
                    )}
                  </div>
                </div>
                {groupBy === "TEAM" && !grp.isUnassigned && grp.paymentStatus && (
                  <span
                    className={`inline-block rounded-sm border px-2.5 py-1 font-display text-[10px] uppercase tracking-wider ${statusBadgeClass(grp.paymentStatus)}`}
                  >
                    {grp.paymentStatus.replace(/_/g, " ")}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-chalk/10 bg-ink/50 font-display uppercase text-muted">
                    <tr>
                      <th className="px-4 py-2.5">Participant</th>
                      <th className="px-4 py-2.5">College</th>
                      <th className="px-4 py-2.5">WhatsApp</th>
                      <th className="px-4 py-2.5">Discord</th>
                      <th className="px-4 py-2.5">GDG Chapter</th>
                      {groupBy !== "TEAM" && <th className="px-4 py-2.5">Team</th>}
                      <th className="px-4 py-2.5">Payment Status</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-chalk/10">
                    {grp.members.map((u) => {
                      const paymentStatus = u.paymentStatus || "UNPAID";
                      const memberTeamAccent = getTeamAccent(u.teamId || u.teamCode || u.teamName);
                      return (
                        <tr key={u.id} className="even:bg-ink/25 hover:bg-ink/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {u.profilePhotoUrl ? (
                                <img src={u.profilePhotoUrl} alt={u.fullName} className="size-8 rounded-full object-cover ring-1 ring-tape/30" />
                              ) : (
                                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink font-display text-[11px] text-tape ring-1 ring-chalk/15">
                                  {(u.fullName || u.email || "?").slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <p className="font-medium text-chalk">{u.fullName || "—"}</p>
                                  {u.isLeader && (
                                    <span className="rounded-sm bg-evidence/20 px-1.5 py-0.5 text-[9px] font-display uppercase text-tape">
                                      Leader
                                    </span>
                                  )}
                                </div>
                                <p className="text-muted">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-chalk/85">{u.college || "—"}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className={u.whatsappJoined ? "text-emerald-300" : "text-muted"}>
                              {u.whatsappJoined ? "Joined" : "No"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={isDiscordJoined(u) ? "text-emerald-300" : "text-muted"}>
                              {isDiscordJoined(u) ? "Joined" : "No"}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={u.gdgChapterMember ? "rounded-sm border border-emerald-500/40 bg-emerald-950/40 px-2 py-0.5 text-emerald-300" : "text-muted"}>
                              {u.gdgChapterMember ? "Yes" : "No"}
                            </span>
                          </td>
                          {groupBy !== "TEAM" && (
                            <td className="px-4 py-3">
                              {u.teamName ? (
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-medium ${memberTeamAccent.pill}`}
                                >
                                  <span className={`size-1.5 shrink-0 rounded-full ${memberTeamAccent.dot}`} />
                                  <span>{u.teamName}</span>
                                  {u.teamCode && (
                                    <span className="font-mono text-[10px] opacity-75">({u.teamCode})</span>
                                  )}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-sm border border-dashed border-chalk/25 bg-ink/70 px-2 py-0.5 text-[11px] text-muted">
                                  No team
                                </span>
                              )}
                            </td>
                          )}
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${statusBadgeClass(paymentStatus)}`}
                            >
                              {paymentStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {u.isGcettbTeamEligible && (
                                <button
                                  type="button"
                                  title="Approve GCETTB team to bypass payment wall & unlock PPT upload"
                                  onClick={() => setApproveTarget(u)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-sky-400/75 bg-sky-600/25 px-2.5 py-1 font-display text-[11px] font-medium text-sky-200 transition hover:border-sky-300 hover:bg-sky-500/35"
                                >
                                  <CheckCircle2 className="size-3.5" /> Approve
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={loadingDetail}
                                onClick={() => inspectUser(u.id)}
                                className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-chalk hover:border-tape"
                              >
                                <Eye className="size-3.5" /> View
                              </button>
                              <button
                                type="button"
                                title="Delete user from database"
                                onClick={() => setDeleteTarget(u)}
                                className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 bg-evidence/10 px-2 py-1 text-evidence-glow transition hover:border-evidence hover:bg-evidence/20"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs disabled:opacity-40"
          >
            <ChevronLeft className="size-4" /> Prev
          </button>
          <span className="font-display text-xs text-muted">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs disabled:opacity-40"
          >
            Next <ChevronRight className="size-4" />
          </button>
        </div>
      )}

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title="Participant Profile Dossier" maxWidth="max-w-2xl">
        {detail && (
          <div className="max-h-[78vh] space-y-4 overflow-y-auto pr-1 text-sm">
            {/* Identity Header */}
            {activeUser && (
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-sm border border-chalk/15 bg-ink p-4">
                <div className="flex items-center gap-3.5">
                  {activeUser.profilePhotoUrl ? (
                    <img
                      src={activeUser.profilePhotoUrl}
                      alt={activeUser.fullName}
                      className="size-14 rounded-full object-cover ring-2 ring-tape/40"
                    />
                  ) : (
                    <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-board font-display text-lg text-tape ring-1 ring-tape/30">
                      {(activeUser.fullName || activeUser.email || "?").slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-base text-chalk">{activeUser.fullName || "—"}</p>
                      {activeUser.isLeader && (
                        <span className="rounded-sm bg-evidence/20 px-1.5 py-0.5 font-display text-[10px] uppercase text-tape">
                          Team Leader
                        </span>
                      )}
                      <span
                        className={`rounded-sm border px-1.5 py-0.5 font-display text-[10px] uppercase ${
                          activeUser.isActive !== false
                            ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
                            : "border-evidence/50 bg-evidence/20 text-evidence-glow"
                        }`}
                      >
                        {activeUser.isActive !== false ? "Active" : "Disabled"}
                      </span>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-muted">
                      <Mail className="size-3.5 text-tape/80" /> {activeUser.email || "—"}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-muted">
                      <Building2 className="size-3.5 text-tape/80" /> {activeUser.college || activeUser.collegeName || "College not provided"}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-muted">User #{activeUser.id}</span>
              </div>
            )}

            {/* Account, Onboarding & Verification Details */}
            {activeUser && (
              <div className="space-y-2.5 rounded-sm border border-chalk/15 bg-ink p-4 text-xs">
                <p className="flex items-center gap-1.5 font-display uppercase tracking-wider text-tape">
                  <ShieldCheck className="size-3.5" /> Account & Onboarding Details
                </p>
                <div className="grid gap-2 text-muted sm:grid-cols-2">
                  <p>Selected Track: <span className="text-chalk">{activeUser.selectedTrack || activeTeam?.track || "—"}</span></p>
                  <p>Onboarding Step: <span className="text-chalk">{activeUser.onboardingStep || "—"}</span></p>
                  <p>Email Verified: <span className="text-chalk">{activeUser.emailVerifiedAt ? formatDateTime(activeUser.emailVerifiedAt) : "Not verified"}</span></p>
                  <p>Terms Accepted: <span className="text-chalk">{activeUser.termsVersionAccepted ? (String(activeUser.termsVersionAccepted).startsWith("v") ? activeUser.termsVersionAccepted : `v${activeUser.termsVersionAccepted}`) : "Not accepted"}</span></p>
                  <p>WhatsApp Channel: <span className={activeUser.whatsappJoined ? "text-emerald-300" : "text-chalk"}>{activeUser.whatsappJoined ? "Joined" : "Not joined"}</span></p>
                  <p>Discord Server: <span className={isDiscordJoined(activeUser) ? "text-emerald-300" : "text-chalk"}>{isDiscordJoined(activeUser) ? "Joined" : "Not joined"}</span></p>
                  <p>GDG on Campus Chapter: <span className={activeUser.gdgChapterMember ? "text-emerald-300" : "text-chalk"}>{activeUser.gdgChapterMember ? "Yes" : "No"}</span></p>
                  <p>College Handles: <span className="text-chalk">{activeUser.collegeHandlesAcknowledged ? "Acknowledged" : "Not acknowledged"}</span></p>
                  <p className="flex items-center gap-1">
                    <Clock className="size-3 text-muted" /> Registered: <span className="text-chalk">{formatDateTime(activeUser.createdAt)}</span>
                  </p>
                  <p className="flex items-center gap-1">
                    <Clock className="size-3 text-muted" /> Last Login: <span className="text-chalk">{formatDateTime(activeUser.lastLoginAt)}</span>
                  </p>
                </div>
              </div>
            )}

            {/* Social / Portfolio Links */}
            {activeUser && (
              <div className="space-y-2 rounded-sm border border-chalk/15 bg-ink p-4 text-xs">
                <p className="font-display uppercase tracking-wider text-tape">Social & Profile Links</p>
                {socialEntries.length > 0 ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {socialEntries.map((s) => (
                      <div key={s.key} className="flex items-center justify-between gap-2 rounded-sm border border-chalk/10 bg-board px-2.5 py-1.5">
                        <span className="text-muted">{s.label}</span>
                        {s.href ? (
                          <a
                            href={s.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-[180px] items-center gap-1 truncate text-tape hover:underline"
                          >
                            <span className="truncate">{s.value.replace(/^https?:\/\//i, "")}</span>
                            <ExternalLink className="size-3 shrink-0" />
                          </a>
                        ) : (
                          <span className="max-w-[180px] truncate text-chalk">{s.value}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted">No social profiles linked yet.</p>
                )}
              </div>
            )}

            {/* Team, Stage & Payment Status */}
            {activeTeam ? (
              <div className="space-y-3 rounded-sm border border-chalk/15 bg-ink p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display uppercase tracking-wider text-tape">Team & Payment Status</p>
                  <div className="flex items-center gap-2">
                    {activeTeam.isRosterLocked && (
                      <span className="inline-flex items-center gap-1 rounded-sm border border-tape/40 bg-tape/10 px-2 py-0.5 font-display text-[10px] uppercase text-tape">
                        <Lock className="size-3" /> Roster Locked
                      </span>
                    )}
                    <span className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${statusBadgeClass(activeTeam.paymentStatus || "UNPAID")}`}>
                      {activeTeam.paymentStatus || "UNPAID"}
                    </span>
                  </div>
                </div>

                <div className="grid gap-1.5 sm:grid-cols-2">
                  <p className="text-muted">Team Name: <span className="text-chalk">{activeTeam.teamName}</span></p>
                  <p className="text-muted">Team Code: <span className="font-mono text-tape">{activeTeam.teamCode}</span></p>
                  <p className="text-muted">Track: <span className="text-chalk">{activeTeam.track || "—"}</span></p>
                  <p className="text-muted">Stage Status: <span className="text-chalk">{activeTeam.stageStatus || "—"}</span></p>
                  <p className="text-muted">Team Size: <span className="text-chalk">{activeTeam.teamSizeSnapshot || activeTeam.members?.length || "—"}</span></p>
                  <p className="text-muted">Payment Submitted: <span className="text-chalk">{formatDateTime(activeTeam.paymentSubmittedAt)}</span></p>
                </div>

                {activeTeam.rejectionReason && (
                  <p className="rounded-sm border border-evidence/40 bg-evidence/10 px-3 py-2 text-evidence-glow">
                    <strong>Rejection Reason:</strong> {activeTeam.rejectionReason}
                  </p>
                )}

                {activeTeam.adminNotes && (
                  <p className="rounded-sm border border-chalk/10 bg-board px-3 py-2 text-chalk/85">
                    <strong className="text-tape">Admin Notes:</strong> {activeTeam.adminNotes}
                  </p>
                )}

                {Array.isArray(activeTeam.members) && activeTeam.members.length > 0 && (
                  <div className="border-t border-chalk/10 pt-2.5">
                    <p className="mb-2 font-display uppercase text-muted">Team Roster ({activeTeam.members.length})</p>
                    <div className="space-y-1.5">
                      {activeTeam.members.map((m) => (
                        <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-chalk/10 bg-board px-3 py-2">
                          <div>
                            <span className="font-medium text-chalk">{m.fullName}</span>{" "}
                            <span className="rounded-sm bg-ink px-1.5 py-0.5 font-display text-[9px] uppercase text-tape">
                              {m.memberRole}
                            </span>
                            <p className="text-[11px] text-muted">{m.email}</p>
                          </div>
                          <span className="text-[11px] text-chalk/75">{m.college || "—"}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-sm border border-chalk/10 bg-ink p-3 text-xs text-muted">
                Not currently registered in any team.
              </p>
            )}

            {activeUser && (
              <div className="flex justify-end border-t border-chalk/10 pt-3">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(activeUser)}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-evidence/50 bg-evidence/15 px-3 py-1.5 font-display text-xs text-evidence-glow transition hover:bg-evidence/25"
                >
                  <Trash2 className="size-3.5" /> Delete User Permanently
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete User from Database"
      >
        {deleteTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-chalk/90">
              Permanently delete <strong className="text-chalk">{deleteTarget.fullName || deleteTarget.email}</strong>{" "}
              (<span className="font-mono text-xs text-tape">{deleteTarget.email}</span>) from the database?
            </p>
            <p className="rounded-sm border border-evidence/40 bg-evidence/10 p-3 text-xs text-muted">
              This removes the user account and all active sessions. If they lead a team with other members, leadership automatically transfers to the next member; if they are the sole member, their team record is also deleted.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDeleteUser}
                className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
              >
                <Trash2 className="size-3.5" /> {deleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(approveTarget)}
        onClose={() => !approving && setApproveTarget(null)}
        title="Approve GCETTB Payment Waiver"
        maxWidth="max-w-md"
      >
        {approveTarget && (
          <div className="space-y-4 text-sm text-chalk/90">
            <p>
              Bypass the payment wall for{" "}
              <strong className="text-sky-300">{approveTarget.teamName || approveTarget.fullName}</strong>?
            </p>
            <ul className="space-y-1.5 rounded-sm border border-sky-400/30 bg-ink/80 p-3 text-xs text-paper/85">
              <li>• Verified that every member of this team is from <strong>GCETTB</strong>.</li>
              <li>• Team payment will be marked <strong>APPROVED</strong> (₹0 waiver) and roster locked.</li>
              <li>• Team immediately becomes eligible to <strong>upload their PPT</strong>.</li>
              <li>• Fee-waived teams are <strong>excluded</strong> from Referral Benefit Points.</li>
            </ul>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={approving}
                onClick={() => setApproveTarget(null)}
                className={buttonClasses("ghost", "text-xs")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={approving}
                onClick={confirmGcettbApprove}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-sky-400/80 bg-sky-600 px-4 py-1.5 font-display text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-sky-500 disabled:opacity-50"
              >
                <CheckCircle2 className="size-3.5" />
                {approving ? "Approving..." : "Confirm Approve"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
