import { useEffect, useState } from "react";
import { Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadPdfDocument } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function SiteSettingsPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    venue: "",
    contactEmail: "",
    brochurePdfUrl: "",
    sopPdfUrl: "",
    whatsappChannelUrl: "",
    discordServerUrl: "",
    registrationOpen: true,
    pptSubmissionOpen: false,
    developersText: "",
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
          discordServerUrl: res.discordServerUrl || "",
          registrationOpen: res.registrationOpen ?? true,
          pptSubmissionOpen: res.pptSubmissionOpen ?? false,
          developersText: Array.isArray(res.developers)
            ? res.developers.map((d) => `${d.name} | ${d.role || ""} | ${d.link || ""}`).join("\n")
            : "",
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

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const developers = form.developersText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [name, role, link] = l.split("|").map((x) => x.trim());
        return { name, role: role || "", link: link || "" };
      });
    try {
      const res = await api.put("/admin/site-settings", {
        name: form.name.trim(),
        venue: form.venue.trim(),
        contactEmail: form.contactEmail.trim(),
        brochurePdfUrl: form.brochurePdfUrl.trim() || null,
        sopPdfUrl: form.sopPdfUrl.trim() || null,
        whatsappChannelUrl: form.whatsappChannelUrl.trim() || null,
        discordServerUrl: form.discordServerUrl.trim() || null,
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
        <input
          placeholder="Official Discord Server URL"
          value={form.discordServerUrl}
          onChange={(e) => setForm({ ...form, discordServerUrl: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk sm:col-span-2"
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

      <div>
        <label className="mb-1 block text-xs uppercase text-muted">
          "Meet the Developer" Credits (one per line: Name | Role | Link)
        </label>
        <textarea
          rows={4}
          value={form.developersText}
          onChange={(e) => setForm({ ...form, developersText: e.target.value })}
          className="w-full rounded-sm border border-chalk/20 bg-ink p-3 text-sm text-chalk"
        />
      </div>

      <button type="submit" disabled={saving} className={buttonClasses("primary", "text-xs")}>
        {saving ? "Saving..." : "Save Site Settings"}
      </button>
    </form>
  );
}
