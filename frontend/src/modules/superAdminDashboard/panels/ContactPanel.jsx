import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  AtSign,
  CheckCircle2,
  Filter,
  Globe,
  History,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Send,
  User,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";

const TRACK_LABELS = {
  HARDWARE: "Hardware Track",
  SOFTWARE: "Software Track",
};

const STAGE_OPTIONS = [
  { value: "ALL", label: "All Stages" },
  { value: "ONBOARDING", label: "Onboarding" },
  { value: "PPT_PENDING", label: "PPT Pending" },
  { value: "PPT_SUBMITTED", label: "PPT Submitted" },
  { value: "ROUND_2_SELECTED", label: "Round 2 Selected" },
  { value: "OFFLINE_ROUND_SELECTED", label: "Offline Finale Selected" },
  { value: "NOT_SELECTED", label: "Not Selected" },
];

const PAYMENT_OPTIONS = [
  { value: "ALL", label: "All Payment States" },
  { value: "UNPAID", label: "Unpaid" },
  { value: "PENDING_VERIFICATION", label: "Pending Verification" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

const QUICK_TEMPLATES = [
  {
    key: "custom",
    label: "Custom",
    subject: "",
    body: "",
  },
  {
    key: "ppt_reminder",
    label: "PPT Reminder",
    subject: "Reminder: Round 1 PPT Submission for {{team}} — MORIARTY 2K27",
    body: "Hi {{name}},\n\nThis is a quick reminder to upload your Round 1 PPT for Team {{team}} ({{track}}) from your MORIARTY 2K27 participant dashboard before the submission deadline.\n\nIf you face any issues while uploading, reply directly to this email or reach out on our Discord server.\n\nBest regards,\nOrganising Committee — MORIARTY 2K27",
  },
  {
    key: "offline_selected",
    label: "Offline Finale Selected",
    subject: "Congratulations! Team {{team}} Selected for the Offline Finale",
    body: "Hi {{name}},\n\nCongratulations! Team {{team}} ({{track}}) has been shortlisted for the Grand Offline Finale of MORIARTY 2K27 at GCETTB, Berhampore.\n\nPlease log in to your dashboard to review the offline finale instructions and complete the required next steps.\n\nSee you on campus!\nOrganising Committee — MORIARTY 2K27",
  },
  {
    key: "clarification",
    label: "Team Clarification",
    subject: "Quick Clarification Needed — Team {{team}} (MORIARTY 2K27)",
    body: "Hi {{name}},\n\nWhile reviewing the registration details for Team {{team}} ({{track}}), we needed a quick clarification regarding your submission or member details.\n\nPlease reply to this email at your earliest convenience so we can update your record.\n\nBest regards,\nOrganising Committee — MORIARTY 2K27",
  },
  {
    key: "payment_followup",
    label: "Payment Follow-up",
    subject: "Offline Finale Verification Follow-up — Team {{team}}",
    body: "Hi {{name}},\n\nWe are following up regarding the Offline Finale verification status for Team {{team}} ({{track}}). Please log in to your dashboard to check your status or re-submit your receipt details if needed.\n\nReply directly to this email if you have already completed this step.\n\nBest regards,\nOrganising Committee — MORIARTY 2K27",
  },
  {
    key: "solo_nudge",
    label: "Solo Team Nudge",
    subject: "Complete Your Team Setup for MORIARTY 2K27",
    body: "Hi {{name}},\n\nWe noticed you have registered for MORIARTY 2K27 but haven't created or joined a team yet. Log in to your dashboard to form a team or join teammates using a team code, or hop into our Discord #team-formation channel to find teammates.\n\nBest regards,\nOrganising Committee — MORIARTY 2K27",
  },
];

const MERGE_VARS = ["{{name}}", "{{team}}", "{{team_code}}", "{{track}}", "{{college}}"];

function formatTrackLabel(track) {
  return TRACK_LABELS[String(track || "").toUpperCase()] || "Hackathon Track";
}

function formatStageLabel(stage) {
  return String(stage || "ONBOARDING")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderPreviewWithLinks(text) {
  const str = String(text || "");
  const parts = str.split(/(https?:\/\/[^\s<>()]+)/gi);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      const cleanUrl = part.replace(/[.,!?;:]+$/, "");
      const trailing = part.slice(cleanUrl.length);
      return (
        <span key={idx}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-[#d9c46a] underline hover:text-[#f4e4a0]"
          >
            {cleanUrl}
          </a>
          {trailing}
        </span>
      );
    }
    return part;
  });
}

function applyPreviewVars(template, sample) {
  const r = sample || {
    fullName: "Participant",
    teamName: "Your Team",
    teamCode: "MOR-XXXX",
    track: "SOFTWARE",
    college: "your college",
    stageStatus: "REGISTERED",
  };
  return String(template || "")
    .replace(/\{\{\s*name\s*\}\}/gi, r.fullName || "Participant")
    .replace(/\{\{\s*team\s*\}\}/gi, r.teamName || "Your Team")
    .replace(/\{\{\s*team_code\s*\}\}/gi, r.teamCode || "N/A")
    .replace(/\{\{\s*track\s*\}\}/gi, formatTrackLabel(r.track))
    .replace(/\{\{\s*college\s*\}\}/gi, r.college || "your college")
    .replace(/\{\{\s*stage\s*\}\}/gi, r.stageStatus || "REGISTERED");
}

function formatTimestamp(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return String(ts);
  }
}

export default function ContactPanel() {
  const toast = useToast();
  const bodyRef = useRef(null);

  const [activeTab, setActiveTab] = useState("compose"); // compose | history
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [smtp, setSmtp] = useState({ configured: false, from: "", defaultReplyTo: "" });
  const [teams, setTeams] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [logs, setLogs] = useState([]);

  // Target selection state
  const [targetTab, setTargetTab] = useState("teams"); // teams | participants | all | filtered | custom
  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState("ALL");

  // Teams tab
  const [selectedTeamIds, setSelectedTeamIds] = useState([]);
  const [teamScope, setTeamScope] = useState("LEADS_ONLY"); // LEADS_ONLY | ALL_MEMBERS

  // Participants tab
  const [selectedUserIds, setSelectedUserIds] = useState([]);

  // All tab
  const [allScope, setAllScope] = useState("ALL_PARTICIPANTS"); // ALL_PARTICIPANTS | ALL_TEAM_LEADS
  const [includeUnverified, setIncludeUnverified] = useState(false);

  // Filtered group tab
  const [groupFilters, setGroupFilters] = useState({
    track: "ALL",
    stageStatus: "ALL",
    paymentStatus: "ALL",
    pptStatus: "ALL",
    teamStatus: "ALL",
    college: "ALL",
    scope: "LEADS_ONLY",
  });

  // Custom emails tab
  const [customEmailsText, setCustomEmailsText] = useState("");

  // Composer fields
  const [activeTemplate, setActiveTemplate] = useState("custom");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [replyTo, setReplyTo] = useState("");

  // Confirm modal & last dispatch result
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dirRes, logRes] = await Promise.all([
        api.get("/superadmin/contact/directory"),
        api.get("/superadmin/contact/logs"),
      ]);
      setSmtp(dirRes?.smtp || { configured: false, from: "", defaultReplyTo: "" });
      setTeams(Array.isArray(dirRes?.teams) ? dirRes.teams : []);
      setParticipants(Array.isArray(dirRes?.participants) ? dirRes.participants : []);
      setColleges(Array.isArray(dirRes?.colleges) ? dirRes.colleges : []);
      setLogs(Array.isArray(logRes?.logs) ? logRes.logs : []);
      setReplyTo((prev) => prev || dirRes?.smtp?.defaultReplyTo || "");
    } catch (err) {
      toast.error(err.message || "Could not load Contact Panel directory.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filtered lists for Teams & Participants pickers
  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((t) => {
      if (trackFilter !== "ALL" && String(t.track || "").toUpperCase() !== trackFilter) return false;
      if (!q) return true;
      return (
        String(t.teamName || "").toLowerCase().includes(q) ||
        String(t.teamCode || "").toLowerCase().includes(q) ||
        String(t.lead?.fullName || "").toLowerCase().includes(q) ||
        String(t.lead?.email || "").toLowerCase().includes(q) ||
        String(t.lead?.college || "").toLowerCase().includes(q)
      );
    });
  }, [teams, search, trackFilter]);

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (trackFilter !== "ALL" && String(p.track || "").toUpperCase() !== trackFilter) return false;
      if (!q) return true;
      return (
        String(p.fullName || "").toLowerCase().includes(q) ||
        String(p.email || "").toLowerCase().includes(q) ||
        String(p.phone || "").toLowerCase().includes(q) ||
        String(p.college || "").toLowerCase().includes(q) ||
        String(p.teamName || "").toLowerCase().includes(q) ||
        String(p.teamCode || "").toLowerCase().includes(q)
      );
    });
  }, [participants, search, trackFilter]);

  // Resolve exact recipients client-side for live preview & count
  const resolvedRecipients = useMemo(() => {
    const raw = [];
    if (targetTab === "teams") {
      const idSet = new Set(selectedTeamIds);
      for (const team of teams) {
        if (!idSet.has(team.id)) continue;
        if (teamScope === "LEADS_ONLY") {
          const lead = participants.find((p) => p.id === team.lead?.id);
          if (lead) raw.push(lead);
        } else {
          participants.filter((p) => p.teamId === team.id).forEach((m) => raw.push(m));
        }
      }
    } else if (targetTab === "participants") {
      const idSet = new Set(selectedUserIds);
      participants.filter((p) => idSet.has(p.id)).forEach((p) => raw.push(p));
    } else if (targetTab === "all") {
      if (allScope === "ALL_PARTICIPANTS") {
        participants
          .filter((p) => includeUnverified || p.emailVerified)
          .forEach((p) => raw.push(p));
      } else {
        for (const team of teams) {
          const lead = participants.find((p) => p.id === team.lead?.id);
          if (lead && (includeUnverified || lead.emailVerified)) raw.push(lead);
        }
      }
    } else if (targetTab === "filtered") {
      const f = groupFilters;
      participants
        .filter((p) => {
          if (!includeUnverified && !p.emailVerified) return false;
          if (f.track !== "ALL" && String(p.track || "").toUpperCase() !== f.track) return false;
          if (f.stageStatus !== "ALL" && String(p.stageStatus || "").toUpperCase() !== f.stageStatus) return false;
          if (f.paymentStatus !== "ALL" && String(p.paymentStatus || "").toUpperCase() !== f.paymentStatus) return false;
          if (f.pptStatus === "SUBMITTED" && !p.hasPpt) return false;
          if (f.pptStatus === "NOT_SUBMITTED" && p.hasPpt) return false;
          if (f.teamStatus === "IN_TEAM" && !p.teamId) return false;
          if (f.teamStatus === "NO_TEAM" && p.teamId) return false;
          if (f.college !== "ALL" && p.college.toLowerCase() !== f.college.toLowerCase()) return false;
          if (f.scope === "LEADS_ONLY" && !p.isLeader) return false;
          return true;
        })
        .forEach((p) => raw.push(p));
    } else if (targetTab === "custom") {
      const entries = customEmailsText
        .split(/[\s,;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
      for (const email of entries) {
        const known = participants.find((p) => p.email.toLowerCase() === email);
        if (known) {
          raw.push(known);
        } else {
          raw.push({
            email,
            fullName: email.split("@")[0],
            teamName: "",
            teamCode: "",
            track: "",
            college: "",
            stageStatus: "",
          });
        }
      }
    }

    const seen = new Set();
    return raw.filter((r) => {
      const key = String(r.email || "").toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [
    targetTab,
    selectedTeamIds,
    teamScope,
    selectedUserIds,
    allScope,
    includeUnverified,
    groupFilters,
    customEmailsText,
    teams,
    participants,
  ]);

  const toggleTeamSelection = (teamId) => {
    setSelectedTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const toggleUserSelection = (userId) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleApplyTemplate = (tpl) => {
    setActiveTemplate(tpl.key);
    if (tpl.key !== "custom") {
      setSubject(tpl.subject);
      setMessage(tpl.body);
    }
  };

  const insertMergeVar = (token) => {
    const el = bodyRef.current;
    if (!el) {
      setMessage((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? message.length;
    const end = el.selectionEnd ?? message.length;
    const next = message.slice(0, start) + token + message.slice(end);
    setMessage(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const buildTargetPayload = () => {
    if (targetTab === "teams") {
      if (selectedTeamIds.length === 1) {
        return {
          mode: teamScope === "ALL_MEMBERS" ? "SINGLE_TEAM_ALL" : "SINGLE_TEAM_LEAD",
          teamId: selectedTeamIds[0],
        };
      }
      return {
        mode: "MULTI_TEAMS",
        teamIds: selectedTeamIds,
        teamScope,
      };
    }
    if (targetTab === "participants") {
      if (selectedUserIds.length === 1) {
        return { mode: "SINGLE_PARTICIPANT", userId: selectedUserIds[0] };
      }
      return { mode: "MULTI_PARTICIPANTS", userIds: selectedUserIds };
    }
    if (targetTab === "all") {
      return { mode: allScope, includeUnverified };
    }
    if (targetTab === "filtered") {
      return {
        mode: "FILTERED_GROUP",
        includeUnverified,
        filters: groupFilters,
      };
    }
    return {
      mode: "CUSTOM_EMAILS",
      customEmails: customEmailsText,
    };
  };

  const handleTriggerSend = () => {
    if (resolvedRecipients.length === 0) {
      toast.error("Select at least one valid recipient first.");
      return;
    }
    if (!subject.trim()) {
      toast.error("Please enter a subject line.");
      return;
    }
    if (!message.trim()) {
      toast.error("Please write your message body.");
      return;
    }
    if (resolvedRecipients.length > 1) {
      setShowConfirmModal(true);
    } else {
      executeSend();
    }
  };

  const executeSend = async () => {
    setShowConfirmModal(false);
    setSending(true);
    setLastResult(null);
    try {
      const res = await api.post("/superadmin/contact/send", {
        subject: subject.trim(),
        message: message.trim(),
        replyTo: replyTo.trim() || undefined,
        target: buildTargetPayload(),
      });
      setLastResult(res);
      if (res.sentCount > 0 && res.failedCount === 0) {
        toast.success(`Sent ${res.sentCount} email${res.sentCount === 1 ? "" : "s"} via SMTP.`);
      } else if (res.skippedCount > 0 && res.sentCount === 0) {
        toast.info("SMTP is not configured on the server; emails were skipped (dev fallback).");
      } else if (res.failedCount > 0) {
        toast.error(`Sent ${res.sentCount}, failed ${res.failedCount}. Check dispatch details below.`);
      }
      const logRes = await api.get("/superadmin/contact/logs").catch(() => null);
      if (logRes?.logs) setLogs(logRes.logs);
    } catch (err) {
      toast.error(err.message || "Failed to dispatch SMTP email.");
    } finally {
      setSending(false);
    }
  };

  const firstSample = resolvedRecipients[0] || null;
  const previewSubject = applyPreviewVars(subject, firstSample) || "(No Subject)";
  const previewBody = applyPreviewVars(message, firstSample) || "(Write your message to preview it here)";

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-sm border border-chalk/10 bg-board">
        <Loader2 className="h-5 w-5 animate-spin text-tape" />
        <span className="ml-2.5 text-xs uppercase tracking-widest text-muted">Loading Contact Panel...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-chalk/10 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl text-chalk">Contact Panel</h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                smtp.configured
                  ? "border-emerald-500/35 bg-emerald-950/50 text-emerald-300"
                  : "border-amber-500/35 bg-amber-950/50 text-amber-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  smtp.configured ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {smtp.configured ? "SMTP Ready" : "SMTP Not Configured"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Contact any Team Lead, entire team, single participant, filtered group, all participants, or custom emails directly via SMTP.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-sm border border-chalk/15 bg-board px-3 py-1.5 text-xs text-muted transition hover:border-tape/40 hover:text-chalk"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
          <div className="inline-flex rounded-sm border border-chalk/15 bg-board p-1">
            <button
              type="button"
              onClick={() => setActiveTab("compose")}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "compose"
                  ? "bg-evidence text-chalk"
                  : "text-muted hover:text-chalk"
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Compose</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition ${
                activeTab === "history"
                  ? "bg-evidence text-chalk"
                  : "text-muted hover:text-chalk"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Sent Log</span>
              <span className="rounded bg-chalk/10 px-1.5 py-0.5 text-[10px] text-tape">
                {logs.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Last Dispatch Result Banner */}
      {lastResult && activeTab === "compose" && (
        <div
          className={`flex flex-col gap-2 rounded-sm border p-4 text-xs sm:flex-row sm:items-center sm:justify-between ${
            lastResult.failedCount > 0
              ? "border-amber-500/40 bg-amber-950/30 text-amber-200"
              : "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Dispatch Summary: {lastResult.sentCount} sent
                {lastResult.failedCount > 0 ? ` · ${lastResult.failedCount} failed` : ""}
                {lastResult.skippedCount > 0 ? ` · ${lastResult.skippedCount} skipped` : ""} (out of{" "}
                {lastResult.totalRecipients})
              </p>
              {Array.isArray(lastResult.failures) && lastResult.failures.length > 0 && (
                <p className="mt-1 text-[11px] opacity-90">
                  Failed: {lastResult.failures.map((f) => `${f.email} (${f.error})`).join(", ")}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastResult(null)}
            className="self-end text-current opacity-70 hover:opacity-100 sm:self-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {activeTab === "compose" ? (
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Left: Target Picker & Composer */}
          <div className="space-y-5 xl:col-span-7">
            {/* Step 1: Recipient Targeting */}
            <div className="rounded-sm border border-[#c8b183]/25 bg-board p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs uppercase tracking-[0.2em] text-tape">
                  1. Select Recipients
                </span>
                <span className="rounded-sm border border-tape/30 bg-tape/10 px-2.5 py-1 text-[11px] font-medium text-tape">
                  {resolvedRecipients.length} recipient{resolvedRecipients.length === 1 ? "" : "s"} selected
                </span>
              </div>

              {/* 5 Versatile Target Mode Tabs */}
              <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[
                  { key: "teams", label: "Team(s)", icon: Users },
                  { key: "participants", label: "Participant(s)", icon: User },
                  { key: "all", label: "All", icon: Globe },
                  { key: "filtered", label: "Filtered", icon: Filter },
                  { key: "custom", label: "Custom Email", icon: AtSign },
                ].map(({ key, label, icon: Icon }) => {
                  const active = targetTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTargetTab(key)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-sm border px-2 py-2.5 text-[11px] font-medium transition ${
                        active
                          ? "border-evidence bg-evidence/15 text-chalk"
                          : "border-chalk/15 bg-ink text-muted hover:border-chalk/30 hover:text-chalk"
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${active ? "text-tape" : ""}`} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* TEAMS TAB */}
              {targetTab === "teams" && (
                <div className="space-y-3">
                  {/* Lead Only vs All Team Members toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-chalk/10 bg-ink/80 p-2.5">
                    <span className="text-[11px] text-muted">For selected team(s), email:</span>
                    <div className="inline-flex rounded-sm border border-chalk/15 bg-board p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setTeamScope("LEADS_ONLY")}
                        className={`rounded-sm px-2.5 py-1 transition ${
                          teamScope === "LEADS_ONLY"
                            ? "bg-evidence text-chalk"
                            : "text-muted hover:text-chalk"
                        }`}
                      >
                        Team Lead(s) Only
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamScope("ALL_MEMBERS")}
                        className={`rounded-sm px-2.5 py-1 transition ${
                          teamScope === "ALL_MEMBERS"
                            ? "bg-evidence text-chalk"
                            : "text-muted hover:text-chalk"
                        }`}
                      >
                        All Team Members
                      </button>
                    </div>
                  </div>

                  {/* Search + Track Filter + Quick Actions */}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search team name, code, lead, email, or college..."
                        className="w-full rounded-sm border border-chalk/15 bg-ink py-2 pl-9 pr-3 text-xs text-chalk placeholder:text-muted/70 focus:border-tape focus:outline-none"
                      />
                    </div>
                    <select
                      value={trackFilter}
                      onChange={(e) => setTrackFilter(e.target.value)}
                      className="rounded-sm border border-chalk/15 bg-ink px-3 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                    >
                      <option value="ALL">All Tracks</option>
                      <option value="SOFTWARE">Software Track</option>
                      <option value="HARDWARE">Hardware Track</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span>Click one or multiple teams ({selectedTeamIds.length} chosen)</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTeamIds(filteredTeams.map((t) => t.id))}
                        className="text-tape hover:underline"
                      >
                        Select filtered ({filteredTeams.length})
                      </button>
                      {selectedTeamIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTeamIds([])}
                          className="text-muted hover:text-chalk"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                    {filteredTeams.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted">No teams match your search.</p>
                    ) : (
                      filteredTeams.map((t) => {
                        const selected = selectedTeamIds.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => toggleTeamSelection(t.id)}
                            className={`flex w-full items-center justify-between gap-3 rounded-sm border px-3 py-2.5 text-left transition ${
                              selected
                                ? "border-evidence bg-evidence/15 text-chalk"
                                : "border-chalk/10 bg-ink text-muted hover:border-chalk/25 hover:text-chalk"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-chalk">
                                  {t.teamName}
                                </span>
                                {t.teamCode && (
                                  <span className="font-mono text-[10px] text-muted">#{t.teamCode}</span>
                                )}
                                <span className="rounded border border-chalk/15 bg-board px-1.5 py-0.5 text-[10px] text-tape">
                                  {t.track === "HARDWARE" ? "HW" : "SW"}
                                </span>
                                <span className="rounded border border-chalk/10 bg-board px-1.5 py-0.5 text-[10px] text-muted">
                                  {formatStageLabel(t.stageStatus)}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-muted">
                                Lead: {t.lead ? `${t.lead.fullName} · ${t.lead.email}` : "No lead assigned"}
                              </p>
                            </div>
                            <span className="shrink-0 text-[10px] text-muted">
                              {t.memberCount} member{t.memberCount === 1 ? "" : "s"}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* PARTICIPANTS TAB */}
              {targetTab === "participants" && (
                <div className="space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search name, email, phone, college, or team..."
                        className="w-full rounded-sm border border-chalk/15 bg-ink py-2 pl-9 pr-3 text-xs text-chalk placeholder:text-muted/70 focus:border-tape focus:outline-none"
                      />
                    </div>
                    <select
                      value={trackFilter}
                      onChange={(e) => setTrackFilter(e.target.value)}
                      className="rounded-sm border border-chalk/15 bg-ink px-3 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                    >
                      <option value="ALL">All Tracks</option>
                      <option value="SOFTWARE">Software Track</option>
                      <option value="HARDWARE">Hardware Track</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span>Click one or multiple participants ({selectedUserIds.length} chosen)</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedUserIds(filteredParticipants.map((p) => p.id))}
                        className="text-tape hover:underline"
                      >
                        Select filtered ({filteredParticipants.length})
                      </button>
                      {selectedUserIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedUserIds([])}
                          className="text-muted hover:text-chalk"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                    {filteredParticipants.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted">No participants match your search.</p>
                    ) : (
                      filteredParticipants.map((p) => {
                        const selected = selectedUserIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleUserSelection(p.id)}
                            className={`flex w-full items-center justify-between gap-3 rounded-sm border px-3 py-2.5 text-left transition ${
                              selected
                                ? "border-evidence bg-evidence/15 text-chalk"
                                : "border-chalk/10 bg-ink text-muted hover:border-chalk/25 hover:text-chalk"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-chalk">
                                  {p.fullName}
                                </span>
                                {p.isLeader ? (
                                  <span className="rounded border border-tape/30 bg-tape/10 px-1.5 py-0.5 text-[10px] text-tape">
                                    Lead
                                  </span>
                                ) : (
                                  <span className="rounded border border-chalk/15 bg-board px-1.5 py-0.5 text-[10px] text-muted">
                                    Member
                                  </span>
                                )}
                                {!p.emailVerified && (
                                  <span className="rounded border border-amber-500/30 bg-amber-950/40 px-1.5 py-0.5 text-[10px] text-amber-300">
                                    Unverified
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-muted">
                                {p.email}
                                {p.teamName ? ` · Team ${p.teamName}` : " · No team yet"}
                              </p>
                            </div>
                            <span className="shrink-0 text-[10px] text-muted">
                              {p.track === "HARDWARE" ? "HW" : p.track === "SOFTWARE" ? "SW" : "—"}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* ALL TAB */}
              {targetTab === "all" && (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setAllScope("ALL_PARTICIPANTS")}
                      className={`rounded-sm border p-4 text-left transition ${
                        allScope === "ALL_PARTICIPANTS"
                          ? "border-evidence bg-evidence/15 text-chalk"
                          : "border-chalk/15 bg-ink text-muted hover:text-chalk"
                      }`}
                    >
                      <p className="font-display text-sm text-chalk">All Participants</p>
                      <p className="mt-1 text-[11px] text-muted">
                        Every registered participant across all teams and solo accounts.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllScope("ALL_TEAM_LEADS")}
                      className={`rounded-sm border p-4 text-left transition ${
                        allScope === "ALL_TEAM_LEADS"
                          ? "border-evidence bg-evidence/15 text-chalk"
                          : "border-chalk/15 bg-ink text-muted hover:text-chalk"
                      }`}
                    >
                      <p className="font-display text-sm text-chalk">All Team Leads</p>
                      <p className="mt-1 text-[11px] text-muted">
                        One email per team, addressed directly to each Team Leader.
                      </p>
                    </button>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-chalk/10 bg-ink/80 px-3 py-2 text-xs text-chalk/90">
                    <input
                      type="checkbox"
                      checked={includeUnverified}
                      onChange={(e) => setIncludeUnverified(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#c81e2b]"
                    />
                    <span>Include participants who haven&apos;t verified their email OTP yet</span>
                  </label>
                </div>
              )}

              {/* FILTERED GROUP TAB */}
              {targetTab === "filtered" && (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-muted">Track</label>
                      <select
                        value={groupFilters.track}
                        onChange={(e) => setGroupFilters((f) => ({ ...f, track: e.target.value }))}
                        className="w-full rounded-sm border border-chalk/15 bg-ink px-2.5 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                      >
                        <option value="ALL">All Tracks</option>
                        <option value="SOFTWARE">Software Track</option>
                        <option value="HARDWARE">Hardware Track</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-muted">Stage Status</label>
                      <select
                        value={groupFilters.stageStatus}
                        onChange={(e) => setGroupFilters((f) => ({ ...f, stageStatus: e.target.value }))}
                        className="w-full rounded-sm border border-chalk/15 bg-ink px-2.5 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                      >
                        {STAGE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-muted">PPT Submission</label>
                      <select
                        value={groupFilters.pptStatus}
                        onChange={(e) => setGroupFilters((f) => ({ ...f, pptStatus: e.target.value }))}
                        className="w-full rounded-sm border border-chalk/15 bg-ink px-2.5 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                      >
                        <option value="ALL">Any PPT Status</option>
                        <option value="SUBMITTED">PPT Submitted</option>
                        <option value="NOT_SUBMITTED">PPT Not Submitted</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-muted">Payment Status</label>
                      <select
                        value={groupFilters.paymentStatus}
                        onChange={(e) => setGroupFilters((f) => ({ ...f, paymentStatus: e.target.value }))}
                        className="w-full rounded-sm border border-chalk/15 bg-ink px-2.5 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                      >
                        {PAYMENT_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-muted">Team Status</label>
                      <select
                        value={groupFilters.teamStatus}
                        onChange={(e) => setGroupFilters((f) => ({ ...f, teamStatus: e.target.value }))}
                        className="w-full rounded-sm border border-chalk/15 bg-ink px-2.5 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                      >
                        <option value="ALL">All Users</option>
                        <option value="IN_TEAM">In a Team</option>
                        <option value="NO_TEAM">Solo (No Team Yet)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] uppercase tracking-wider text-muted">Send To</label>
                      <select
                        value={groupFilters.scope}
                        onChange={(e) => setGroupFilters((f) => ({ ...f, scope: e.target.value }))}
                        className="w-full rounded-sm border border-chalk/15 bg-ink px-2.5 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                      >
                        <option value="LEADS_ONLY">Team Leads Only</option>
                        <option value="ALL_MEMBERS">All Matching Participants</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-wider text-muted">College / University</label>
                    <select
                      value={groupFilters.college}
                      onChange={(e) => setGroupFilters((f) => ({ ...f, college: e.target.value }))}
                      className="w-full rounded-sm border border-chalk/15 bg-ink px-2.5 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                    >
                      <option value="ALL">All Colleges ({colleges.length})</option>
                      {colleges.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2.5 rounded-sm border border-chalk/10 bg-ink/80 px-3 py-2 text-xs text-chalk/90">
                    <input
                      type="checkbox"
                      checked={includeUnverified}
                      onChange={(e) => setIncludeUnverified(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#c81e2b]"
                    />
                    <span>Include unverified email accounts</span>
                  </label>

                  <div className="rounded-sm border border-chalk/10 bg-ink/80 p-3 text-xs">
                    {resolvedRecipients.length === 0 ? (
                      <p className="text-amber-300">No participants match this filter combination.</p>
                    ) : (
                      <>
                        <p className="font-medium text-chalk">
                          {resolvedRecipients.length} recipient{resolvedRecipients.length === 1 ? "" : "s"} matched
                        </p>
                        <p className="mt-1 text-[11px] text-muted">
                          {resolvedRecipients
                            .slice(0, 5)
                            .map((r) => `${r.fullName}${r.teamName ? ` (${r.teamName})` : ""}`)
                            .join(", ")}
                          {resolvedRecipients.length > 5 ? ` + ${resolvedRecipients.length - 5} more` : ""}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* CUSTOM EMAILS TAB */}
              {targetTab === "custom" && (
                <div className="space-y-2">
                  <label className="block text-[11px] text-muted">
                    Enter one or more email addresses separated by commas or new lines (great for judges, sponsors, coordinators, or test sends):
                  </label>
                  <textarea
                    rows={4}
                    value={customEmailsText}
                    onChange={(e) => setCustomEmailsText(e.target.value)}
                    placeholder="coordinator@college.edu, mentor@example.com"
                    className="w-full rounded-sm border border-chalk/15 bg-ink px-3 py-2 text-xs text-chalk placeholder:text-muted/60 focus:border-tape focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Step 2: Compose SMTP Message */}
            <div className="rounded-sm border border-[#c8b183]/25 bg-board p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs uppercase tracking-[0.2em] text-tape">
                  2. Compose SMTP Email
                </span>
                <span className="text-[11px] text-muted">Quick Templates</span>
              </div>

              <div className="mb-4 flex flex-wrap gap-1.5">
                {QUICK_TEMPLATES.map((tpl) => {
                  const active = activeTemplate === tpl.key;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className={`rounded-sm border px-2.5 py-1 text-[11px] transition ${
                        active
                          ? "border-tape/45 bg-tape/15 text-tape"
                          : "border-chalk/15 bg-ink text-muted hover:border-tape/35 hover:text-chalk"
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-[11px] uppercase tracking-wider text-muted">
                    Subject Line *
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g., Update regarding Team {{team}} — MORIARTY 2K27"
                    className="w-full rounded-sm border border-chalk/15 bg-ink px-3.5 py-2.5 text-sm text-chalk placeholder:text-muted/60 focus:border-tape focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] uppercase tracking-wider text-muted">
                      Message Body *
                    </label>
                    <div className="flex flex-wrap items-center gap-1 text-[10px]">
                      <span className="text-muted">Insert:</span>
                      {MERGE_VARS.map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => insertMergeVar(v)}
                          className="rounded border border-chalk/15 bg-ink px-1.5 py-0.5 font-mono text-tape hover:border-tape/50"
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    ref={bodyRef}
                    rows={7}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write your email message here... Use {{name}}, {{team}}, or {{track}} to personalize bulk emails."
                    className="w-full rounded-sm border border-chalk/15 bg-ink px-3.5 py-2.5 text-sm leading-relaxed text-chalk placeholder:text-muted/60 focus:border-tape focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] uppercase tracking-wider text-muted">
                      Reply-To Address
                    </label>
                    <input
                      type="email"
                      value={replyTo}
                      onChange={(e) => setReplyTo(e.target.value)}
                      placeholder={smtp.defaultReplyTo || "support@moriarty.gcettb.in"}
                      className="w-full rounded-sm border border-chalk/15 bg-ink px-3 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={sending || resolvedRecipients.length === 0}
                      onClick={handleTriggerSend}
                      className="flex w-full items-center justify-center gap-2 rounded-sm bg-evidence px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-chalk transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {sending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {sending
                          ? "Sending via SMTP..."
                          : resolvedRecipients.length > 1
                            ? `Send to ${resolvedRecipients.length} via SMTP`
                            : "Send via SMTP"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live Branded Email Preview */}
          <div className="xl:col-span-5">
            <div className="sticky top-6 rounded-sm border border-[#c8b183]/25 bg-board p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-xs uppercase tracking-[0.2em] text-tape">
                  Live SMTP Email Preview
                </span>
                <span className="rounded border border-chalk/15 bg-ink px-2 py-0.5 text-[10px] text-muted">
                  Branded HTML
                </span>
              </div>

              <div className="mb-4 space-y-1.5 rounded-sm border border-chalk/10 bg-ink p-3 text-xs">
                <div className="flex gap-2">
                  <span className="w-16 shrink-0 text-muted">From:</span>
                  <span className="truncate text-chalk">
                    {smtp.from || "Moriarty Hackathon <noreply@moriarty.gcettb.in>"}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="w-16 shrink-0 text-muted">To:</span>
                  <span className="truncate text-tape">
                    {resolvedRecipients.length === 0
                      ? "No recipient selected"
                      : resolvedRecipients.length === 1
                        ? `${firstSample.fullName} <${firstSample.email}>`
                        : `${firstSample.fullName} <${firstSample.email}> + ${resolvedRecipients.length - 1} more (individual emails)`}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="w-16 shrink-0 text-muted">Reply-To:</span>
                  <span className="truncate text-chalk/80">
                    {replyTo.trim() || smtp.defaultReplyTo || "Default Support Email"}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="w-16 shrink-0 text-muted">Subject:</span>
                  <span className="font-medium text-chalk">{previewSubject}</span>
                </div>
              </div>

              {/* Exact wrapEmailHtml visual card */}
              <div className="rounded-md border border-chalk/10 bg-[#0c0c0e] p-4">
                <div className="rounded-md border border-[#3a3026] bg-[#17120f] p-5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d9c46a]">
                    Moriarty Hackathon
                  </p>
                  <h3 className="mt-2 text-base font-bold text-[#f4f1ea]">{previewSubject}</h3>
                  <div className="mt-3 whitespace-pre-line text-xs leading-relaxed text-[#e9dfc4]">
                    {renderPreviewWithLinks(previewBody)}
                  </div>
                  <p className="mt-5 border-t border-[#2e261f] pt-3 text-[11px] text-[#9a948a]">
                    Need help? Reply directly to this email to reach our support team.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* SENT LOG TAB */
        <div className="rounded-sm border border-[#c8b183]/25 bg-board p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm uppercase tracking-[0.18em] text-tape">
                SMTP Dispatch Audit Log
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Recent emails dispatched through the Contact Panel (stored in your audit logs).
              </p>
            </div>
            <span className="rounded border border-chalk/15 bg-ink px-2.5 py-1 text-[11px] text-muted">
              Last {logs.length} dispatches
            </span>
          </div>

          {logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted">
              <Mail className="h-8 w-8 opacity-40" />
              <p className="mt-3 text-xs">No emails dispatched from Contact Panel yet.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {logs.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2 rounded-sm border border-chalk/10 bg-ink p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          item.failedCount > 0
                            ? "border-amber-500/35 bg-amber-950/50 text-amber-300"
                            : "border-emerald-500/35 bg-emerald-950/50 text-emerald-300"
                        }`}
                      >
                        {item.sentCount}/{item.totalRecipients} SENT
                      </span>
                      <span className="rounded border border-chalk/15 bg-board px-1.5 py-0.5 text-[10px] text-tape">
                        {item.mode.replace(/_/g, " ")}
                      </span>
                      <span className="truncate text-xs font-semibold text-chalk">
                        {item.subject}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted">
                      To:{" "}
                      {item.sampleRecipients
                        .slice(0, 3)
                        .map((r) => r.name || r.email)
                        .join(", ")}
                      {item.totalRecipients > 3
                        ? ` + ${item.totalRecipients - 3} more`
                        : ""}{" "}
                      · Sent by {item.actorEmail}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">
                    {formatTimestamp(item.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bulk Send Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-sm border border-[#c8b183]/35 bg-board p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-tape">
              <AlertTriangle className="h-4 w-4" />
              <h3 className="font-display text-base">Confirm Bulk SMTP Dispatch</h3>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-chalk/90">
              You are about to send personalized SMTP emails to{" "}
              <strong className="text-tape">{resolvedRecipients.length} recipients</strong> with
              subject <span className="text-chalk">&ldquo;{subject.trim()}&rdquo;</span>.
            </p>
            <div className="mt-3 rounded-sm border border-chalk/10 bg-ink p-2.5 text-[11px] text-muted">
              Sample recipients:{" "}
              {resolvedRecipients
                .slice(0, 4)
                .map((r) => r.email)
                .join(", ")}
              {resolvedRecipients.length > 4 ? ` + ${resolvedRecipients.length - 4} more` : ""}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="rounded-sm border border-chalk/20 bg-ink px-3.5 py-2 text-xs text-muted hover:text-chalk"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeSend}
                className="rounded-sm bg-evidence px-4 py-2 text-xs font-semibold text-chalk hover:bg-red-700"
              >
                Confirm &amp; Send ({resolvedRecipients.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
