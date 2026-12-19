import { useCallback, useEffect, useState } from "react";
import { Check, X, Download, Eye, Search, ChevronLeft, ChevronRight, ExternalLink, Trash2 } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { downloadCsv } from "@/lib/textFormat";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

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
          prev ? { ...prev, paymentStatus: "REJECTED", stageStatus: "ONBOARDING", rejectionReason: reason } : prev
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

      <div className="overflow-x-auto rounded-sm border border-chalk/15">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-chalk/15 bg-ink font-display uppercase text-tape">
            <tr>
              <th className="px-4 py-3">Team / Leader</th>
              <th className="px-4 py-3">Track</th>
              <th className="px-4 py-3">UTR / Account Holder</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-chalk/10 bg-board">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">Loading...</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">No registrations found.</td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-ink/40">
                  <td className="px-4 py-3">
                    <p className="font-medium text-chalk">{r.teamName || r.name}</p>
                    <p className="text-muted">{r.leaderName} · {r.memberCount || 1} member(s)</p>
                  </td>
                  <td className="px-4 py-3 text-muted">{r.track}</td>
                  <td className="px-4 py-3">
                    <p className="font-mono text-chalk">{r.utr || "—"}</p>
                    <p className="text-muted">{r.accountHolderName || "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-sm border border-chalk/20 px-2 py-0.5 font-display uppercase text-tape">
                      {r.paymentStatus || "UNPAID"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleInspect(r)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-chalk/20 px-2.5 py-1.5 text-xs text-chalk hover:border-tape"
                      >
                        <Eye className="size-3.5" /> View Payment Screenshot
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
                      <button
                        type="button"
                        disabled={r.paymentStatus !== "APPROVED" || resendingId === r.id}
                        title={
                          r.paymentStatus === "APPROVED"
                            ? "Resend confirmation mail"
                            : "Available after payment is approved"
                        }
                        onClick={() => handleResendEmail(r)}
                        className="whitespace-nowrap rounded-sm border border-chalk/20 px-2.5 py-1.5 text-xs text-chalk hover:border-tape disabled:opacity-35"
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
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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
              <p className="text-muted">UTR: <strong className="font-mono text-chalk">{inspectRow.utr || inspectRow.utrNumber || "—"}</strong></p>
              <p className="text-muted">Account Holder: <strong className="text-chalk">{inspectRow.accountHolderName || inspectRow.payerAccountHolderName || "—"}</strong></p>
              <p className="text-muted">Amount: <strong className="text-tape">₹{inspectRow.amount ?? inspectRow.amountExpectedInr ?? "—"}</strong></p>
              <p className="text-muted">Status: <strong className="text-tape">{inspectRow.paymentStatus || "UNPAID"}</strong></p>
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
            ) : (
              <p className="text-xs text-muted">No payment screenshot uploaded yet.</p>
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
