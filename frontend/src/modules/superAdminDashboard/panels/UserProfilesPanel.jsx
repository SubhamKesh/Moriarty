import { useCallback, useEffect, useState } from "react";
import { Search, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { api } from "@/lib/apiClient";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

export default function UserProfilesPanel() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/superadmin/users", {
        query: { page, limit: 25, q: search.trim() },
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

  return (
    <div className="space-y-5">
      <h2 className="font-display text-2xl text-chalk">User Profiles & Payment Details</h2>
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search users by name, email, college..."
          className="w-full rounded-sm border border-chalk/20 bg-ink py-2 pl-9 pr-3 text-sm text-chalk"
        />
      </div>

      <div className="overflow-x-auto rounded-sm border border-chalk/15">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-chalk/15 bg-ink font-display uppercase text-tape">
            <tr>
              <th className="px-4 py-3">Participant</th>
              <th className="px-4 py-3">College</th>
              <th className="px-4 py-3">WhatsApp</th>
              <th className="px-4 py-3">Team & Payment</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-chalk/10 bg-board">
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">No user profiles found.</td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {u.profilePhotoUrl && (
                        <img src={u.profilePhotoUrl} alt={u.fullName} className="size-8 rounded-full object-cover" />
                      )}
                      <div>
                        <p className="font-medium text-chalk">{u.fullName || "—"}</p>
                        <p className="text-muted">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">{u.college || "—"}</td>
                  <td className="px-4 py-3">{u.whatsappJoined ? "Joined" : "No"}</td>
                  <td className="px-4 py-3">
                    <p className="text-chalk">{u.teamName || "No team"}</p>
                    <p className="text-tape">{u.paymentStatus || "UNPAID"} {u.utr ? `· ${u.utr}` : ""}</p>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={loadingDetail}
                      onClick={() => inspectUser(u.id)}
                      className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-chalk hover:border-tape"
                    >
                      <Eye className="size-3.5" /> View
                    </button>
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

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title="Participant Full Profile">
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              {detail.profile?.profilePhotoUrl && (
                <img src={detail.profile.profilePhotoUrl} alt={detail.profile.fullName} className="size-12 rounded-full object-cover" />
              )}
              <div>
                <p className="font-medium text-chalk">{detail.profile?.fullName || detail.account?.fullName || "—"}</p>
                <p className="text-xs text-muted">{detail.account?.email}</p>
                <p className="text-xs text-muted">{detail.profile?.phone || "No phone"} · {detail.profile?.college || "No college"}</p>
              </div>
            </div>

            {detail.profile && (
              <div className="grid gap-2 rounded-sm border border-chalk/10 bg-ink p-3 text-xs text-muted sm:grid-cols-2">
                <p>Course: <span className="text-chalk">{detail.profile.course || "—"}</span></p>
                <p>Branch: <span className="text-chalk">{detail.profile.branch || "—"}</span></p>
                <p>Year: <span className="text-chalk">{detail.profile.yearOfStudy || "—"}</span></p>
                <p>WhatsApp: <span className="text-chalk">{detail.profile.whatsappJoined ? "Joined" : "Not joined"}</span></p>
              </div>
            )}

            {detail.team ? (
              <div className="space-y-2 rounded-sm border border-chalk/10 bg-ink p-3 text-xs">
                <p className="font-display uppercase text-tape">Team & Payment</p>
                <p className="text-chalk">{detail.team.teamName} ({detail.team.teamCode}) · {detail.team.track}</p>
                <p className="text-muted">Stage: {detail.team.stageStatus} · Payment: <span className="text-tape">{detail.team.paymentStatus}</span></p>
                {detail.team.utr && <p className="text-muted">UTR: <span className="text-chalk">{detail.team.utr}</span></p>}
                {detail.team.paymentScreenshotUrl && (
                  <img src={detail.team.paymentScreenshotUrl} alt="Payment proof" className="mt-2 max-h-56 rounded-sm border border-chalk/15 object-contain" />
                )}
              </div>
            ) : (
              <p className="text-xs text-muted">Not currently registered in any team.</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
