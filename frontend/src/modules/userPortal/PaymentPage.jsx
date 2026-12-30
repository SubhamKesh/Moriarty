import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Upload, TriangleAlert, CircleCheck, ArrowLeft } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import Modal from "@/components/ui/Modal";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { validateRequired, validateUtr } from "@/lib/validation";
import { useToast } from "@/components/ui/Toast";
import { ParagraphText } from "@/lib/textFormat";
import { buttonClasses } from "@/components/ui/buttonStyles";

const DEFAULT_PRE_PAYMENT_POPUP_TEXT =
  "Once you pay your whole team would get locked. Only team leader pays for the whole team.";

export default function PaymentPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qrUnavailable, setQrUnavailable] = useState(false);
  const [notRequiredYet, setNotRequiredYet] = useState(false);

  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [utr, setUtr] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [prePaymentChecked, setPrePaymentChecked] = useState(false);
  const [prePaymentAck, setPrePaymentAck] = useState(false);
  const [pendingModalOpen, setPendingModalOpen] = useState(false);

  const clearError = (field) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  const loadInfo = useCallback(async () => {
    setLoading(true);
    setQrUnavailable(false);
    try {
      const res = await api.get("/payments/checkout-info");
      const currentStatus = String(res?.paymentStatus || res?.payment_status || "UNPAID").toUpperCase();
      if (currentStatus === "PENDING_VERIFICATION") {
        navigate("/payment-pending", { replace: true });
        return;
      }
      setInfo(res);
    } catch (err) {
      if (err.code === "PAYMENT_NOT_REQUIRED_YET") {
        setNotRequiredYet(true);
      } else if (err.code === "PAYMENT_QR_UNAVAILABLE") {
        setQrUnavailable(true);
      } else {
        toast.error(err.message || "Could not load payment details.");
      }
    } finally {
      setLoading(false);
    }
  }, [toast, navigate]);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  const handleScreenshotUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadImageWebP(file, { scope: "user", purpose: "payment_proof" });
      setScreenshotUrl(uploaded.url);
      clearError("screenshotUrl");
      toast.success("Screenshot uploaded.");
    } catch (err) {
      setErrors((prev) => ({ ...prev, screenshotUrl: err.message || "Screenshot upload failed." }));
    } finally {
      setUploading(false);
    }
  };

  const isLeader = Boolean(info?.isLeader ?? info?.is_leader);
  const status = String(info?.paymentStatus || info?.payment_status || "UNPAID").toUpperCase();
  const rejectionReason = info?.rejectionReason || info?.rejection_reason || "";
  const qrUrl = info?.qrUrl || info?.qr_url || "";
  const feePerPerson = info?.feePerPerson ?? info?.fee_per_person ?? 0;
  const members = info?.members || [];
  const teamSizeCount = members.length || info?.teamSize || 1;
  const baseTotalAmount = info?.baseTotalAmount ?? feePerPerson * teamSizeCount;
  const creditAmountInr = Math.max(0, Number(info?.creditAmountInr ?? 0) || 0);
  const totalAmount = info?.totalAmount ?? info?.total_amount ?? Math.max(0, baseTotalAmount - creditAmountInr);
  const noAdditionalPaymentRequired = Boolean(info?.noAdditionalPaymentRequired ?? totalAmount === 0);
  const refundPolicyNote = info?.refundPolicyNote || info?.refund_policy_note || "";
  const prePaymentPopupText =
    (typeof info?.prePaymentPopupText === "string" && info.prePaymentPopupText.trim()) ||
    DEFAULT_PRE_PAYMENT_POPUP_TEXT;
  const showPrePaymentPopup =
    !loading &&
    !qrUnavailable &&
    Boolean(info) &&
    isLeader &&
    (status === "UNPAID" || status === "REJECTED") &&
    !prePaymentAck;

  const handleRequestSubmitProof = async (e) => {
    e.preventDefault();
    if (submitting || uploading) return;
    if (!noAdditionalPaymentRequired) {
      const nextErrors = {
        screenshotUrl: screenshotUrl ? "" : "Please upload your payment screenshot before submitting.",
        utr: validateUtr(utr),
        accountHolderName: validateRequired(accountHolderName, "Bank account holder name", 2),
      };
      if (nextErrors.screenshotUrl || nextErrors.utr || nextErrors.accountHolderName) {
        setErrors(nextErrors);
        return;
      }
    }
    setErrors({});
    setSubmitting(true);
    try {
      const payload = noAdditionalPaymentRequired
        ? { noAdditionalPayment: true, teamSize: teamSizeCount }
        : {
            screenshotUrl,
            utr: utr.trim(),
            accountHolderName: accountHolderName.trim(),
            teamSize: teamSizeCount,
          };
      await api.post("/payments/submit", payload);
      toast.success(
        noAdditionalPaymentRequired
          ? "Updated team submitted for verification (₹0 payable)."
          : "Payment proof submitted! Status is now Pending Verification."
      );
      navigate("/payment-pending", { replace: true });
    } catch (err) {
      toast.error(err.message || "Could not submit payment proof.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-ink pt-24 pb-20">
        <Container className="max-w-3xl">
          <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-chalk">
            <ArrowLeft className="size-3.5" /> Back to Dashboard
          </Link>
          <h1 className="mt-3 font-display text-2xl text-chalk sm:text-3xl">Offline Round Eligibility Payment</h1>

          {loading ? (
            <p className="py-12 text-center font-display text-sm text-muted">Loading checkout info...</p>
          ) : notRequiredYet ? (
            <div className="mt-6 space-y-4 rounded-sm border border-tape/40 bg-board p-6 text-sm text-chalk">
              <p className="font-display text-lg text-tape">No Payment Required Yet</p>
              <p className="text-muted">
                Round 1 (PPT Submission) and Round 2 (Online Evaluation) are completely free. Payment only unlocks if your team is selected for the Grand Offline Round at GCETTB.
              </p>
              <Link to="/dashboard" className={buttonClasses("primary", "inline-flex text-xs")}>
                Return to Dashboard
              </Link>
            </div>
          ) : qrUnavailable ? (
            <div className="mt-6 rounded-sm border border-evidence/50 bg-[#230c0e] p-6 text-sm text-chalk">
              <TriangleAlert className="mb-2 size-5 text-evidence-glow" />
              Payment QR for your track and team size is temporarily unavailable. Please contact the organisers via the Contact form.
            </div>
          ) : (
            <div
              className={`mt-6 space-y-6 transition duration-200 ${
                showPrePaymentPopup ? "pointer-events-none select-none blur-sm" : ""
              }`}
            >
              <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase text-muted">
                      Track: {info?.track} · Members: {teamSizeCount}
                    </p>
                    <p className="mt-1 font-display text-2xl text-tape">Total Payable: ₹{totalAmount}</p>
                    <p className="text-xs text-muted">
                      (₹{feePerPerson} per person{creditAmountInr > 0 ? ` · Base ₹${baseTotalAmount} − ₹${creditAmountInr} credit applied` : ""})
                    </p>
                  </div>
                  <span className="rounded-sm border border-chalk/20 px-3 py-1 font-display text-xs uppercase text-chalk">
                    Status: {status}
                  </span>
                </div>
                <div className="mt-4 flex items-start gap-2.5 rounded-sm border border-tape/35 bg-ink/80 px-3.5 py-2.5 text-xs text-chalk/85">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-tape" />
                  <p>
                    <strong className="text-tape">Non-Refundable Policy:</strong>{" "}
                    {refundPolicyNote ||
                      "All registration fees are strictly non-refundable. Once payment is submitted, your team roster is permanently locked and members can no longer join or leave."}
                  </p>
                </div>
              </div>

              {!isLeader ? (
                <div className="rounded-sm border border-chalk/15 bg-board p-6 text-sm text-muted">
                  Payment is submitted by your team leader{" "}
                  <strong className="text-chalk">{info?.leaderName || "Team Leader"}</strong>. Current status:{" "}
                  <strong className="text-tape">{status}</strong>.
                </div>
              ) : (
                <>
                  {status === "REJECTED" && rejectionReason && (
                    <div className="rounded-sm border border-evidence/60 bg-[#240b0d] p-4 text-sm text-chalk">
                      <strong className="text-evidence-glow">Previous submission rejected:</strong>{" "}
                      {rejectionReason}. Please re-submit with valid proof below.
                    </div>
                  )}

                  {status === "APPROVED" || status === "VERIFIED" ? (
                    <div className="flex items-center gap-3 rounded-sm border border-emerald-500/40 bg-emerald-950/30 p-6 text-sm text-emerald-200">
                      <CircleCheck className="size-6 shrink-0" />
                      Payment verified! Your team is officially confirmed and eligible for the Grand Offline Round at GCETTB.
                    </div>
                  ) : noAdditionalPaymentRequired ? (
                    <form
                      noValidate
                      onSubmit={handleRequestSubmitProof}
                      className="space-y-4 rounded-sm border border-emerald-500/40 bg-board p-6"
                    >
                      <div className="flex items-start gap-3 rounded-sm border border-emerald-500/40 bg-emerald-950/30 p-4 text-sm text-emerald-200">
                        <CircleCheck className="mt-0.5 size-5 shrink-0" />
                        <div className="space-y-1">
                          <p className="font-display text-base text-emerald-100">
                            ₹0 Payable — No Additional Payment Required
                          </p>
                          <p className="text-xs text-emerald-200/90">
                            Your previous payment credit of <strong>₹{creditAmountInr}</strong> covers the current{" "}
                            {teamSizeCount}-member fee (₹{baseTotalAmount}). You can lock and re-submit your team directly without paying again.
                          </p>
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className={buttonClasses("primary", "w-full text-xs disabled:opacity-60")}
                      >
                        {submitting ? "Submitting..." : "Submit Updated Team Without Paying (₹0)"}
                      </button>
                    </form>
                  ) : (
                    <div className="grid gap-6 md:grid-cols-2">
                      <div className="rounded-sm border border-[#c8b183]/25 bg-board p-6 text-center">
                        <p className="font-display text-sm text-tape">Scan Fixed-Amount UPI QR</p>
                        {qrUrl ? (
                          <div className="mt-4 inline-block rounded-sm bg-white p-3">
                            <img src={qrUrl} alt={`UPI QR for ₹${totalAmount}`} className="h-auto w-56 max-w-full object-contain" />
                          </div>
                        ) : (
                          <p className="mt-6 text-xs text-muted">QR image not configured yet.</p>
                        )}
                        {info?.upiId && (
                          <div className="mt-3 space-y-1 text-xs text-muted">
                            <p>
                              UPI ID: <strong className="select-all text-chalk">{info.upiId}</strong>
                            </p>
                            {info?.payeeName && <p>Payee: {info.payeeName}</p>}
                            {info?.upiUri && (
                              <a
                                href={info.upiUri}
                                className="mt-2 inline-block rounded-sm border border-tape/50 px-3 py-1.5 font-display text-xs text-tape hover:bg-tape/10"
                              >
                                Open in UPI App (₹{totalAmount})
                              </a>
                            )}
                          </div>
                        )}
                        {info?.instructionsText && (
                          <div className="mt-4 text-left text-xs text-muted">
                            <ParagraphText text={info.instructionsText} className="space-y-2" />
                          </div>
                        )}
                      </div>

                      <form
                        noValidate
                        onSubmit={handleRequestSubmitProof}
                        className="space-y-4 rounded-sm border border-[#c8b183]/25 bg-board p-6"
                      >
                        <h2 className="font-display text-lg text-chalk">Submit Payment Proof</h2>
                        <div>
                          <label className="mb-1 block text-xs uppercase text-muted">
                            Payment Screenshot *
                          </label>
                          <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-dashed ${inputBorderClass(Boolean(errors.screenshotUrl))} bg-ink px-4 py-4 text-xs text-chalk`}>
                            <Upload className="size-4" />
                            {uploading ? "Uploading..." : screenshotUrl ? "Replace Screenshot" : "Upload Screenshot"}
                            <input type="file" accept="image/*" onChange={handleScreenshotUpload} className="hidden" />
                          </label>
                          <FieldError message={errors.screenshotUrl} />
                          {screenshotUrl && (
                            <img src={screenshotUrl} alt="Uploaded payment proof" className="mt-2 max-h-32 rounded-sm border border-chalk/15 object-contain" />
                          )}
                        </div>

                        <div>
                          <label className="mb-1 block text-xs uppercase text-muted">
                            UTR / Transaction ID *
                          </label>
                          <input
                            type="text"
                            value={utr}
                            onChange={(e) => {
                              setUtr(e.target.value);
                              clearError("utr");
                            }}
                            placeholder="12-digit UTR / Ref No."
                            className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.utr))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                          />
                          <FieldError message={errors.utr} />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs uppercase text-muted">
                            Actual Bank Account Holder Name *
                          </label>
                          <input
                            type="text"
                            value={accountHolderName}
                            onChange={(e) => {
                              setAccountHolderName(e.target.value);
                              clearError("accountHolderName");
                            }}
                            placeholder="Exact name on paying bank account"
                            className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.accountHolderName))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                          />
                          <FieldError message={errors.accountHolderName} />
                        </div>

                        <button
                          type="submit"
                          disabled={submitting || uploading}
                          className={buttonClasses("primary", "w-full text-xs disabled:opacity-60")}
                        >
                          {submitting ? "Submitting..." : "Submit Payment Proof"}
                        </button>
                      </form>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </Container>
      </main>

      {showPrePaymentPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Non-Refundable Payment"
        >
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-sm border border-[#c8b183]/35 bg-[#150e10] p-6 text-chalk shadow-2xl">
            <div className="mb-4 border-b border-chalk/10 pb-3">
              <h3 className="font-display text-xl text-chalk">Confirm Non-Refundable Payment</h3>
            </div>

            <div className="space-y-4 text-sm text-chalk/85">
              <div className="flex items-start gap-2.5 rounded-sm border border-evidence/50 bg-[#240b0d] p-3.5 text-xs text-chalk">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-evidence-glow" />
                <div className="space-y-1.5">
                  <p className="font-semibold text-evidence-glow">Payment is strictly non-refundable.</p>
                  <ParagraphText
                    text={prePaymentPopupText}
                    className="space-y-1.5 text-xs leading-relaxed text-chalk"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-xs text-chalk">
                <input
                  type="checkbox"
                  checked={prePaymentChecked}
                  onChange={(e) => setPrePaymentChecked(e.target.checked)}
                  className="mt-0.5 accent-evidence"
                />
                <span>
                  I understand that this payment is <strong>non-refundable</strong> and that our team roster will be permanently locked upon submission.
                </span>
              </label>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={!prePaymentChecked}
                  onClick={() => setPrePaymentAck(true)}
                  className={buttonClasses("primary", "w-full sm:w-auto sm:min-w-[120px] text-xs disabled:opacity-50")}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal open={pendingModalOpen} onClose={() => setPendingModalOpen(false)} title="Payment Proof Submitted">
        <div className="space-y-3 text-sm text-chalk/85">
          <p>
            Your payment status is now <strong className="text-tape">Pending Verification</strong>.
          </p>
          <p className="text-muted">
            Once verified by our organising team, you will receive a confirmation email and your Offline Round seat at GCETTB will be officially confirmed.
          </p>
          <button type="button" onClick={() => setPendingModalOpen(false)} className={buttonClasses("primary", "mt-2 w-full text-xs")}>
            Got It
          </button>
        </div>
      </Modal>
    </>
  );
}