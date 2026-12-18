import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash, Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP, uploadPdfDocument } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { LOCAL_DEVELOPERS } from "@/sections/Footer/developers";

const TEAM_LABELS = { frontend: "Frontend", backend: "Backend", database: "Database" };

// social platforms that get their own input box; anything else is carried through untouched
const KNOWN_SOCIALS = ["github", "linkedin", "instagram", "email"];

const EMPTY_DEV = {
  name: "",
  post: "",
  image: "",
  bio: "",
  github: "",
  linkedin: "",
  instagram: "",
  email: "",
  extraSocials: [], // other platforms already stored on the backend
};

// the team badge on the site is detected from the post text
const detectTeam = (raw) => {
  const s = String(raw || "").toLowerCase();
  if (/front/.test(s)) return "frontend";
  if (/back|server|api/.test(s)) return "backend";
  if (/database|\bdb\b|sql|mongo/.test(s)) return "database";
  return "";
};

// backend `socials` (array of { platform, url } or an object map) -> flat list
const socialsFromApi = (d) => {
  const out = [];
  if (Array.isArray(d.socials)) {
    d.socials.forEach((s) =>
      out.push({ platform: String(s.platform || s.label || "").toLowerCase(), url: s.url || s.href || "" })
    );
  } else if (d.socials && typeof d.socials === "object") {
    Object.entries(d.socials).forEach(([k, v]) => out.push({ platform: k.toLowerCase(), url: v }));
  }
  // entries saved in the older flat format
  [...KNOWN_SOCIALS, "twitter"].forEach((k) => d[k] && out.push({ platform: k, url: d[k] }));
  if (d.link) out.push({ platform: "link", url: d.link });
  return out.filter((s) => s.platform && typeof s.url === "string" && s.url.trim());
};

// backend -> editable form row
const devFromApi = (d) => {
  const socials = socialsFromApi(d);
  const first = (k) => socials.find((s) => s.platform === k)?.url || "";
  return {
    ...EMPTY_DEV,
    name: d.name || "",
    post: d.post || d.role || "",
    image: d.image || "",
    bio: d.bio || "",
    github: first("github"),
    linkedin: first("linkedin"),
    instagram: first("instagram"),
    email: first("email"),
    extraSocials: socials.filter((s) => !KNOWN_SOCIALS.includes(s.platform)),
  };
};

// form row -> backend payload: { name, post, image, bio, socials: [{ platform, url }] }
const devToApi = (d) => ({
  name: d.name.trim(),
  post: d.post.trim(),
  image: d.image.trim(),
  bio: d.bio.trim(),
  socials: [
    ...KNOWN_SOCIALS.map((k) => ({ platform: k, url: d[k].trim() })).filter((s) => s.url),
    ...d.extraSocials,
  ],
});

const inputCls = "rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk";

export default function SiteSettingsPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [saving, setSaving] = useState(false);
  const [uploadingDev, setUploadingDev] = useState(null);
  const [form, setForm] = useState({
    name: "",
    venue: "",
    contactEmail: "",
    brochurePdfUrl: "",
    sopPdfUrl: "",
    whatsappChannelUrl: "",
    registrationOpen: true,
    pptSubmissionOpen: false,
    developers: [],
    version: 1,
  });

  useEffect(() => {
    api
      .get("/admin/site-settings")
      .then((res) => {
        if (!res) return;
        setForm({
          name: res.name || "",
          venue: res.venue || "",
          contactEmail: res.contactEmail || "",
          brochurePdfUrl: res.brochurePdfUrl || "",
          sopPdfUrl: res.sopPdfUrl || "",
          whatsappChannelUrl: res.whatsappChannelUrl || "",
          registrationOpen: res.registrationOpen ?? true,
          pptSubmissionOpen: res.pptSubmissionOpen ?? false,
          developers: Array.isArray(res.developers) ? res.developers.map(devFromApi) : [],
          version: Number.isInteger(res.version) ? res.version : 1,
        });
      })
      .catch((err) => {
        toast.error(err.message || "Could not load site settings.");
      });
  }, [toast]);

  const uploadPdf = async (field, file) => {
    if (!file) return;
    try {
      const up = await uploadPdfDocument(file, { scope: "admin", purpose: "site_document" });
      setForm((p) => ({ ...p, [field]: up.url }));
      toast.success("PDF uploaded to Cloudinary.");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const updateDev = (i, patch) =>
    setForm((p) => ({
      ...p,
      developers: p.developers.map((d, idx) => (idx === i ? { ...d, ...patch } : d)),
    }));

  const addDev = () => setForm((p) => ({ ...p, developers: [...p.developers, { ...EMPTY_DEV }] }));

  const removeDev = (i) =>
    setForm((p) => ({ ...p, developers: p.developers.filter((_, idx) => idx !== i) }));

  const moveDev = (i, dir) =>
    setForm((p) => {
      const j = i + dir;
      if (j < 0 || j >= p.developers.length) return p;
      const next = [...p.developers];
      [next[i], next[j]] = [next[j], next[i]];
      return { ...p, developers: next };
    });

  const uploadDevPhoto = async (i, file) => {
    if (!file) return;
    setUploadingDev(i);
    try {
      // reuses the organiser photo preset (square WebP); swap if you add a dedicated developer preset
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "organiser_photo" });
      updateDev(i, { image: up.url });
      toast.success("Developer photo compressed (WebP) & uploaded.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingDev(null);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const developers = form.developers.filter((d) => d.name.trim()).map(devToApi);
    try {
      const res = await api.put("/admin/site-settings", {
        name: form.name.trim(),
        venue: form.venue.trim(),
        contactEmail: form.contactEmail.trim(),
        brochurePdfUrl: form.brochurePdfUrl.trim() || null,
        sopPdfUrl: form.sopPdfUrl.trim() || null,
        whatsappChannelUrl: form.whatsappChannelUrl.trim() || null,
        registrationOpen: Boolean(form.registrationOpen),
        pptSubmissionOpen: Boolean(form.pptSubmissionOpen),
        developers,
        version: form.version,
      });
      if (Number.isInteger(res?.version)) {
        setForm((p) => ({ ...p, version: res.version }));
      }
      toast.success("Site settings saved.");
      refresh?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <h2 className="font-display text-2xl text-chalk">Site Settings, PDFs & Developer Credits</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          placeholder="Hackathon Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
        <input
          placeholder="Contact Email (no phone numbers)"
          value={form.contactEmail}
          onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
        <input
          placeholder="Venue"
          value={form.venue}
          onChange={(e) => setForm({ ...form, venue: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
        <input
          placeholder="Official WhatsApp Channel URL"
          value={form.whatsappChannelUrl}
          onChange={(e) => setForm({ ...form, whatsappChannelUrl: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
      </div>

      <div className="flex flex-wrap gap-6 rounded-sm border border-chalk/15 bg-ink px-4 py-3 text-sm text-chalk">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={Boolean(form.registrationOpen)}
            onChange={(e) => setForm({ ...form, registrationOpen: e.target.checked })}
            className="accent-evidence"
          />
          Registration Open
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={Boolean(form.pptSubmissionOpen)}
            onChange={(e) => setForm({ ...form, pptSubmissionOpen: e.target.checked })}
            className="accent-evidence"
          />
          PPT Submission Open
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-ink p-3 text-xs text-tape">
          <Upload className="size-4" />
          {form.brochurePdfUrl ? "Replace Brochure PDF" : "Upload Brochure PDF"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => uploadPdf("brochurePdfUrl", e.target.files?.[0])}
            className="hidden"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-ink p-3 text-xs text-tape">
          <Upload className="size-4" />
          {form.sopPdfUrl ? "Replace SOP PDF" : "Upload SOP PDF"}
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => uploadPdf("sopPdfUrl", e.target.files?.[0])}
            className="hidden"
          />
        </label>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="block text-xs uppercase text-muted">
            "Meet the Developers" Credits
          </label>
          <button
            type="button"
            onClick={addDev}
            className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 bg-ink px-2.5 py-1.5 text-xs text-tape hover:border-tape"
          >
            <Plus className="size-3.5" /> Add developer
          </button>
        </div>

        {LOCAL_DEVELOPERS.length > 0 && (
          <p className="rounded-sm border border-chalk/15 bg-ink p-3 text-xs leading-relaxed text-muted">
            <span className="text-tape">Built-in developers (set in code, always shown first):</span>{" "}
            {LOCAL_DEVELOPERS.map((d) => d.name).join(", ")}. Developers added below appear after
            them. Use the same name as a built-in developer to override their details.
          </p>
        )}

        {form.developers.length === 0 && (
          <p className="rounded-sm border border-dashed border-chalk/20 p-4 text-xs text-muted">
            No extra developers added yet.
          </p>
        )}

        {form.developers.map((dev, i) => (
          <div key={i} className="space-y-3 rounded-sm border border-chalk/15 bg-board p-4">
            <div className="flex items-start gap-3">
              {dev.image ? (
                <img
                  src={dev.image}
                  alt=""
                  className="size-16 shrink-0 rounded-full object-cover ring-1 ring-tape/40"
                />
              ) : (
                <span className="grid size-16 shrink-0 place-items-center rounded-full border border-dashed border-chalk/25 text-[10px] text-muted">
                  No photo
                </span>
              )}

              <div className="grid flex-1 gap-3 sm:grid-cols-2">
                <input
                  placeholder="Name *"
                  value={dev.name}
                  onChange={(e) => updateDev(i, { name: e.target.value })}
                  className={`${inputCls} sm:col-span-2`}
                />
                <div className="sm:col-span-2">
                  <input
                    placeholder="Post (e.g. Frontend Lead, Backend Developer, Database Admin)"
                    value={dev.post}
                    onChange={(e) => updateDev(i, { post: e.target.value })}
                    className={`${inputCls} w-full`}
                  />
                  <p className="mt-1 text-[11px] text-muted">
                    {detectTeam(dev.post)
                      ? `Team badge on the site: ${TEAM_LABELS[detectTeam(dev.post)]}`
                      : "Include Frontend, Backend or Database in the post to show a team badge."}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col gap-1">
                <button
                  type="button"
                  onClick={() => moveDev(i, -1)}
                  disabled={i === 0}
                  aria-label="Move up"
                  className="rounded-sm border border-chalk/20 p-1.5 text-chalk/70 hover:border-tape disabled:opacity-30"
                >
                  <ArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveDev(i, 1)}
                  disabled={i === form.developers.length - 1}
                  aria-label="Move down"
                  className="rounded-sm border border-chalk/20 p-1.5 text-chalk/70 hover:border-tape disabled:opacity-30"
                >
                  <ArrowDown className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeDev(i)}
                  aria-label="Remove developer"
                  className="rounded-sm border border-chalk/20 p-1.5 text-evidence hover:border-evidence"
                >
                  <Trash className="size-3.5" />
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-tape">
              <Upload className="size-4" />
              {uploadingDev === i
                ? "Compressing & Uploading WebP..."
                : dev.image
                  ? "Photo Uploaded (Click to Replace)"
                  : "Upload Photo (square, max 2MB)"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => uploadDevPhoto(i, e.target.files?.[0])}
                className="hidden"
              />
            </label>

            <textarea
              rows={2}
              maxLength={280}
              placeholder="Short bio (shown on the big card)"
              value={dev.bio}
              onChange={(e) => updateDev(i, { bio: e.target.value })}
              className={`${inputCls} w-full`}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                placeholder="GitHub URL or username"
                value={dev.github}
                onChange={(e) => updateDev(i, { github: e.target.value })}
                className={inputCls}
              />
              <input
                placeholder="LinkedIn URL"
                value={dev.linkedin}
                onChange={(e) => updateDev(i, { linkedin: e.target.value })}
                className={inputCls}
              />
              <input
                placeholder="Instagram URL or @handle"
                value={dev.instagram}
                onChange={(e) => updateDev(i, { instagram: e.target.value })}
                className={inputCls}
              />
              <input
                type="email"
                placeholder="Email"
                value={dev.email}
                onChange={(e) => updateDev(i, { email: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
        ))}
      </div>

      <button type="submit" disabled={saving} className={buttonClasses("primary", "text-xs")}>
        {saving ? "Saving..." : "Save Site Settings"}
      </button>
    </form>
  );
}