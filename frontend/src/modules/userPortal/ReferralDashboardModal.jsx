import { useEffect, useState } from "react";
import "@fontsource/im-fell-english";
import { X, Gift, Copy, Check, Users, Trophy, Sparkles, Share2, Crown, Medal, MessageCircle, Info } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";

const EDITORIAL_FONT = { fontFamily: '"IM Fell English", Georgia, serif' };

const DEFAULT_GUIDE_QUESTIONS = [
  {
    id: "q1",
    question: "What Are Benefit Points?",
    answer:
      "Benefit Points are your official referral score in Moriarty 2K27. They determine your standing on the Referral Leaderboard and unlock special event perks.",
  },
  {
    id: "q2",
    question: "How Do Benefit Points Increase?",
    answer:
      "Each verified referral fills 1 slot on your 5-step Benefit Bar. Once the bar hits 5/5, it resets to 0 and adds +1 Benefit Point — with no upper cap.",
  },
  {
    id: "q3",
    question: "What Happens When You Refer Friends?",
    answer:
      "Friends who sign up through your referral URL appear immediately under Invited Friends with their live registration stage. Once their team is locked or submits their Round 1 PPT, the referral counts as successful.",
  },
];

const DEFAULT_SETTINGS = {
  isEnabled: true,
  isLeaderboardFrozen: false,
  referralsPerBenefitPoint: 5,
  dashboardSubtitle:
    "Every 5 successful referrals resets the Benefit Bar to 0 and awards +1 Benefit Point on the leaderboard.",
  shareMessageTemplate:
    "Join me at Moriarty 2K27 Hackathon! Register using my referral link and let's build something unforgettable: {referralUrl}",
  benefitBarInfoText:
    "The Benefit Bar keeps increasing with each successful referral. On touching 5, the bar resets to 0 and your Benefit Points increase by +1 point.",
  whatIsBenefitPointsText: DEFAULT_GUIDE_QUESTIONS[0].answer,
  howPointsIncreaseText: DEFAULT_GUIDE_QUESTIONS[1].answer,
  whatHappensReferralText: DEFAULT_GUIDE_QUESTIONS[2].answer,
  guideQuestions: DEFAULT_GUIDE_QUESTIONS,
  top1RewardText:
    "Grand Ambassador Swag Kit, Certificate of Excellence & Stage Spotlight",
  top2RewardText: "Exclusive Moriarty Merch Pack & Runner-Up Certificate",
  top3RewardText: "Collector's Goodie Box & Merit Certificate",
  basicRulesText:
    "Self-referrals, same-team referrals, and duplicate accounts are disqualified. Only teams that have locked their roster or submitted their Round 1 PPT count toward the Benefit Bar. Ties in Benefit Points are broken by total successful referrals.",
};

function stateBadgeClass(state) {
  if (state === "Team Locked" || state === "Fully Registered" || state === "PPT Submitted" || state === "Round 2 Selected" || state === "Offline Selected" || state === "Offline Confirmed") {
    return "border-emerald-400/55 bg-emerald-950/50 text-emerald-200";
  }
  if (state === "Payment Pending") {
    return "border-tape/60 bg-tape/20 text-tape";
  }
  if (state === "Same Team" || state === "Payment Rejected") {
    return "border-evidence/60 bg-evidence/20 text-evidence-glow";
  }
  return "border-paper/35 bg-ink/85 text-paper/85";
}

function getPodiumStyles(rank) {
  if (rank === 1) {
    return {
      row: "border-[#f5c84c]/75 bg-[#f5c84c]/14 shadow-[0_0_20px_rgba(245,200,76,0.14)]",
      badge: "border-[#f5c84c]/75 bg-[#f5c84c]/22 text-[#f5c84c]",
      points: "text-[#f5c84c]",
    };
  }
  if (rank === 2) {
    return {
      row: "border-[#cbd5e1]/65 bg-[#cbd5e1]/12 shadow-[0_0_16px_rgba(203,213,225,0.10)]",
      badge: "border-[#cbd5e1]/70 bg-[#cbd5e1]/22 text-[#f1f5f9]",
      points: "text-[#f1f5f9]",
    };
  }
  if (rank === 3) {
    return {
      row: "border-[#d98a4e]/70 bg-[#d98a4e]/14 shadow-[0_0_16px_rgba(217,138,78,0.12)]",
      badge: "border-[#d98a4e]/75 bg-[#d98a4e]/22 text-[#f0a56b]",
      points: "text-[#f0a56b]",
    };
  }
  return {
    row: "border-paper/15 bg-ink/55",
    badge: "border-paper/25 bg-board text-paper/80",
    points: "text-tape",
  };
}

export default function ReferralDashboardModal({
  open,
  onClose,
  user,
  team,
  previewSettings = null,
  previewData = null,
}) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [remoteData, setRemoteData] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [benefitInfoOpen, setBenefitInfoOpen] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  const isPreview = Boolean(previewSettings || previewData);

  useEffect(() => {
    if (!open || isPreview) return;
    let cancelled = false;
    setLoading(true);
    api
      .get("/user/referrals", { skipAuthRedirect: true })
      .then((res) => {
        if (!cancelled && res) setRemoteData(res);
      })
      .catch(() => {
        // Keep empty/default state gracefully if backend is offline
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isPreview]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (infoOpen) {
          setInfoOpen(false);
        } else {
          onClose?.();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, infoOpen, onClose]);

  if (!open) return null;

  const dataSource = previewData || remoteData;
  const settings = {
    ...DEFAULT_SETTINGS,
    ...(dataSource?.settings || {}),
    ...(previewSettings || {}),
  };
  const referralsPerPoint = Math.max(1, Number(settings.referralsPerBenefitPoint || 5));

  const refCode = dataSource?.referralCode || (team?.code ? `MOR-${team.code}` : "MOR-221B");
  const referralLink = `${window.location.origin}/register?ref=${encodeURIComponent(refCode)}`;
  const shareMessage = String(settings.shareMessageTemplate || DEFAULT_SETTINGS.shareMessageTemplate).includes("{referralUrl}")
    ? settings.shareMessageTemplate.replace(/\{referralUrl\}/g, referralLink)
    : `${settings.shareMessageTemplate} ${referralLink}`;

  const invitedFriends = Array.isArray(dataSource?.invitedFriends) ? dataSource.invitedFriends : [];
  const leaderboard = Array.isArray(dataSource?.leaderboard) ? dataSource.leaderboard : [];

  const totalReferrals = dataSource?.stats?.totalReferrals ?? invitedFriends.length;
  const successfulReferrals =
    dataSource?.stats?.successfulReferrals ?? invitedFriends.filter((f) => f.successful).length;
  const pendingCount = dataSource?.stats?.pendingReferrals ?? Math.max(0, totalReferrals - successfulReferrals);

  const benefitPoints = isPreview
    ? Math.floor(successfulReferrals / referralsPerPoint)
    : (dataSource?.stats?.benefitPoints ?? Math.floor(successfulReferrals / referralsPerPoint));
  const progressInCycle = isPreview
    ? successfulReferrals % referralsPerPoint
    : (dataSource?.stats?.progressInCycle ?? successfulReferrals % referralsPerPoint);
  const remainingForNextPoint = referralsPerPoint - progressInCycle;
  const myRank = dataSource?.stats?.rank ?? leaderboard.find((e) => e.isCurrentUser)?.rank ?? null;

  const copyShareMessage = async () => {
    try {
      await navigator.clipboard?.writeText(shareMessage);
      setCopiedMessage(true);
      toast.success("Shareable message copied to clipboard!");
      window.setTimeout(() => setCopiedMessage(false), 2000);
    } catch {
      toast.error("Could not copy message.");
    }
  };

  const handleShareReferralUrl = async () => {
    setShareOpen(true);

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Moriarty 2K27 Hackathon",
          text: shareMessage,
          url: referralLink,
        });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }

    await copyShareMessage();
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const twitterHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareMessage)}`;
  const linkedinHref = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(shareMessage)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px] sm:p-10"
      role="dialog"
      aria-modal="true"
      aria-label="Referral Dashboard"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-sm border border-[#c8b183]/50 bg-[#150e10] text-chalk shadow-[0_0_60px_rgba(0,0,0,0.85)]"
        style={EDITORIAL_FONT}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#c8b183]/25 bg-[#1a1114] px-4 py-3.5 sm:px-8 sm:py-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-display text-xs uppercase tracking-[0.25em] text-tape">
              <Gift className="size-3.5" /> Referral Network
              {isPreview && (
                <span className="ml-2 rounded-sm border border-emerald-400/50 bg-emerald-950/60 px-2 py-0.5 text-[10px] tracking-widest text-emerald-300">
                  Admin Live Preview
                </span>
              )}
            </p>
            <h2 className="mt-0.5 font-display text-2xl tracking-wide text-chalk sm:mt-1 sm:text-3xl">
              Referral Dashboard
            </h2>
            <p className="mt-0.5 text-xs text-paper/85 sm:mt-1 sm:text-base">
              {settings.dashboardSubtitle}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setInfoOpen((prev) => !prev)}
              aria-label="Referral rules and info"
              aria-expanded={infoOpen}
              title="How Referrals & Benefit Points Work"
              className={`inline-flex size-9 cursor-pointer items-center justify-center rounded-sm border transition ${
                infoOpen
                  ? "border-tape bg-tape text-[#120d0e] shadow-[0_0_12px_rgba(217,196,106,0.35)]"
                  : "border-tape/50 bg-tape/15 text-tape hover:border-tape hover:bg-tape/25"
              }`}
            >
              <Info className="size-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close referral dashboard"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-sm border border-paper/30 bg-ink/80 text-paper transition hover:border-evidence/70 hover:bg-evidence/20 hover:text-chalk"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="space-y-4 overflow-y-auto p-4 sm:space-y-5 sm:p-8">
          {!settings.isEnabled && (
            <div className="rounded-sm border border-evidence/50 bg-[#240b0d] px-4 py-3 text-sm text-paper">
              The referral program is currently paused by the organisers.
            </div>
          )}

          {settings.isLeaderboardFrozen && (
            <div className="rounded-sm border border-tape/50 bg-tape/10 px-4 py-2.5 text-sm text-tape">
              Leaderboard rankings are currently frozen by the organisers ahead of final announcements.
            </div>
          )}

          {/* Expandable Info & Rules Guide */}
          {infoOpen && (
            <div className="rounded-sm border border-tape/60 bg-[#1d1412] p-4 shadow-[0_0_24px_rgba(217,196,106,0.12)] sm:p-5">
              <div className="flex items-start justify-between gap-3 border-b border-tape/25 pb-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 font-display text-xs uppercase tracking-[0.22em] text-tape">
                    <Info className="size-3.5" /> Referral Guide &amp; Rules
                  </p>
                  <h3 className="mt-0.5 font-display text-xl text-chalk">
                    How Benefit Points &amp; Referrals Work
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInfoOpen(false)}
                  aria-label="Close referral guide"
                  className="inline-flex size-7 cursor-pointer items-center justify-center rounded-sm border border-paper/25 bg-ink/70 text-paper/80 transition hover:border-tape hover:text-chalk"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {(Array.isArray(settings.guideQuestions) && settings.guideQuestions.length > 0
                  ? settings.guideQuestions
                  : DEFAULT_GUIDE_QUESTIONS
                ).map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="rounded-sm border border-paper/15 bg-board/90 p-3.5"
                  >
                    <p className="font-display text-sm tracking-wide text-tape">
                      {item.question || `Question ${idx + 1}`}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-paper/90">
                      {item.answer}
                    </p>
                  </div>
                ))}

                <div className="rounded-sm border border-paper/15 bg-board/90 p-3.5">
                  <p className="font-display text-sm tracking-wide text-tape">
                    What Do the Top 3 Receive?
                  </p>
                  <ul className="mt-1 space-y-1 text-sm text-paper/90">
                    <li>
                      <span className="font-display text-[#f5c84c]">#1 Rank:</span> {settings.top1RewardText}
                    </li>
                    <li>
                      <span className="font-display text-[#f1f5f9]">#2 Rank:</span> {settings.top2RewardText}
                    </li>
                    <li>
                      <span className="font-display text-[#f0a56b]">#3 Rank:</span> {settings.top3RewardText}
                    </li>
                  </ul>
                </div>
              </div>

              <div className="mt-3.5 rounded-sm border border-paper/15 bg-ink/70 px-4 py-2.5 text-sm text-paper/85">
                <span className="font-display text-xs uppercase tracking-wider text-tape">
                  Basic Rules:{" "}
                </span>
                {settings.basicRulesText}
              </div>
            </div>
          )}

          {/* KPI Row */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-sm border border-[#c8b183]/30 bg-board p-4">
              <div className="flex items-center justify-between">
                <p className="font-display text-xs uppercase tracking-[0.18em] text-paper/85">
                  Total Referrals
                </p>
                <Users className="size-4 text-tape" />
              </div>
              <p className="mt-2 font-display text-3xl text-chalk">
                {loading && !dataSource ? "…" : totalReferrals}
              </p>
              <p className="mt-1 text-sm text-paper/80">
                <span className="text-emerald-300">{successfulReferrals} Successful</span> ·{" "}
                <span className="text-tape">{pendingCount} In Progress</span>
              </p>
            </div>

            <div className="rounded-sm border border-tape/50 bg-board p-4">
              <div className="flex items-center justify-between">
                <p className="font-display text-xs uppercase tracking-[0.18em] text-tape">
                  Benefit Points
                </p>
                <Sparkles className="size-4 text-tape" />
              </div>
              <p className="mt-2 font-display text-3xl text-tape">
                {benefitPoints}{" "}
                <span className="text-lg text-chalk/90">
                  {benefitPoints === 1 ? "Point" : "Points"}
                </span>
              </p>
              <p className="mt-1 text-sm text-paper/80">
                +1 point every {referralsPerPoint} successful referrals
              </p>
            </div>

            <div className="rounded-sm border border-[#c8b183]/30 bg-board p-4">
              <div className="flex items-center justify-between">
                <p className="font-display text-xs uppercase tracking-[0.18em] text-paper/85">
                  Leaderboard Rank
                </p>
                <Trophy className="size-4 text-tape" />
              </div>
              <p className="mt-2 font-display text-3xl text-chalk">
                {myRank ? `#${myRank}` : "—"}
              </p>
              <p className="mt-1 text-sm text-paper/80">Ranked by Benefit Points</p>
            </div>
          </div>

          {/* Benefit Bar */}
          <div className="rounded-sm border border-tape/40 bg-board p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-display text-sm uppercase tracking-[0.2em] text-tape">
                    Benefit Bar
                  </p>
                  <button
                    type="button"
                    onClick={() => setBenefitInfoOpen((prev) => !prev)}
                    aria-label="Benefit bar info"
                    aria-expanded={benefitInfoOpen}
                    title="How the Benefit Bar works"
                    className={`inline-flex size-6 cursor-pointer items-center justify-center rounded-sm border transition ${
                      benefitInfoOpen
                        ? "border-tape bg-tape text-[#120d0e]"
                        : "border-tape/50 bg-tape/15 text-tape hover:border-tape hover:bg-tape/25"
                    }`}
                  >
                    <Info className="size-3.5" />
                  </button>
                </div>
                <p className="mt-0.5 text-sm text-paper/85">
                  {remainingForNextPoint} more successful referral{remainingForNextPoint === 1 ? "" : "s"} needed for the next{" "}
                  <span className="font-display text-tape">+1 Benefit Point</span>
                </p>
              </div>
              <span className="rounded-sm border border-tape/60 bg-tape/15 px-3 py-1 font-display text-xs uppercase tracking-widest text-tape">
                {progressInCycle} / {referralsPerPoint} · {benefitPoints} {benefitPoints === 1 ? "Pt" : "Pts"}
              </span>
            </div>

            {benefitInfoOpen && (
              <div className="mt-3 flex items-start justify-between gap-3 rounded-sm border border-tape/45 bg-ink/85 px-3.5 py-2.5 text-sm text-paper/90">
                <p className="leading-relaxed">{settings.benefitBarInfoText}</p>
                <button
                  type="button"
                  onClick={() => setBenefitInfoOpen(false)}
                  aria-label="Close benefit bar info"
                  className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-paper/20 text-paper/75 transition hover:border-tape hover:text-chalk"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            <div
              className="mt-3.5 grid gap-2"
              style={{ gridTemplateColumns: `repeat(${Math.min(referralsPerPoint, 10)}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: Math.min(referralsPerPoint, 10) }, (_, idx) => {
                const filled = idx < progressInCycle;
                return (
                  <div key={idx} className="space-y-1">
                    <div
                      className={`h-3 w-full rounded-sm border transition-all ${
                        filled
                          ? "border-tape/80 bg-gradient-to-r from-evidence to-tape shadow-[0_0_12px_rgba(217,185,91,0.3)]"
                          : "border-paper/15 bg-ink"
                      }`}
                    />
                    <p className="text-center font-display text-xs text-paper/75">
                      {idx + 1}/{referralsPerPoint}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Share Referral URL */}
          <div className="rounded-sm border border-[#c8b183]/30 bg-board p-4 sm:p-5">
            <p className="font-display text-sm uppercase tracking-[0.2em] text-tape">
              Share Your Referral URL
            </p>

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex-1 truncate rounded-sm border border-paper/20 bg-ink px-3.5 py-2.5 font-display text-sm tracking-wide text-chalk">
                {referralLink}
              </div>
              <button
                type="button"
                disabled={!settings.isEnabled}
                onClick={handleShareReferralUrl}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#f0dc82] bg-[#e2cc72] px-5 py-2.5 font-display text-sm font-bold tracking-wider text-[#120d0e] shadow-[0_0_16px_rgba(226,204,114,0.22)] transition hover:bg-[#edd989] active:scale-[0.99] disabled:opacity-50"
              >
                <Share2 className="size-4" />
                Share Referral URL
              </button>
            </div>

            {shareOpen && (
              <div className="mt-4 rounded-sm border border-tape/35 bg-ink/85 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-xs uppercase tracking-[0.18em] text-tape">
                    Ready-to-Share Message (Desktop &amp; Mobile)
                  </p>
                  <button
                    type="button"
                    onClick={copyShareMessage}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-paper/30 bg-board px-3 py-1 font-display text-xs text-chalk transition hover:border-tape/70 hover:text-tape"
                  >
                    {copiedMessage ? <Check className="size-3.5 text-emerald-300" /> : <Copy className="size-3.5" />}
                    {copiedMessage ? "Copied" : "Copy Message"}
                  </button>
                </div>
                <p className="mt-2.5 rounded-sm border border-paper/15 bg-board/90 px-3.5 py-2.5 text-[15px] leading-relaxed text-chalk">
                  {shareMessage}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-emerald-400/50 bg-emerald-950/45 px-3 py-1 font-display text-xs text-emerald-200 transition hover:bg-emerald-950/75"
                  >
                    <MessageCircle className="size-3.5" /> WhatsApp
                  </a>
                  <a
                    href={twitterHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-paper/30 bg-board px-3 py-1 font-display text-xs text-chalk transition hover:border-paper/60"
                  >
                    X / Twitter
                  </a>
                  <a
                    href={linkedinHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-sky-400/45 bg-sky-950/40 px-3 py-1 font-display text-xs text-sky-200 transition hover:bg-sky-950/65"
                  >
                    LinkedIn
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Lower 2-Column Section: Leaderboard + Invited Friends */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Leaderboard maintained by Benefit Points */}
            <div className="min-w-0 rounded-sm border border-[#c8b183]/30 bg-board p-3.5 sm:p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-2 font-display text-lg tracking-wide text-chalk">
                  <Trophy className="size-4 text-tape" /> Referral Leaderboard
                </h3>
                <span className="font-display text-xs uppercase tracking-widest text-paper/75">
                  By Benefit Points
                </span>
              </div>

              {leaderboard.length === 0 ? (
                <p className="mt-4 py-6 text-center text-sm text-paper/75">
                  No verified referral leaders yet. Share your link to claim #1!
                </p>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {leaderboard.map((entry) => {
                    const podium = getPodiumStyles(entry.rank);
                    return (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between gap-2 rounded-sm border px-2.5 py-2 sm:gap-3 sm:px-3.5 sm:py-2.5 ${podium.row}`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex size-8 shrink-0 items-center justify-center rounded-sm border font-display text-xs ${podium.badge}`}
                          >
                            {entry.rank === 1 ? (
                              <Crown className="size-4" />
                            ) : entry.rank <= 3 ? (
                              <Medal className="size-4" />
                            ) : (
                              `#${entry.rank}`
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate font-display text-sm tracking-wide text-chalk sm:text-base">
                                {entry.name}
                              </p>
                              {entry.isCurrentUser && (
                                <span className="rounded-sm border border-paper/40 bg-ink/85 px-1.5 py-0.5 font-display text-[10px] uppercase tracking-wider text-chalk">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-paper/80 sm:text-sm">
                              {entry.college} · {entry.track}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className={`font-display text-sm sm:text-base ${podium.points}`}>
                            {entry.benefitPoints} {entry.benefitPoints === 1 ? "Pt" : "Pts"}
                          </p>
                          <p className="font-display text-[11px] text-paper/70">
                            {entry.successfulReferrals} refs
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Invited Friends */}
            <div className="min-w-0 rounded-sm border border-[#c8b183]/30 bg-board p-3.5 sm:p-5 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg tracking-wide text-chalk">
                  Invited Friends ({totalReferrals})
                </h3>
                <span className="font-display text-xs text-paper/75">
                  {successfulReferrals} successful
                </span>
              </div>

              {invitedFriends.length === 0 ? (
                <p className="mt-4 py-6 text-center text-sm text-paper/75">
                  No friends invited yet. Share your referral URL above to get started.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-paper/12">
                  {invitedFriends.map((ref) => (
                    <div
                      key={ref.id}
                      className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-tape/45 bg-ink font-display text-sm text-tape">
                        {ref.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-sm tracking-wide text-chalk sm:text-base">
                            {ref.name}
                          </p>
                          <span
                            className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase tracking-wider ${stateBadgeClass(ref.state)}`}
                          >
                            {ref.state}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-paper/80 sm:text-sm">
                          {ref.college} · {ref.track}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
