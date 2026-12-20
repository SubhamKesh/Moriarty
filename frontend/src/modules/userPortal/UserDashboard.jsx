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
  Lock,
  ExternalLink,
  PlayCircle,
  PartyPopper,
  HeartHandshake,
  Crown,
  Award,
  XCircle,
  Gift,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import Modal from "@/components/ui/Modal";
import ConfettiBackdrop from "@/components/ui/ConfettiBackdrop";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { TEAM_STAGES } from "@/lib/constants";
import { parseYouTubeUrl } from "@/lib/youtube";
import { buttonClasses } from "@/components/ui/buttonStyles";
import ReferralDashboardModal from "@/modules/userPortal/ReferralDashboardModal";

function getPodiumLabel(rank, track) {
  const trackPrefix = track ? `${track} Track · ` : "";
  if (rank === 1) return `${trackPrefix}1st Place — Champion`;
  if (rank === 2) return `${trackPrefix}2nd Place — 1st Runner-Up`;
  if (rank === 3) return `${trackPrefix}3rd Place — 2nd Runner-Up`;
  return `${trackPrefix}Rank #${rank}`;
}

export default function UserDashboard() {
  const { user, refreshAuth } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [roundStage, setRoundStage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState("");
  const [pptSubmittedModal, setPptSubmittedModal] = useState(null);
  const [demoVideoModalOpen, setDemoVideoModalOpen] = useState(false);
  const [referralOpen, setReferralOpen] = useState(false);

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
      const [dashRes, stageRes] = await Promise.allSettled([
        api.get("/user/dashboard"),
        api.get("/user/round-stage"),
      ]);

      if (dashRes.status === "fulfilled") {
        setData(dashRes.value);
        if (dashRes.value?.user?.selectedTrack) {
          setNewTeamTrack(dashRes.value.user.selectedTrack);
        }
      } else {
        throw dashRes.reason;
      }

      if (stageRes.status === "fulfilled") {
        setRoundStage(stageRes.value);
      } else {
        setRoundStage(null);
      }
    } catch (err) {
      toast.error(err?.message || "Could not load dashboard.");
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
    const status = String(
      data.team.paymentStatus || data.team.payment_status || "UNPAID"
    ).toUpperCase();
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
  const isLeader = Boolean(team?.isLeader ?? team?.leaderId === user?.id);
  const paymentStatus = String(
    team?.paymentStatus || team?.payment_status || "UNPAID"
  ).toUpperCase();
  const isPaymentSubmittedOrPaid =
    paymentStatus === "PENDING_VERIFICATION" ||
    paymentStatus === "APPROVED" ||
    paymentStatus === "VERIFIED";
  const isRosterLocked = Boolean(
    team?.isRosterLocked || team?.is_roster_locked || isPaymentSubmittedOrPaid
  );
  const isPaidVerified = paymentStatus === "APPROVED" || paymentStatus === "VERIFIED";
  const stage = String(team?.stage || team?.round_stage || "ONBOARDING").toUpperCase();

  const finalResultsPublished = Boolean(
    team?.finalResultsPublished || roundStage?.step6?.published
  );
  const isRound2Selected = stage === "SECOND_ROUND_SELECTED";
  const isRound2NotSelected = stage === "NOT_SELECTED" || stage === "SECOND_ROUND_NOT_SELECTED";
  const isOfflineSelected = stage === "OFFLINE_ROUND_SELECTED";
  const isOfflineNotSelected = stage === "OFFLINE_ROUND_NOT_SELECTED";

  // Step 6 (Final Results) only applies to teams that actually qualified for the Offline Finale.
  // Never promote ONBOARDING / REGISTERED / FIRST_ROUND / eliminated teams to Step 6 just because
  // final_results_published is globally enabled.
  const showStep6 = finalResultsPublished && isOfflineSelected;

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
  const currentStageIndex = showStep6 ? 5 : (stageOrderMap[stage] ?? 0);

  // Hide Registration Payment & First Round PPT Submission only once this team reaches Step 4+
  const hidePreSelectionCards = currentStageIndex >= 3;

  const step4 = roundStage?.step4 || null;
  const step5 = roundStage?.step5 || null;
  const step6 = roundStage?.step6 || null;

  const yt = step4?.demoVideoUrl ? parseYouTubeUrl(step4.demoVideoUrl) : null;
  const demoEmbedSrc = yt ? `https://www.youtube.com/embed/${yt.videoId}?rel=0` : null;

  const showConfetti =
    !loading &&
    Boolean(team) &&
    ((showStep6 && Boolean(step6?.isTopThree)) ||
      (!showStep6 && (isOfflineSelected || isRound2Selected)));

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

  const renderInlineRoundSection = () => {
    if (!team) return null;

    // Step 6: Final Results Published (only for Offline Round finalists)
    if (showStep6) {
      const isTopThree = Boolean(step6?.isTopThree);
      const myEntry = step6?.myEntry || null;
      const trackLabel = step6?.track || team?.track || "";

      if (isTopThree && myEntry) {
        return (
          <section className="rounded-sm border-2 border-tape/70 bg-gradient-to-b from-[#231b12] to-board p-7 text-center shadow-[0_0_50px_rgba(217,196,106,0.16)] md:p-9">
            <div className="mx-auto grid size-14 place-items-center rounded-full border border-tape bg-tape/20 text-tape">
              <Crown className="size-7" />
            </div>
            <p className="mt-4 font-display text-xs uppercase tracking-[0.28em] text-tape">
              {getPodiumLabel(myEntry.rank, trackLabel)}
            </p>
            <h2 className="mt-2 font-display text-3xl text-chalk md:text-4xl">
              {step6?.podiumTitle || "Grand Podium Winner!"}
            </h2>
            <p className="mt-2 font-display text-base text-emerald-300">
              {team.name} · Final Score: {myEntry.score}
            </p>
            {step6?.podiumMessage && (
              <div className="mx-auto mt-5 max-w-2xl rounded-sm border border-tape/40 bg-ink/90 p-5 text-left">
                <p className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                  {step6.podiumMessage}
                </p>
              </div>
            )}
            <div className="mt-6 flex justify-center">
              <Link to="/final-results" className={buttonClasses("primary", "gap-2 text-xs")}>
                <Trophy className="size-4" /> View Final Leaderboard
              </Link>
            </div>
          </section>
        );
      }

      return (
        <section className="rounded-sm border border-[#c8b183]/35 bg-board p-6 md:p-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <HeartHandshake className="mt-1 size-6 shrink-0 text-tape" />
              <div>
                <p className="font-display text-xs uppercase tracking-[0.22em] text-tape">
                  Step 6 · {trackLabel} Track Final Results
                </p>
                <h2 className="mt-1 font-display text-2xl text-chalk">
                  {myEntry
                    ? `${team.name} — Ranked #${myEntry.rank}`
                    : `Thank You for Competing, ${team.name}`}
                </h2>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {myEntry && (
                <div className="flex items-center gap-2.5 rounded-sm border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2">
                  <Award className="size-4 text-emerald-300" />
                  <span className="font-display text-xs text-chalk">
                    Rank #{myEntry.rank} · {myEntry.score} pts
                  </span>
                </div>
              )}
              <Link to="/final-results" className={buttonClasses("primary", "gap-2 text-xs")}>
                <Trophy className="size-4" /> View Final Leaderboard
              </Link>
            </div>
          </div>
          {step6?.notSelectedMessage && (
            <div className="mt-5 rounded-sm border border-chalk/15 bg-ink p-5">
              <p className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                {step6.notSelectedMessage}
              </p>
            </div>
          )}
        </section>
      );
    }

    // Step 5: Offline Round Selected (Congratulations)
    if (isOfflineSelected) {
      return (
        <section className="rounded-sm border border-tape/55 bg-board p-7 text-center shadow-[0_0_50px_rgba(217,196,106,0.12)] md:p-9">
          <div className="mx-auto grid size-14 place-items-center rounded-full border border-tape/50 bg-tape/15 text-tape">
            <PartyPopper className="size-7" />
          </div>
          <p className="mt-4 font-display text-xs uppercase tracking-[0.28em] text-tape">
            Step 5 · Grand Offline Finale · {team.track} Track
          </p>
          <h2 className="mt-2 font-display text-3xl text-chalk md:text-4xl">
            Congratulations, {team.name}!
          </h2>
          <p className="mt-2 font-display text-sm uppercase tracking-wider text-emerald-300">
            Selected for the Offline Round at GCETTB
          </p>

          <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-[#c8b183]/45 bg-ink/90 p-5 text-left">
            <p className="font-display text-[11px] uppercase tracking-[0.22em] text-tape">
              Offline Round Summons — GCETTB Campus
            </p>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-chalk/90">
              {step5?.selectedMessage ||
                "You have officially qualified for the Offline Round at GCETTB! Pack your gear, plan your route using the directions below, and get ready for the Grand Finale."}
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/#how-to-reach" className={buttonClasses("primary", "gap-2 px-6 py-3 text-xs")}>
              <MapPin className="size-4" /> How to Reach College
            </Link>
          </div>
        </section>
      );
    }

    // Step 5: Offline Round Not Selected (Better Luck Next Time)
    if (isOfflineNotSelected) {
      return (
        <section className="rounded-sm border border-evidence/45 bg-board p-7 text-center md:p-8">
          <HeartHandshake className="mx-auto size-9 text-tape" />
          <p className="mt-3 font-display text-xs uppercase tracking-[0.24em] text-evidence-glow">
            Step 5 · Offline Round Selection Result
          </p>
          <h2 className="mt-2 font-display text-2xl text-chalk md:text-3xl">
            Better Luck Next Time, {team.name}
          </h2>
          <div className="mx-auto mt-5 max-w-2xl rounded-sm border border-[#c8b183]/30 bg-ink p-5 text-left">
            <p className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
              {step5?.notSelectedMessage ||
                "Thank you for participating in Round 2 Online Evaluation. Your team was not selected for the Offline Round this season. Better luck next time!"}
            </p>
          </div>
        </section>
      );
    }

    // Step 4: Round 2 Selected (Congratulations + Eval Link + Demo Video)
    if (isRound2Selected) {
      return (
        <section className="rounded-sm border border-emerald-500/40 bg-board p-7 text-center shadow-[0_0_40px_rgba(16,185,129,0.08)] md:p-8">
          <span className="inline-flex items-center gap-2 rounded-sm border border-tape/45 bg-tape/10 px-3 py-1 font-display text-xs uppercase tracking-[0.22em] text-tape">
            <Sparkles className="size-3.5" /> Step 4 · Round 1 Cleared · {team.track} Track
          </span>
          <h2 className="mt-4 font-display text-3xl text-chalk md:text-4xl">
            Congratulations, {team.name}!
          </h2>
          <p className="mt-2 font-display text-sm uppercase tracking-widest text-emerald-300">
            Selected for Round 2 — Online Evaluation
          </p>

          <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-[#c8b183]/40 bg-ink/90 p-5 text-left shadow-inner">
            <p className="font-display text-[11px] uppercase tracking-[0.2em] text-tape">
              Official Case Dispatch
            </p>
            <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-chalk/90">
              {step4?.selectedMessage ||
                "Congratulations, Detectives! You have cleared Round 1 and are selected for Round 2 (Online Evaluation). Join your track evaluation session using the link below and review the demo briefing."}
            </p>
          </div>

          {/* Track-Specific Evaluation Link + Demo & Briefing */}
          <div className="mt-6 grid gap-4 text-left md:grid-cols-2">
            <div className="flex flex-col justify-between gap-4 rounded-sm border border-[#c8b183]/25 bg-ink/80 p-5 sm:flex-row sm:items-center">
              <div>
                <p className="font-display text-[11px] uppercase tracking-[0.2em] text-tape">
                  {team.track} Track · Online Evaluation Portal
                </p>
                <h3 className="mt-1 font-display text-base text-chalk">
                  Join Your Round 2 Evaluation Session
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Specific to the <strong>{team.track}</strong> track evaluation panel.
                </p>
              </div>
              {step4?.evalLinkUrl ? (
                <a
                  href={step4.evalLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses("primary", "shrink-0 gap-1.5 text-xs")}
                >
                  {step4.evalLinkLabel || "Join Evaluation"}
                  <ExternalLink className="size-3.5" />
                </a>
              ) : (
                <span className="shrink-0 rounded-sm border border-chalk/15 bg-board px-3 py-2 font-display text-[11px] text-muted">
                  Link coming soon
                </span>
              )}
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-sm border border-[#c8b183]/25 bg-ink/80 p-5 sm:flex-row sm:items-center">
              <div>
                <p className="flex items-center gap-1.5 font-display text-[11px] uppercase tracking-[0.2em] text-tape">
                  <PlayCircle className="size-3.5" /> Demo &amp; Briefing
                </p>
                <h3 className="mt-1 font-display text-base text-chalk">
                  {step4?.demoVideoTitle || "Round 2 Evaluation Walkthrough"}
                </h3>
                <p className="mt-1 text-xs text-muted">
                  Watch the walkthrough before joining your scheduled slot.
                </p>
              </div>
              {demoEmbedSrc ? (
                <button
                  type="button"
                  onClick={() => setDemoVideoModalOpen(true)}
                  className={buttonClasses("ghost", "shrink-0 gap-1.5 text-xs")}
                >
                  <PlayCircle className="size-3.5" /> Watch Briefing
                </button>
              ) : step4?.demoVideoUrl ? (
                <a
                  href={step4.demoVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses("ghost", "shrink-0 gap-1.5 text-xs")}
                >
                  Watch Video <ExternalLink className="size-3.5" />
                </a>
              ) : (
                <span className="shrink-0 rounded-sm border border-chalk/15 bg-board px-3 py-2 font-display text-[11px] text-muted">
                  Video coming soon
                </span>
              )}
            </div>
          </div>
        </section>
      );
    }

    // Step 4: Round 1 Not Selected (Better Luck Next Time)
    if (isRound2NotSelected) {
      return (
        <section className="rounded-sm border border-evidence/45 bg-board p-7 text-center md:p-8">
          <HeartHandshake className="mx-auto size-9 text-tape" />
          <p className="mt-3 font-display text-xs uppercase tracking-[0.24em] text-evidence-glow">
            Step 4 · Round 1 Result
          </p>
          <h2 className="mt-2 font-display text-2xl text-chalk md:text-3xl">
            Better Luck Next Time, {team.name}
          </h2>
          <div className="mx-auto mt-5 max-w-2xl rounded-sm border border-[#c8b183]/30 bg-ink p-5 text-left">
            <p className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
              {step4?.notSelectedMessage ||
                "Thank you for competing in Round 1 of MORIARTY 2027. Your team was not shortlisted for Round 2 this time. Better luck next time!"}
            </p>
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <>
      <Navbar />
      <ConfettiBackdrop active={showConfetti} density={65} />

      <main className="relative z-10 min-h-screen bg-ink pt-24 pb-20">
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
            <div className="flex flex-wrap items-center gap-3">
              {team?.track && (
                <span className="rounded-sm border border-evidence/50 bg-evidence/15 px-3 py-1.5 font-display text-xs uppercase text-chalk">
                  {team.track} Track · {isSolo ? "Solo (1)" : `Team (${memberCount}/5)`}
                </span>
              )}
              <button
                type="button"
                onClick={() => setReferralOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-tape/60 bg-tape/15 px-3.5 py-1.5 font-display text-xs uppercase tracking-wider text-tape transition hover:border-tape hover:bg-tape/25"
              >
                <Gift className="size-3.5" />
                Refer Your Friends
              </button>
            </div>
          </div>

          {loading ? (
            <p className="py-12 text-center font-display text-sm text-muted">
              Loading dashboard...
            </p>
          ) : !team ? (
            <div className="space-y-6">
              <div className="rounded-sm border border-tape/40 bg-board p-6">
                <div className="flex items-start gap-3">
                  <TriangleAlert className="mt-0.5 size-5 shrink-0 text-tape" />
                  <div>
                    <h2 className="font-display text-lg text-chalk">
                      You Are Not Currently in a Team
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      You can join an existing unpaid team with an 8-character join code, or create
                      a new team below. You can freely leave or switch teams until payment is
                      submitted.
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
                    Enter the 8-character join code shared by a team leader (must match your track
                    or be an unpaid team).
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
                    Start a new team as Team Leader and share your generated join code with
                    teammates.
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
              {/* 6-Step Non-Clickable Hackathon Progress Stepper */}
              <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-sm uppercase tracking-wider text-tape">
                    Hackathon Progress
                  </h2>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-emerald-400" />
                      Completed
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-tape shadow-[0_0_8px_rgba(217,196,106,0.8)]" />
                      Current Stage
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-chalk/25" />
                      Upcoming
                    </span>
                  </div>
                </div>

                <ol className="mt-4 grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  {TEAM_STAGES.map((s, idx) => {
                    const isFailedStep =
                      (idx === 3 && isRound2NotSelected) || (idx === 4 && isOfflineNotSelected);
                    const isBlockedAfterFail =
                      (idx > 3 && isRound2NotSelected) || (idx > 4 && isOfflineNotSelected);
                    const isCurrent =
                      !isFailedStep && !isBlockedAfterFail && idx === currentStageIndex;
                    const isCompleted =
                      !isFailedStep && !isBlockedAfterFail && idx < currentStageIndex;
                    const label = isFailedStep ? "Not Selected" : s.label;

                    let cardStateClass =
                      "border-dashed border-chalk/15 bg-ink/70 text-muted/60 opacity-55";
                    if (isFailedStep) {
                      cardStateClass = "border-evidence bg-evidence/15 text-evidence-glow";
                    } else if (isCurrent) {
                      cardStateClass =
                        "border-2 border-tape bg-tape/15 text-chalk shadow-[0_0_24px_rgba(217,196,106,0.16)]";
                    } else if (isCompleted) {
                      cardStateClass = "border-emerald-500/35 bg-emerald-950/25 text-emerald-200";
                    }

                    return (
                      <li key={s.key} className="h-full">
                        <div
                          aria-current={isCurrent ? "step" : undefined}
                          className={`flex h-full min-h-[92px] cursor-default select-none flex-col justify-between rounded-sm border px-3.5 py-3 text-xs transition ${cardStateClass}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-display text-[11px] uppercase tracking-wider ${
                                isCurrent
                                  ? "font-bold text-tape"
                                  : isCompleted
                                    ? "text-emerald-300"
                                    : isFailedStep
                                      ? "text-evidence-glow"
                                      : "text-muted/60"
                              }`}
                            >
                              Step {idx + 1}
                            </span>

                            {isFailedStep ? (
                              <XCircle className="size-4 shrink-0 text-evidence-glow" />
                            ) : isCurrent ? (
                              <span className="rounded-sm bg-tape px-1.5 py-0.5 font-display text-[9px] font-bold uppercase tracking-wider text-ink">
                                Current
                              </span>
                            ) : isCompleted ? (
                              <span className="grid size-4 shrink-0 place-items-center rounded-full border border-emerald-400/50 bg-emerald-500/20 text-emerald-300">
                                <Check className="size-2.5" />
                              </span>
                            ) : (
                              <Lock className="size-3.5 shrink-0 text-muted/50" />
                            )}
                          </div>

                          <p className="mt-2.5 font-medium leading-snug">{label}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Inline Step 4 / Step 5 / Step 6 Dispatch Directly Below Hackathon Progress */}
              {renderInlineRoundSection()}

              {/* Payment & PPT Action Cards (Hidden once Round 1 selection results are out) */}
              {!hidePreSelectionCards && (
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
                          {isLeader
                            ? isPaidVerified
                              ? "View Payment Receipt"
                              : "Proceed to Payment"
                            : "Check Payment Status"}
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
                        Max 15 MB (.pdf, .ppt, .pptx) and up to 6 pages. No template or file-naming
                        format required—state your theme inside the PPT.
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
              )}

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
                      <span className="text-xs text-muted">
                        Roster locked after payment submission
                      </span>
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

      {/* Round 2 Demo & Briefing Video Modal */}
      <Modal
        open={demoVideoModalOpen && Boolean(demoEmbedSrc)}
        onClose={() => setDemoVideoModalOpen(false)}
        title={step4?.demoVideoTitle || "Round 2 Evaluation Demo & Briefing"}
        maxWidth="max-w-3xl"
      >
        {demoEmbedSrc && (
          <div className="aspect-video w-full overflow-hidden rounded-sm border border-chalk/15 bg-ink">
            <iframe
              src={demoEmbedSrc}
              title={step4?.demoVideoTitle || "Round 2 Demo Video"}
              className="size-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}
      </Modal>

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
                    You have already submitted payment proof. You were redirected back to prevent a
                    duplicate payment.
                  </p>
                </div>
              )}
              <p className="text-sm text-chalk">
                Your payment proof has been received and is currently{" "}
                <strong className="text-tape">Pending Verification</strong>.
              </p>
              <p className="text-xs text-muted">
                Please do not pay again. Manual verification takes approximately 1 week—once
                verified, you will receive a confirmation email and your PPT upload will unlock
                automatically.
              </p>
            </div>
          ) : paymentStatus === "REJECTED" ? (
            <p className="text-sm text-evidence-glow">
              Your previous payment submission was rejected. Please proceed to the payment page to
              re-submit valid proof.
            </p>
          ) : isPaidVerified ? (
            <p className="text-sm text-emerald-300">
              Your registration payment has been verified. Your team is fully registered and PPT
              submission is unlocked.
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
                All teammates will be notified by email and can immediately join another team or
                create a new one from their dashboard.
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              Are you sure you want to leave <strong className="text-chalk">{team?.name}</strong>?
              Your teammates will be notified by email, and you will be able to join another team
              or create your own before payment.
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
                  {pptSubmittedModal.pageCount
                    ? ` · ${pptSubmittedModal.pageCount} page${pptSubmittedModal.pageCount === 1 ? "" : "s"}`
                    : ""}
                </p>
              )}
            </div>
            <p className="text-sm text-muted">
              Please wait for the First Round evaluation results. Your dashboard will be updated as
              soon as results are announced.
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
      <ReferralDashboardModal
        open={referralOpen}
        onClose={() => setReferralOpen(false)}
        user={data?.user || user}
        team={team}
      />
    </>
  );
}
