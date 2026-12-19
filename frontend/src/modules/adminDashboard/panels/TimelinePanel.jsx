import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Pencil, Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { RichContent } from "@/lib/textFormat";
import { stripHtmlToText } from "@/lib/richContent";

const EMPTY = { title: "", date: "", description: "", sortOrder: 1 };

export default function TimelinePanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [showCardPreview, setShowCardPreview] = useState(true);
  const { refresh } = useBootstrap();

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/timeline");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const reset = () => {
    setEditingId(null);
    setForm({ ...EMPTY, sortOrder: items.length + 1 });
  };

  const startEdit = (t) => {
    setEditingId(t.id);
    setForm({
      title: t.title || "",
      date: t.dateLabel || t.date || "",
      description: t.description || "",
      sortOrder: t.sortOrder ?? 1,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const body = {
      title: form.title.trim(),
      dateLabel: String(form.date || "").trim(),
      description: String(form.description || "").trim(),
      sortOrder: Number(form.sortOrder) || 1,
    };
    try {
      if (editingId !== null) await api.put(`/admin/timeline/${editingId}`, body);
      else await api.post("/admin/timeline", body);
      toast.success(editingId !== null ? "Milestone updated." : "Milestone added.");
      reset();
      await Promise.all([load(), refresh()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Delete "${t.title}"?`)) return;
    try {
      await api.delete(`/admin/timeline/${t.id}`);
      if (editingId === t.id) reset();
      await Promise.all([load(), refresh()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const exhibitNo = String(Number(form.sortOrder) || 1).padStart(2, "0");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-chalk">Event Timeline</h2>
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

      <div className={showCardPreview ? "grid gap-6 xl:grid-cols-[1.25fr_0.95fr]" : ""}>
        <form onSubmit={handleSubmit} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-3">
          <input
            required
            placeholder="Milestone Title *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
          <input
            required
            placeholder="Date / Time *"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
          <input
            type="number"
            placeholder="Order"
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
          <div className="sm:col-span-3">
            <RichContentEditor
              label="Milestone Description"
              value={form.description}
              onChange={(val) => setForm((p) => ({ ...p, description: val }))}
              placeholder="Write milestone details visually or toggle Raw HTML..."
              minHeight={110}
              defaultPreview={false}
            />
          </div>
          <button type="submit" className={buttonClasses("primary", "text-xs sm:col-span-3")}>
            {editingId !== null ? "Update Milestone" : "Add Milestone"}
          </button>
          {editingId !== null && (
            <button type="button" onClick={reset} className={buttonClasses("ghost", "text-xs sm:col-span-3")}>
              Cancel Edit
            </button>
          )}
        </form>

        {/* Live Timeline Exhibit Card matching sections/Timeline/TimelineCard */}
        {showCardPreview && (
          <div className="flex flex-col rounded-sm border border-tape/25 bg-board p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-tape">
                <Eye className="size-3.5" /> Live Timeline Exhibit Card
              </span>
              <span className="text-[11px] text-muted">Investigation Board style</span>
            </div>

            <div className="flex flex-1 items-center justify-center rounded-sm bg-[#120e0b] p-6">
              <div className="relative w-full max-w-sm -rotate-1 rounded-xs border border-paper-dark bg-paper p-5 text-board shadow-[0_14px_30px_-10px_rgba(0,0,0,0.75)]">
                {/* Brass pin */}
                <span
                  aria-hidden
                  className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff2b2,#d9a441_55%,#7c5412)] shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
                />
                <p className="font-display text-[10px] uppercase tracking-[0.25em] text-evidence">
                  Exhibit {exhibitNo}
                </p>
                <div className="mt-2 border-b border-board/20 pb-2.5">
                  <p className="font-display text-xs uppercase tracking-wider text-board/70">
                    {form.date || "Date / Time"}
                  </p>
                  <h3 className="mt-1 font-display text-xl leading-snug text-board">
                    {form.title || "Milestone Title"}
                  </h3>
                </div>
                <div className="mt-3 text-xs leading-relaxed text-board/85 [&_h1]:text-board [&_h2]:text-evidence [&_h3]:text-board [&_p]:text-board/85 [&_li]:text-board/85 [&_strong]:text-board">
                  {stripHtmlToText(form.description) ? (
                    <RichContent
                      text={form.description}
                      className="text-xs leading-relaxed text-board/85 [&_p]:text-board/85"
                    />
                  ) : (
                    <p className="italic text-board/55">
                      Milestone details render here on the investigation board...
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {items.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-3.5">
            <div>
              <p className="font-display text-sm text-chalk">{t.title}</p>
              <p className="text-xs text-tape">{t.dateLabel || t.date}</p>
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