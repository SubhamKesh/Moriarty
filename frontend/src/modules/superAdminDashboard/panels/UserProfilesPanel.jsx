<<<<<<< HEAD
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Check,
  X,
  Users,
  ExternalLink,
  Mail,
} from "lucide-react";
=======
import { useCallback, useEffect, useState } from "react";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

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
<<<<<<< HEAD
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null); // { teamId, teamName }
  const [rejectReason, setRejectReason] = useState("");
  const [verifyingTeamId, setVerifyingTeamId] = useState(null);
=======
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240

  const load = useCallback(async () => {
    try {
      const res = await api.get("/superadmin/users", {
<<<<<<< HEAD
        query: { page, limit: 50, q: search.trim() },
=======
        query: { page, limit: 25, search: search.trim() },
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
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

<<<<<<< HEAD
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

  const handleApproveTeam = async (teamId, teamName) => {
    if (!teamId) return;
    setVerifyingTeamId(teamId);
    try {
      await api.patch(`/admin/registrations/${teamId}/verify`, {
        decision: "APPROVED",
      });
      toast.success(`Payment approved for ${teamName || `Team #${teamId}`}.`);
      if (detail?.team?.id === teamId) {
        setDetail((prev) =>
          prev
            ? {
                ...prev,
                team: {
                  ...prev.team,
                  paymentStatus: "APPROVED",
                  stageStatus: prev.team.stageStatus === "ONBOARDING" ? "REGISTERED" : prev.team.stageStatus,
                  rejectionReason: null,
                },
              }
            : prev
        );
      }
      load();
    } catch (err) {
      toast.error(err.message || "Could not approve payment.");
    } finally {
      setVerifyingTeamId(null);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectTarget?.teamId) return;
    setVerifyingTeamId(rejectTarget.teamId);
    try {
      const reason = rejectReason.trim() || "Payment proof could not be verified.";
      await api.patch(`/admin/registrations/${rejectTarget.teamId}/verify`, {
        decision: "REJECTED",
        rejectionReason: reason,
      });
      toast.success(`Payment rejected for ${rejectTarget.teamName || "team"} and members notified.`);
      if (detail?.team?.id === rejectTarget.teamId) {
        setDetail((prev) =>
          prev
            ? {
                ...prev,
                team: {
                  ...prev.team,
                  paymentStatus: "REJECTED",
                  stageStatus: "ONBOARDING",
                  rejectionReason: reason,
                },
              }
            : prev
        );
      }
      setRejectTarget(null);
      setRejectReason("");
      load();
    } catch (err) {
      toast.error(err.message || "Could not reject payment.");
    } finally {
      setVerifyingTeamId(null);
    }
  };

  const handleResendEmail = async (teamId) => {
    try {
      await api.post(`/admin/registrations/${teamId}/resend-email`, {});
      toast.success("Status email resent to team members.");
    } catch (err) {
      toast.error(err.message || "Could not resend email.");
    }
  };

  const groups = useMemo(() => {
    const map = new Map();
    for (const u of users) {
      let key;
      let title;
      let subtitle = "";
      let teamMeta = null;

      if (groupBy === "TEAM") {
        if (u.teamId) {
          key = `team-${u.teamId}`;
          title = u.teamName || `Team #${u.teamId}`;
          subtitle = `${u.teamCode || "—"} · ${u.track || "—"}`;
          teamMeta = {
            teamId: u.teamId,
            teamName: u.teamName,
            teamCode: u.teamCode,
            track: u.track,
            paymentStatus: u.paymentStatus || "UNPAID",
            stageStatus: u.stageStatus || "ONBOARDING",
            utr: u.utr || u.utrNumber,
            accountHolderName: u.accountHolderName || u.payerAccountHolderName,
            amount: u.amount ?? u.amountExpectedInr,
            screenshotUrl: u.paymentProofUrl || u.paymentScreenshotUrl || u.screenshotUrl,
          };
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
        map.set(key, { key, title, subtitle, teamMeta, members: [] });
      }
      map.get(key).members.push(u);
    }
    return Array.from(map.values());
  }, [users, groupBy]);

  const activeUser = detail?.user || detail?.profile || detail?.account || null;
  const activeTeam = detail?.team || null;
  const activeProofUrl =
    activeTeam?.paymentProofUrl ||
    activeTeam?.paymentScreenshotUrl ||
    activeTeam?.screenshotUrl ||
    null;

=======
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-chalk">User Profiles & Payment Details</h2>
          <p className="mt-0.5 text-xs text-muted">
            Participants grouped by team with direct payment proof inspection and verification controls.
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
          placeholder="Search by name, email, college, team, or UTR..."
          className="w-full rounded-sm border border-chalk/20 bg-ink py-2 pl-9 pr-3 text-sm text-chalk"
        />
      </div>

<<<<<<< HEAD
      {groups.length === 0 ? (
        <div className="rounded-sm border border-chalk/15 bg-board px-4 py-10 text-center text-sm text-muted">
          No user profiles found.
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((grp) => {
            const tm = grp.teamMeta;
            const canReview = tm && tm.paymentStatus !== "UNPAID";
            return (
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
                        {tm && (
                          <span
                            className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${statusBadgeClass(tm.paymentStatus)}`}
                          >
                            {tm.paymentStatus}
                          </span>
                        )}
=======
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
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
                      </div>
                      {grp.subtitle && (
                        <p className="mt-0.5 text-xs text-muted">
                          {grp.subtitle}
                          {tm?.utr ? ` · UTR: ${tm.utr}` : ""}
                          {tm?.amount ? ` · ₹${tm.amount}` : ""}
                          {tm?.accountHolderName ? ` · Payer: ${tm.accountHolderName}` : ""}
                        </p>
                      )}
                    </div>
<<<<<<< HEAD
                  </div>

                  {tm && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={loadingDetail}
                        onClick={() => inspectUser(grp.members[0].id)}
                        className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-chalk hover:border-tape"
                      >
                        <Eye className="size-3.5" /> View Proof
                      </button>
                      {canReview && tm.paymentStatus !== "APPROVED" && (
                        <button
                          type="button"
                          disabled={verifyingTeamId === tm.teamId}
                          onClick={() => handleApproveTeam(tm.teamId, tm.teamName)}
                          className="inline-flex items-center gap-1 rounded-sm border border-emerald-500/50 bg-emerald-950/40 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-900/50 disabled:opacity-40"
                        >
                          <Check className="size-3.5" /> Approve
                        </button>
                      )}
                      {canReview && (
                        <button
                          type="button"
                          disabled={verifyingTeamId === tm.teamId}
                          onClick={() => {
                            setRejectReason("");
                            setRejectTarget({ teamId: tm.teamId, teamName: tm.teamName });
                          }}
                          className="inline-flex items-center gap-1 rounded-sm border border-evidence/60 bg-evidence/20 px-2.5 py-1 text-xs text-evidence-glow disabled:opacity-40"
                        >
                          <X className="size-3.5" /> Reject
                        </button>
                      )}
                      {(tm.paymentStatus === "APPROVED" || tm.paymentStatus === "REJECTED") && (
                        <button
                          type="button"
                          onClick={() => handleResendEmail(tm.teamId)}
                          title="Resend confirmation email"
                          className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2 py-1 text-xs text-muted hover:text-chalk"
                        >
                          <Mail className="size-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-chalk/10 bg-ink/40 font-display uppercase text-muted">
                      <tr>
                        <th className="px-4 py-2.5">Participant</th>
                        <th className="px-4 py-2.5">College & Phone</th>
                        <th className="px-4 py-2.5">WhatsApp</th>
                        {groupBy !== "TEAM" && <th className="px-4 py-2.5">Team & Payment</th>}
                        <th className="px-4 py-2.5 text-right">Profile</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-chalk/10">
                      {grp.members.map((u) => (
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
                            <p className="text-muted">{u.phone || "No phone"}</p>
                          </td>
                          <td className="px-4 py-3">{u.whatsappJoined ? "Joined" : "No"}</td>
                          {groupBy !== "TEAM" && (
                            <td className="px-4 py-3">
                              <p className="text-chalk">{u.teamName || "No team"}</p>
                              <p className="text-tape">
                                {u.paymentStatus || "UNPAID"} {u.utr ? `· ${u.utr}` : ""}
                              </p>
                            </td>
                          )}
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
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
=======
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
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240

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
<<<<<<< HEAD

      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title="Participant & Payment Dossier">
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
                    {activeUser.phone || "No phone"} · {activeUser.college || activeUser.collegeName || "No college"}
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
                  <p className="font-display uppercase text-tape">Team & Payment Verification</p>
                  <span className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${statusBadgeClass(activeTeam.paymentStatus)}`}>
                    {activeTeam.paymentStatus}
                  </span>
                </div>

                <div className="grid gap-1.5 sm:grid-cols-2">
                  <p className="text-muted">Team: <span className="text-chalk">{activeTeam.teamName} ({activeTeam.teamCode})</span></p>
                  <p className="text-muted">Track & Stage: <span className="text-chalk">{activeTeam.track} · {activeTeam.stageStatus}</span></p>
                  <p className="text-muted">UTR Number: <span className="font-mono text-chalk">{activeTeam.utr || activeTeam.utrNumber || "—"}</span></p>
                  <p className="text-muted">Payer Name: <span className="text-chalk">{activeTeam.accountHolderName || activeTeam.payerAccountHolderName || "—"}</span></p>
                  <p className="text-muted">Expected Amount: <span className="text-tape">₹{activeTeam.amount ?? activeTeam.amountExpectedInr ?? "—"}</span></p>
                  <p className="text-muted">Submitted At: <span className="text-chalk">{activeTeam.paymentSubmittedAt ? new Date(activeTeam.paymentSubmittedAt).toLocaleString() : "—"}</span></p>
                </div>

                {activeTeam.rejectionReason && (
                  <p className="rounded-sm border border-evidence/40 bg-evidence/15 p-2 text-evidence-glow">
                    <strong>Rejection Reason:</strong> {activeTeam.rejectionReason}
                  </p>
                )}

                {activeProofUrl ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display uppercase text-muted">Payment Screenshot</span>
                      <a
                        href={activeProofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-tape hover:underline"
                      >
                        Open Full Image <ExternalLink className="size-3" />
                      </a>
                    </div>
                    <img
                      src={activeProofUrl}
                      alt="Payment proof screenshot"
                      className="max-h-80 w-full rounded-sm border border-chalk/15 bg-board object-contain"
                    />
                  </div>
                ) : (
                  <p className="text-muted">No payment screenshot uploaded yet.</p>
                )}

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

                {activeTeam.paymentStatus !== "UNPAID" && (
                  <div className="flex flex-wrap justify-end gap-2 border-t border-chalk/10 pt-3">
                    {activeTeam.paymentStatus !== "APPROVED" && (
                      <button
                        type="button"
                        disabled={verifyingTeamId === activeTeam.id}
                        onClick={() => handleApproveTeam(activeTeam.id, activeTeam.teamName)}
                        className={buttonClasses("primary", "gap-1.5 text-xs")}
                      >
                        <Check className="size-3.5" /> Approve & Verify Team
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={verifyingTeamId === activeTeam.id}
                      onClick={() => {
                        setRejectReason("");
                        setRejectTarget({ teamId: activeTeam.id, teamName: activeTeam.teamName });
                      }}
                      className={buttonClasses("ghost", "gap-1.5 border-evidence/50 text-xs text-evidence-glow")}
                    >
                      <X className="size-3.5" /> Reject Payment
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted">Not currently registered in any team.</p>
            )}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(rejectTarget)} onClose={() => setRejectTarget(null)} title="Reject Team Payment">
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          <p className="text-xs text-muted">
            Rejecting payment for <strong className="text-chalk">{rejectTarget?.teamName}</strong> will unlock their roster and notify all members by email.
          </p>
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejection (e.g. UTR mismatch, blurry screenshot, wrong amount)..."
            className="w-full rounded-sm border border-chalk/20 bg-ink p-3 text-sm text-chalk"
          />
          <button type="submit" disabled={Boolean(verifyingTeamId)} className={buttonClasses("primary", "w-full text-xs")}>
            Confirm Rejection
          </button>
        </form>
      </Modal>
=======
>>>>>>> 321a81109b8dc1580bfd680e4199ea2126317240
    </div>
  );
}
