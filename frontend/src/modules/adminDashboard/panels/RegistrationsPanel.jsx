import { useCallback, useEffect, useState } from "react";
<<<<<<< HEAD
import { Check, X, Download, Mail, Eye, Search, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
=======
import { Check, X, Download, Mail, Eye, Search } from "lucide-react";
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
import { api } from "@/lib/apiClient";
import { downloadCsv } from "@/lib/textFormat";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function RegistrationsPanel() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
<<<<<<< HEAD
  const [paymentStatus, setPaymentStatus] = useState("");
  const [sortBy, setSortBy] = useState("created_desc");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
=======
  const [sortBy, setSortBy] = useState("createdAt");
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
  const [loading, setLoading] = useState(true);
  const [inspectRow, setInspectRow] = useState(null);
  const [rejectRow, setRejectRow] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/registrations", {
<<<<<<< HEAD
        query: { q: search.trim(), paymentStatus, sort: sortBy, page, limit: 25 },
=======
        query: { search: search.trim(), sortBy },
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
      });
      setRows(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load registrations.");
    } finally {
      setLoading(false);
    }
<<<<<<< HEAD
  }, [search, paymentStatus, sortBy, page, toast]);
=======
  }, [search, sortBy, toast]);
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240

  useEffect(() => {
    load();
  }, [load]);

  const handleVerify = async (row) => {
    try {
      await api.post(`/admin/registrations/${row.id}/verify`, {});
      toast.success(`Verified payment for ${row.teamName || row.name}`);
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
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectRow) return;
    try {
<<<<<<< HEAD
      const reason = rejectReason.trim() || "Payment proof could not be verified.";
      await api.patch(`/admin/registrations/${rejectRow.id}/verify`, {
        decision: "REJECTED",
        rejectionReason: reason,
=======
      await api.post(`/admin/registrations/${rejectRow.id}/reject`, {
        reason: rejectReason.trim() || "Payment proof could not be verified.",
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
      });
      toast.success("Payment rejected and participant notified.");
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
    }
  };

  const handleResendEmail = async (row) => {
    try {
      await api.post(`/admin/registrations/${row.id}/resend-email`, {});
      toast.success("Confirmation email resent.");
    } catch (err) {
      toast.error(err.message || "Could not resend email.");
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
            onChange={(e) => setSearch(e.target.value)}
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
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        >
          <option value="createdAt">Sort: Latest</option>
          <option value="name">Sort: Name</option>
          <option value="utr">Sort: UTR</option>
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
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        title="Inspect proof"
                        onClick={() => setInspectRow(r)}
                        className="rounded-sm border border-chalk/20 p-1.5 text-chalk hover:border-tape"
                      >
                        <Eye className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Verify payment"
                        disabled={r.paymentStatus === "UNPAID"}
                        onClick={() => handleVerify(r)}
                        className="rounded-sm border border-emerald-500/50 bg-emerald-950/40 p-1.5 text-emerald-300 hover:bg-emerald-900/50 disabled:opacity-35"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Reject payment"
                        disabled={r.paymentStatus === "UNPAID"}
                        onClick={() => setRejectRow(r)}
                        className="rounded-sm border border-evidence/60 bg-evidence/20 p-1.5 text-evidence-glow disabled:opacity-35"
                      >
                        <X className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Resend confirmation email"
                        onClick={() => handleResendEmail(r)}
                        className="rounded-sm border border-chalk/20 p-1.5 text-muted hover:text-chalk"
                      >
                        <Mail className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(inspectRow)} onClose={() => setInspectRow(null)} title="Payment Proof Details">
        {inspectRow && (
<<<<<<< HEAD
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
                    onClick={() => handleVerify(inspectRow)}
                    className={buttonClasses("primary", "gap-1.5 text-xs")}
                  >
                    <Check className="size-3.5" /> Approve & Verify Team
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRejectRow(inspectRow)}
                  className={buttonClasses("ghost", "gap-1.5 border-evidence/50 text-xs text-evidence-glow")}
                >
                  <X className="size-3.5" /> Reject Payment
                </button>
              </div>
=======
          <div className="space-y-3 text-sm">
            <p><strong>Team:</strong> {inspectRow.teamName || inspectRow.name}</p>
            <p><strong>UTR:</strong> {inspectRow.utr || "—"}</p>
            <p><strong>Account Holder:</strong> {inspectRow.accountHolderName || "—"}</p>
            <p><strong>Amount:</strong> ₹{inspectRow.amount || "—"}</p>
            {inspectRow.screenshotUrl && (
              <img
                src={inspectRow.screenshotUrl}
                alt="Payment screenshot"
                className="max-h-80 w-full rounded-sm border border-chalk/15 object-contain"
              />
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
            )}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(rejectRow)} onClose={() => setRejectRow(null)} title="Reject Payment">
        <form onSubmit={handleReject} className="space-y-4">
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejection (shown to team leader)..."
            className="w-full rounded-sm border border-chalk/20 bg-ink p-3 text-sm text-chalk"
          />
          <button type="submit" className={buttonClasses("primary", "w-full text-xs")}>
            Confirm Rejection
          </button>
        </form>
      </Modal>
    </div>
  );
}
