import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Pencil, Trash, Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { TRACKS, autoRef } from "@/sections/Theme/themeData";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { RichContent } from "@/lib/textFormat";
import { stripHtmlToText } from "@/lib/richContent";

const EMPTY = { track: "SOFTWARE", title: "", subtitle: "", desc: "", photoUrl: "", refCode: "", sortOrder: 1 };
const FIELD = "rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk";

export default function ThemesPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/themes");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (t) => {
    setEditingId(t.id);
    setForm({
      track: String(t.track || "SOFTWARE").toUpperCase(),
      title: t.title || "",
      subtitle: t.subtitle || "",
      desc: t.desc ?? t.description ?? "",
      photoUrl: t.photoUrl || t.photo || t.imageUrl || "",
      refCode: t.refCode || t.ref || "",
      sortOrder: t.sortOrder ?? 1,
    });
  };

  const handleImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "theme_photo" });
      setForm((p) => ({ ...p, photoUrl: up.url }));
      toast.success("Theme image uploaded (WebP).");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sync = () => Promise.all([load(), refresh()]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stripHtmlToText(form.desc)) {
      return toast.error("Please enter a theme description.");
    }
    setBusy(true);
    const body = {
      track: form.track,
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      refCode: form.refCode || autoRef(form.title),
      description: form.desc.trim(),
      photoUrl: form.photoUrl || null,
      sortOrder: Number(form.sortOrder) || 1,
    };
    try {
      if (editingId !== null) await api.put(`/admin/themes/${editingId}`, body);
      else await api.post("/admin/themes", body);
      toast.success(editingId !== null ? "Theme updated." : "Theme added.");
      reset();
      await sync();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Delete "${t.title}"?`)) return;
    try {
      await api.delete(`/admin/themes/${t.id}`);
      if (editingId === t.id) reset();
      await sync();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const previewNo = String(Number(form.sortOrder) || 1).padStart(2, "0");
  const previewRef = form.refCode || autoRef(form.title || "THEME");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-chalk">Hackathon Themes</h2>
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

      <div className={showCardPreview ? "grid gap-6 xl:grid-cols-[1.2fr_1fr]" : ""}>
        <form onSubmit={handleSubmit} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
          <select aria-label="Track" value={form.track} onChange={set("track")} className={FIELD}>
            {TRACKS.map((t) => (
              <option key={t.key} value={t.key}>{t.label}</option>
            ))}
            <option value="BOTH">Both tracks</option>
          </select>
          <input required placeholder="Theme Title *" value={form.title} onChange={set("title")} className={FIELD} />
          <input placeholder="Subtitle (optional)" value={form.subtitle} onChange={set("subtitle")} className={FIELD} />
          <input type="number" aria-label="Display order" placeholder="Display Order" value={form.sortOrder} onChange={set("sortOrder")} className={FIELD} />
          <div className="sm:col-span-2">
            <RichContentEditor
              label="Theme Description"
              required
              value={form.desc}
              onChange={(val) => setForm((p) => ({ ...p, desc: val }))}
              placeholder="Write the theme dossier description or toggle Raw HTML..."
              minHeight={130}
              defaultPreview={false}
            />
          </div>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape sm:col-span-2">
            <Upload className="size-4" /> {form.photoUrl ? "Replace Image" : "Upload Theme Image"} (portrait 2:3, e.g. 800×1200 px)
            <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
          </label>
          <button type="submit" disabled={busy} className={buttonClasses("primary", "text-xs disabled:opacity-60 sm:col-span-2")}>
            {editingId !== null ? "Update Theme" : "Add Theme"}
          </button>
          {editingId !== null && (
            <button type="button" onClick={reset} className={buttonClasses("ghost", "text-xs sm:col-span-2")}>
              Cancel Edit
            </button>
          )}
        </form>

        {/* Live Theme Dossier Card Preview matching sections/Theme */}
        {showCardPreview && (
          <div className="flex flex-col rounded-sm border border-tape/25 bg-board p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-tape">
                <Eye className="size-3.5" /> Live Theme Dossier Card
              </span>
              <span className="text-[11px] text-muted">{form.track} Track</span>
            </div>

            <article
              className="relative flex flex-1 flex-col overflow-hidden rounded-sm border border-[#c8b183]/25 p-5 shadow-2xl"
              style={{
                background:
                  "radial-gradient(ellipse at 85% 0%, rgb(116 19 25 / 0.28), transparent 55%), #141011",
              }}
            >
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em]">
                <span className="font-display text-muted">
                  Dossier <b className="text-chalk">{previewNo}</b> / {String(Math.max(items.length, 1)).padStart(2, "0")}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-evidence/40 bg-evidence/15 px-2 py-0.5 font-display text-[10px] text-evidence-glow">
                  <span className="size-1.5 rounded-full bg-evidence-glow" />
                  Classified
                </span>
              </div>

              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="flex-1 min-w-0">
                  <h3 className="font-display text-2xl leading-tight text-chalk">
                    {form.title || "Untitled Theme"}
                  </h3>
                  {form.subtitle && (
                    <p className="mt-1 text-xs italic text-tape/90">{form.subtitle}</p>
                  )}
                  <div className="my-3 h-px w-14 bg-evidence" />
                  <div className="text-xs leading-relaxed text-chalk/85">
                    {stripHtmlToText(form.desc) ? (
                      <RichContent text={form.desc} className="text-xs leading-relaxed text-chalk/85" />
                    ) : (
                      <p className="italic text-muted">
                        Theme case-file description appears here as you type...
                      </p>
                    )}
                  </div>
                </div>

                {form.photoUrl && (
                  <div className="relative w-28 shrink-0 -rotate-2 rounded-xs bg-[#ece3d6] p-1.5 pb-4 shadow-xl">
                    <span className="absolute -top-1.5 left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-evidence shadow" />
                    <img
                      src={form.photoUrl}
                      alt={form.title || "Theme"}
                      className="aspect-[2/3] w-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="mt-auto flex items-center justify-between border-t border-chalk/10 pt-3 font-display text-[10px] uppercase tracking-[0.2em] text-muted">
                <span>Ref {previewRef}-{previewNo}</span>
                <span>Moriarty 2K27</span>
              </div>
            </article>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {items.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-4">
            <div>
              <p className="font-display text-sm text-chalk">{t.title}</p>
              <p className="text-xs text-muted">{t.track}{t.subtitle ? ` · ${t.subtitle}` : ""}</p>
            </div>
            <div className="flex gap-3">
              <button type="button" aria-label={`Edit ${t.title}`} onClick={() => startEdit(t)} className="text-tape">
                <Pencil className="size-4" />
              </button>
              <button type="button" aria-label={`Delete ${t.title}`} onClick={() => handleDelete(t)} className="text-evidence-glow">
                <Trash className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}