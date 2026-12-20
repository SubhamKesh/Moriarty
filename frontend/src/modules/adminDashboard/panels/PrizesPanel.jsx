import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import Newspaper from "@/sections/Prizes/Newspaper";

export default function PrizesPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [mode, setMode] = useState("SINGLE_SUMMARY");
  const [summaryText, setSummaryText] = useState("₹1 Lakh+");
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: "", amount: "", tagline: "", rank: 1 });
  const [showCardPreview, setShowCardPreview] = useState(true);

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

  const isSummaryPreview = mode === "SINGLE_SUMMARY" && !form.title.trim() && !form.amount.trim();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-chalk">Prize Pool Configuration</h2>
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

      <div className={showCardPreview ? "grid gap-6 xl:grid-cols-[1.2fr_0.85fr]" : "space-y-6"}>
        <div className="space-y-5">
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
        </div>

        {/* Live Newspaper Bounty Card Preview using actual sections/Prizes/Newspaper */}
        {showCardPreview && (
          <div
            className="flex flex-col rounded-sm border border-tape/25 bg-board p-5"
            style={{ "--sepia": "color-mix(in oklab, var(--color-board) 62%, var(--color-paper))" }}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-tape">
                <Eye className="size-3.5" /> Live Bounty Card
              </span>
              <span className="text-[11px] text-muted">
                {isSummaryPreview ? "Summary Mode" : "Ranked Card"}
              </span>
            </div>
            <div className="mx-auto w-full max-w-[260px] py-2">
              <Newspaper
                rank={isSummaryPreview ? 0 : Math.max(0, (Number(form.rank) || 1) - 1)}
                title={isSummaryPreview ? "Total Prize Pool" : form.title || "1st Place"}
                amount={isSummaryPreview ? summaryText || "₹1 Lakh+" : form.amount || "₹50,000"}
                tagline={
                  isSummaryPreview
                    ? "Total Prize Pool across Hardware & Software Tracks"
                    : form.tagline || "Moriarty's grandest purse, for a deduction beyond reproach."
                }
                dateLabel="Moriarty 2K27"
                featured
                selected={false}
                restRotate={-1}
                label="Live Prize Card Preview"
              />
            </div>
          </div>
        )}
      </div>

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
