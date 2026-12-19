import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ExternalLink, PlayCircle, Sparkles, Lock, HeartHandshake } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import ConfettiBackdrop from "@/components/ui/ConfettiBackdrop";
import { api } from "@/lib/apiClient";
import { RichContent } from "@/lib/textFormat";
import { parseYouTubeUrl } from "@/lib/youtube";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function Round2SelectedPage() {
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
        if (active) setError(err.message || "Could not load Round 2 status.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const step4 = data?.step4;
  const team = data?.team;
  const isSelected = step4?.status === "SELECTED";
  const isNotSelected = step4?.status === "NOT_SELECTED";
  const yt = step4?.demoVideoUrl ? parseYouTubeUrl(step4.demoVideoUrl) : null;
  const embedSrc = yt ? `https://www.youtube.com/embed/${yt.videoId}?rel=0` : null;

  return (
    <>
      <Navbar />
      <ConfettiBackdrop active={!loading && isSelected} density={65} />

      <main className="relative z-10 min-h-screen bg-ink/95 pt-24 pb-20">
        <Container className="max-w-4xl">
          <Link
            to="/dashboard"
            className="mb-6 inline-flex items-center gap-2 font-display text-xs uppercase tracking-wider text-muted hover:text-tape"
          >
            <ArrowLeft className="size-4" /> Back to Dashboard
          </Link>

          {loading ? (
            <p className="py-16 text-center font-display text-sm text-muted">
              Loading Step 4 — Round 2 status...
            </p>
          ) : error ? (
            <div className="rounded-sm border border-evidence/50 bg-board p-6 text-sm text-evidence-glow">
              {error}
            </div>
          ) : isSelected ? (
            <div className="space-y-6">
              {/* Hero Congrats Card */}
              <div className="rounded-sm border border-emerald-500/40 bg-board p-8 text-center shadow-[0_0_40px_rgba(16,185,129,0.08)]">
                <span className="inline-flex items-center gap-2 rounded-sm border border-tape/40 bg-tape/10 px-3 py-1 font-display text-xs uppercase tracking-[0.25em] text-tape">
                  <Sparkles className="size-3.5" /> Step 4 · Round 1 Cleared · {team?.track} Track
                </span>
                <h1 className="mt-4 font-display text-3xl text-chalk md:text-4xl">
                  Congratulations, {team?.name || "Team"}!
                </h1>
                <p className="mt-2 font-display text-sm uppercase tracking-widest text-emerald-300">
                  Selected for Round 2 — Online Evaluation
                </p>

                {/* SuperAdmin Editable Stylistic Box */}
                <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-[#c8b183]/40 bg-ink/90 p-6 text-left shadow-inner">
                  <p className="font-display text-[11px] uppercase tracking-[0.2em] text-tape">
                    Official Case Dispatch
                  </p>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                    <RichContent text={step4.selectedMessage} />
                  </p>
                </div>
              </div>

              {/* Track-Specific Online Evaluation Link Section */}
              <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6 md:p-8">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-display text-xs uppercase tracking-[0.2em] text-tape">
                      {team?.track} Track · Online Evaluation Portal
                    </p>
                    <h2 className="mt-1 font-display text-xl text-chalk">
                      Join Your Round 2 Evaluation Session
                    </h2>
                    <p className="mt-1 text-xs text-muted">
                      This link is specific to the <strong>{team?.track}</strong> track evaluation panel.
                    </p>
                  </div>
                  {step4.evalLinkUrl ? (
                    <a
                      href={step4.evalLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClasses("primary", "shrink-0 gap-2 text-xs")}
                    >
                      {step4.evalLinkLabel || "Join Online Evaluation"}
                      <ExternalLink className="size-4" />
                    </a>
                  ) : (
                    <span className="rounded-sm border border-chalk/15 bg-ink px-4 py-2.5 font-display text-xs text-muted">
                      {team?.track} evaluation link will be posted shortly
                    </span>
                  )}
                </div>
              </div>

              {/* Demo Video Section at Bottom */}
              <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6 md:p-8">
                <div className="flex items-center gap-2 text-tape">
                  <PlayCircle className="size-5" />
                  <p className="font-display text-xs uppercase tracking-[0.2em]">Demo & Briefing</p>
                </div>
                <h2 className="mt-1 font-display text-xl text-chalk">
                  {step4.demoVideoTitle || "Round 2 Evaluation Walkthrough"}
                </h2>

                {embedSrc ? (
                  <div className="mt-5 aspect-video w-full overflow-hidden rounded-sm border border-chalk/15 bg-ink">
                    <iframe
                      src={embedSrc}
                      title={step4.demoVideoTitle || "Round 2 Demo Video"}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : step4.demoVideoUrl ? (
                  <div className="mt-5 rounded-sm border border-chalk/15 bg-ink p-5">
                    <a
                      href={step4.demoVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClasses("ghost", "gap-2 text-xs")}
                    >
                      Watch Demo Video <ExternalLink className="size-4" />
                    </a>
                  </div>
                ) : (
                  <p className="mt-4 rounded-sm border border-chalk/10 bg-ink p-5 text-xs text-muted">
                    The demo walkthrough video has not been published yet. Check back soon.
                  </p>
                )}
              </div>
            </div>
          ) : isNotSelected ? (
            <div className="rounded-sm border border-evidence/40 bg-board p-8 text-center">
              <HeartHandshake className="mx-auto size-10 text-tape" />
              <p className="mt-3 font-display text-xs uppercase tracking-[0.25em] text-evidence-glow">
                Step 4 · Round 1 Result
              </p>
              <h1 className="mt-2 font-display text-3xl text-chalk">
                Thank You for Participating, {team?.name || "Team"}
              </h1>
              <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-[#c8b183]/30 bg-ink p-6 text-left">
                <p className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                  <RichContent text={step4.notSelectedMessage} />
                </p>
              </div>
              <div className="mt-6">
                <Link to="/dashboard" className={buttonClasses("ghost", "text-xs")}>
                  Return to Dashboard
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-sm border border-chalk/15 bg-board p-8 text-center">
              <Lock className="mx-auto size-9 text-muted" />
              <h1 className="mt-3 font-display text-2xl text-chalk">Round 2 Status Pending</h1>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                Step 4 unlocks once Round 1 PPT judging is complete and shortlisting results are announced.
              </p>
              <div className="mt-6">
                <Link to="/dashboard" className={buttonClasses("ghost", "text-xs")}>
                  Back to Dashboard
                </Link>
              </div>
            </div>
          )}
        </Container>
      </main>
    </>
  );
}
