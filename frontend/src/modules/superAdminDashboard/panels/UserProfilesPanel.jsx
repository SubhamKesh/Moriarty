import { useCallback, useEffect, useState } from "react";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";

export default function UserProfilesPanel() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/superadmin/users", {
        query: { page, limit: 25, search: search.trim() },
      });
      setUsers(res?.items || (Array.isArray(res) ? res : []));
      setTotalPages(Math.max(1, res?.totalPages || 1));
    } catch (err) {
      toast.error(err.message);
    }
  }, [page, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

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
            </tr>
          </thead>
          <tbody className="divide-y divide-chalk/10 bg-board">
            {users.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted">No user profiles found.</td>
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
    </div>
  );
}
