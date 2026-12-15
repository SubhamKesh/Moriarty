import { useCallback, useEffect, useState } from "react";
import { Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const EMPTY = { title: "", date: "", description: "", sortOrder: 1 };

export default function TimelinePanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);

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

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/timeline", form);
      toast.success("Timeline item added.");
      setForm(EMPTY);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Event Timeline</h2>
      <form onSubmit={handleAdd} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-3">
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
          Add Milestone
        </button>
      </form>

      <div className="space-y-2">
        {items.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-3.5">
            <div>
              <p className="font-display text-sm text-chalk">{t.title}</p>
              <p className="text-xs text-tape">{t.date}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await api.delete(`/admin/timeline/${t.id}`);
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
