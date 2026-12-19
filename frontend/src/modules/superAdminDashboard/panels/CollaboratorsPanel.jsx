import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  Eye,
  EyeOff,
  Handshake,
  ImagePlus,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { CollaboratorCard } from "@/sections/Collaborators";

const ROLE_SUGGESTIONS = [
  "Community Partner",
  "College Club",
  "Student Chapter",
  "Technical Partner",
  "Developer Group",
  "Campus Community",
  "Ecosystem Collaborator",
  "Outreach Partner",
  "Innovation Hub",
  "Open Source Club",
  "Robotics Society",
  "AI & ML Community",
  "Media Collaborator",
  "Academic Partner",
];

const EMPTY = {
  name: "",
  roleLabel: "",
  logoUrl: "",
  websiteUrl: "",
  description: "",
};

export default function CollaboratorsPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/superadmin/collaborators");
      setItems(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(err.message || "Could not load collaborators.");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredRoleSuggestions = useMemo(() => {
    const q = form.roleLabel.trim().toLowerCase();
    const existing = items.map((c) => c.roleLabel).filter(Boolean);
    const pool = Array.from(new Set([...existing, ...ROLE_SUGGESTIONS]));
    if (!q || pool.some((r) => r.toLowerCase() === q)) {
      return pool.filter((r) => r.toLowerCase() !== q).slice(0, 8);
    }
    const matched = pool.filter((r) => r.toLowerCase().includes(q));
    return (matched.length > 0 ? matched : pool).slice(0, 8);
  }, [form.roleLabel, items]);

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const up = await uploadImageWebP(file, { scope: "superadmin", purpose: "collaborator_logo" });
      setForm((prev) => ({ ...prev, logoUrl: up.url }));
      toast.success("Collaborator logo uploaded.");
    } catch (err) {
      toast.error(err.message || "Logo upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY);
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setForm({
      name: item.name || "",
      roleLabel: item.roleLabel || "",
      logoUrl: item.logoUrl || "",
      websiteUrl: item.websiteUrl || "",
      description: item.description || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Please enter a collaborator name.");
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      roleLabel: form.roleLabel.trim() || "Collaborator",
      logoUrl: form.logoUrl.trim() || null,
      websiteUrl: form.websiteUrl.trim() || null,
      description: form.description.trim() || null,
      sortOrder: 0,
      isVisible: true,
    };
    try {
      if (editingId) {
        await api.put(`/superadmin/collaborators/${editingId}`, payload);
        toast.success("Collaborator updated.");
      } else {
        await api.post("/superadmin/collaborators", payload);
        toast.success("Collaborator published.");
      }
      resetForm();
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message || "Could not save collaborator.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      await api.delete(`/superadmin/collaborators/${item.id}`);
      if (editingId === item.id) resetForm();
      toast.success("Collaborator deleted.");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message || "Could not delete collaborator.");
    }
  };

  const inputCls =
    "w-full rounded-sm border border-chalk/15 bg-board/90 px-3.5 py-2.5 text-sm text-chalk placeholder:text-muted/55 transition focus:border-tape/80 focus:bg-board focus:outline-none";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-chalk/10 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl tracking-tight text-chalk">
              Collaborators Manager
            </h2>
            <span className="rounded-sm border border-tape/30 bg-tape/10 px-2.5 py-0.5 font-mono text-[11px] text-tape">
              {items.length} {items.length === 1 ? "Partner" : "Partners"}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Publish campus clubs, student chapters, and community collaborators to the landing page. When empty, visitors see the{" "}
            <span className="text-tape">Coming Soon</span> alliance card.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPreview((p) => !p)}
          className={`inline-flex items-center gap-1.5 rounded-sm border px-3.5 py-2 font-display text-xs transition ${
            showPreview
              ? "border-tape/50 bg-tape/15 text-tape"
              : "border-chalk/20 bg-ink text-muted hover:border-chalk/40 hover:text-chalk"
          }`}
        >
          {showPreview ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          {showPreview ? "Live Card View On" : "Show Live Card View"}
        </button>
      </div>

      {/* Main Editor + Live Preview */}
      <div className={showPreview ? "grid gap-6 xl:grid-cols-[1.2fr_0.85fr]" : ""}>
        <form
          onSubmit={handleSubmit}
          className="flex flex-col justify-between space-y-5 rounded-sm border border-chalk/15 bg-ink p-6 shadow-[0_14px_32px_-16px_rgba(0,0,0,0.85)]"
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-chalk/10 pb-3">
              <p className="flex items-center gap-2 font-display text-xs uppercase tracking-[0.2em] text-tape">
                <Handshake className="size-3.5" />{" "}
                {editingId ? "Edit Collaborator" : "Add New Collaborator"}
              </p>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1 rounded-sm border border-chalk/15 px-2.5 py-1 text-xs text-muted transition hover:border-chalk/35 hover:text-chalk"
                >
                  <X className="size-3" /> Cancel Edit
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-display text-[11px] uppercase tracking-wider text-muted">
                  Collaborator / Club Name *
                </label>
                <input
                  required
                  maxLength={150}
                  placeholder="e.g. GDG on Campus, Robotics Club..."
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block font-display text-[11px] uppercase tracking-wider text-muted">
                  Collaborator Type / Role
                </label>
                <input
                  maxLength={80}
                  placeholder="e.g. Community Partner, College Club..."
                  value={form.roleLabel}
                  onChange={(e) => setForm({ ...form, roleLabel: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            {filteredRoleSuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-display text-[10px] uppercase tracking-widest text-muted/75">
                  Quick Picks:
                </span>
                {filteredRoleSuggestions.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, roleLabel: role }))}
                    className="rounded-sm border border-chalk/15 bg-board px-2.5 py-1 text-[11px] text-chalk/80 transition hover:border-tape/60 hover:bg-tape/10 hover:text-tape"
                  >
                    {role}
                  </button>
                ))}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-display text-[11px] uppercase tracking-wider text-muted">
                  Website / Social URL (optional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={form.websiteUrl}
                  onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block font-display text-[11px] uppercase tracking-wider text-muted">
                  Logo (Transparent PNG / SVG / WebP)
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-sm border border-dashed border-tape/45 bg-tape/5 px-3 py-2.5 text-xs font-medium text-tape transition hover:border-tape hover:bg-tape/12">
                    <ImagePlus className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {uploading
                        ? "Uploading..."
                        : form.logoUrl
                          ? "Logo Ready (Replace)"
                          : "Upload Logo"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleUploadLogo}
                      disabled={uploading}
                      className="hidden"
                    />
                  </label>
                  {form.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, logoUrl: "" }))}
                      title="Remove logo"
                      className="rounded-sm border border-chalk/15 px-2.5 py-2.5 text-xs text-muted transition hover:border-evidence/60 hover:text-chalk"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-display text-[11px] uppercase tracking-wider text-muted">
                Short Description (optional)
              </label>
              <textarea
                rows={2}
                maxLength={280}
                placeholder="Brief note about this club or community collaborator..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || uploading}
            className={buttonClasses(
              "primary",
              "inline-flex w-full items-center justify-center gap-2 py-2.5 text-xs tracking-wider"
            )}
          >
            {editingId ? <Save className="size-3.5" /> : <Plus className="size-3.5" />}
            {saving ? "Saving..." : editingId ? "Save Collaborator Changes" : "Publish Collaborator"}
          </button>
        </form>

        {showPreview && (
          <div className="flex flex-col rounded-sm border border-[#c8b183]/25 bg-board p-6 shadow-[0_14px_32px_-16px_rgba(0,0,0,0.85)]">
            <div className="mb-4 flex items-center justify-between border-b border-chalk/10 pb-3">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-[0.2em] text-tape">
                <Sparkles className="size-3.5" /> Live Collaborator Card
              </span>
              <span className="rounded-sm border border-chalk/15 bg-ink px-2 py-0.5 font-mono text-[10px] text-muted">
                Landing View
              </span>
            </div>
            <div className="flex flex-1 items-center justify-center rounded-sm border border-chalk/10 bg-ink/70 p-5">
              <div className="w-full max-w-sm">
                <CollaboratorCard
                  collaborator={{
                    name: form.name.trim() || "Collaborator Name",
                    roleLabel: form.roleLabel.trim() || "Community Partner",
                    logoUrl: form.logoUrl,
                    websiteUrl: "",
                    description: form.description.trim(),
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Published Collaborators List */}
      {items.length === 0 ? (
        <div className="rounded-sm border border-dashed border-[#c8b183]/25 bg-ink/70 p-10 text-center">
          <div className="mx-auto grid size-11 place-items-center rounded-full border border-[#c8b183]/30 bg-[#c8b183]/10 text-tape">
            <Handshake className="size-5" />
          </div>
          <p className="mt-3 font-display text-sm text-chalk">No collaborators published yet</p>
          <p className="mt-1 text-xs text-muted">
            The landing page Collaborators section is currently displaying the{" "}
            <span className="text-tape">Coming Soon</span> card.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-sm border border-chalk/15 bg-ink p-4 transition hover:border-[#c8b183]/45"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="grid size-13 shrink-0 place-items-center overflow-hidden rounded-sm border border-[#c8b183]/25 bg-[radial-gradient(65%_85%_at_50%_50%,rgba(200,177,131,0.12),rgba(9,6,7,0.88)_75%)] p-1.5">
                  {item.logoUrl ? (
                    <img
                      src={item.logoUrl}
                      alt={item.name}
                      className="max-h-9 w-auto object-contain"
                    />
                  ) : (
                    <Handshake className="size-4 text-tape/60" />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="font-display text-[10px] uppercase tracking-[0.18em] text-tape">
                    {item.roleLabel}
                  </span>
                  <p className="truncate text-sm font-medium text-chalk">{item.name}</p>
                  {item.websiteUrl && (
                    <a
                      href={item.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted hover:text-tape"
                    >
                      <span className="max-w-[200px] truncate">{item.websiteUrl}</span>
                      <ExternalLink className="size-3 shrink-0" />
                    </a>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-chalk transition hover:border-tape hover:text-tape"
                >
                  <Pencil className="size-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  aria-label={`Delete ${item.name}`}
                  className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 px-2.5 py-1 text-xs text-evidence-glow transition hover:bg-evidence/15"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
