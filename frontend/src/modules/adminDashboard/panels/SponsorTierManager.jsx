import { useState } from "react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function SponsorTierManager({ tiers, items, onChange }) {
  const toast = useToast();
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (action) => {
    setBusy(true);
    try {
      await action();
      await onChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const add = () =>
    label.trim() &&
    run(async () => {
      const name = label.trim();
      await api.post("/superadmin/sponsor-tiers", { label: name });
      setLabel("");
      toast.success(`Added sponsor section "${name}".`);
    });

  const remove = (tier) => {
    const count = items.filter((s) => s.tier === tier.key).length;
    if (window.confirm(`Delete "${tier.label}" and its ${count} sponsor(s)?`)) {
      run(async () => {
        await api.delete(`/superadmin/sponsor-tiers/${tier.key}`);
        toast.success(`Deleted "${tier.label}".`);
      });
    }
  };

  return (
    <div className="my-5 border border-chalk/10 bg-board p-4">
      <h3 className="font-display text-sm text-tape">Sponsor sections</h3>
      <ul className="mt-3 space-y-2 text-sm">
        {tiers.map((t) => (
          <li key={t.key} className="flex items-center justify-between gap-3">
            {t.label}
            <button type="button" disabled={busy} onClick={() => remove(t)} className="text-xs text-evidence-glow">
              Delete section
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          maxLength={80}
          placeholder="New section name (e.g. Research & Innovation Partner)"
          aria-label="New section name"
          className="min-w-[240px] flex-1 rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk"
        />
        <button type="button" disabled={busy || !label.trim()} onClick={add} className={buttonClasses("primary", "px-4 py-2 text-xs")}>
          Add section
        </button>
      </div>
    </div>
  );
}
