import { useCallback, useEffect, useState } from "react";
import { Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function PrizesPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [mode, setMode] = useState("SINGLE_SUMMARY");
  const [summaryText, setSummaryText] = useState("₹1 Lakh+");
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: "", amount: "", tagline: "", rank: 1 });

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/prizes");
      setItems(res?.items || (Array.isArray(res) ? res : []));
      if (res?.prizeDisplayMode) setMode(res.prizeDisplayMode);
      if (res?.prizeSummaryText || res?.prizeSummaryHeadline) {
        setSummaryText(res.prizeSummaryText || res.prizeSummaryHeadline);
      }
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const saveMode = async (nextMode) => {
    setMode(nextMode);
    try {
      await api.patch("/admin/prizes/mode", {
        prizeDisplayMode: nextMode,
        prizeSummaryText: summaryText,
      });
      toast.success("Prize pool display mode updated.");
      refresh?.();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const addPrize = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/prizes", {
        title: form.title.trim(),
        amount: form.amount.trim(),
        tagline: form.tagline.trim() || null,
        rankPosition: Number(form.rank) || 1,
      });
      toast.success("Prize card added.");
      setForm({ title: "", amount: "", tagline: "", rank: items.length + 2 });
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deletePrize = async (id) => {
    try {
      await api.delete(`/admin/prizes/${id}`);
      toast.success("Prize card deleted.");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Prize Pool Configuration</h2>

      <div className="rounded-sm border border-chalk/15 bg-ink p-5 space-y-4">
        <p className="font-display text-xs uppercase text-tape">Landing Page Display Mode</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => saveMode("SINGLE_SUMMARY")}
            className={`rounded-sm border px-4 py-2 text-xs font-display ${
              mode === "SINGLE_SUMMARY" ? "border-evidence bg-evidence text-chalk" : "border-chalk/20 text-muted"
            }`}
          >
            Single Summary Card ("₹1 Lakh+")
          </button>
          <button
            type="button"
            onClick={() => saveMode("SPLIT_RANKED")}
            className={`rounded-sm border px-4 py-2 text-xs font-display ${
              mode === "SPLIT_RANKED" ? "border-evidence bg-evidence text-chalk" : "border-chalk/20 text-muted"
            }`}
          >
            Split 1st / 2nd / 3rd Cards
          </button>
        </div>
        <div className="flex gap-2">
          <input
            value={summaryText}
            onChange={(e) => setSummaryText(e.target.value)}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-1.5 text-sm text-chalk"
          />
          <button type="button" onClick={() => saveMode(mode)} className={buttonClasses("ghost", "text-xs")}>
            Save Summary Text
          </button>
        </div>
      </div>

      <form onSubmit={addPrize} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-3">
        <input
          required
          placeholder="Title (e.g. 1st Place) *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <input
          required
          placeholder="Amount (e.g. ₹50,000) *"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <input
          type="number"
          placeholder="Rank"
          value={form.rank}
          onChange={(e) => setForm({ ...form, rank: Number(e.target.value) })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <input
          placeholder="Tagline"
          value={form.tagline}
          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-3"
        />
        <button type="submit" className={buttonClasses("primary", "text-xs sm:col-span-3")}>
          Add Prize Card
        </button>
      </form>

      <div className="space-y-2">
        {items.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-3.5">
            <span className="text-sm text-chalk">{p.title} — <strong className="text-tape">{p.amount}</strong></span>
            <button
              type="button"
              onClick={() => deletePrize(p.id)}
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
