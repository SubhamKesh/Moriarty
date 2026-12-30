import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  PartyPopper,
  Lock,
  HeartHandshake,
  CreditCard,
  Clock,
  TriangleAlert,
  ShieldCheck,
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import ConfettiBackdrop from "@/components/ui/ConfettiBackdrop";
import { api } from "@/lib/apiClient";
import { RichContent } from "@/lib/textFormat";
import { buttonClasses } from "@/components/ui/buttonStyles";

const DEFAULT_ELIGIBILITY_TITLE = "Complete Payment to Confirm Offline Round Eligibility";
const DEFAULT_ELIGIBILITY_TEXT =
  "Congratulations on qualifying for the Grand Offline Round at GCETTB! To confirm your team's seat and be eligible for the offline finale, your team leader must complete the registration fee payment and submit payment proof below.";
const DEFAULT_PENDING_TITLE = "Payment Proof Received — Verification Pending";
const DEFAULT_PENDING_TEXT =
  "Thank you for submitting your offline round payment proof. Our organising team is manually verifying your transaction. Please do not pay again—you will receive a confirmation email once verified and your Offline Round seat is confirmed.";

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
  const paymentStatus = String(
    step5?.paymentStatus || team?.paymentStatus || "UNPAID"
  ).toUpperCase();
  const isLeader = Boolean(step5?.isLeader ?? team?.isLeader);
  const isPaidVerified = paymentStatus === "APPROVED" || paymentStatus === "VERIFIED";
  const isPaymentPending = paymentStatus === "PENDING_VERIFICATION";
  const isPaymentRejected = paymentStatus === "REJECTED";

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
          ) : isSelected && isPaidVerified ? (
            <div className="space-y-6">
              {/* Confirmed Eligible & Paid Congrats Screen */}
              <div className="rounded-sm border border-tape/50 bg-board p-5 text-center shadow-[0_0_50px_rgba(217,196,106,0.12)] sm:p-8 md:p-10">
                <div className="mx-auto grid size-14 place-items-center rounded-full border border-emerald-400/50 bg-emerald-950/50 text-emerald-300">
                  <ShieldCheck className="size-7" />
                </div>
                <p className="mt-4 font-display text-xs uppercase tracking-[0.3em] text-emerald-300">
                  Step 5 · Payment Verified · Officially Eligible for Offline Round
                </p>
                <h1 className="mt-2 font-display text-3xl text-chalk sm:text-4xl md:text-5xl">
                  Congratulations!
                </h1>
                <p className="mt-2 font-display text-base text-tape">
                  {team?.name || "Your Team"} is confirmed for the Offline Round at GCETTB!
                </p>

                {/* SuperAdmin Editable Text Box */}
                <div className="mx-auto mt-7 max-w-2xl rounded-sm border border-[#c8b183]/45 bg-ink/90 p-6 text-left">
                  <p className="font-display text-[11px] uppercase tracking-[0.22em] text-tape">
                    Offline Round Summons — GCETTB Campus
                  </p>
                  <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                    <RichContent text={step5.selectedMessage} />
                  </div>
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
          ) : isSelected && isPaymentPending ? (
            <div className="rounded-sm border border-tape/55 bg-board p-5 text-center shadow-[0_0_50px_rgba(217,196,106,0.12)] sm:p-8 md:p-10">
              <div className="mx-auto grid size-14 place-items-center rounded-full border border-tape/50 bg-tape/15 text-tape">
                <Clock className="size-7" />
              </div>
              <p className="mt-4 font-display text-xs uppercase tracking-[0.28em] text-tape">
                Step 5 · Selected for Offline Round · Payment Pending Verification
              </p>
              <h1 className="mt-2 font-display text-2xl text-chalk sm:text-3xl md:text-4xl">
                {step5?.paymentPendingTitle || DEFAULT_PENDING_TITLE}
              </h1>
              <p className="mt-2 text-sm text-muted">
                {team?.name || "Your Team"} ({team?.track} Track · {step5?.memberCount || 1} member(s))
                {step5?.utrNumber ? ` · UTR: ${step5.utrNumber}` : ""}
              </p>

              <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-[#c8b183]/45 bg-ink/90 p-6 text-left">
                <p className="font-display text-[11px] uppercase tracking-[0.22em] text-tape">
                  Payment Confirmation Pending
                </p>
                <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                  <RichContent text={step5?.paymentPendingText || DEFAULT_PENDING_TEXT} />
                </div>
                {step5?.confirmationEtaText && (
                  <p className="mt-4 border-t border-chalk/10 pt-3 text-xs text-muted">
                    <strong className="text-chalk">Expected Verification ETA:</strong>{" "}
                    {step5.confirmationEtaText}
                  </p>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link to="/payment-pending" className={buttonClasses("primary", "gap-2 text-xs")}>
                  <Clock className="size-4" /> View Payment Pending Page
                </Link>
                <Link to="/dashboard" className={buttonClasses("ghost", "text-xs")}>
                  Back to Dashboard
                </Link>
              </div>
            </div>
          ) : isSelected ? (
            /* Selected for Offline Round — Payment Required to Be Eligible */
            <div className="rounded-sm border-2 border-tape/60 bg-board p-5 text-center shadow-[0_0_50px_rgba(217,196,106,0.14)] sm:p-8 md:p-10">
              <div className="mx-auto grid size-14 place-items-center rounded-full border border-tape/50 bg-tape/15 text-tape">
                <PartyPopper className="size-7" />
              </div>
              <p className="mt-4 font-display text-xs uppercase tracking-[0.28em] text-tape">
                Step 5 · Selected for Offline Round · Action Required
              </p>
              <h1 className="mt-2 font-display text-2xl text-chalk sm:text-3xl md:text-4xl">
                {step5?.offlinePaymentEligibilityTitle || DEFAULT_ELIGIBILITY_TITLE}
              </h1>
              <p className="mt-2 font-display text-base text-emerald-300">
                Congratulations, {team?.name || "Your Team"}! You have qualified for the Offline Round at GCETTB.
              </p>

              {isPaymentRejected && (
                <div className="mx-auto mt-5 flex max-w-2xl items-start gap-2.5 rounded-sm border border-evidence/60 bg-[#240b0d] p-4 text-left text-xs text-chalk">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-evidence-glow" />
                  <div>
                    <p className="font-semibold text-evidence-glow">Previous Payment Rejected</p>
                    <p className="mt-1 text-chalk/85">
                      {step5?.rejectionReason || "Payment proof could not be verified. Please re-submit valid proof."}
                    </p>
                  </div>
                </div>
              )}

              {/* SuperAdmin Customizable Offline Eligibility Payment Copy */}
              <div className="mx-auto mt-6 max-w-2xl rounded-sm border border-[#c8b183]/45 bg-ink/90 p-6 text-left">
                <p className="font-display text-[11px] uppercase tracking-[0.22em] text-tape">
                  Offline Round Payment &amp; Eligibility Instructions
                </p>
                <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                  <RichContent text={step5?.offlinePaymentEligibilityText || DEFAULT_ELIGIBILITY_TEXT} />
                </div>
                {step5?.fixedAmountInr !== null && step5?.fixedAmountInr !== undefined && (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-chalk/10 pt-4 text-xs">
                    <span className="text-muted">
                      {team?.track} Track · {step5?.memberCount || 1} member(s) × ₹{step5?.feePerPerson ?? 0}/person
                    </span>
                    <span className="font-display text-base text-tape">
                      Total Payable: ₹{step5.fixedAmountInr}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                {isLeader ? (
                  <Link
                    to="/payment"
                    className={buttonClasses("primary", "gap-2 px-6 py-3 text-xs")}
                  >
                    <CreditCard className="size-4" />{" "}
                    {isPaymentRejected ? "Re-submit Offline Round Payment" : "Proceed to Offline Round Payment"}
                  </Link>
                ) : (
                  <span className="rounded-sm border border-tape/40 bg-tape/10 px-4 py-2.5 text-xs text-tape">
                    Only your Team Leader can complete payment for the whole team.
                  </span>
                )}
                <Link to="/dashboard" className={buttonClasses("ghost", "text-xs")}>
                  Back to Dashboard
                </Link>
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
                <div className="whitespace-pre-line text-sm leading-relaxed text-chalk/90">
                  <RichContent text={step5.notSelectedMessage} />
                </div>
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
