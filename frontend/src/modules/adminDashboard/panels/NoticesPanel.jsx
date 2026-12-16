import { useCallback, useEffect, useState } from "react";
import { Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const EMPTY = { type: "GENERAL", title: "", summary: "", themeId: "", externalUrl: "" };

export default function NoticesPanel() {
  const toast = useToast();
  const { themes } = useBootstrap();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/notices");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load notices.");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/notices", form);
      toast.success("Notice published.");
      setForm(EMPTY);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/notices/${id}`);
      toast.success("Notice deleted.");
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Notices & Problem Statements</h2>
      <form onSubmit={handleAdd} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
        <select
          value={form.type}
          onChange={(e) => setForm({ ...form, type: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        >
          <option value="GENERAL">General Notice</option>
          <option value="PROBLEM_STATEMENT">Jan 1 Problem Statement</option>
          <option value="RESULT">Result Announcement</option>
        </select>
        <select
          value={form.themeId}
          onChange={(e) => setForm({ ...form, themeId: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        >
          <option value="">Optional Theme Tag</option>
          {(themes || []).map((t) => (
            <option key={t.id} value={t.id}>{t.title}</option>
          ))}
        </select>
        <input
          required
          placeholder="Notice Title *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
        />
        <input
          placeholder="External Google Doc / Sheet URL (optional)"
          value={form.externalUrl}
          onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
        />
        <textarea
          rows={2}
          placeholder="Short description / summary"
          value={form.summary}
          onChange={(e) => setForm({ ...form, summary: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
        />
        <button type="submit" className={buttonClasses("primary", "text-xs sm:col-span-2")}>
          Publish Notice
        </button>
      </form>

      <div className="space-y-2.5">
        {items.map((n) => (
          <div key={n.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-4">
            <div>
              <span className="font-display text-[10px] uppercase text-tape">{n.type}</span>
              <p className="text-sm font-medium text-chalk">{n.title}</p>
            </div>
            <button type="button" onClick={() => handleDelete(n.id)} className="text-evidence-glow">
              <Trash className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
