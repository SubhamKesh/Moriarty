import { useCallback, useEffect, useState } from "react";
import { Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const EMPTY = { category: "General", question: "", answer: "" };

export default function FaqsPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/faqs");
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
      await api.post("/admin/faqs", form);
      toast.success("FAQ saved.");
      setForm(EMPTY);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">FAQs & Categories (/faq)</h2>
      <form onSubmit={handleAdd} className="space-y-3 rounded-sm border border-chalk/15 bg-ink p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            placeholder="Category (e.g. Registration, Payments)"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
          <input
            required
            placeholder="Question *"
            value={form.question}
            onChange={(e) => setForm({ ...form, question: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />
        </div>
        <textarea
          required
          rows={3}
          placeholder="Answer *"
          value={form.answer}
          onChange={(e) => setForm({ ...form, answer: e.target.value })}
          className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <button type="submit" className={buttonClasses("primary", "text-xs")}>
          Add FAQ
        </button>
      </form>

      <div className="space-y-2">
        {items.map((f) => (
          <div key={f.id} className="flex items-start justify-between gap-4 rounded-sm border border-chalk/15 bg-ink p-3.5">
            <div>
              <span className="font-display text-[10px] uppercase text-tape">{f.category}</span>
              <p className="text-sm font-medium text-chalk">{f.question}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await api.delete(`/admin/faqs/${f.id}`);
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
