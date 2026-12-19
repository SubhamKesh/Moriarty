import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Users,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

function statusBadgeClass(status) {
  if (status === "APPROVED") return "border-emerald-500/50 bg-emerald-950/50 text-emerald-300";
  if (status === "PENDING_VERIFICATION") return "border-amber-500/50 bg-amber-950/40 text-tape";
  if (status === "REJECTED") return "border-evidence/60 bg-evidence/20 text-evidence-glow";
  return "border-chalk/20 bg-board text-muted";
}

export default function UserProfilesPanel() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [groupBy, setGroupBy] = useState("TEAM"); // TEAM | COLLEGE | PAYMENT
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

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
    const map = new Map();
    for (const u of users) {
      let key;
      let title;
      let subtitle = "";

      if (groupBy === "TEAM") {
        if (u.teamId) {
          key = `team-${u.teamId}`;
          title = u.teamName || `Team #${u.teamId}`;
          subtitle = `${u.teamCode || "—"} · ${u.track || "—"}`;
        } else {
          key = "team-unassigned";
          title = "Unassigned Participants (No Team Yet)";
          subtitle = "Users who have not created or joined a team";
        }
      } else if (groupBy === "COLLEGE") {
        const college = (u.college || u.collegeName || "").trim() || "College Not Provided";
        key = `college-${college.toLowerCase()}`;
        title = college;
      } else {
        const st = u.paymentStatus || "UNPAID";
        key = `pay-${st}`;
        title = `Payment Status: ${st}`;
      }

      if (!map.has(key)) {
        map.set(key, { key, title, subtitle, members: [] });
      }
      map.get(key).members.push(u);
    }
    return Array.from(map.values());
  }, [users, groupBy]);

  const activeUser = detail?.user || detail?.profile || detail?.account || null;
  const activeTeam = detail?.team || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-chalk">User Details & Payment Status</h2>
          <p className="mt-0.5 text-xs text-muted">
            Participant details and current payment status.
          </p>
        </div>
        <div className="flex items-center gap-1.5 rounded-sm border border-chalk/15 bg-ink p-1 text-xs">
          {[
            { id: "TEAM", label: "By Team" },
            { id: "COLLEGE", label: "By College" },
            { id: "PAYMENT", label: "By Payment" },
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

      <div className="relative max-w-md">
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

      {groups.length === 0 ? (
        <div className="rounded-sm border border-chalk/15 bg-board px-4 py-10 text-center text-sm text-muted">
          No user details found.
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((grp) => (
            <div key={grp.key} className="overflow-hidden rounded-sm border border-chalk/15 bg-board">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-chalk/15 bg-ink px-4 py-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Users className="size-4 text-tape" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm text-chalk">{grp.title}</span>
                      <span className="rounded-sm bg-board px-2 py-0.5 text-[11px] text-muted">
                        {grp.members.length} member{grp.members.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {grp.subtitle && (
                      <p className="mt-0.5 text-xs text-muted">{grp.subtitle}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-chalk/10 bg-ink/40 font-display uppercase text-muted">
                    <tr>
                      <th className="px-4 py-2.5">Participant</th>
                      <th className="px-4 py-2.5">College</th>
                      <th className="px-4 py-2.5">WhatsApp</th>
                      {groupBy !== "TEAM" && <th className="px-4 py-2.5">Team</th>}
                      <th className="px-4 py-2.5">Payment Status</th>
                      <th className="px-4 py-2.5 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-chalk/10">
                    {grp.members.map((u) => {
                      const paymentStatus = u.paymentStatus || "UNPAID";
                      return (
                        <tr key={u.id} className="hover:bg-ink/30">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {u.profilePhotoUrl && (
                                <img src={u.profilePhotoUrl} alt={u.fullName} className="size-8 rounded-full object-cover" />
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
                          <td className="px-4 py-3">{u.whatsappJoined ? "Joined" : "No"}</td>
                          {groupBy !== "TEAM" && (
                            <td className="px-4 py-3">
                              <p className="text-chalk">{u.teamName || "No team"}</p>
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
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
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

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title="User Details">
        {detail && (
          <div className="max-h-[75vh] space-y-4 overflow-y-auto pr-1 text-sm">
            {activeUser && (
              <div className="flex items-center gap-3">
                {activeUser.profilePhotoUrl && (
                  <img
                    src={activeUser.profilePhotoUrl}
                    alt={activeUser.fullName}
                    className="size-12 rounded-full object-cover"
                  />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-chalk">{activeUser.fullName || "—"}</p>
                    {activeUser.isLeader && (
                      <span className="rounded-sm bg-evidence/20 px-1.5 py-0.5 font-display text-[10px] uppercase text-tape">
                        Team Leader
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted">{activeUser.email}</p>
                  <p className="text-xs text-muted">
                    {activeUser.college || activeUser.collegeName || "No college"}
                  </p>
                </div>
              </div>
            )}

            {activeUser && (
              <div className="grid gap-2 rounded-sm border border-chalk/10 bg-ink p-3 text-xs text-muted sm:grid-cols-2">
                <p>Track: <span className="text-chalk">{activeUser.selectedTrack || activeTeam?.track || "—"}</span></p>
                <p>Onboarding Step: <span className="text-chalk">{activeUser.onboardingStep || "—"}</span></p>
                <p>WhatsApp Channel: <span className="text-chalk">{activeUser.whatsappJoined ? "Joined" : "Not joined"}</span></p>
                <p>Email Verified: <span className="text-chalk">{activeUser.emailVerifiedAt ? "Yes" : "No"}</span></p>
              </div>
            )}

            {activeTeam ? (
              <div className="space-y-3 rounded-sm border border-chalk/15 bg-ink p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display uppercase text-tape">Team & Payment Status</p>
                  <span className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${statusBadgeClass(activeTeam.paymentStatus || "UNPAID")}`}>
                    {activeTeam.paymentStatus || "UNPAID"}
                  </span>
                </div>

                <div className="grid gap-1.5 sm:grid-cols-2">
                  <p className="text-muted">Team: <span className="text-chalk">{activeTeam.teamName} ({activeTeam.teamCode})</span></p>
                  <p className="text-muted">Track & Stage: <span className="text-chalk">{activeTeam.track} · {activeTeam.stageStatus}</span></p>
                </div>

                {Array.isArray(activeTeam.members) && activeTeam.members.length > 0 && (
                  <div className="border-t border-chalk/10 pt-2">
                    <p className="mb-1.5 font-display uppercase text-muted">Team Roster ({activeTeam.members.length})</p>
                    <ul className="space-y-1 text-muted">
                      {activeTeam.members.map((m) => (
                        <li key={m.id}>
                          <span className="text-chalk">{m.fullName}</span> ({m.memberRole}) · {m.email}
                        </li>
                      ))}
                    </ul>
                  </div>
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
