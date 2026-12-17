import { useCallback, useEffect, useState } from "react";
import { Trash, Upload, Pencil, Link2Off, ExternalLink } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useAuth } from "@/context/AuthContext";
import SponsorTierManager from "./SponsorTierManager";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { validateOptionalSocial, validateRequired } from "@/lib/validation";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const EMPTY = { name: "", tier: "GOLD", websiteUrl: "", logoUrl: "" };

export default function SponsorsPanel() {
  const toast = useToast();
  const { refresh, sponsorTiers: tiers = [] } = useBootstrap();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/sponsors");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load sponsors.");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "sponsor_logo" });
      setForm((p) => ({ ...p, logoUrl: up.url }));
      toast.success("Logo compressed (WebP) & uploaded.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      name: validateRequired(form.name, "Name", 2),
      websiteUrl: validateOptionalSocial(form.websiteUrl, "Website URL", { urlOnly: true }),
    };
    if (nextErrors.name || nextErrors.websiteUrl) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    const payload = {
      name: form.name.trim(),
      tier: tiers.some((t) => t.key === form.tier) ? form.tier : tiers[0]?.key,
      websiteUrl: form.websiteUrl.trim() || null,
      logoUrl: form.logoUrl || null,
    };
    try {
      if (editingId) {
        await api.put(`/admin/sponsors/${editingId}`, payload);
        toast.success("Sponsor / Community Partner updated.");
      } else {
        await api.post("/admin/sponsors", payload);
        toast.success("Sponsor / Community Partner added.");
      }
      setForm(EMPTY);
      setEditingId(null);
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setErrors({});
    setForm({
      name: item.name || "",
      tier: item.tier || "GOLD",
      websiteUrl: item.websiteUrl || item.website_url || item.url || "",
      logoUrl: item.logoUrl || item.logo_url || item.logo || "",
    });
  };

  const handleRemoveLink = async (item) => {
    try {
      await api.patch(`/admin/sponsors/${item.id}`, { websiteUrl: null });
      toast.success(`Website link removed for ${item.name}.`);
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/sponsors/${id}`);
      toast.success("Entry deleted.");
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY);
      }
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-chalk">
          Sponsors (Gold / Silver / Bronze) & Community Partners
        </h2>
        <p className="mt-1 text-xs text-muted">
          Manage all sponsor plaques, community partner institutions, and their clickable website links.
        </p>
      </div>

      {user?.role === "SUPER_ADMIN" && (
        <SponsorTierManager
          tiers={tiers}
          items={items}
          onChange={async () => {
            await refresh();
            await load();
          }}
        />
      )}

      <form noValidate onSubmit={handleSubmit} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
        <div>
          <input
            placeholder="Sponsor or Institution Name *"
            value={form.name}
            onChange={(e) => {
              setForm({ ...form, name: e.target.value });
              setErrors((p) => ({ ...p, name: "" }));
            }}
            className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.name))} bg-board px-3 py-2 text-sm text-chalk focus:outline-none`}
          />
          <FieldError message={errors.name} />
        </div>

        <select
          value={form.tier}
          onChange={(e) => setForm({ ...form, tier: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        >
          {tiers.map((t) => (
            <option key={t.key} value={t.key}>
              {t.key === "COMMUNITY_PARTNER" ? "Community Partner (Institution / Org)" : t.label}
            </option>
          ))}
        </select>

        <div>
          <input
            placeholder="Website URL (https://... — leave blank to remove link)"
            value={form.websiteUrl}
            onChange={(e) => {
              setForm({ ...form, websiteUrl: e.target.value });
              setErrors((p) => ({ ...p, websiteUrl: "" }));
            }}
            className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.websiteUrl))} bg-board px-3 py-2 text-sm text-chalk focus:outline-none`}
          />
          <FieldError message={errors.websiteUrl} />
        </div>

        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape">
          <Upload className="size-4" />
          {uploading ? "Uploading..." : form.logoUrl ? "Logo Ready (Replace)" : "Upload Logo (WebP)"}
          <input type="file" accept="image/*" onChange={handleLogo} className="hidden" />
        </label>

        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" disabled={uploading} className={buttonClasses("primary", "flex-1 text-xs")}>
            {editingId ? "Save Changes" : "Add Sponsor / Community Partner"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY);
                setErrors({});
              }}
              className={buttonClasses("ghost", "text-xs")}
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="space-y-2.5">
        {items.map((s) => {
          const url = s.websiteUrl || s.website_url || s.url || "";
          return (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-chalk/15 bg-ink p-4"
            >
              <div>
                <span className="font-display text-[10px] uppercase tracking-wider text-tape">
                  {s.tier === "COMMUNITY_PARTNER" ? "Community Partner (Org / Institution)" : `${s.tier} Sponsor`}
                </span>
                <p className="text-sm font-medium text-chalk">{s.name}</p>
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted hover:text-tape"
                  >
                    {url} <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <p className="text-xs text-muted">No website link set</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(s)}
                  title="Edit entry / link"
                  className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-chalk hover:border-tape"
                >
                  <Pencil className="size-3.5" /> Edit
                </button>
                {url && (
                  <button
                    type="button"
                    onClick={() => handleRemoveLink(s)}
                    title="Remove website link"
                    className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-tape hover:border-tape"
                  >
                    <Link2Off className="size-3.5" /> Remove Link
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  title="Delete entry"
                  className="rounded-sm border border-evidence/40 p-1.5 text-evidence-glow"
                >
                  <Trash className="size-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
