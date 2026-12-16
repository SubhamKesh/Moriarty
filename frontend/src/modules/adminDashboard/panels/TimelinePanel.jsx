import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const EMPTY = { title: "", date: "", description: "", sortOrder: 1 };

export default function TimelinePanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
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
    /* backend field names: dateLabel (not date) */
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

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Event Timeline</h2>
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
        <textarea
          rows={2}
          placeholder="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-3"
        />
        <button type="submit" className={buttonClasses("primary", "text-xs sm:col-span-3")}>
          {editingId !== null ? "Update Milestone" : "Add Milestone"}
        </button>
        {editingId !== null && (
          <button type="button" onClick={reset} className={buttonClasses("ghost", "text-xs sm:col-span-3")}>
            Cancel Edit
          </button>
        )}
      </form>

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