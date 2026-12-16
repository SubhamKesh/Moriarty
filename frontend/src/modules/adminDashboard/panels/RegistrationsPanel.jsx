import { useCallback, useEffect, useState } from "react";
import { Check, X, Download, Mail, Eye, Search } from "lucide-react";
import { api } from "@/lib/apiClient";
import { downloadCsv } from "@/lib/textFormat";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function RegistrationsPanel() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [loading, setLoading] = useState(true);
  const [inspectRow, setInspectRow] = useState(null);
  const [rejectRow, setRejectRow] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/registrations", {
        query: { search: search.trim(), sortBy },
      });
      setRows(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load registrations.");
    } finally {
      setLoading(false);
    }
  }, [search, sortBy, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleVerify = async (row) => {
    try {
      await api.post(`/admin/registrations/${row.id}/verify`, {});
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
      await api.post(`/admin/registrations/${rejectRow.id}/reject`, {
        reason: rejectReason.trim() || "Payment proof could not be verified.",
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
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by team name, leader, or UTR..."
            className="w-full rounded-sm border border-chalk/20 bg-ink py-2 pl-9 pr-3 text-sm text-chalk"
          />
        </div>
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
                      {r.paymentStatus || "PENDING"}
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

      <Modal open={Boolean(inspectRow)} onClose={() => setInspectRow(null)} title="Payment Proof Details">
        {inspectRow && (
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
