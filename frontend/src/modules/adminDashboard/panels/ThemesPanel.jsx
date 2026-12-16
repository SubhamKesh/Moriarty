import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash, Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { TRACKS, autoRef } from "@/sections/Theme/themeData";

const EMPTY = { track: "SOFTWARE", title: "", subtitle: "", desc: "", photoUrl: "", refCode: "", sortOrder: 1 };
const FIELD = "rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk";

export default function ThemesPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);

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

  /* reload the admin list and the public site data together */
  const sync = () => Promise.all([load(), refresh()]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    /* backend field names: description / refCode / photoUrl (the form keeps `desc` internally) */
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

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Hackathon Themes</h2>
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
        <textarea required rows={3} placeholder="Description *" value={form.desc} onChange={set("desc")} className={`${FIELD} sm:col-span-2`} />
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