import { useEffect, useState } from "react";
import { Bus, ExternalLink, Eye, EyeOff, MapPin, Plane, Plus, TrainFront, Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { RichContent } from "@/lib/textFormat";
import { stripHtmlToText } from "@/lib/richContent";

function routeIcon(mode) {
  const m = String(mode || "").toLowerCase();
  if (m.includes("air") || m.includes("flight")) return Plane;
  if (m.includes("rail") || m.includes("train")) return TrainFront;
  return Bus;
}

export default function HowToReachPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [collegeName, setCollegeName] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [routes, setRoutes] = useState([
    { mode: "By Rail", details: "" },
    { mode: "By Road / Bus", details: "" },
    { mode: "By Air", details: "" },
  ]);
  const [helplineNote, setHelplineNote] = useState("");
  const [version, setVersion] = useState(1);
  const [saving, setSaving] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(true);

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
        if (Array.isArray(res.routes) && res.routes.length > 0) {
          setRoutes(res.routes.map((r) => ({ mode: r.mode || "Transit", details: r.details || "" })));
        }
      })
      .catch((err) => {
        toast.error(err.message || "Could not load How to Reach info.");
      });
  }, [toast]);

  const updateRoute = (idx, field, val) => {
    setRoutes((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  const addRoute = () => {
    setRoutes((prev) => [...prev, { mode: "", details: "" }]);
  };

  const removeRoute = (idx) => {
    setRoutes((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const cleanedRoutes = routes
      .map((r) => ({ mode: r.mode.trim() || "Transit", details: r.details.trim() }))
      .filter((r) => r.details.length > 0);
    try {
      const res = await api.put("/admin/how-to-reach", {
        collegeName: collegeName.trim(),
        addressLine: addressLine.trim(),
        googleMapsUrl: googleMapsUrl.trim() || null,
        routes: cleanedRoutes,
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

  const visibleRoutes = routes.filter((r) => r.mode.trim() || stripHtmlToText(r.details));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-chalk">How to Get to College</h2>
        <button
          type="button"
          onClick={() => setShowCardPreview((p) => !p)}
          className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-display text-xs transition ${
            showCardPreview
              ? "border-tape/50 bg-tape/15 text-tape"
              : "border-chalk/20 bg-ink text-muted hover:text-chalk"
          }`}
        >
          {showCardPreview ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          {showCardPreview ? "Live Card View On" : "Show Live Card View"}
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-4 rounded-sm border border-chalk/15 bg-ink p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            placeholder="College / Venue Name"
            value={collegeName}
            onChange={(e) => setCollegeName(e.target.value)}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
          <input
            placeholder="Google Maps Link (https://...)"
            value={googleMapsUrl}
            onChange={(e) => setGoogleMapsUrl(e.target.value)}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
        </div>
        <input
          placeholder="Full Address"
          value={addressLine}
          onChange={(e) => setAddressLine(e.target.value)}
          className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />

        {/* Structured Route Cards Editor */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="font-display text-xs uppercase tracking-wider text-tape">
              Transit Routes ({routes.length})
            </label>
            <button
              type="button"
              onClick={addRoute}
              className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 bg-board px-2.5 py-1 text-xs text-chalk hover:border-tape"
            >
              <Plus className="size-3.5" /> Add Route
            </button>
          </div>
          <div className="space-y-2.5">
            {routes.map((r, idx) => (
              <div key={idx} className="grid gap-2 rounded-sm border border-chalk/15 bg-board/70 p-3 sm:grid-cols-[180px_1fr_auto]">
                <input
                  placeholder="Mode (e.g. By Rail)"
                  value={r.mode}
                  onChange={(e) => updateRoute(idx, "mode", e.target.value)}
                  className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
                />
                <input
                  placeholder="Route details (e.g. 15 min auto from Berhampore Court Station)"
                  value={r.details}
                  onChange={(e) => updateRoute(idx, "details", e.target.value)}
                  className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
                />
                <button
                  type="button"
                  title="Remove route"
                  onClick={() => removeRoute(idx)}
                  className="inline-flex items-center justify-center rounded-sm border border-evidence/30 px-2.5 py-2 text-evidence-glow hover:bg-evidence/15"
                >
                  <Trash className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Rich Formatted Helpline / Travel Note */}
        <RichContentEditor
          label="Helpline / Travel Note (optional)"
          value={helplineNote}
          onChange={setHelplineNote}
          placeholder="Add formatted arrival tips, volunteer desk timings, or toggle Raw HTML..."
          minHeight={95}
          defaultPreview={false}
        />

        <button type="submit" disabled={saving} className={buttonClasses("primary", "text-xs")}>
          {saving ? "Saving..." : "Save Directions"}
        </button>
      </form>

      {/* Live Website Card View matching sections/HowToReach */}
      {showCardPreview && (
        <div className="rounded-sm border border-tape/25 bg-board p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-tape">
              <Eye className="size-3.5" /> Live How to Reach Cards
            </span>
            <span className="text-[11px] text-muted">Matches /how-to-reach layout</span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-sm border border-[#c8b183]/25 bg-ink/80 p-5">
              <MapPin className="size-6 text-evidence-glow" aria-hidden="true" />
              <h3 className="mt-3 font-display text-lg text-chalk">Campus Venue</h3>
              <p className="mt-1.5 text-xs font-medium text-tape">
                {collegeName || "College / Venue Name"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {addressLine || "Full campus address appears here..."}
              </p>
              {googleMapsUrl && (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 font-display text-xs text-tape hover:text-chalk"
                >
                  Open in Google Maps <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>

            {visibleRoutes.map((r, idx) => {
              const Icon = routeIcon(r.mode);
              return (
                <div key={idx} className="rounded-sm border border-chalk/10 bg-ink/70 p-5">
                  <Icon className="size-6 text-tape" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-lg text-chalk">{r.mode || "Transit"}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {r.details || "Route details appear here..."}
                  </p>
                </div>
              );
            })}
          </div>

          {stripHtmlToText(helplineNote) && (
            <div className="mt-4 rounded-sm border border-tape/25 bg-ink/80 p-4">
              <p className="mb-1.5 font-display text-[11px] uppercase tracking-wider text-tape">
                Travel & Helpline Note
              </p>
              <RichContent text={helplineNote} className="text-xs leading-relaxed text-chalk/90" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
