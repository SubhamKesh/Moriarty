import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, MapPin, PartyPopper, Lock, HeartHandshake } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import ConfettiBackdrop from "@/components/ui/ConfettiBackdrop";
import { api } from "@/lib/apiClient";
import { RichContent } from "@/lib/textFormat";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function OfflineRoundPage() {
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
        if (active) setError(err.message || "Could not load Offline Round status.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const step5 = data?.step5;
  const team = data?.team;
  const isSelected = step5?.status === "SELECTED";
  const isNotSelected = step5?.status === "NOT_SELECTED";

  return (
    <>
      <Navbar />
      <ConfettiBackdrop active={!loading && isSelected} density={80} />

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
              Loading Step 5 — Offline Round status...
            </p>
          ) : error ? (
            <div className="rounded-sm border border-evidence/50 bg-board p-6 text-sm text-evidence-glow">
              {error}
            </div>
          ) : isSelected ? (
            <div className="space-y-6">
              {/* Primary Congrats Screen */}
              <div className="rounded-sm border border-tape/50 bg-board p-8 text-center shadow-[0_0_50px_rgba(217,196,106,0.12)] md:p-10">
                <div className="mx-auto grid size-14 place-items-center rounded-full border border-tape/50 bg-tape/15 text-tape">
                  <PartyPopper className="size-7" />
                </div>
                <p className="mt-4 font-display text-xs uppercase tracking-[0.3em] text-tape">
                  Step 5 · Grand Offline Finale
                </p>
                <h1 className="mt-2 font-display text-4xl text-chalk md:text-5xl">
                  Congratulations!
                </h1>
                <p className="mt-2 font-display text-base text-emerald-300">
                  {team?.name || "Your Team"} is selected for the Offline Round at GCETTB!
                </p>

                {/* SuperAdmin Editable Text Box */}
                <div className="mx-auto mt-7 max-w-2xl rounded-sm border border-[#c8b183]/45 bg-ink/90 p-6 text-left">
                  <p className="font-display text-[11px] uppercase tracking-[0.22em] text-tape">
                    Offline Round Summons — GCETTB Campus
                  </p>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                    <RichContent text={step5.selectedMessage} />
                  </p>
                </div>

                {/* Redirect to Landing Page "How to Reach College" Section */}
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    to="/#how-to-reach"
                    className={buttonClasses("primary", "gap-2 px-6 py-3 text-xs")}
                  >
                    <MapPin className="size-4" /> How to Reach College
                  </Link>
                  <Link to="/dashboard" className={buttonClasses("ghost", "text-xs")}>
                    Back to Dashboard
                  </Link>
                </div>
              </div>
            </div>
          ) : isNotSelected ? (
            <div className="rounded-sm border border-evidence/40 bg-board p-8 text-center">
              <HeartHandshake className="mx-auto size-10 text-tape" />
              <p className="mt-3 font-display text-xs uppercase tracking-[0.25em] text-evidence-glow">
                Step 5 · Offline Round Selection Result
              </p>
              <h1 className="mt-2 font-display text-3xl text-chalk">
                Thank You for Competing, {team?.name || "Team"}
              </h1>
              <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-[#c8b183]/30 bg-ink p-6 text-left">
                <p className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                  <RichContent text={step5.notSelectedMessage} />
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
              <h1 className="mt-3 font-display text-2xl text-chalk">Offline Round Status Pending</h1>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                Step 5 unlocks after Round 2 Online Evaluation is completed and GCETTB Offline Round finalists are announced.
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
