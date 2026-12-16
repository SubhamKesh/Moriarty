import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function HowToReachPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [collegeName, setCollegeName] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [routesText, setRoutesText] = useState("");
  const [helplineNote, setHelplineNote] = useState("");
  const [version, setVersion] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/admin/how-to-reach")
      .then((res) => {
        if (!res) return;
        setCollegeName(res.collegeName || res.venueName || "");
        setAddressLine(res.addressLine || res.address || "");
        setGoogleMapsUrl(res.googleMapsUrl || res.mapUrl || "");
        setHelplineNote(res.helplineNote || "");
        if (Number.isInteger(res.version)) setVersion(res.version);
        if (Array.isArray(res.routes)) {
          setRoutesText(res.routes.map((r) => `${r.mode}: ${r.details}`).join("\n"));
        }
      })
      .catch((err) => {
        toast.error(err.message || "Could not load How to Reach info.");
      });
  }, [toast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const routes = routesText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [mode, ...rest] = line.split(":");
        return { mode: (mode || "Transit").trim(), details: rest.join(":").trim() || line };
      });
    try {
      const res = await api.put("/admin/how-to-reach", {
        collegeName: collegeName.trim(),
        addressLine: addressLine.trim(),
        googleMapsUrl: googleMapsUrl.trim() || null,
        routes,
        helplineNote: helplineNote.trim() || null,
        version,
      });
      if (Number.isInteger(res?.version)) setVersion(res.version);
      toast.success("How to Reach info saved.");
      refresh?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <h2 className="font-display text-2xl text-chalk">How to Get to College</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          placeholder="College / Venue Name"
          value={collegeName}
          onChange={(e) => setCollegeName(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
        <input
          placeholder="Google Maps Link (https://...)"
          value={googleMapsUrl}
          onChange={(e) => setGoogleMapsUrl(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
      </div>
      <input
        placeholder="Full Address"
        value={addressLine}
        onChange={(e) => setAddressLine(e.target.value)}
        className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
      />
      <textarea
        rows={5}
        placeholder="One route per line, e.g. Rail: 15 min from Central Station"
        value={routesText}
        onChange={(e) => setRoutesText(e.target.value)}
        className="w-full rounded-sm border border-chalk/20 bg-ink p-3 text-sm text-chalk"
      />
      <input
        placeholder="Helpline / Travel Note (optional)"
        value={helplineNote}
        onChange={(e) => setHelplineNote(e.target.value)}
        className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
      />
      <button type="submit" disabled={saving} className={buttonClasses("primary", "text-xs")}>
        {saving ? "Saving..." : "Save Directions"}
      </button>
    </form>
  );
}
