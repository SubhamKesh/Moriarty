import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Gift, ImagePlus, Pencil, Plus, Save, Sparkles, Trash2, X } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const SWAG_CATEGORY_SUGGESTIONS = [
  "Apparel",
  "T-Shirt",
  "Hoodie",
  "Sticker Pack",
  "Tote Bag",
  "Water Bottle",
  "Keychain",
  "Tech Gear",
  "Notebook",
  "Lanyard & Badge",
  "Limited Edition",
  "Winner Kit",
];

const EMPTY = {
  name: "",
  category: "",
  description: "",
  imageUrl: "",
};

export default function SwagsPanel() {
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
      const res = await api.get("/superadmin/swags");
      setItems(Array.isArray(res) ? res : res?.items || []);
    } catch (err) {
      toast.error(err.message || "Could not load swags.");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredCategorySuggestions = useMemo(() => {
    const q = form.category.trim().toLowerCase();
    const existing = items.map((s) => s.category).filter(Boolean);
    const pool = Array.from(new Set([...existing, ...SWAG_CATEGORY_SUGGESTIONS]));
    if (!q || pool.some((c) => c.toLowerCase() === q)) {
      return pool.filter((c) => c.toLowerCase() !== q).slice(0, 8);
    }
    const matched = pool.filter((c) => c.toLowerCase().includes(q));
    return (matched.length > 0 ? matched : pool).slice(0, 8);
  }, [form.category, items]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const up = await uploadImageWebP(file, { scope: "superadmin", purpose: "swag_image" });
      setForm((prev) => ({ ...prev, imageUrl: up.url }));
      toast.success("Swag image compressed (WebP) & uploaded.");
    } catch (err) {
      toast.error(err.message || "Image upload failed.");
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
      category: item.category || "",
      description: item.description || "",
      imageUrl: item.imageUrl || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Please enter a swag name.");
    if (!form.imageUrl.trim()) return toast.error("Please upload a swag image first.");
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      category: form.category.trim() || null,
      description: form.description.trim() || null,
      imageUrl: form.imageUrl.trim(),
      sortOrder: 0,
      isVisible: true,
    };
    try {
      if (editingId) {
        await api.put(`/superadmin/swags/${editingId}`, payload);
        toast.success("Swag item updated.");
      } else {
        await api.post("/superadmin/swags", payload);
        toast.success("Swag item published.");
      }
      resetForm();
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message || "Could not save swag item.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      await api.delete(`/superadmin/swags/${item.id}`);
      if (editingId === item.id) resetForm();
      toast.success("Swag item deleted.");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message || "Could not delete swag item.");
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
            <h2 className="font-display text-2xl tracking-tight text-chalk">Swags Showcase</h2>
            <span className="rounded-sm border border-tape/30 bg-tape/10 px-2.5 py-0.5 font-mono text-[11px] text-tape">
              {items.length} {items.length === 1 ? "Item" : "Items"}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Publish official Moriarty 2K27 merchandise to the landing page carousel. When empty, visitors see the{" "}
            <span className="text-tape">Coming Soon</span> vault card.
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
                <Gift className="size-3.5" /> {editingId ? "Edit Swag Item" : "Add New Swag Item"}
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
                  Swag Name *
                </label>
                <input
                  required
                  maxLength={120}
                  placeholder="e.g. Moriarty 2K27 Official Tee"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block font-display text-[11px] uppercase tracking-wider text-muted">
                  Category Badge (optional)
                </label>
                <input
                  maxLength={64}
                  placeholder="e.g. Apparel, Sticker Pack..."
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>

            {filteredCategorySuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-display text-[10px] uppercase tracking-widest text-muted/75">
                  Quick Picks:
                </span>
                {filteredCategorySuggestions.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, category: cat }))}
                    className="rounded-sm border border-chalk/15 bg-board px-2.5 py-1 text-[11px] text-chalk/80 transition hover:border-tape/60 hover:bg-tape/10 hover:text-tape"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            <div>
              <label className="mb-1.5 block font-display text-[11px] uppercase tracking-wider text-muted">
                Short Description (optional)
              </label>
              <textarea
                rows={2}
                maxLength={280}
                placeholder="e.g. Premium cotton black tee with Moriarty crimson crest for all offline finalists."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1.5 block font-display text-[11px] uppercase tracking-wider text-muted">
                Swag Photo *
              </label>
              <div className="flex items-center gap-2.5">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-sm border border-dashed border-tape/45 bg-tape/5 px-4 py-3 text-xs font-medium text-tape transition hover:border-tape hover:bg-tape/12">
                  <ImagePlus className="size-4 shrink-0" />
                  <span>
                    {uploading
                      ? "Compressing & Uploading WebP..."
                      : form.imageUrl
                        ? "Photo Uploaded — Click to Replace"
                        : "Upload Swag Image (PNG, JPG, WebP)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                {form.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, imageUrl: "" }))}
                    title="Remove photo"
                    className="rounded-sm border border-chalk/15 px-3 py-3 text-xs text-muted transition hover:border-evidence/60 hover:text-chalk"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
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
            {saving ? "Saving..." : editingId ? "Save Swag Changes" : "Publish Swag Item"}
          </button>
        </form>

        {showPreview && (
          <div className="flex flex-col rounded-sm border border-[#c8b183]/25 bg-board p-6 shadow-[0_14px_32px_-16px_rgba(0,0,0,0.85)]">
            <div className="mb-4 flex items-center justify-between border-b border-chalk/10 pb-3">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-[0.2em] text-tape">
                <Sparkles className="size-3.5" /> Live Carousel Preview
              </span>
              <span className="rounded-sm border border-chalk/15 bg-ink px-2 py-0.5 font-mono text-[10px] text-muted">
                Landing View
              </span>
            </div>
            <div className="flex flex-1 flex-col items-center justify-center rounded-sm border border-chalk/10 bg-[radial-gradient(60%_70%_at_50%_40%,rgba(143,29,34,0.22),rgba(9,6,7,0.92)_75%)] p-6">
              <div className="w-52 overflow-hidden rounded-xl border-2 border-evidence bg-ink shadow-[0_18px_32px_-12px_rgba(193,18,31,0.55)]">
                {form.imageUrl ? (
                  <img
                    src={form.imageUrl}
                    alt={form.name || "Swag preview"}
                    className="aspect-[4/5] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-2 bg-board/60 px-4 text-center text-xs text-muted">
                    <ImagePlus className="size-6 text-tape/50" />
                    <span>Upload swag photo to preview</span>
                  </div>
                )}
              </div>
              {form.category.trim() && (
                <span className="mt-4 rounded-sm border border-[#c8b183]/35 bg-[#c8b183]/10 px-2.5 py-0.5 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]">
                  {form.category.trim()}
                </span>
              )}
              <p className="mt-2.5 text-center font-display text-lg text-tape">
                {form.name.trim() || "Swag Item Name"}
              </p>
              {form.description.trim() && (
                <p className="mt-1 max-w-xs text-center text-xs leading-relaxed text-muted">
                  {form.description.trim()}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Published Swags List */}
      {items.length === 0 ? (
        <div className="rounded-sm border border-dashed border-[#c8b183]/25 bg-ink/70 p-10 text-center">
          <div className="mx-auto grid size-11 place-items-center rounded-full border border-[#c8b183]/30 bg-[#c8b183]/10 text-tape">
            <Gift className="size-5" />
          </div>
          <p className="mt-3 font-display text-sm text-chalk">No swags published yet</p>
          <p className="mt-1 text-xs text-muted">
            The landing page Swags section is currently displaying the{" "}
            <span className="text-tape">Coming Soon</span> card.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="group flex flex-col justify-between overflow-hidden rounded-sm border border-chalk/15 bg-ink p-4 transition hover:border-[#c8b183]/45"
            >
              <div>
                <div className="overflow-hidden rounded-sm border border-chalk/10 bg-board">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="truncate font-display text-sm text-chalk">{item.name}</p>
                  {item.category && (
                    <span className="shrink-0 rounded-sm border border-tape/30 bg-tape/10 px-2 py-0.5 text-[10px] text-tape">
                      {item.category}
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">
                    {item.description}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-chalk/10 pt-3">
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs text-chalk transition hover:border-tape hover:text-tape"
                >
                  <Pencil className="size-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  aria-label={`Delete ${item.name}`}
                  className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 px-2.5 py-1 text-xs text-evidence-glow transition hover:bg-evidence/15"
                >
                  <Trash2 className="size-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
