import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Copy,
  Check,
  CreditCard,
  FileUp,
  Users,
  UserMinus,
  ShieldCheck,
  LogOut,
  TriangleAlert,
  UserPlus,
  PlusCircle,
  Trophy,
  Sparkles,
  MapPin,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import Modal from "@/components/ui/Modal";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { TEAM_STAGES } from "@/lib/constants";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function UserDashboard() {
  const { user, refreshAuth } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState("");
  const [pptSubmittedModal, setPptSubmittedModal] = useState(null);

  // Leave / disband team state
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Join / create team state when user is stashed or not in a team
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamTrack, setNewTeamTrack] = useState(user?.selectedTrack || "SOFTWARE");
  const [creating, setCreating] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/user/dashboard");
      setData(res);
      if (res?.user?.selectedTrack) {
        setNewTeamTrack(res.user.selectedTrack);
      }
    } catch (err) {
      toast.error(err.message || "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (loading || !data?.team) return;
    const pptSubmitted = location.state?.pptSubmitted || null;
    const notice = location.state?.paymentNotice || "";
    const status = String(data.team.paymentStatus || data.team.payment_status || "UNPAID").toUpperCase();
    const stg = String(data.team.stage || data.team.round_stage || "ONBOARDING").toUpperCase();
    if (pptSubmitted) {
      setPptSubmittedModal(pptSubmitted);
      navigate(location.pathname, { replace: true, state: {} });
    } else if (notice) {
      setPaymentNotice(notice);
      setPaymentModalOpen(true);
      navigate(location.pathname, { replace: true, state: {} });
    } else if (stg === "ONBOARDING" || status === "PENDING_VERIFICATION" || status === "REJECTED") {
      setPaymentModalOpen(true);
    }
  }, [loading, data, location.state, location.pathname, navigate]);

  const team = data?.team || null;
  const members = team?.members || [];
  const memberCount = members.length || 1;
  const isSolo = memberCount === 1;
  const isLeader = Boolean(team?.isLeader ?? (team?.leaderId === user?.id));
  const paymentStatus = String(team?.paymentStatus || team?.payment_status || "UNPAID").toUpperCase();
  const isPaymentSubmittedOrPaid =
    paymentStatus === "PENDING_VERIFICATION" ||
    paymentStatus === "APPROVED" ||
    paymentStatus === "VERIFIED";
  const isRosterLocked = Boolean(team?.isRosterLocked || team?.is_roster_locked || isPaymentSubmittedOrPaid);
  const isPaidVerified = paymentStatus === "APPROVED" || paymentStatus === "VERIFIED";
  const stage = String(team?.stage || team?.round_stage || "ONBOARDING").toUpperCase();

  const finalResultsPublished = Boolean(team?.finalResultsPublished);
  const myFinalRank = team?.myFinalRank ?? null;
  const isRound2NotSelected = stage === "NOT_SELECTED" || stage === "SECOND_ROUND_NOT_SELECTED";
  const isOfflineNotSelected = stage === "OFFLINE_ROUND_NOT_SELECTED";

  const stageOrderMap = {
    ONBOARDING: 0,
    REGISTERED: 1,
    FIRST_ROUND: 2,
    SECOND_ROUND_SELECTED: 3,
    SECOND_ROUND_NOT_SELECTED: 3,
    NOT_SELECTED: 3,
    OFFLINE_ROUND_SELECTED: 4,
    OFFLINE_ROUND_NOT_SELECTED: 4,
  };
  const currentStageIndex = finalResultsPublished ? 5 : (stageOrderMap[stage] ?? 0);

  const handleKickMember = async (memberId, memberName) => {
    if (isRosterLocked) return;
    if (!window.confirm(`Remove ${memberName || "this member"} from your team?`)) return;
    try {
      await api.post(`/teams/members/${memberId}/remove`, {});
      toast.success("Member removed and team notified by email.");
      await Promise.all([loadDashboard(), refreshAuth?.()]);
    } catch (err) {
      toast.error(err.message || "Could not update team roster.");
    }
  };

  const handleLeaveTeam = async () => {
    if (isRosterLocked) return;
    setLeaving(true);
    try {
      const res = await api.post("/user/team/leave", {});
      setLeaveModalOpen(false);
      if (res?.disbanded) {
        toast.success(
          res.stashedMemberCount > 0
            ? `Team disbanded. ${res.stashedMemberCount} teammate(s) were unassigned and notified by email.`
            : "Team disbanded. You can now join or create a new team."
        );
      } else {
        toast.success("You have left the team. Your former teammates were notified by email.");
      }
      await Promise.all([loadDashboard(), refreshAuth?.()]);
    } catch (err) {
      toast.error(err.message || "Could not leave team.");
    } finally {
      setLeaving(false);
    }
  };

  const handleJoinTeam = async (e) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(cleaned)) {
      toast.error("Please enter a valid 8-character team join code.");
      return;
    }
    setJoining(true);
    try {
      await api.post("/user/team/join", { teamCode: cleaned });
      toast.success("Joined team! Your teammates have been notified by email.");
      setJoinCode("");
      await Promise.all([loadDashboard(), refreshAuth?.()]);
    } catch (err) {
      toast.error(err.message || "Could not join team.");
    } finally {
      setJoining(false);
    }
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    const trimmed = newTeamName.trim();
    if (trimmed.length < 2) {
      toast.error("Team name must be at least 2 characters.");
      return;
    }
    setCreating(true);
    try {
      await api.post("/user/team/create", {
        teamName: trimmed,
        track: newTeamTrack,
      });
      toast.success(`Team "${trimmed}" created!`);
      setNewTeamName("");
      await Promise.all([loadDashboard(), refreshAuth?.()]);
    } catch (err) {
      toast.error(err.message || "Could not create team.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-ink pt-24 pb-20">
        <Container>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-display text-xs uppercase tracking-[0.25em] text-tape">
                {!team
                  ? "Unassigned Participant"
                  : isSolo
                    ? "Solo Participant Dashboard"
                    : "Team Dashboard"}
              </p>
              <h1 className="mt-1 font-display text-3xl text-chalk">
                {team?.name || user?.fullName || "Your Investigation Hub"}
              </h1>
            </div>
            {team?.track && (
              <span className="rounded-sm border border-evidence/50 bg-evidence/15 px-3 py-1 font-display text-xs uppercase text-chalk">
                {team.track} Track · {isSolo ? "Solo (1)" : `Team (${memberCount}/5)`}
              </span>
            )}
          </div>

          {loading ? (
            <p className="py-12 text-center font-display text-sm text-muted">Loading dashboard...</p>
          ) : !team ? (
            <div className="space-y-6">
              <div className="rounded-sm border border-tape/40 bg-board p-6">
                <div className="flex items-start gap-3">
                  <TriangleAlert className="mt-0.5 size-5 shrink-0 text-tape" />
                  <div>
                    <h2 className="font-display text-lg text-chalk">You Are Not Currently in a Team</h2>
                    <p className="mt-1 text-sm text-muted">
                      You can join an existing unpaid team with an 8-character join code, or create a new team below. You can freely leave or switch teams until payment is submitted.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <form
                  onSubmit={handleJoinTeam}
                  className="space-y-4 rounded-sm border border-[#c8b183]/25 bg-board p-6"
                >
                  <h3 className="flex items-center gap-2 font-display text-lg text-chalk">
                    <UserPlus className="size-5 text-tape" /> Join Existing Team
                  </h3>
                  <p className="text-xs text-muted">
                    Enter the 8-character join code shared by a team leader (must match your track or be an unpaid team).
                  </p>
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="e.g. X8KQ4L5W"
                    className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 font-display text-sm uppercase tracking-widest text-chalk focus:border-tape focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={joining}
                    className={buttonClasses("primary", "w-full text-xs disabled:opacity-60")}
                  >
                    {joining ? "Joining..." : "Join Team"}
                  </button>
                </form>

                <form
                  onSubmit={handleCreateTeam}
                  className="space-y-4 rounded-sm border border-[#c8b183]/25 bg-board p-6"
                >
                  <h3 className="flex items-center gap-2 font-display text-lg text-chalk">
                    <PlusCircle className="size-5 text-tape" /> Create New Team
                  </h3>
                  <p className="text-xs text-muted">
                    Start a new team as Team Leader and share your generated join code with teammates.
                  </p>
                  <input
                    type="text"
                    maxLength={120}
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="Team Name"
                    className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none"
                  />
                  <select
                    value={newTeamTrack}
                    onChange={(e) => setNewTeamTrack(e.target.value)}
                    className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none"
                  >
                    <option value="SOFTWARE">SOFTWARE Track</option>
                    <option value="HARDWARE">HARDWARE Track</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creating}
                    className={buttonClasses("ghost", "w-full text-xs disabled:opacity-60")}
                  >
                    {creating ? "Creating..." : "Create Team"}
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* 6-Step Stage Stepper */}
              <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-sm uppercase tracking-wider text-tape">
                    Hackathon Progress
                  </h2>
                  <span className="text-[11px] text-muted">
                    Click Steps 4–6 once unlocked to open your round page
                  </span>
                </div>
                <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  {TEAM_STAGES.map((s, idx) => {
                    const isFailedStep =
                      (idx === 3 && isRound2NotSelected) ||
                      (idx === 4 && isOfflineNotSelected);
                    const reached =
                      idx === 5
                        ? finalResultsPublished
                        : idx <= currentStageIndex && !isFailedStep && !(idx > 3 && isRound2NotSelected) && !(idx > 4 && isOfflineNotSelected);
                    const label = isFailedStep ? "Not Selected" : s.label;
                    const clickable = Boolean(s.route) && (idx < 3 ? false : reached || isFailedStep || (idx === 5 && finalResultsPublished));
                    const cardClass = `block rounded-sm border px-3.5 py-3 text-xs transition ${
                      isFailedStep
                        ? "border-evidence bg-evidence/20 text-evidence-glow"
                        : reached
                          ? "border-emerald-500/50 bg-emerald-950/30 text-emerald-300"
                          : "border-chalk/10 bg-ink text-muted"
                    } ${clickable ? "hover:border-tape cursor-pointer" : ""}`;

                    return (
                      <li key={s.key}>
                        {clickable ? (
                          <Link to={s.route} className={cardClass}>
                            <span className="font-display">Step {idx + 1}</span>
                            <p className="mt-1 font-medium">{label}</p>
                          </Link>
                        ) : (
                          <div className={cardClass}>
                            <span className="font-display">Step {idx + 1}</span>
                            <p className="mt-1 font-medium">{label}</p>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Steps 4, 5, 6 Quick Access Cards */}
              {(currentStageIndex >= 3 || finalResultsPublished) && (
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="flex flex-col justify-between rounded-sm border border-[#c8b183]/25 bg-board p-5">
                    <div>
                      <h3 className="flex items-center gap-2 font-display text-sm text-chalk">
                        <Sparkles className="size-4 text-tape" /> Step 4 · Round 2 (Online Eval)
                      </h3>
                      <p className="mt-1.5 text-xs text-muted">
                        {isRound2NotSelected
                          ? "View your Round 1 result dispatch."
                          : "Open your congratulations dispatch, online evaluation link, and demo video."}
                      </p>
                    </div>
                    <div className="mt-4">
                      <Link to="/round-2" className={buttonClasses("ghost", "text-xs")}>
                        Open Round 2 Page
                      </Link>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-sm border border-[#c8b183]/25 bg-board p-5">
                    <div>
                      <h3 className="flex items-center gap-2 font-display text-sm text-chalk">
                        <MapPin className="size-4 text-tape" /> Step 5 · Offline Round (GCETTB)
                      </h3>
                      <p className="mt-1.5 text-xs text-muted">
                        {stage === "OFFLINE_ROUND_SELECTED"
                          ? "You are invited to GCETTB! View summons & campus directions."
                          : isOfflineNotSelected || isRound2NotSelected
                            ? "View your Offline Round status update."
                            : "Unlocks after Round 2 online evaluation."}
                      </p>
                    </div>
                    <div className="mt-4">
                      <Link to="/offline-round" className={buttonClasses("ghost", "text-xs")}>
                        Open Offline Round Page
                      </Link>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-sm border border-[#c8b183]/25 bg-board p-5">
                    <div>
                      <h3 className="flex items-center gap-2 font-display text-sm text-chalk">
                        <Trophy className="size-4 text-tape" /> Step 6 · Final Results
                      </h3>
                      <p className="mt-1.5 text-xs text-muted">
                        {finalResultsPublished
                          ? myFinalRank
                            ? `Final results are live! Your team ranked #${myFinalRank}.`
                            : "Final Top 20 Leaderboard & podium winners are now live!"
                          : "Unlocks when Super Admin publishes the final leaderboard."}
                      </p>
                    </div>
                    <div className="mt-4">
                      <Link
                        to="/final-results"
                        className={buttonClasses(finalResultsPublished ? "primary" : "ghost", "text-xs")}
                      >
                        {finalResultsPublished ? "View Final Leaderboard" : "Check Final Results"}
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* Payment & PPT Action Cards */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col justify-between rounded-sm border border-[#c8b183]/25 bg-board p-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 font-display text-lg text-chalk">
                        <CreditCard className="size-5 text-tape" /> Registration Payment
                      </h2>
                      <button
                        type="button"
                        onClick={() => setPaymentModalOpen(true)}
                        className="rounded-sm border border-tape/50 bg-tape/10 px-2.5 py-0.5 font-display text-[11px] uppercase text-tape hover:bg-tape/20"
                      >
                        {paymentStatus.replace(/_/g, " ")}
                      </button>
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      {isPaidVerified
                        ? "Your payment has been verified. You are fully registered!"
                        : isLeader
                          ? "Scan your team-size UPI QR code and submit payment proof to lock your registration. Payments are non-refundable."
                          : "Your team leader handles payment for the entire team. Check live payment status anytime."}
                    </p>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    {paymentStatus === "PENDING_VERIFICATION" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentNotice("ALREADY_PENDING");
                          setPaymentModalOpen(true);
                        }}
                        className="inline-flex items-center justify-center rounded-sm border border-tape/70 bg-tape/15 px-4 py-2.5 font-display text-xs font-semibold uppercase tracking-wider text-chalk transition hover:bg-tape/25"
                      >
                        View Payment Status (Pending)
                      </button>
                    ) : (
                      <Link to="/payment" className={buttonClasses("primary", "text-xs")}>
                        {isLeader ? (isPaidVerified ? "View Payment Receipt" : "Proceed to Payment") : "Check Payment Status"}
                      </Link>
                    )}
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded-sm border border-[#c8b183]/25 bg-board p-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 font-display text-lg text-chalk">
                        <FileUp className="size-5 text-tape" /> First Round PPT Submission
                      </h2>
                      {team?.pptSubmitted && (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                          <ShieldCheck className="size-4" /> Submitted
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      Max 15 MB (.pdf, .ppt, .pptx) and up to 6 pages. No template or file-naming format required—state your theme inside the PPT.
                    </p>
                  </div>
                  <div className="mt-5">
                    {isPaidVerified ? (
                      <Link to="/submit-ppt" className={buttonClasses("primary", "text-xs")}>
                        {team?.pptSubmitted ? "View / Replace PPT" : "Upload PPT"}
                      </Link>
                    ) : (
                      <span className="inline-block rounded-sm border border-chalk/15 bg-ink px-3.5 py-2 text-xs text-muted">
                        Unlocks automatically once payment is verified
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Team Roster */}
              <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 font-display text-lg text-chalk">
                    <Users className="size-5 text-tape" />
                    {isSolo ? "Participant Profile" : `Team Roster (${memberCount}/5)`}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {team?.code && !isRosterLocked && memberCount < 5 && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(team.code);
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 2000);
                        }}
                        className="inline-flex items-center gap-2 rounded-sm border border-tape/40 bg-ink px-3 py-1.5 font-display text-xs text-tape"
                      >
                        Join Code: {team.code}
                        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      </button>
                    )}
                    {!isRosterLocked && (
                      <button
                        type="button"
                        onClick={() => setLeaveModalOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-evidence/50 bg-evidence/15 px-3 py-1.5 font-display text-xs text-evidence-glow hover:bg-evidence/25"
                      >
                        <LogOut className="size-3.5" />
                        {isLeader ? "Leave & Disband Team" : "Leave Team"}
                      </button>
                    )}
                    {isRosterLocked && (
                      <span className="text-xs text-muted">Roster locked after payment submission</span>
                    )}
                  </div>
                </div>

                <ul className="mt-5 divide-y divide-chalk/10">
                  {members.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-4 py-3">
                      <div className="flex items-center gap-3">
                        {m.profilePhotoUrl ? (
                          <img
                            src={m.profilePhotoUrl}
                            alt={m.fullName}
                            className="size-10 rounded-full object-cover ring-1 ring-tape/40"
                          />
                        ) : (
                          <div className="grid size-10 place-items-center rounded-full bg-ink font-display text-sm text-tape">
                            {(m.fullName || "U")[0]}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-medium text-chalk">
                            {m.fullName || m.email}
                            {m.isLeader && (
                              <span className="ml-2 rounded-sm bg-tape/20 px-1.5 py-0.5 text-[10px] uppercase text-tape">
                                Leader
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted">{m.college || m.email}</p>
                        </div>
                      </div>

                      {!isRosterLocked && isLeader && !m.isLeader && (
                        <button
                          type="button"
                          onClick={() => handleKickMember(m.id, m.fullName || m.email)}
                          className="inline-flex items-center gap-1 text-xs text-evidence-glow hover:underline"
                        >
                          <UserMinus className="size-3.5" /> Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </Container>
      </main>

      <Modal
        open={paymentModalOpen}
        onClose={() => {
          setPaymentModalOpen(false);
          setPaymentNotice("");
        }}
        title="Registration Payment Status"
      >
        <div className="space-y-4 text-sm text-chalk/85">
          <div className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink px-4 py-3">
            <span className="text-xs uppercase tracking-wider text-muted">Current Status</span>
            <span
              className={`rounded-sm border px-2.5 py-1 font-display text-xs uppercase ${
                isPaidVerified
                  ? "border-emerald-500/50 bg-emerald-950/40 text-emerald-300"
                  : paymentStatus === "PENDING_VERIFICATION"
                    ? "border-tape/60 bg-tape/15 text-tape"
                    : paymentStatus === "REJECTED"
                      ? "border-evidence/60 bg-evidence/20 text-evidence-glow"
                      : "border-evidence/50 bg-[#240b0d] text-evidence-glow"
              }`}
            >
              {paymentStatus.replace(/_/g, " ")}
            </span>
          </div>

          {paymentStatus === "PENDING_VERIFICATION" ? (
            <div className="space-y-2">
              {paymentNotice === "ALREADY_PENDING" && (
                <div className="flex items-start gap-2 rounded-sm border border-tape/50 bg-tape/10 p-3 text-xs text-chalk">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-tape" />
                  <p>
                    You have already submitted payment proof. You were redirected back to prevent a duplicate payment.
                  </p>
                </div>
              )}
              <p className="text-sm text-chalk">
                Your payment proof has been received and is currently <strong className="text-tape">Pending Verification</strong>.
              </p>
              <p className="text-xs text-muted">
                Please do not pay again. Manual verification takes approximately 1 week—once verified, you will receive a confirmation email and your PPT upload will unlock automatically.
              </p>
            </div>
          ) : paymentStatus === "REJECTED" ? (
            <p className="text-sm text-evidence-glow">
              Your previous payment submission was rejected. Please proceed to the payment page to re-submit valid proof.
            </p>
          ) : isPaidVerified ? (
            <p className="text-sm text-emerald-300">
              Your registration payment has been verified. Your team is fully registered and PPT submission is unlocked.
            </p>
          ) : (
            <p className="text-sm text-muted">
              {isLeader
                ? "Your team registration payment is currently UNPAID. Complete the UPI payment and submit proof to lock your team and unlock PPT submission."
                : "Your team registration payment is currently UNPAID. Your team leader needs to complete payment for the team."}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setPaymentModalOpen(false);
                setPaymentNotice("");
              }}
              className={buttonClasses("ghost", "text-xs")}
            >
              Close
            </button>
            {isLeader && paymentStatus !== "PENDING_VERIFICATION" && !isPaidVerified && (
              <Link
                to="/payment"
                onClick={() => setPaymentModalOpen(false)}
                className={buttonClasses("primary", "text-xs")}
              >
                Proceed to Payment
              </Link>
            )}
          </div>
        </div>
      </Modal>

      <Modal
        open={leaveModalOpen}
        onClose={() => !leaving && setLeaveModalOpen(false)}
        title={isLeader ? "Leave & Disband Team?" : "Leave Team?"}
      >
        <div className="space-y-4 text-sm text-chalk/85">
          {isLeader ? (
            <>
              <div className="flex items-start gap-2.5 rounded-sm border border-evidence/50 bg-[#240b0d] p-3.5 text-xs text-chalk">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-evidence-glow" />
                <p>
                  Because you are the <strong>Team Leader</strong>, leaving will{" "}
                  <strong>disband "{team?.name}"</strong> and unassign{" "}
                  {memberCount > 1
                    ? `all ${memberCount - 1} other team member(s)`
                    : "your solo team"}
                  .
                </p>
              </div>
              <p className="text-xs text-muted">
                All teammates will be notified by email and can immediately join another team or create a new one from their dashboard.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              Are you sure you want to leave <strong className="text-chalk">{team?.name}</strong>? Your teammates will be notified by email, and you will be able to join another team or create your own before payment.
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={leaving}
              onClick={() => setLeaveModalOpen(false)}
              className={buttonClasses("ghost", "text-xs")}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={leaving}
              onClick={handleLeaveTeam}
              className="rounded-sm border border-evidence bg-evidence px-4 py-2 font-display text-xs uppercase tracking-wider text-chalk hover:opacity-90 disabled:opacity-60"
            >
              {leaving ? "Leaving..." : isLeader ? "Confirm Disband & Leave" : "Confirm Leave"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(pptSubmittedModal)}
        onClose={() => setPptSubmittedModal(null)}
        title={`${pptSubmittedModal?.fileTypeLabel || "PPT"} Submitted Successfully`}
      >
        {pptSubmittedModal && (
          <div className="space-y-4 text-sm text-chalk/85">
            <div className="rounded-sm border border-emerald-500/40 bg-emerald-950/30 p-3.5 text-emerald-200">
              <p className="font-medium">
                Your {pptSubmittedModal.fileTypeLabel} has been submitted successfully!
              </p>
              {pptSubmittedModal.fileName && (
                <p className="mt-1 text-xs text-emerald-300/85">
                  File: {pptSubmittedModal.fileName}
                  {pptSubmittedModal.pageCount ? ` · ${pptSubmittedModal.pageCount} page${pptSubmittedModal.pageCount === 1 ? "" : "s"}` : ""}
                </p>
              )}
            </div>
            <p className="text-sm text-muted">
              Please wait for the First Round evaluation results. Your dashboard will be updated as soon as results are announced.
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPptSubmittedModal(null)}
                className={buttonClasses("primary", "text-xs")}
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
