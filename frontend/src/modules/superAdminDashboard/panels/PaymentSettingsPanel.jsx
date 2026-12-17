import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { DEFAULT_FEES } from "@/lib/constants";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function PaymentSettingsPanel() {
  const toast = useToast();
  const [settings, setSettings] = useState({
    hardwareFee: DEFAULT_FEES.HARDWARE,
    softwareFee: DEFAULT_FEES.SOFTWARE,
    upiId: "",
    payeeName: "Moriarty Hackathon",
    confirmationEta: "Approximately 1 week",
    instructionsText: "",
    portalEnabled: true,
    version: 1,
  });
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
            portalEnabled: res.isPaymentRequired ?? res.portalEnabled ?? true,
            version: res.version ?? 1,
          }));
        }
      })
      .catch((err) => {
        toast.error(err.message || "Could not load payment settings.");
      });
  }, [toast]);

  const saveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put("/superadmin/payment-settings", settings);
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

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl text-chalk">Payment & Dynamic UPI QR Settings</h2>
        <p className="mt-1 text-xs text-muted">
          Exact-amount UPI QR codes are generated automatically for every team based on track, team size, and the UPI ID below.
        </p>
      </div>

      <form onSubmit={saveSettings} className="space-y-4 rounded-sm border border-chalk/15 bg-ink p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs uppercase text-muted">Receiving UPI ID *</label>
            <input
              type="text"
              required
              placeholder="e.g. moriarty@okaxis"
              value={settings.upiId}
              onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
              className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
            />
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

        <textarea
          rows={3}
          placeholder="Payment instructions shown beside the QR code..."
          value={settings.instructionsText}
          onChange={(e) => setSettings({ ...settings, instructionsText: e.target.value })}
          className="w-full rounded-sm border border-chalk/20 bg-board p-3 text-sm text-chalk"
        />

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
    </div>
  );
}