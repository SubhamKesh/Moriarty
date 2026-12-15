import { useCallback, useEffect, useState } from "react";
import { Trash, Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { SPONSOR_TIERS } from "@/lib/constants";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const EMPTY = { name: "", tier: "GOLD", websiteUrl: "", logoUrl: "" };

export default function SponsorsPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/sponsors");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "sponsor_logo" });
      setForm((p) => ({ ...p, logoUrl: up.url }));
      toast.success("Sponsor logo uploaded (WebP).");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/sponsors", form);
      toast.success("Sponsor added.");
      setForm(EMPTY);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Sponsors (4 Tiers)</h2>
      <form onSubmit={handleAdd} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
        <input
          required
          placeholder="Sponsor Name *"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <select
          value={form.tier}
          onChange={(e) => setForm({ ...form, tier: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        >
          {SPONSOR_TIERS.map((t) => (
            <option key={t.key} value={t.key}>{t.label}</option>
          ))}
        </select>
        <input
          placeholder="Website URL"
          value={form.websiteUrl}
          onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape">
          <Upload className="size-4" /> {form.logoUrl ? "Logo Ready" : "Upload Logo (WebP)"}
          <input type="file" accept="image/*" onChange={handleLogo} className="hidden" />
        </label>
        <button type="submit" className={buttonClasses("primary", "text-xs sm:col-span-2")}>
          Add Sponsor
        </button>
      </form>

      <div className="space-y-2">
        {items.map((s) => (
          <div key={s.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-3.5">
            <div>
              <span className="font-display text-[10px] uppercase text-tape">{s.tier}</span>
              <p className="text-sm text-chalk">{s.name}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await api.delete(`/admin/sponsors/${s.id}`);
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
