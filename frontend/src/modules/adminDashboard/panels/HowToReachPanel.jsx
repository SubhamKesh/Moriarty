import { useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function HowToReachPanel() {
  const toast = useToast();
  const [venueName, setVenueName] = useState("");
  const [address, setAddress] = useState("");
  const [mapUrl, setMapUrl] = useState("");
  const [routesText, setRoutesText] = useState("");

  useEffect(() => {
    api
      .get("/admin/how-to-reach")
      .then((res) => {
        if (!res) return;
        setVenueName(res.venueName || "");
        setAddress(res.address || "");
        setMapUrl(res.mapUrl || "");
        if (Array.isArray(res.routes)) {
          setRoutesText(res.routes.map((r) => `${r.mode}: ${r.details}`).join("\n"));
        }
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const routes = routesText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [mode, ...rest] = line.split(":");
        return { mode: (mode || "Transit").trim(), details: rest.join(":").trim() || line };
      });
    try {
      await api.put("/admin/how-to-reach", { venueName, address, mapUrl, routes });
      toast.success("How to Reach info saved.");
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <h2 className="font-display text-2xl text-chalk">How to Get to College</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          placeholder="Venue Name"
          value={venueName}
          onChange={(e) => setVenueName(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
        <input
          placeholder="Google Maps Link"
          value={mapUrl}
          onChange={(e) => setMapUrl(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
      </div>
      <input
        placeholder="Full Address"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
      />
      <textarea
        rows={5}
        placeholder="One route per line, e.g. Rail: 15 min from Central Station"
        value={routesText}
        onChange={(e) => setRoutesText(e.target.value)}
        className="w-full rounded-sm border border-chalk/20 bg-ink p-3 text-sm text-chalk"
      />
      <button type="submit" className={buttonClasses("primary", "text-xs")}>
        Save Directions
      </button>
    </form>
  );
}
