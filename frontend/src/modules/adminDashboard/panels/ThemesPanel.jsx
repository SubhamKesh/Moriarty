import { useCallback, useEffect, useState } from "react";
import { Trash, Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const EMPTY = { title: "", tag: "", desc: "", imageUrl: "", sortOrder: 1 };

export default function ThemesPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);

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

  const handleImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "theme_image" });
      setForm((p) => ({ ...p, imageUrl: up.url }));
      toast.success("Theme image uploaded (WebP).");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/themes", form);
      toast.success("Theme added.");
      setForm(EMPTY);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Hackathon Themes</h2>
      <form onSubmit={handleAdd} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
        <input
          required
          placeholder="Theme Title *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <input
          placeholder="Subtitle / Tag"
          value={form.tag}
          onChange={(e) => setForm({ ...form, tag: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <input
          type="number"
          placeholder="Display Order"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape">
          <Upload className="size-4" /> {form.imageUrl ? "Image Ready" : "Upload Theme Image (WebP)"}
          <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
        </label>
        <textarea
          rows={2}
          placeholder="Description"
          value={form.desc}
          onChange={(e) => setForm({ ...form, desc: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
        />
        <button type="submit" className={buttonClasses("primary", "text-xs sm:col-span-2")}>
          Save Theme
        </button>
      </form>

      <div className="space-y-2.5">
        {items.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-4">
            <div>
              <p className="font-display text-sm text-chalk">{t.title}</p>
              <p className="text-xs text-muted">{t.tag}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await api.delete(`/admin/themes/${t.id}`);
                load();
              }}
              className="text-evidence-glow"
            >
              <Trash className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
