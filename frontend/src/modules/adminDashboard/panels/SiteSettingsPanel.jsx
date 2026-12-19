import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileText,
  Globe,
  MessageCircle,
  Plus,
  Save,
  Settings2,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadPdfDocument } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";

function toDateTimeLocal(val) {
  if (!val) return "";
  try {
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  } catch {
    return "";
  }
}

export default function SiteSettingsPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState(null);
  const [form, setForm] = useState({
    name: "",
    tagline: "",
    startDate: "",
    venue: "",
    contactEmail: "",
    brochurePdfUrl: "",
    sopPdfUrl: "",
    whatsappChannelUrl: "",
    discordServerUrl: "",
    registrationOpen: true,
    registrationDeadline: "",
    pptSubmissionOpen: false,
    pptSubmissionDeadline: "",
    minTeamSize: 1,
    maxTeamSize: 4,
    developers: [],
    version: 1,
  });

  useEffect(() => {
    setLoading(true);
    api
      .get("/admin/site-settings")
      .then((res) => {
        if (!res) return;
        setForm({
          name: res.name || "",
          tagline: res.tagline || "",
          startDate: res.startDate || "",
          venue: res.venue || "",
          contactEmail: res.contactEmail || "",
          brochurePdfUrl: res.brochurePdfUrl || "",
          sopPdfUrl: res.sopPdfUrl || "",
          whatsappChannelUrl: res.whatsappChannelUrl || "",
          discordServerUrl: res.discordServerUrl || "",
          registrationOpen: res.registrationOpen ?? true,
          registrationDeadline: toDateTimeLocal(res.registrationDeadline),
          pptSubmissionOpen: res.pptSubmissionOpen ?? false,
          pptSubmissionDeadline: toDateTimeLocal(res.pptSubmissionDeadline),
          minTeamSize: Number.isInteger(res.minTeamSize) ? res.minTeamSize : 1,
          maxTeamSize: Number.isInteger(res.maxTeamSize) ? res.maxTeamSize : 4,
          developers: Array.isArray(res.developers)
            ? res.developers.map((d) => ({
                name: d.name || "",
                role: d.role || "",
                link: d.link || "",
              }))
            : [],
          version: Number.isInteger(res.version) ? res.version : 1,
        });
      })
      .catch((err) => {
        toast.error(err.message || "Could not load site settings.");
      })
      .finally(() => setLoading(false));
  }, [toast]);

  const uploadPdf = async (field, file) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const up = await uploadPdfDocument(file, { scope: "admin", purpose: "site_document" });
      setForm((p) => ({ ...p, [field]: up.url }));
      toast.success("PDF uploaded to Cloudinary. Click Save Site Settings to publish.");
    } catch (err) {
      toast.error(err.message || "PDF upload failed.");
    } finally {
      setUploadingField(null);
    }
  };

  const updateDeveloper = (idx, key, value) => {
    setForm((prev) => ({
      ...prev,
      developers: prev.developers.map((dev, i) => (i === idx ? { ...dev, [key]: value } : dev)),
    }));
  };

  const addDeveloper = () => {
    setForm((prev) => ({
      ...prev,
      developers: [...prev.developers, { name: "", role: "", link: "" }],
    }));
  };

  const removeDeveloper = (idx) => {
    setForm((prev) => ({
      ...prev,
      developers: prev.developers.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const cleanedDevs = form.developers
      .map((d) => ({
        name: d.name.trim(),
        role: d.role.trim(),
        link: d.link.trim(),
      }))
      .filter((d) => d.name);

    try {
      const res = await api.put("/admin/site-settings", {
        name: form.name.trim(),
        tagline: form.tagline.trim() || undefined,
        startDate: form.startDate.trim() || undefined,
        venue: form.venue.trim(),
        contactEmail: form.contactEmail.trim(),
        brochurePdfUrl: form.brochurePdfUrl.trim() || null,
        sopPdfUrl: form.sopPdfUrl.trim() || null,
        whatsappChannelUrl: form.whatsappChannelUrl.trim() || null,
        discordServerUrl: form.discordServerUrl.trim() || null,
        registrationOpen: Boolean(form.registrationOpen),
        registrationDeadline: form.registrationDeadline
          ? new Date(form.registrationDeadline).toISOString().slice(0, 19).replace("T", " ")
          : null,
        pptSubmissionOpen: Boolean(form.pptSubmissionOpen),
        pptSubmissionDeadline: form.pptSubmissionDeadline
          ? new Date(form.pptSubmissionDeadline).toISOString().slice(0, 19).replace("T", " ")
          : null,
        minTeamSize: Math.max(1, Number(form.minTeamSize) || 1),
        maxTeamSize: Math.max(1, Number(form.maxTeamSize) || 4),
        developers: cleanedDevs,
        version: form.version,
      });
      if (Number.isInteger(res?.version)) {
        setForm((p) => ({ ...p, version: res.version }));
      }
      toast.success("Site settings saved.");
      refresh?.();
    } catch (err) {
      toast.error(err.message || "Could not save site settings.");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-sm border border-chalk/15 bg-board px-3 py-2 text-sm text-chalk placeholder:text-muted/60 focus:border-tape focus:outline-none";

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl text-chalk">
              Site Settings, PDFs &amp; Developer Credits
            </h2>
            <span className="rounded-sm border border-chalk/15 bg-board px-2 py-0.5 font-mono text-[11px] text-muted">
              v{form.version}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Configure core hackathon details, community invite links, portal submission gates, official PDFs, and developer credits.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving || loading || Boolean(uploadingField)}
          className="inline-flex items-center gap-1.5 rounded-sm bg-evidence px-4 py-2 font-display text-xs text-chalk transition hover:bg-evidence-glow disabled:opacity-50"
        >
          <Save className="size-3.5" />
          {saving ? "Saving..." : "Save Site Settings"}
        </button>
      </div>

      {/* 1. Event Identity & Contact */}
      <section className="rounded-sm border border-chalk/15 bg-ink p-5">
        <p className="mb-4 flex items-center gap-2 font-display text-xs uppercase tracking-widest text-tape">
          <Globe className="size-3.5" /> Event Identity &amp; Contact
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-muted">Hackathon Name</label>
            <input
              placeholder="e.g. Moriarty 2K27"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Public Contact Email</label>
            <input
              type="email"
              placeholder="e.g. support@moriarty2k27.in"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Tagline</label>
            <input
              placeholder="e.g. Crack the Code. Solve the Case."
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Event Date Label</label>
            <input
              placeholder="e.g. March 2027"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-muted">Campus / Venue Name</label>
            <input
              placeholder="e.g. GCETTB Campus Auditorium, Berhampore"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      </section>

      {/* 2. Official Community Channels */}
      <section className="rounded-sm border border-chalk/15 bg-ink p-5">
        <p className="mb-4 flex items-center gap-2 font-display text-xs uppercase tracking-widest text-tape">
          <MessageCircle className="size-3.5" /> Official Community Channels
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs text-muted">Official WhatsApp Channel URL</label>
              {form.whatsappChannelUrl && (
                <a
                  href={form.whatsappChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-tape hover:underline"
                >
                  Open <ExternalLink className="size-3" />
                </a>
              )}
            </div>
            <input
              type="url"
              placeholder="https://whatsapp.com/channel/..."
              value={form.whatsappChannelUrl}
              onChange={(e) => setForm({ ...form, whatsappChannelUrl: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs text-muted">Official Discord Server URL</label>
              {form.discordServerUrl && (
                <a
                  href={form.discordServerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-tape hover:underline"
                >
                  Open <ExternalLink className="size-3" />
                </a>
              )}
            </div>
            <input
              type="url"
              placeholder="https://discord.gg/..."
              value={form.discordServerUrl}
              onChange={(e) => setForm({ ...form, discordServerUrl: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      </section>

      {/* 3. Portal Gates, Deadlines & Team Limits */}
      <section className="rounded-sm border border-chalk/15 bg-ink p-5">
        <p className="mb-4 flex items-center gap-2 font-display text-xs uppercase tracking-widest text-tape">
          <Settings2 className="size-3.5" /> Portal Gates, Deadlines &amp; Team Size
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-sm border border-chalk/15 bg-board p-3.5 transition hover:border-chalk/30">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={Boolean(form.registrationOpen)}
                onChange={(e) => setForm({ ...form, registrationOpen: e.target.checked })}
                className="size-4 accent-evidence"
              />
              <div>
                <p className="font-display text-sm text-chalk">Registration Open</p>
                <p className="text-[11px] text-muted">Allow new participants to register &amp; form teams</p>
              </div>
            </div>
            <span
              className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase tracking-wider ${
                form.registrationOpen
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-evidence/50 bg-evidence/15 text-chalk"
              }`}
            >
              {form.registrationOpen ? "Open" : "Closed"}
            </span>
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-sm border border-chalk/15 bg-board p-3.5 transition hover:border-chalk/30">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={Boolean(form.pptSubmissionOpen)}
                onChange={(e) => setForm({ ...form, pptSubmissionOpen: e.target.checked })}
                className="size-4 accent-evidence"
              />
              <div>
                <p className="font-display text-sm text-chalk">PPT Submission Open</p>
                <p className="text-[11px] text-muted">Allow approved teams to submit Round 1 decks</p>
              </div>
            </div>
            <span
              className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase tracking-wider ${
                form.pptSubmissionOpen
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-evidence/50 bg-evidence/15 text-chalk"
              }`}
            >
              {form.pptSubmissionOpen ? "Open" : "Closed"}
            </span>
          </label>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs text-muted">
              <Calendar className="size-3" /> Registration Deadline
            </label>
            <input
              type="datetime-local"
              value={form.registrationDeadline}
              onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs text-muted">
              <Calendar className="size-3" /> PPT Submission Deadline
            </label>
            <input
              type="datetime-local"
              value={form.pptSubmissionDeadline}
              onChange={(e) => setForm({ ...form, pptSubmissionDeadline: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs text-muted">
              <Users className="size-3" /> Min Team Size
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={form.minTeamSize}
              onChange={(e) => setForm({ ...form, minTeamSize: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs text-muted">
              <Users className="size-3" /> Max Team Size
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={form.maxTeamSize}
              onChange={(e) => setForm({ ...form, maxTeamSize: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>
      </section>

      {/* 4. Official PDF Documents */}
      <section className="rounded-sm border border-chalk/15 bg-ink p-5">
        <p className="mb-4 flex items-center gap-2 font-display text-xs uppercase tracking-widest text-tape">
          <FileText className="size-3.5" /> Official Documents (PDF)
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              field: "brochurePdfUrl",
              title: "Official Event Brochure",
              desc: "Downloadable overview deck linked from the landing page.",
            },
            {
              field: "sopPdfUrl",
              title: "Standard Operating Procedure (SOP)",
              desc: "Rules, judging guidelines & event protocol for participants.",
            },
          ].map(({ field, title, desc }) => {
            const url = form[field];
            const isUploading = uploadingField === field;
            return (
              <div key={field} className="rounded-sm border border-chalk/15 bg-board p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm text-chalk">{title}</p>
                    <p className="mt-0.5 text-[11px] text-muted">{desc}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase tracking-wider ${
                      url
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-chalk/15 bg-ink text-muted"
                    }`}
                  >
                    {url ? "Uploaded" : "Not Set"}
                  </span>
                </div>

                {url && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-sm border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-emerald-300">
                      <CheckCircle2 className="size-3.5 shrink-0" />
                      <span className="truncate">{url}</span>
                    </span>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-display text-[11px] text-tape hover:underline"
                    >
                      View PDF <ExternalLink className="size-3" />
                    </a>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-tape/40 bg-tape/10 px-3 py-1.5 text-xs font-medium text-tape transition hover:bg-tape/20">
                    <Upload className="size-3.5" />
                    {isUploading ? "Uploading..." : url ? "Replace PDF" : "Upload PDF"}
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      disabled={isUploading}
                      onChange={(e) => {
                        uploadPdf(field, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                  {url && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, [field]: "" }))}
                      className="inline-flex items-center gap-1 rounded-sm border border-chalk/15 px-2.5 py-1.5 text-xs text-muted hover:border-evidence/60 hover:text-chalk"
                    >
                      <X className="size-3.5" /> Remove
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Meet the Developer Credits */}
      <section className="rounded-sm border border-chalk/15 bg-ink p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-2 font-display text-xs uppercase tracking-widest text-tape">
              <Code2 className="size-3.5" /> &ldquo;Meet the Developer&rdquo; Credits ({form.developers.length})
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Displayed in the footer / developer credits modal with clickable portfolio or GitHub links.
            </p>
          </div>
          <button
            type="button"
            onClick={addDeveloper}
            className="inline-flex items-center gap-1 rounded-sm border border-tape/40 bg-tape/10 px-3 py-1.5 font-display text-xs text-tape hover:bg-tape/20"
          >
            <Plus className="size-3.5" /> Add Developer
          </button>
        </div>

        {form.developers.length === 0 ? (
          <div className="rounded-sm border border-dashed border-chalk/15 bg-board/60 p-6 text-center text-xs text-muted">
            No developer credits added yet. Click <span className="text-tape">+ Add Developer</span> to list contributors.
          </div>
        ) : (
          <div className="space-y-2.5">
            {form.developers.map((dev, idx) => (
              <div
                key={idx}
                className="grid gap-2.5 rounded-sm border border-chalk/10 bg-board p-3 sm:grid-cols-[1fr_1fr_1.3fr_auto]"
              >
                <input
                  placeholder="Developer Name"
                  value={dev.name}
                  onChange={(e) => updateDeveloper(idx, "name", e.target.value)}
                  className="rounded-sm border border-chalk/15 bg-ink px-2.5 py-1.5 text-xs text-chalk placeholder:text-muted/60 focus:border-tape focus:outline-none"
                />
                <input
                  placeholder="Role (e.g. Full-Stack Lead)"
                  value={dev.role}
                  onChange={(e) => updateDeveloper(idx, "role", e.target.value)}
                  className="rounded-sm border border-chalk/15 bg-ink px-2.5 py-1.5 text-xs text-chalk placeholder:text-muted/60 focus:border-tape focus:outline-none"
                />
                <input
                  type="url"
                  placeholder="https://github.com/..."
                  value={dev.link}
                  onChange={(e) => updateDeveloper(idx, "link", e.target.value)}
                  className="rounded-sm border border-chalk/15 bg-ink px-2.5 py-1.5 text-xs text-chalk placeholder:text-muted/60 focus:border-tape focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeDeveloper(idx)}
                  aria-label="Remove developer"
                  className="inline-flex items-center justify-center rounded-sm border border-chalk/15 px-2.5 py-1.5 text-muted hover:border-evidence/60 hover:text-evidence-glow"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || loading || Boolean(uploadingField)}
          className="inline-flex items-center gap-1.5 rounded-sm bg-evidence px-5 py-2.5 font-display text-xs text-chalk transition hover:bg-evidence-glow disabled:opacity-50"
        >
          <Save className="size-3.5" />
          {saving ? "Saving..." : "Save Site Settings"}
        </button>
      </div>
    </form>
  );
}
