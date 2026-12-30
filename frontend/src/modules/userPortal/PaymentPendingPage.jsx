import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Clock, CircleCheck, CreditCard, MapPin, ShieldCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import { api } from "@/lib/apiClient";
import { RichContent } from "@/lib/textFormat";
import { buttonClasses } from "@/components/ui/buttonStyles";

const DEFAULT_PENDING_TITLE = "Payment Proof Received — Verification Pending";
const DEFAULT_PENDING_TEXT =
  "Thank you for submitting your offline round payment proof. Our organising team is manually verifying your transaction. Please do not pay again—you will receive a confirmation email once verified and your Offline Round seat is confirmed.";

export default function PaymentPendingPage() {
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
        if (active) setError(err.message || "Could not load payment verification status.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const team = data?.team || null;
  const step5 = data?.step5 || null;
  const paymentStatus = String(
    step5?.paymentStatus || team?.paymentStatus || "PENDING_VERIFICATION"
  ).toUpperCase();
  const isApproved = paymentStatus === "APPROVED" || paymentStatus === "VERIFIED";
  const isPending = paymentStatus === "PENDING_VERIFICATION";

  const title = step5?.paymentPendingTitle || DEFAULT_PENDING_TITLE;
  const bodyText = step5?.paymentPendingText || DEFAULT_PENDING_TEXT;

  return (
    <>
      <Navbar />
      <main className="relative z-10 min-h-screen bg-ink/95 pt-24 pb-20">
        <Container className="max-w-3xl">
          <Link
            to="/dashboard"
            className="mb-6 inline-flex items-center gap-2 font-display text-xs uppercase tracking-wider text-muted hover:text-tape"
          >
            <ArrowLeft className="size-4" /> Back to Dashboard
          </Link>

          {loading ? (
            <p className="py-16 text-center font-display text-sm text-muted">
              Loading payment confirmation status...
            </p>
          ) : error ? (
            <div className="rounded-sm border border-evidence/50 bg-board p-6 text-sm text-evidence-glow">
              {error}
            </div>
          ) : isApproved ? (
            <div className="rounded-sm border border-emerald-500/50 bg-board p-5 text-center shadow-[0_0_40px_rgba(16,185,129,0.1)] sm:p-8 md:p-10">
              <div className="mx-auto grid size-14 place-items-center rounded-full border border-emerald-400/50 bg-emerald-950/50 text-emerald-300">
                <CircleCheck className="size-7" />
              </div>
              <p className="mt-4 font-display text-xs uppercase tracking-[0.25em] text-emerald-300">
                Payment Verified · Eligible for Offline Round
              </p>
              <h1 className="mt-2 font-display text-3xl text-chalk md:text-4xl">
                You&apos;re Confirmed, {team?.name || "Team"}!
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-sm text-muted">
                Your Offline Round payment has been verified and approved. Your team is officially eligible for the Grand Offline Finale at GCETTB.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link to="/offline-round" className={buttonClasses("primary", "gap-2 text-xs")}>
                  <ShieldCheck className="size-4" /> View Offline Round Summons
                </Link>
                <Link to="/#how-to-reach" className={buttonClasses("ghost", "gap-2 text-xs")}>
                  <MapPin className="size-4" /> How to Reach College
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-sm border border-tape/50 bg-board p-5 text-center shadow-[0_0_45px_rgba(217,196,106,0.12)] sm:p-8 md:p-10">
              <div className="mx-auto grid size-14 place-items-center rounded-full border border-tape/50 bg-tape/15 text-tape">
                <Clock className="size-7" />
              </div>
              <p className="mt-4 font-display text-xs uppercase tracking-[0.28em] text-tape">
                {isPending ? "Payment Pending Verification" : `Payment Status: ${paymentStatus.replace(/_/g, " ")}`}
              </p>
              <h1 className="mt-2 font-display text-2xl text-chalk sm:text-3xl md:text-4xl">
                {title}
              </h1>

              {team && (
                <div className="mx-auto mt-5 grid max-w-xl gap-2 break-words rounded-sm border border-chalk/15 bg-ink p-4 text-left text-xs sm:grid-cols-2">
                  <p className="text-muted">
                    Team: <strong className="text-chalk">{team.name} ({team.code})</strong>
                  </p>
                  <p className="text-muted">
                    Track: <strong className="text-chalk">{team.track} · {team.memberCount} member(s)</strong>
                  </p>
                  {step5?.fixedAmountInr !== null && step5?.fixedAmountInr !== undefined && (
                    <p className="text-muted">
                      Amount Submitted: <strong className="text-tape">₹{step5.fixedAmountInr}</strong>
                    </p>
                  )}
                  <p className="text-muted">
                    UTR / Ref: <strong className="font-mono text-chalk">{step5?.utrNumber || "Submitted"}</strong>
                  </p>
                </div>
              )}

              <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-[#c8b183]/45 bg-ink/90 p-6 text-left">
                <p className="font-display text-[11px] uppercase tracking-[0.22em] text-tape">
                  Verification Notice
                </p>
                <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                  <RichContent text={bodyText} />
                </div>
                {step5?.confirmationEtaText && (
                  <p className="mt-4 border-t border-chalk/10 pt-3 text-xs text-muted">
                    <strong className="text-chalk">Expected Verification ETA:</strong> {step5.confirmationEtaText}
                  </p>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link to="/dashboard" className={buttonClasses("primary", "text-xs")}>
                  Return to Dashboard
                </Link>
                {!isPending && step5?.status === "SELECTED" && (
                  <Link to="/payment" className={buttonClasses("ghost", "gap-2 text-xs")}>
                    <CreditCard className="size-4" /> Go to Payment Page
                  </Link>
                )}
              </div>
            </div>
          )}
        </Container>
      </main>
    </>
  );
}
