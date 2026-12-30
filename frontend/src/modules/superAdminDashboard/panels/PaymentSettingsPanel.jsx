import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { DEFAULT_FEES } from "@/lib/constants";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,64}$/;
const DEFAULT_PRE_PAYMENT_POPUP_TEXT =
  "All offline round fees are strictly non-refundable. Only the team leader pays for the entire team.";
const DEFAULT_OFFLINE_ELIGIBILITY_TITLE =
  "Complete Payment to Confirm Offline Round Eligibility";
const DEFAULT_OFFLINE_ELIGIBILITY_TEXT =
  "Congratulations on qualifying for the Grand Offline Round at GCETTB! To confirm your team's seat and be eligible for the offline finale, your team leader must complete the registration fee payment and submit payment proof below.";
const DEFAULT_PAYMENT_PENDING_TITLE =
  "Payment Proof Received — Verification Pending";
const DEFAULT_PAYMENT_PENDING_TEXT =
  "Thank you for submitting your offline round payment proof. Our organising team is manually verifying your transaction. Please do not pay again—you will receive a confirmation email once verified and your Offline Round seat is confirmed.";

export default function PaymentSettingsPanel() {
  const toast = useToast();
  const [settings, setSettings] = useState({
    hardwareFee: DEFAULT_FEES.HARDWARE,
    softwareFee: DEFAULT_FEES.SOFTWARE,
    upiId: "",
    payeeName: "Moriarty Hackathon",
    confirmationEta: "Approximately 1 week",
    instructionsText: "",
    prePaymentPopupText: DEFAULT_PRE_PAYMENT_POPUP_TEXT,
    offlinePaymentEligibilityTitle: DEFAULT_OFFLINE_ELIGIBILITY_TITLE,
    offlinePaymentEligibilityText: DEFAULT_OFFLINE_ELIGIBILITY_TEXT,
    paymentPendingTitle: DEFAULT_PAYMENT_PENDING_TITLE,
    paymentPendingText: DEFAULT_PAYMENT_PENDING_TEXT,
    portalEnabled: true,
    version: 1,
  });
  const [upiError, setUpiError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/superadmin/payment-settings")
      .then((res) => {
        if (res) {
          setSettings((prev) => ({
            ...prev,
            hardwareFee: res.hardwareFeePerPersonInr ?? res.hardwareFee ?? prev.hardwareFee,
            softwareFee: res.softwareFeePerPersonInr ?? res.softwareFee ?? prev.softwareFee,
            upiId: res.upiId ?? "",
            payeeName: res.payeeName ?? "Moriarty Hackathon",
            confirmationEta: res.confirmationEtaText ?? res.confirmationEta ?? prev.confirmationEta,
            instructionsText: res.instructionsText ?? "",
            prePaymentPopupText:
              res.prePaymentPopupText ??
              res.extraConfig?.prePaymentPopupText ??
              DEFAULT_PRE_PAYMENT_POPUP_TEXT,
            offlinePaymentEligibilityTitle:
              res.offlinePaymentEligibilityTitle ??
              res.extraConfig?.offlinePaymentEligibilityTitle ??
              DEFAULT_OFFLINE_ELIGIBILITY_TITLE,
            offlinePaymentEligibilityText:
              res.offlinePaymentEligibilityText ??
              res.extraConfig?.offlinePaymentEligibilityText ??
              DEFAULT_OFFLINE_ELIGIBILITY_TEXT,
            paymentPendingTitle:
              res.paymentPendingTitle ??
              res.extraConfig?.paymentPendingTitle ??
              DEFAULT_PAYMENT_PENDING_TITLE,
            paymentPendingText:
              res.paymentPendingText ??
              res.extraConfig?.paymentPendingText ??
              DEFAULT_PAYMENT_PENDING_TEXT,
            portalEnabled: res.isPaymentRequired ?? res.portalEnabled ?? true,
            version: res.version ?? 1,
          }));
        }
      })
      .catch((err) => {
        toast.error(err.message || "Could not load payment settings.");
      });
  }, [toast]);

  const validateUpi = (val) => {
    const trimmed = String(val || "").trim();
    if (!trimmed) return "Receiving UPI ID is required.";
    if (!UPI_REGEX.test(trimmed)) return "Invalid UPI ID format (expected e.g. moriarty@okaxis).";
    return "";
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    const err = validateUpi(settings.upiId);
    if (err) {
      setUpiError(err);
      return;
    }
    setUpiError("");
    setSaving(true);
    try {
      const res = await api.put("/superadmin/payment-settings", {
        ...settings,
        upiId: settings.upiId.trim(),
      });
      if (res?.version) {
        setSettings((prev) => ({ ...prev, version: res.version }));
      }
      toast.success("Payment & UPI QR settings saved.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const swFee = Number(settings.softwareFee) || 0;
  const hwFee = Number(settings.hardwareFee) || 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-chalk">Payment & Dynamic UPI QR Settings</h2>
        <p className="mt-1 text-xs text-muted">
          Exact-amount UPI QR codes are generated automatically for every team based on track, team size, and the UPI ID below.
        </p>
      </div>

      <form noValidate onSubmit={saveSettings} className="space-y-4 rounded-sm border border-chalk/15 bg-ink p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Receiving UPI ID *</label>
            <input
              type="text"
              required
              placeholder="e.g. moriarty@okaxis"
              value={settings.upiId}
              onChange={(e) => {
                setSettings({ ...settings, upiId: e.target.value });
                if (upiError) setUpiError(validateUpi(e.target.value));
              }}
              className={`w-full rounded-sm border ${inputBorderClass(Boolean(upiError))} bg-board px-3 py-2 text-sm text-chalk focus:outline-none`}
            />
            <FieldError message={upiError} />
          </div>
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Payee Display Name</label>
            <input
              type="text"
              placeholder="Moriarty Hackathon"
              value={settings.payeeName}
              onChange={(e) => setSettings({ ...settings, payeeName: e.target.value })}
              className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Hardware Fee / Person (₹)</label>
            <input
              type="number"
              min={1}
              value={settings.hardwareFee}
              onChange={(e) => setSettings({ ...settings, hardwareFee: Number(e.target.value) })}
              className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Software Fee / Person (₹)</label>
            <input
              type="number"
              min={1}
              value={settings.softwareFee}
              onChange={(e) => setSettings({ ...settings, softwareFee: Number(e.target.value) })}
              className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Verification ETA Text</label>
            <input
              value={settings.confirmationEta}
              onChange={(e) => setSettings({ ...settings, confirmationEta: e.target.value })}
              className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
            />
          </div>
        </div>

        <RichContentEditor
          label="Pop up before payment"
          value={settings.prePaymentPopupText}
          onChange={(val) => setSettings((prev) => ({ ...prev, prePaymentPopupText: val }))}
          placeholder="Write the notice shown to team leaders in a pop-up before the UPI QR page..."
          minHeight={110}
          defaultPreview
          previewTitle="Live Pop-up Before Payment Preview"
        />

        <RichContentEditor
          label="Payment Instructions (shown beside QR code)"
          value={settings.instructionsText}
          onChange={(val) => setSettings((prev) => ({ ...prev, instructionsText: val }))}
          placeholder="Write formatted payment instructions or toggle Raw HTML..."
          minHeight={110}
          defaultPreview
          previewTitle="Live Payment Instructions Preview"
        />

        <div className="space-y-3 rounded-sm border border-tape/30 bg-board/60 p-4">
          <p className="font-display text-xs uppercase tracking-wider text-tape">
            Offline Round Selected — Payment Eligibility Page
          </p>
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Page Headline</label>
            <input
              type="text"
              value={settings.offlinePaymentEligibilityTitle}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, offlinePaymentEligibilityTitle: e.target.value }))
              }
              className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
            />
          </div>
          <RichContentEditor
            label="Offline Payment Eligibility Page Content"
            value={settings.offlinePaymentEligibilityText}
            onChange={(val) =>
              setSettings((prev) => ({ ...prev, offlinePaymentEligibilityText: val }))
            }
            placeholder="Shown to teams selected for the Offline Round before they pay..."
            minHeight={110}
            defaultPreview
            previewTitle="Live Offline Payment Eligibility Preview"
          />
        </div>

        <div className="space-y-3 rounded-sm border border-chalk/20 bg-board/60 p-4">
          <p className="font-display text-xs uppercase tracking-wider text-tape">
            Payment Pending Confirmation Page (/payment-pending)
          </p>
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Page Headline</label>
            <input
              type="text"
              value={settings.paymentPendingTitle}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, paymentPendingTitle: e.target.value }))
              }
              className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
            />
          </div>
          <RichContentEditor
            label="Payment Pending Confirmation Page Content"
            value={settings.paymentPendingText}
            onChange={(val) => setSettings((prev) => ({ ...prev, paymentPendingText: val }))}
            placeholder="Shown immediately after the leader submits offline payment proof..."
            minHeight={110}
            defaultPreview
            previewTitle="Live Payment Pending Confirmation Preview"
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-chalk">
          <input
            type="checkbox"
            checked={Boolean(settings.portalEnabled)}
            onChange={(e) => setSettings({ ...settings, portalEnabled: e.target.checked })}
            className="accent-evidence"
          />
          Payment Portal Enabled
        </label>

        <button type="submit" disabled={saving} className={buttonClasses("primary", "text-xs disabled:opacity-60")}>
          {saving ? "Saving..." : "Save Payment & UPI Settings"}
        </button>
      </form>

      <div className="rounded-sm border border-chalk/15 bg-board p-5">
        <p className="font-display text-xs uppercase tracking-wider text-tape">
          Live Team Fee Preview (1–4 Members)
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {[
            { name: "Software Track", perPerson: swFee },
            { name: "Hardware Track", perPerson: hwFee },
          ].map((track) => (
            <div key={track.name} className="rounded-sm border border-chalk/10 bg-ink p-3.5 text-xs">
              <p className="font-display text-chalk">{track.name} · ₹{track.perPerson}/person</p>
              <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                {[1, 2, 3, 4].map((size) => (
                  <div key={size} className="rounded-sm border border-chalk/10 bg-board py-1.5">
                    <p className="text-[10px] text-muted">{size} {size === 1 ? "member" : "members"}</p>
                    <p className="font-display text-sm text-tape">₹{track.perPerson * size}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}