import { useCallback, useEffect, useState } from "react";
import { Check, X, Download, Eye, Search, ChevronLeft, ChevronRight, ExternalLink, Trash2, LockOpen, Lock } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { downloadCsv } from "@/lib/textFormat";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const TEAM_CHIP_STYLES = [
  "border-sky-400/45 bg-sky-500/20 text-sky-200",
  "border-amber-400/45 bg-amber-500/20 text-amber-200",
  "border-emerald-400/45 bg-emerald-500/20 text-emerald-200",
  "border-violet-400/45 bg-violet-500/20 text-violet-200",
  "border-rose-400/45 bg-rose-500/20 text-rose-200",
  "border-cyan-400/45 bg-cyan-500/20 text-cyan-200",
  "border-orange-400/45 bg-orange-500/20 text-orange-200",
  "border-fuchsia-400/45 bg-fuchsia-500/20 text-fuchsia-200",
];

function getTeamChipStyle(seed) {
  const str = String(seed || "");
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return TEAM_CHIP_STYLES[Math.abs(h) % TEAM_CHIP_STYLES.length];
}

function getRegistrationStatusStyle(status) {
  if (status === "APPROVED") {
    return {
      card: "border-emerald-500/40 border-l-emerald-400 hover:border-emerald-400/60",
      header: "bg-emerald-950/30 border-emerald-500/20",
      badge: "border-emerald-500/50 bg-emerald-950/60 text-emerald-300",
      label: "APPROVED",
    };
  }
  if (status === "PENDING_VERIFICATION") {
    return {
      card: "border-amber-500/40 border-l-amber-400 hover:border-amber-400/60",
      header: "bg-amber-950/25 border-amber-500/20",
      badge: "border-amber-500/50 bg-amber-950/55 text-amber-200",
      label: "PENDING VERIFICATION",
    };
  }
  if (status === "REJECTED") {
    return {
      card: "border-evidence/50 border-l-rose-400 hover:border-rose-400/65",
      header: "bg-rose-950/30 border-rose-500/20",
      badge: "border-evidence/60 bg-evidence/20 text-evidence-glow",
      label: "REJECTED",
    };
  }
  return {
    card: "border-chalk/25 border-l-zinc-400 hover:border-chalk/40",
    header: "bg-ink/85 border-chalk/15",
    badge: "border-chalk/25 bg-ink text-muted",
    label: "UNPAID",
  };
}

function getTrackBadgeClass(track) {
  const t = String(track || "").toUpperCase();
  if (t === "SOFTWARE") return "border-sky-400/45 bg-sky-950/55 text-sky-200";
  if (t === "HARDWARE") return "border-amber-400/45 bg-amber-950/55 text-amber-200";
  return "border-chalk/20 bg-board text-muted";
}

export default function RegistrationsPanel() {
  const toast = useToast();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [sortBy, setSortBy] = useState("created_desc");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [inspectRow, setInspectRow] = useState(null);
  const [rejectRow, setRejectRow] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [verifyingId, setVerifyingId] = useState(null);
  const [resendingId, setResendingId] = useState(null);
  const [submittingReject, setSubmittingReject] = useState(false);
  const [deleteRow, setDeleteRow] = useState(null);
  const [deletingTeam, setDeletingTeam] = useState(false);
  const [unlockRow, setUnlockRow] = useState(null);
  const [unlockReason, setUnlockReason] = useState("");
  const [unlockCredit, setUnlockCredit] = useState("0");
  const [unlockingTeam, setUnlockingTeam] = useState(false);
  const [rosterUnlockRow, setRosterUnlockRow] = useState(null);
  const [rosterUnlockReason, setRosterUnlockReason] = useState("");
  const [unlockingRoster, setUnlockingRoster] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/registrations", {
        query: { q: search.trim(), paymentStatus, sort: sortBy, page, limit: 25 },
      });
      setRows(res?.items || (Array.isArray(res) ? res : []));
      setTotalPages(Math.max(1, res?.totalPages || res?.meta?.totalPages || 1));
    } catch (err) {
      toast.error(err.message || "Could not load registrations.");
    } finally {
      setLoading(false);
    }
  }, [search, paymentStatus, sortBy, page, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleInspect = async (row) => {
    setInspectRow(row);
    try {
      const detail = await api.get(`/admin/registrations/${row.id}`);
      if (detail) {
        setInspectRow({
          ...row,
          ...(detail.team || {}),
          members: detail.members || [],
        });
      }
    } catch {
      // Keep summary row open if detail fetch fails
    }
  };

  const handleVerify = async (row) => {
    setVerifyingId(row.id);
    try {
      await api.patch(`/admin/registrations/${row.id}/verify`, {
        decision: "APPROVED",
      });
      toast.success(`Payment approved for ${row.teamName || row.name}. Confirmation mail sent.`);
      if (inspectRow?.id === row.id) {
        setInspectRow((prev) =>
          prev
            ? {
                ...prev,
                paymentStatus: "APPROVED",
                stageStatus: prev.stageStatus === "ONBOARDING" ? "REGISTERED" : prev.stageStatus,
                rejectionReason: null,
              }
            : prev
        );
      }
      load();
    } catch (err) {
      toast.error(err.message || "Verification failed.");
    } finally {
      setVerifyingId(null);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectRow) return;
    setSubmittingReject(true);
    try {
      const reason = rejectReason.trim() || "Payment proof could not be verified.";
      await api.patch(`/admin/registrations/${rejectRow.id}/verify`, {
        decision: "REJECTED",
        rejectionReason: reason,
      });
      toast.success("Payment rejected. Rejection mail sent to the team.");
      if (inspectRow?.id === rejectRow.id) {
        setInspectRow((prev) =>
          prev ? { ...prev, paymentStatus: "REJECTED", stageStatus: prev.stageStatus === "OFFLINE_ROUND_SELECTED" ? "OFFLINE_ROUND_SELECTED" : prev.stageStatus, rejectionReason: reason } : prev
        );
      }
      setRejectRow(null);
      setRejectReason("");
      load();
    } catch (err) {
      toast.error(err.message || "Rejection failed.");
    } finally {
      setSubmittingReject(false);
    }
  };

  const openUnlockModal = (row) => {
    const defaultAmt = Math.max(0, Math.floor(Number(row?.amount ?? row?.amountExpectedInr ?? 0) || 0));
    setUnlockRow(row);
    setUnlockCredit(String(defaultAmt));
    setUnlockReason(
      defaultAmt > 0
        ? `Unlocked for roster/payment update with ₹${defaultAmt} previous payment credit.`
        : "Unlocked for roster/payment update."
    );
  };

  const handleUnlockPayment = async (e) => {
    e.preventDefault();
    if (!unlockRow || unlockingTeam) return;
    const reason = unlockReason.trim();
    if (!reason) {
      toast.error("Please enter a reason for unlocking payment.");
      return;
    }
    const deductAmountInr = isSuperAdmin
      ? Math.max(0, Math.floor(Number(unlockCredit) || 0))
      : 0;
    setUnlockingTeam(true);
    try {
      const res = await api.post(`/admin/registrations/${unlockRow.id}/unlock-payment`, {
        reason,
        deductAmountInr,
      });
      toast.success(
        deductAmountInr > 0
          ? `Unlocked ${unlockRow.teamName || unlockRow.name} with ₹${deductAmountInr} credit applied.`
          : `Unlocked ${unlockRow.teamName || unlockRow.name} for roster edits and re-payment.`
      );
      if (inspectRow?.id === unlockRow.id) {
        setInspectRow((prev) =>
          prev
            ? {
                ...prev,
                paymentStatus: "UNPAID",
                stageStatus: res?.stageStatus || prev.stageStatus,
                isRosterLocked: false,
                utr: null,
                utrNumber: null,
                accountHolderName: null,
                payerAccountHolderName: null,
                paymentProofUrl: null,
                paymentScreenshotUrl: null,
                screenshotUrl: null,
                noAdditionalPayment: false,
                creditAmountInr: res?.creditAmountInr ?? deductAmountInr,
                paymentHistory: res?.paymentHistory || prev.paymentHistory || [],
                paymentHistoryCount: res?.paymentHistoryCount ?? (prev.paymentHistory?.length || 0),
              }
            : prev
        );
      }
      setUnlockRow(null);
      setUnlockReason("");
      setUnlockCredit("0");
      await load();
    } catch (err) {
      toast.error(err.message || "Could not unlock team payment.");
    } finally {
      setUnlockingTeam(false);
    }
  };

  const openRosterUnlockModal = (row) => {
    setRosterUnlockRow(row);
    setRosterUnlockReason("Emergency roster unlock requested by team.");
  };

  const handleUnlockRoster = async (e) => {
    e.preventDefault();
    if (!rosterUnlockRow || unlockingRoster) return;
    setUnlockingRoster(true);
    try {
      await api.post(`/admin/registrations/${rosterUnlockRow.id}/unlock-team`, {
        reason: rosterUnlockReason.trim() || "Emergency roster unlock by admin.",
      });
      toast.success(`Team roster unlocked for ${rosterUnlockRow.teamName || rosterUnlockRow.name}.`);
      if (inspectRow?.id === rosterUnlockRow.id) {
        setInspectRow((prev) => (prev ? { ...prev, isRosterLocked: false } : prev));
      }
      setRosterUnlockRow(null);
      setRosterUnlockReason("");
      await load();
    } catch (err) {
      toast.error(err.message || "Could not unlock team roster.");
    } finally {
      setUnlockingRoster(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!deleteRow || deletingTeam) return;
    setDeletingTeam(true);
    try {
      await api.delete(`/superadmin/registrations/${deleteRow.id}`);
      toast.success(`Team "${deleteRow.teamName || deleteRow.name}" deleted from the database.`);
      if (inspectRow?.id === deleteRow.id) setInspectRow(null);
      setDeleteRow(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Could not delete team registration.");
    } finally {
      setDeletingTeam(false);
    }
  };

  const handleResendEmail = async (row) => {
    setResendingId(row.id);
    try {
      await api.post(`/admin/registrations/${row.id}/resend-email`, {});
      toast.success("Confirmation mail resent.");
    } catch (err) {
      toast.error(err.message || "Could not resend confirmation mail.");
    } finally {
      setResendingId(null);
    }
  };

  const exportCsv = () => {
    downloadCsv(
      "moriarty-registrations.csv",
      ["Team", "Code", "Track", "Members", "UTR", "Account Holder", "Amount", "Status"],
      rows.map((r) => [
        r.teamName || r.name,
        r.teamCode || r.code,
        r.track,
        r.memberCount,
        r.utr,
        r.accountHolderName,
        r.amount,
        r.paymentStatus,
      ])
    );
  };

  const inspectProofUrl =
    inspectRow?.paymentProofUrl || inspectRow?.paymentScreenshotUrl || inspectRow?.screenshotUrl || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-chalk">Registrations & Payment Verification</h2>
        <button type="button" onClick={exportCsv} className={buttonClasses("ghost", "gap-1.5 text-xs")}>
          <Download className="size-3.5" /> Export CSV
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by team name, leader, or UTR..."
            className="w-full rounded-sm border border-chalk/20 bg-ink py-2 pl-9 pr-3 text-sm text-chalk"
          />
        </div>
        <select
          value={paymentStatus}
          onChange={(e) => {
            setPaymentStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        >
          <option value="">All Payment Statuses</option>
          <option value="PENDING_VERIFICATION">Pending Verification</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="UNPAID">Unpaid</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value);
            setPage(1);
          }}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        >
          <option value="created_desc">Sort: Latest</option>
          <option value="name_asc">Sort: Name</option>
          <option value="utr_asc">Sort: UTR</option>
        </select>
      </div>

      {loading ? (
        <div className="rounded-md border border-chalk/15 bg-board px-4 py-10 text-center text-sm text-muted">
          Loading...
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-md border border-chalk/15 bg-board px-4 py-10 text-center text-sm text-muted">
          No registrations found.
        </div>
      ) : (
        <div className="space-y-6">
          {rows.map((r) => {
            const st = getRegistrationStatusStyle(r.paymentStatus || "UNPAID");
            const teamName = r.teamName || r.name || "Untitled Team";
            const teamCode = r.teamCode || r.code || "";
            const teamChip = getTeamChipStyle(r.id || teamCode || teamName);
            const initials = teamName
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0])
              .join("")
              .toUpperCase() || "TM";

            return (
              <div
                key={r.id}
                className={`overflow-hidden rounded-md border border-l-4 bg-board shadow-md shadow-black/35 transition ${st.card}`}
              >
                <div className={`flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2.5 ${st.header}`}>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div
                      className={`flex size-8 shrink-0 items-center justify-center rounded-sm border font-display text-xs font-semibold ${teamChip}`}
                    >
                      {initials}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-sm font-semibold text-chalk">{teamName}</p>
                      {teamCode && (
                        <span className="rounded-sm border border-chalk/20 bg-board/80 px-2 py-0.5 font-mono text-[11px] text-tape">
                          {teamCode}
                        </span>
                      )}
                      {r.track && (
                        <span className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${getTrackBadgeClass(r.track)}`}>
                          {r.track}
                        </span>
                      )}
                      {r.isRosterLocked ? (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-500/40 bg-emerald-950/40 px-1.5 py-0.5 font-display text-[10px] uppercase text-emerald-300">
                          <Lock className="size-2.5" /> Locked
                        </span>
                      ) : (
                        <span className="rounded-sm border border-chalk/20 bg-ink px-1.5 py-0.5 font-display text-[10px] uppercase text-muted">
                          Open
                        </span>
                      )}
                      {Number(r.paymentHistoryCount || 0) > 0 && (
                        <span className="rounded-sm border border-amber-400/40 bg-amber-950/40 px-1.5 py-0.5 font-display text-[10px] text-amber-200">
                          {r.paymentHistoryCount} prev
                        </span>
                      )}
                      {Number(r.creditAmountInr || 0) > 0 && (
                        <span className="rounded-sm border border-emerald-500/40 bg-emerald-950/40 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                          −₹{r.creditAmountInr} credit
                        </span>
                      )}
                    </div>
                  </div>

                  <span
                    className={`rounded-sm border px-2.5 py-1 font-display text-[10px] uppercase tracking-wider ${st.badge}`}
                  >
                    {st.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-xs">
                  <div className="grid flex-1 min-w-[260px] gap-3 sm:grid-cols-2">
                    <div>
                      <p className="font-display text-[10px] uppercase tracking-wider text-muted">Leader & Roster</p>
                      <p className="mt-0.5 font-medium text-chalk">
                        {r.leaderName || "—"} ·{" "}
                        <span className="text-muted">
                          {r.memberCount || 1} member{(r.memberCount || 1) === 1 ? "" : "s"}
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="font-display text-[10px] uppercase tracking-wider text-muted">UTR / Account Holder</p>
                      <p className="mt-0.5 font-mono text-chalk">
                        {r.noAdditionalPayment ? "₹0 (Credit Covered)" : r.utr || "—"}
                        {r.amount != null && !r.noAdditionalPayment ? (
                          <span className="ml-2 font-sans text-tape">₹{r.amount}</span>
                        ) : null}
                      </p>
                      <p className="text-muted">
                        {r.noAdditionalPayment ? "No extra payment needed" : r.accountHolderName || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleInspect(r)}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-chalk/20 bg-ink/60 px-2.5 py-1.5 text-xs text-chalk hover:border-tape"
                    >
                      <Eye className="size-3.5" />{" "}
                      {Number(r.paymentHistoryCount || 0) > 0
                        ? `View Proof & History (${r.paymentHistoryCount})`
                        : "View Payment Screenshot"}
                    </button>
                    <button
                      type="button"
                      title="Approve payment & send confirmation mail"
                      disabled={r.paymentStatus === "UNPAID" || verifyingId === r.id}
                      onClick={() => handleVerify(r)}
                      className="rounded-sm border border-emerald-500/50 bg-emerald-950/40 p-1.5 text-emerald-300 hover:bg-emerald-900/50 disabled:opacity-35"
                    >
                      <Check className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Reject payment & send rejection mail"
                      disabled={r.paymentStatus === "UNPAID" || verifyingId === r.id}
                      onClick={() => {
                        setRejectReason("");
                        setRejectRow(r);
                      }}
                      className="rounded-sm border border-evidence/60 bg-evidence/20 p-1.5 text-evidence-glow disabled:opacity-35"
                    >
                      <X className="size-3.5" />
                    </button>
                    {r.isRosterLocked && (
                      <button
                        type="button"
                        title="Emergency: unlock team roster so members can be added or removed"
                        onClick={() => openRosterUnlockModal(r)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-sky-400/60 bg-sky-950/40 px-2.5 py-1.5 text-xs text-sky-200 hover:bg-sky-900/50"
                      >
                        <LockOpen className="size-3.5" /> Unlock Team
                      </button>
                    )}
                    {r.paymentStatus === "APPROVED" && (
                      <button
                        type="button"
                        title="Unlock verified payment & roster so team can edit members and pay again"
                        onClick={() => openUnlockModal(r)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-amber-400/60 bg-amber-950/40 px-2.5 py-1.5 text-xs text-amber-200 hover:bg-amber-900/50"
                      >
                        <LockOpen className="size-3.5" /> Unlock Payment
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={r.paymentStatus !== "APPROVED" || resendingId === r.id}
                      title={
                        r.paymentStatus === "APPROVED"
                          ? "Resend confirmation mail"
                          : "Available after payment is approved"
                      }
                      onClick={() => handleResendEmail(r)}
                      className="whitespace-nowrap rounded-sm border border-chalk/20 bg-ink/60 px-2.5 py-1.5 text-xs text-chalk hover:border-tape disabled:opacity-35"
                    >
                      {resendingId === r.id ? "Sending..." : "Resend Confirmation Mail"}
                    </button>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        title="Delete team registration from database"
                        onClick={() => setDeleteRow(r)}
                        className="rounded-sm border border-evidence/50 bg-evidence/10 p-1.5 text-evidence-glow transition hover:border-evidence hover:bg-evidence/25"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs disabled:opacity-40">
            <ChevronLeft className="size-4" /> Prev
          </button>
          <span className="font-display text-xs text-muted">Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs disabled:opacity-40">
            Next <ChevronRight className="size-4" />
          </button>
        </div>
      )}

      <Modal open={Boolean(inspectRow)} onClose={() => setInspectRow(null)} title="Payment Proof Details">
        {inspectRow && (
          <div className="max-h-[75vh] space-y-3 overflow-y-auto pr-1 text-sm">
            <div className="grid gap-1.5 rounded-sm border border-chalk/10 bg-ink p-3 text-xs sm:grid-cols-2">
              <p className="text-muted">Team: <strong className="text-chalk">{inspectRow.teamName || inspectRow.name} ({inspectRow.teamCode || "—"})</strong></p>
              <p className="text-muted">Track & Stage: <strong className="text-chalk">{inspectRow.track} · {inspectRow.stageStatus}</strong></p>
              <p className="text-muted">
                UTR: <strong className="font-mono text-chalk">{inspectRow.noAdditionalPayment ? "₹0 (Covered by Credit)" : inspectRow.utr || inspectRow.utrNumber || "—"}</strong>
              </p>
              <p className="text-muted">
                Account Holder: <strong className="text-chalk">{inspectRow.noAdditionalPayment ? "Previous Payment Credit" : inspectRow.accountHolderName || inspectRow.payerAccountHolderName || "—"}</strong>
              </p>
              <p className="text-muted">
                Amount: <strong className="text-tape">₹{inspectRow.amount ?? inspectRow.amountExpectedInr ?? "—"}</strong>
                {Number(inspectRow.creditAmountInr || 0) > 0 && (
                  <span className="ml-1.5 text-emerald-300">(−₹{inspectRow.creditAmountInr} credit)</span>
                )}
              </p>
              <p className="text-muted">Status: <span className={`ml-1 inline-block rounded-sm border px-1.5 py-0.5 font-display text-[10px] uppercase ${getRegistrationStatusStyle(inspectRow.paymentStatus || "UNPAID").badge}`}>{getRegistrationStatusStyle(inspectRow.paymentStatus || "UNPAID").label}</span></p>
            </div>

            {inspectRow.rejectionReason && (
              <p className="rounded-sm border border-evidence/40 bg-evidence/15 p-2.5 text-xs text-evidence-glow">
                <strong>Rejection Reason:</strong> {inspectRow.rejectionReason}
              </p>
            )}

            {Array.isArray(inspectRow.members) && inspectRow.members.length > 0 && (
              <div className="rounded-sm border border-chalk/10 bg-ink p-3 text-xs">
                <p className="mb-1.5 font-display uppercase text-tape">Team Members ({inspectRow.members.length})</p>
                <ul className="space-y-1 text-muted">
                  {inspectRow.members.map((m) => (
                    <li key={m.userId || m.id || m.email}>
                      <span className="text-chalk">{m.fullName || m.email}</span> ({m.memberRole || (m.isLeader ? "LEADER" : "MEMBER")}) · {m.college || "—"}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {inspectProofUrl ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display uppercase text-muted">Payment Screenshot</span>
                  <a
                    href={inspectProofUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-tape hover:underline"
                  >
                    Open Full Image <ExternalLink className="size-3" />
                  </a>
                </div>
                <img
                  src={inspectProofUrl}
                  alt="Payment screenshot"
                  className="max-h-80 w-full rounded-sm border border-chalk/15 bg-ink object-contain"
                />
              </div>
            ) : inspectRow.noAdditionalPayment ? (
              <p className="rounded-sm border border-emerald-500/40 bg-emerald-950/25 p-3 text-xs text-emerald-200">
                Re-submitted with <strong>₹0 additional payment</strong> (fully covered by ₹{inspectRow.creditAmountInr || 0} Superadmin credit from previous payment below).
              </p>
            ) : (
              <p className="text-xs text-muted">No payment screenshot uploaded yet.</p>
            )}

            {Array.isArray(inspectRow.paymentHistory) && inspectRow.paymentHistory.length > 0 && (
              <div className="space-y-2.5 rounded-sm border border-amber-400/35 bg-amber-950/15 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-xs uppercase tracking-wider text-amber-300">
                    Previous Payment History ({inspectRow.paymentHistory.length})
                  </p>
                  <span className="text-[11px] text-muted">Archived across unlocks &amp; rejections</span>
                </div>
                <div className="space-y-2.5">
                  {inspectRow.paymentHistory
                    .slice()
                    .reverse()
                    .map((h, idx) => (
                      <div key={`${h.attemptNumber || idx}-${h.archivedAt || idx}`} className="rounded-sm border border-chalk/15 bg-ink p-3 text-xs">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-chalk/10 pb-1.5">
                          <span className="font-display text-chalk">Attempt #{h.attemptNumber || inspectRow.paymentHistory.length - idx}</span>
                          <span className="rounded-sm border border-amber-400/40 bg-amber-950/40 px-2 py-0.5 font-display text-[10px] uppercase text-amber-200">
                            {h.previousStatus || "PREVIOUS"}
                            {Number(h.creditGrantedInr || 0) > 0 ? ` · −₹${h.creditGrantedInr} credit` : ""}
                          </span>
                        </div>
                        <div className="grid gap-1 sm:grid-cols-2">
                          <p className="text-muted">UTR: <strong className="font-mono text-chalk">{h.noAdditionalPayment ? "₹0 (Credit)" : h.utr || "—"}</strong></p>
                          <p className="text-muted">Account Holder: <strong className="text-chalk">{h.accountHolderName || "—"}</strong></p>
                          <p className="text-muted">Amount: <strong className="text-tape">₹{h.amount ?? 0}</strong>{h.teamSizeSnapshot ? ` (${h.teamSizeSnapshot} member${h.teamSizeSnapshot === 1 ? "" : "s"})` : ""}</p>
                          <p className="text-muted">Archived: <span className="text-chalk">{h.archivedAt ? new Date(h.archivedAt).toLocaleString() : "—"}</span></p>
                        </div>
                        {h.reason && (
                          <p className="mt-1.5 rounded-sm border border-chalk/10 bg-board px-2.5 py-1.5 text-[11px] text-amber-100/90">
                            <strong>Note:</strong> {h.reason}
                          </p>
                        )}
                        {h.paymentProofUrl && (
                          <div className="mt-2 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-display uppercase text-muted">Previous Screenshot</span>
                              <a
                                href={h.paymentProofUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-tape hover:underline"
                              >
                                Open Full Image <ExternalLink className="size-3" />
                              </a>
                            </div>
                            <img
                              src={h.paymentProofUrl}
                              alt={`Previous payment proof #${h.attemptNumber || idx + 1}`}
                              className="max-h-48 w-full rounded-sm border border-chalk/15 bg-board object-contain"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {inspectRow.paymentStatus !== "UNPAID" && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-chalk/10 pt-3">
                {inspectRow.paymentStatus !== "APPROVED" && (
                  <button
                    type="button"
                    disabled={verifyingId === inspectRow.id}
                    onClick={() => handleVerify(inspectRow)}
                    className={buttonClasses("primary", "gap-1.5 text-xs")}
                  >
                    <Check className="size-3.5" /> Approve & Verify Team
                  </button>
                )}
                {inspectRow.paymentStatus === "APPROVED" && (
                  <button
                    type="button"
                    onClick={() => openUnlockModal(inspectRow)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-amber-400/60 bg-amber-950/40 px-4 py-2 font-display text-xs text-amber-200 hover:bg-amber-900/50"
                  >
                    <LockOpen className="size-3.5" /> Unlock Payment & Roster
                  </button>
                )}
                <button
                  type="button"
                  disabled={verifyingId === inspectRow.id}
                  onClick={() => {
                    setRejectReason("");
                    setRejectRow(inspectRow);
                  }}
                  className={buttonClasses("ghost", "gap-1.5 border-evidence/50 text-xs text-evidence-glow")}
                >
                  <X className="size-3.5" /> Reject Payment
                </button>
              </div>
            )}

            {isSuperAdmin && (
              <div className="flex justify-end border-t border-chalk/10 pt-3">
                <button
                  type="button"
                  onClick={() => setDeleteRow(inspectRow)}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-evidence/50 bg-evidence/15 px-3 py-1.5 font-display text-xs text-evidence-glow transition hover:bg-evidence/25"
                >
                  <Trash2 className="size-3.5" /> Delete Team from Database
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(unlockRow)}
        onClose={() => !unlockingTeam && setUnlockRow(null)}
        title="Unlock Verified Payment & Roster"
      >
        {unlockRow && (
          <form onSubmit={handleUnlockPayment} className="space-y-4 text-xs">
            <p className="text-chalk/90">
              Unlocking <strong className="text-tape">{unlockRow.teamName || unlockRow.name}</strong> archives their current verified payment proof (UTR, amount, and screenshot) into <strong>Previous Payment History</strong>, unlocks their team roster, and lets the leader submit a new payment.
            </p>
            {isSuperAdmin && (
              <div className="space-y-2 rounded-sm border border-tape/40 bg-board p-3.5">
                <label className="block font-display text-xs uppercase text-tape">
                  Deduct Custom Amount (₹) — Superadmin Credit
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={unlockCredit}
                  onChange={(e) => setUnlockCredit(e.target.value)}
                  className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 font-mono text-sm text-chalk"
                />
                <p className="text-[11px] text-muted">
                  Next dynamic QR = max(0, (New Members × Fee) − Deducted Amount). If ₹0 (same or fewer members), the leader can re-submit directly without paying.
                </p>
              </div>
            )}
            <div>
              <label className="mb-1 block uppercase text-muted">Reason for Unlocking *</label>
              <textarea
                rows={3}
                required
                value={unlockReason}
                onChange={(e) => setUnlockReason(e.target.value)}
                placeholder="Reason for unlocking payment & roster..."
                className="w-full rounded-sm border border-chalk/20 bg-ink p-3 text-sm text-chalk"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={unlockingTeam}
                onClick={() => setUnlockRow(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={unlockingTeam}
                className="rounded-sm border border-amber-400/60 bg-amber-500/20 px-4 py-2 font-display text-xs text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
              >
                {unlockingTeam ? "Unlocking..." : "Confirm Unlock Payment & Roster"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(rosterUnlockRow)}
        onClose={() => !unlockingRoster && setRosterUnlockRow(null)}
        title="Emergency Unlock Team Roster"
      >
        {rosterUnlockRow && (
          <form onSubmit={handleUnlockRoster} className="space-y-4 text-xs">
            <p className="text-chalk/90">
              Unlock the team roster for <strong className="text-tape">{rosterUnlockRow.teamName || rosterUnlockRow.name}</strong>? Members will temporarily be able to join, leave, or be removed by the leader until the team is locked again. Their PPT submission and round stage remain untouched.
            </p>
            <div>
              <label className="mb-1 block uppercase text-muted">Emergency Reason *</label>
              <textarea
                rows={3}
                required
                value={rosterUnlockReason}
                onChange={(e) => setRosterUnlockReason(e.target.value)}
                placeholder="Reason for emergency team unlock..."
                className="w-full rounded-sm border border-chalk/20 bg-ink p-3 text-sm text-chalk"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={unlockingRoster}
                onClick={() => setRosterUnlockRow(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={unlockingRoster}
                className="rounded-sm border border-sky-400/60 bg-sky-500/20 px-4 py-2 font-display text-xs text-sky-200 hover:bg-sky-500/30 disabled:opacity-50"
              >
                {unlockingRoster ? "Unlocking..." : "Confirm Unlock Team"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(rejectRow)} onClose={() => setRejectRow(null)} title="Reject Payment">
        <form onSubmit={handleReject} className="space-y-4">
          <p className="text-xs text-muted">
            Rejecting payment for <strong className="text-chalk">{rejectRow?.teamName || rejectRow?.name}</strong> will automatically send a rejection email to all team members and unlock their roster.
          </p>
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejection (shown to team leader)..."
            className="w-full rounded-sm border border-chalk/20 bg-ink p-3 text-sm text-chalk"
          />
          <button type="submit" disabled={submittingReject} className={buttonClasses("primary", "w-full text-xs")}>
            {submittingReject ? "Rejecting..." : "Confirm Rejection"}
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteRow)}
        onClose={() => !deletingTeam && setDeleteRow(null)}
        title="Delete Team Registration"
      >
        {deleteRow && (
          <div className="space-y-4 text-sm">
            <p className="text-chalk/90">
              Permanently delete team <strong className="text-chalk">{deleteRow.teamName || deleteRow.name}</strong>{" "}
              {deleteRow.teamCode ? <span className="font-mono text-xs text-tape">({deleteRow.teamCode})</span> : null} from the database?
            </p>
            <p className="rounded-sm border border-evidence/40 bg-evidence/10 p-3 text-xs text-muted">
              This permanently removes the team registration, payment record, PPT submission, judge scores, and leaderboard entry. Member accounts remain intact and are unlinked so they can create or join another team.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingTeam}
                onClick={() => setDeleteRow(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingTeam}
                onClick={handleDeleteTeam}
                className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
              >
                <Trash2 className="size-3.5" /> {deletingTeam ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
