import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Award, Crown, Lock, Medal, Trophy, HeartHandshake } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import ConfettiBackdrop from "@/components/ui/ConfettiBackdrop";
import { api } from "@/lib/apiClient";
import { RichContent } from "@/lib/textFormat";
import { buttonClasses } from "@/components/ui/buttonStyles";

function getPodiumLabel(rank, track) {
  const trackPrefix = track ? `${track} Track · ` : "";
  if (rank === 1) return `${trackPrefix}1st Place — Champion`;
  if (rank === 2) return `${trackPrefix}2nd Place — 1st Runner-Up`;
  if (rank === 3) return `${trackPrefix}3rd Place — 2nd Runner-Up`;
  return `${trackPrefix}Rank #${rank}`;
}

export default function FinalResultsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get("/user/round-stage")
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Could not load final results.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const step6 = data?.step6;
  const team = data?.team;
  const published = Boolean(step6?.published);
  const isTopThree = Boolean(step6?.isTopThree);
  const myEntry = step6?.myEntry || null;
  const top20 = step6?.top20 || [];
  const trackLabel = step6?.track || team?.track || "";

  return (
    <>
      <Navbar />
      <ConfettiBackdrop active={!loading && published && isTopThree} density={95} />

      <main className="relative z-10 min-h-screen bg-ink/95 pt-24 pb-20">
        <Container className="max-w-5xl">
          <Link
            to="/dashboard"
            className="mb-6 inline-flex items-center gap-2 font-display text-xs uppercase tracking-wider text-muted hover:text-tape"
          >
            <ArrowLeft className="size-4" /> Back to Dashboard
          </Link>

          {loading ? (
            <p className="py-16 text-center font-display text-sm text-muted">
              Loading Step 6 — Final Results & Leaderboard...
            </p>
          ) : error ? (
            <div className="rounded-sm border border-evidence/50 bg-board p-6 text-sm text-evidence-glow">
              {error}
            </div>
          ) : !published ? (
            <div className="rounded-sm border border-chalk/15 bg-board p-8 text-center">
              <Lock className="mx-auto size-9 text-muted" />
              <h1 className="mt-3 font-display text-2xl text-chalk">Final Results Not Published Yet</h1>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                The {trackLabel ? `${trackLabel} Track ` : ""}Top 20 Final Leaderboard and podium winners will appear here as soon as the Super Admin publishes the final scores.
              </p>
              <div className="mt-6">
                <Link to="/dashboard" className={buttonClasses("ghost", "text-xs")}>
                  Back to Dashboard
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Personalized 1st / 2nd / 3rd Place Podium Congrats OR Custom Better-Luck-Next-Time Banner */}
              {isTopThree ? (
                <div className="rounded-sm border-2 border-tape/70 bg-gradient-to-b from-[#231b12] to-board p-5 text-center shadow-[0_0_60px_rgba(217,196,106,0.18)] sm:p-8 md:p-10">
                  <div className="mx-auto grid size-16 place-items-center rounded-full border border-tape bg-tape/20 text-tape">
                    <Crown className="size-8" />
                  </div>
                  <p className="mt-4 font-display text-xs uppercase tracking-[0.3em] text-tape">
                    {getPodiumLabel(myEntry.rank, trackLabel)}
                  </p>
                  <h1 className="mt-2 font-display text-2xl text-chalk sm:text-3xl md:text-5xl">
                    {step6.podiumTitle || "Grand Podium Winner!"}
                  </h1>
                  <p className="mt-3 font-display text-lg text-emerald-300">
                    {team?.name} · Final Score: {myEntry.score}
                  </p>

                  <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-tape/40 bg-ink/90 p-4 text-left sm:p-6">
                    <div className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                      <RichContent text={step6.podiumMessage} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-sm border border-[#c8b183]/30 bg-board p-6 md:p-8">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-start gap-3">
                      <HeartHandshake className="mt-1 size-6 shrink-0 text-tape" />
                      <div>
                        <p className="font-display text-xs uppercase tracking-[0.22em] text-tape">
                          Step 6 · {trackLabel} Track Final Results
                        </p>
                        <h1 className="mt-1 font-display text-2xl text-chalk">
                          {myEntry
                            ? `${team?.name} — Ranked #${myEntry.rank} (${trackLabel})`
                            : `Thank You for Competing, ${team?.name || "Team"}`}
                        </h1>
                      </div>
                    </div>
                    {myEntry && (
                      <div className="flex items-center gap-3 rounded-sm border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5">
                        <Award className="size-5 text-emerald-300" />
                        <div className="text-xs">
                          <p className="font-display uppercase text-emerald-300">Your Final Standing</p>
                          <p className="text-sm font-semibold text-chalk">
                            Rank #{myEntry.rank} · Score {myEntry.score}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="mt-5 rounded-sm border border-chalk/15 bg-ink p-5">
                    <p className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                      <RichContent text={step6.notSelectedMessage} />
                    </p>
                  </div>
                </div>
              )}

              {/* Track-Scoped Top 20 Final Leaderboard */}
              <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6 md:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 font-display text-xs uppercase tracking-[0.25em] text-tape">
                      <Trophy className="size-4" /> Official {trackLabel} Track Standings
                    </p>
                    <h2 className="mt-1 font-display text-2xl text-chalk">
                      {trackLabel} Top 20 Leaderboard
                    </h2>
                  </div>
                  {myEntry && (
                    <span className="rounded-sm border border-tape/40 bg-tape/10 px-3 py-1 font-display text-xs text-tape">
                      Your Team: #{myEntry.rank} ({myEntry.score} pts)
                    </span>
                  )}
                </div>

                {top20.length === 0 ? (
                  <p className="mt-6 text-center text-sm text-muted">
                    No {trackLabel} leaderboard scores have been uploaded yet.
                  </p>
                ) : (
                  <div className="mt-6 overflow-x-auto">
                    <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-chalk/15 font-display text-xs uppercase tracking-wider text-muted">
                          <th className="py-3 pr-4">Rank</th>
                          <th className="py-3 pr-4">Team</th>
                          <th className="py-3 pr-4 text-right">Final Score</th>
                          <th className="py-3">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-chalk/10">
                        {top20.map((row) => {
                          const podium = row.rank <= 3;
                          const highlight = row.isMyTeam;
                          return (
                            <tr
                              key={row.teamCode}
                              className={
                                highlight
                                  ? "bg-emerald-950/45 ring-1 ring-inset ring-emerald-400/50"
                                  : podium
                                    ? "bg-tape/5"
                                    : ""
                              }
                            >
                              <td className="py-3 pr-4 font-display">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs ${
                                    row.rank === 1
                                      ? "bg-tape/25 text-tape"
                                      : row.rank === 2
                                        ? "bg-chalk/15 text-chalk"
                                        : row.rank === 3
                                          ? "bg-evidence/25 text-evidence-glow"
                                          : "text-muted"
                                  }`}
                                >
                                  {podium && <Medal className="size-3.5" />}#{row.rank}
                                </span>
                              </td>
                              <td className="py-3 pr-4">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="font-medium text-chalk">{row.teamName}</span>
                                  <span className="font-display text-[11px] text-muted">
                                    ({row.teamCode})
                                  </span>
                                  {highlight && (
                                    <span className="rounded-sm bg-emerald-500/20 px-1.5 py-0.5 font-display text-[10px] uppercase text-emerald-300">
                                      Your Team
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 pr-4 text-right font-display text-base text-tape">
                                {row.score}
                              </td>
                              <td className="py-3 text-xs text-muted">{row.remarks || "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {myEntry && !top20.some((r) => r.isMyTeam) && (
                  <div className="mt-4 rounded-sm border border-emerald-500/40 bg-emerald-950/35 px-4 py-3 text-xs text-chalk">
                    <span className="font-display uppercase text-emerald-300">Your Team Position:</span>{" "}
                    Rank <strong>#{myEntry.rank}</strong> ({trackLabel}) — {myEntry.teamName} ({myEntry.teamCode}) ·
                    Final Score: <strong className="text-tape">{myEntry.score}</strong>
                  </div>
                )}
              </div>
            </div>
          )}
        </Container>
      </main>
    </>
  );
}
