import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Check, CreditCard, FileUp, Users, UserMinus, ShieldCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import { api } from "@/lib/apiClient";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { TEAM_STAGES } from "@/lib/constants";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function UserDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/user/dashboard");
      setData(res);
    } catch (err) {
      toast.error(err.message || "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const team = data?.team || null;
  const members = team?.members || [];
  const memberCount = members.length || 1;
  const isSolo = memberCount === 1;
  const isLeader = Boolean(team?.isLeader ?? (team?.leaderId === user?.id));
  const isRosterLocked = Boolean(team?.isRosterLocked || team?.is_roster_locked);
  const paymentStatus = String(team?.paymentStatus || team?.payment_status || "UNPAID").toUpperCase();
  const isPaidVerified = paymentStatus === "APPROVED" || paymentStatus === "VERIFIED";
  const stage = String(team?.stage || team?.round_stage || "ONBOARDING").toUpperCase();

  const currentStageIndex = Math.max(
    0,
    TEAM_STAGES.findIndex((s) => s.key === stage)
  );

  const handleKickOrLeave = async (memberId) => {
    if (isRosterLocked) return;
    try {
      await api.post(`/teams/members/${memberId}/remove`, {});
      toast.success("Roster updated.");
      loadDashboard();
    } catch (err) {
      toast.error(err.message || "Could not update team roster.");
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
                {isSolo ? "Solo Participant Dashboard" : "Team Dashboard"}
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
          ) : (
            <div className="space-y-6">
              {/* Stage Stepper */}
              <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6">
                <h2 className="font-display text-sm uppercase tracking-wider text-tape">
                  Hackathon Progress
                </h2>
                <ol className="mt-4 grid gap-3 sm:grid-cols-4">
                  {TEAM_STAGES.slice(0, 4).map((s, idx) => {
                    const reached = idx <= currentStageIndex && stage !== "NOT_SELECTED";
                    const label =
                      idx === 3 && stage === "NOT_SELECTED" ? "Not Selected" : s.label;
                    return (
                      <li
                        key={s.key}
                        className={`rounded-sm border px-3.5 py-3 text-xs ${
                          stage === "NOT_SELECTED" && idx === 3
                            ? "border-evidence bg-evidence/20 text-evidence-glow"
                            : reached
                              ? "border-emerald-500/50 bg-emerald-950/30 text-emerald-300"
                              : "border-chalk/10 bg-ink text-muted"
                        }`}
                      >
                        <span className="font-display">Step {idx + 1}</span>
                        <p className="mt-1 font-medium">{label}</p>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Payment & PPT Action Cards */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="flex flex-col justify-between rounded-sm border border-[#c8b183]/25 bg-board p-6">
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="flex items-center gap-2 font-display text-lg text-chalk">
                        <CreditCard className="size-5 text-tape" /> Registration Payment
                      </h2>
                      <span className="rounded-sm border border-chalk/20 px-2.5 py-0.5 font-display text-[11px] uppercase text-tape">
                        {paymentStatus}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      {isPaidVerified
                        ? "Your payment has been verified. You are fully registered!"
                        : isLeader
                          ? "Scan your team-size UPI QR code and submit payment proof to lock your registration."
                          : "Your team leader handles payment for the entire team. Check live payment status anytime."}
                    </p>
                  </div>
                  <div className="mt-5">
                    <Link to="/payment" className={buttonClasses("primary", "text-xs")}>
                      {isLeader ? (isPaidVerified ? "View Payment Receipt" : "Proceed to Payment") : "Check Payment Status"}
                    </Link>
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
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h2 className="flex items-center gap-2 font-display text-lg text-chalk">
                    <Users className="size-5 text-tape" />
                    {isSolo ? "Participant Profile" : `Team Roster (${memberCount}/5)`}
                  </h2>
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
                  {isRosterLocked && (
                    <span className="text-xs text-muted">Roster locked after payment submission</span>
                  )}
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
                          onClick={() => handleKickOrLeave(m.id)}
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
    </>
  );
}
