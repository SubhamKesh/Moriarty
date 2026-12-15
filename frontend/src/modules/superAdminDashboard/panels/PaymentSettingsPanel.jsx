import { useEffect, useState } from "react";
import { Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadPaymentQrPng } from "@/lib/cloudinaryUpload";
import { DEFAULT_FEES } from "@/lib/constants";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const TEAM_SIZES = [1, 2, 3, 4, 5];

export default function PaymentSettingsPanel() {
  const toast = useToast();
  const [settings, setSettings] = useState({
    hardwareFee: DEFAULT_FEES.HARDWARE,
    softwareFee: DEFAULT_FEES.SOFTWARE,
    confirmationEta: "Approximately 1 week",
    instructionsText: "",
    portalEnabled: true,
    qrMap: {}, // key: `${track}_${size}` -> url
  });
  const [uploadingKey, setUploadingKey] = useState("");

  useEffect(() => {
    api
      .get("/superadmin/payment-settings")
      .then((res) => {
        if (res) setSettings((prev) => ({ ...prev, ...res }));
      })
      .catch(() => {});
  }, []);

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put("/superadmin/payment-settings", settings);
      toast.success("Payment settings saved.");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleQrUpload = async (track, size, file) => {
    if (!file) return;
    const key = `${track}_${size}`;
    setUploadingKey(key);
    try {
      const up = await uploadPaymentQrPng(file, { track, teamSize: size });
      await api.put("/superadmin/payment-settings/qr", {
        track,
        teamSize: size,
        qrUrl: up.url,
      });
      setSettings((prev) => ({
        ...prev,
        qrMap: { ...(prev.qrMap || {}), [key]: up.url },
      }));
      toast.success(`Lossless PNG QR saved for ${track} (${size} member${size > 1 ? "s" : ""}).`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingKey("");
    }
  };

  return (
    <div className="space-y-8">
      <h2 className="font-display text-2xl text-chalk">Payment Settings & Lossless PNG UPI QRs</h2>

      <form onSubmit={saveSettings} className="space-y-4 rounded-sm border border-chalk/15 bg-ink p-5">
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

        <button type="submit" className={buttonClasses("primary", "text-xs")}>
          Save Fee & Instruction Settings
        </button>
      </form>

      {/* Track × Team Size (1–5) Lossless PNG QR Grid */}
      {["HARDWARE", "SOFTWARE"].map((track) => {
        const fee = track === "HARDWARE" ? settings.hardwareFee : settings.softwareFee;
        return (
          <div key={track} className="space-y-3">
            <h3 className="font-display text-lg text-tape">
              {track} Track — Lossless PNG QR Codes (Strictly image/png, Max 1 MB)
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {TEAM_SIZES.map((size) => {
                const key = `${track}_${size}`;
                const qrUrl = settings.qrMap?.[key];
                return (
                  <div
                    key={key}
                    className="flex flex-col items-center rounded-sm border border-chalk/15 bg-ink p-4 text-center"
                  >
                    <p className="font-display text-xs text-chalk">
                      {size === 1 ? "Solo (1)" : `Team of ${size}`}
                    </p>
                    <p className="text-xs text-tape">Fixed: ₹{fee * size}</p>
                    <div className="my-3 flex h-28 w-28 items-center justify-center rounded-sm bg-white/95 p-1.5">
                      {qrUrl ? (
                        <img src={qrUrl} alt={`${track} ${size} QR`} className="h-full w-full object-contain" />
                      ) : (
                        <span className="text-[11px] text-ink/60">No PNG</span>
                      )}
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-chalk/25 px-2.5 py-1 text-[11px] text-chalk hover:border-tape">
                      <Upload className="size-3" />
                      {uploadingKey === key ? "Uploading..." : qrUrl ? "Replace PNG" : "Upload PNG"}
                      <input
                        type="file"
                        accept="image/png"
                        onChange={(e) => handleQrUpload(track, size, e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
