import { useCallback, useEffect, useState } from "react";
import { Check, X, Download, Mail, Eye, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/lib/apiClient";
import { downloadCsv } from "@/lib/textFormat";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function RegistrationsPanel() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("created_desc");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [inspectRow, setInspectRow] = useState(null);
  const [rejectRow, setRejectRow] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/registrations", {
        query: { q: search.trim(), sort: sortBy, page, limit: 25 },
      });
      setRows(res?.items || (Array.isArray(res) ? res : []));
      setTotalPages(Math.max(1, res?.totalPages || res?.meta?.totalPages || 1));
    } catch (err) {
      toast.error(err.message || "Could not load registrations.");
    } finally {
      setLoading(false);
    }
  }, [search, sortBy, page, toast]);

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
    try {
      await api.patch(`/admin/registrations/${row.id}/verify`, {
        decision: "APPROVED",
      });
      toast.success(`Verified payment for ${row.teamName || row.name}`);
      load();
    } catch (err) {
      toast.error(err.message || "Verification failed.");
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectRow) return;
    try {
      await api.patch(`/admin/registrations/${rejectRow.id}/verify`, {
        decision: "REJECTED",
        rejectionReason: rejectReason.trim() || "Payment proof could not be verified.",
      });
      toast.success("Payment rejected and participant notified.");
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
                      {r.paymentStatus || "PENDING"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        title="Inspect proof"
                        onClick={() => handleInspect(r)}
                        className="rounded-sm border border-chalk/20 p-1.5 text-chalk hover:border-tape"
                      >
                        <Eye className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Verify payment"
                        onClick={() => handleVerify(r)}
                        className="rounded-sm border border-emerald-500/50 bg-emerald-950/40 p-1.5 text-emerald-300 hover:bg-emerald-900/50"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Reject payment"
                        onClick={() => setRejectRow(r)}
                        className="rounded-sm border border-evidence/60 bg-evidence/20 p-1.5 text-evidence-glow"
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
          <div className="space-y-3 text-sm">
            <p><strong>Team:</strong> {inspectRow.teamName || inspectRow.name} ({inspectRow.teamCode || "—"})</p>
            <p><strong>UTR:</strong> {inspectRow.utr || "—"}</p>
            <p><strong>Account Holder:</strong> {inspectRow.accountHolderName || "—"}</p>
            <p><strong>Amount:</strong> ₹{inspectRow.amount ?? "—"}</p>
            {Array.isArray(inspectRow.members) && inspectRow.members.length > 0 && (
              <div className="rounded-sm border border-chalk/10 bg-ink p-3 text-xs">
                <p className="mb-1.5 font-display uppercase text-tape">Team Members</p>
                <ul className="space-y-1 text-muted">
                  {inspectRow.members.map((m) => (
                    <li key={m.userId || m.id || m.email}>
                      <span className="text-chalk">{m.fullName || m.email}</span> ({m.memberRole}) · {m.college || "—"}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(inspectRow.screenshotUrl || inspectRow.paymentScreenshotUrl) && (
              <img
                src={inspectRow.screenshotUrl || inspectRow.paymentScreenshotUrl}
                alt="Payment screenshot"
                className="max-h-80 w-full rounded-sm border border-chalk/15 object-contain"
              />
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
