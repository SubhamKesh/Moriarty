import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Trash, Upload, Pencil, Link2Off, ExternalLink } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useAuth } from "@/context/AuthContext";
import SponsorTierManager from "./SponsorTierManager";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { validateOptionalSocial, validateRequired } from "@/lib/validation";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { CommunityPartnerCard, MetallicPlateCard, getTierStyle } from "@/sections/Sponsors";

const SPONSOR_TYPE_SUGGESTIONS = [
  "Title Sponsor",
  "Co-Title Sponsor",
  "Platinum Sponsor",
  "Diamond Sponsor",
  "Powered By",
  "Co-Powered By",
  "Associate Sponsor",
  "Co-Sponsor",
  "Track Sponsor",
  "Track Partner",
  "Hardware Partner",
  "Cloud Partner",
  "AI Partner",
  "Platform Partner",
  "Tech Partner",
  "Food Partner",
  "Beverage Partner",
  "Refreshment Partner",
  "Media Partner",
  "Swag Partner",
  "Merchandise Partner",
  "Education Partner",
  "Certificate Partner",
  "Outreach Partner",
  "Ecosystem Partner",
  "Knowledge Partner",
];

const DEFAULT_SPONSOR_TIERS = [
  { key: "GOLD", label: "Gold Sponsor" },
  { key: "SILVER", label: "Silver Sponsor" },
  { key: "BRONZE", label: "Bronze Sponsor" },
  { key: "COMMUNITY_PARTNER", label: "Community Partner" },
];

const CUSTOM_TIER_SENTINEL = "__CUSTOM__";
const EMPTY = { name: "", tier: "GOLD", customTier: "", websiteUrl: "", logoUrl: "" };

function normalizeTierKey(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function formatTierLabel(tier) {
  const key = String(tier || "").toUpperCase();
  if (key === "COMMUNITY_PARTNER") return "Community Partner";
  if (key === "GOLD" || key === "SILVER" || key === "BRONZE") {
    return `${key.charAt(0) + key.slice(1).toLowerCase()} Sponsor`;
  }
  return key
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function SponsorsPanel() {
  const toast = useToast();
  const { refresh, sponsorTiers: tiers = [] } = useBootstrap();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(true);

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

  const baseTiers = useMemo(
    () => (Array.isArray(tiers) && tiers.length > 0 ? tiers : DEFAULT_SPONSOR_TIERS),
    [tiers]
  );

  const tierOptions = useMemo(() => {
    const known = new Set(baseTiers.map((t) => t.key));
    const extras = [];
    for (const s of items) {
      const k = normalizeTierKey(s.tier);
      if (k && !known.has(k)) {
        known.add(k);
        extras.push({ key: k, label: `${formatTierLabel(k)} (Custom)` });
      }
    }
    return [...baseTiers, ...extras];
  }, [baseTiers, items]);

  const resolvedTier =
    form.tier === CUSTOM_TIER_SENTINEL ? normalizeTierKey(form.customTier) : form.tier;

  const filteredSponsorSuggestions = useMemo(() => {
    const q = form.customTier.trim().toLowerCase();
    const builtinSet = new Set(baseTiers.map((t) => t.key));
    const existingCustom = items
      .map((s) => normalizeTierKey(s.tier))
      .filter((k) => k && !builtinSet.has(k))
      .map((k) => formatTierLabel(k));
    const pool = Array.from(new Set([...existingCustom, ...SPONSOR_TYPE_SUGGESTIONS]));
    if (!q) return pool.slice(0, 8);
    return pool.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q).slice(0, 8);
  }, [baseTiers, form.customTier, items]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {
      name: validateRequired(form.name, "Name", 2),
      websiteUrl: validateOptionalSocial(form.websiteUrl, "Website URL", { urlOnly: true }),
    };
    if (form.tier === CUSTOM_TIER_SENTINEL && !resolvedTier) {
      return toast.error("Please enter a custom sponsor type.");
    }
    if (nextErrors.name || nextErrors.websiteUrl) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    const payload = {
      name: form.name.trim(),
      tier: resolvedTier || baseTiers[0]?.key || "GOLD",
      websiteUrl: form.websiteUrl.trim() || null,
      logoUrl: form.logoUrl || null,
    };
    try {
      if (form.tier === CUSTOM_TIER_SENTINEL && user?.role === "SUPER_ADMIN" && form.customTier.trim()) {
        try {
          await api.post("/superadmin/sponsor-tiers", { label: form.customTier.trim() });
        } catch {
          // Section may already exist
        }
      }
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
      customTier: "",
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

  const matchedTierObj = baseTiers.find((t) => String(t.key || "").toUpperCase() === resolvedTier);
  const tierLabel =
    form.tier === CUSTOM_TIER_SENTINEL && form.customTier.trim()
      ? form.customTier.trim()
      : matchedTierObj?.label || (resolvedTier ? formatTierLabel(resolvedTier) : "Custom Sponsor");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-chalk">
            Sponsors (Gold / Silver / Bronze) & Community Partners
          </h2>
          <p className="mt-1 text-xs text-muted">
            Manage all sponsor plaques, community partner institutions, and their clickable website links.
          </p>
        </div>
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

      {user?.role === "SUPER_ADMIN" && (
        <SponsorTierManager
          tiers={baseTiers}
          items={items}
          onChange={async () => {
            await refresh();
            await load();
          }}
        />
      )}

      <div className={showCardPreview ? "grid gap-6 xl:grid-cols-[1.25fr_0.85fr]" : ""}>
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

          <div className="space-y-2">
            <select
              value={form.tier}
              onChange={(e) => setForm({ ...form, tier: e.target.value })}
              className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
            >
              {tierOptions.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.key === "COMMUNITY_PARTNER" ? "Community Partner (Institution / Org)" : t.label}
                </option>
              ))}
              <option value={CUSTOM_TIER_SENTINEL}>+ Custom Sponsor Type...</option>
            </select>
            {form.tier === CUSTOM_TIER_SENTINEL && (
              <div className="space-y-1.5">
                <input
                  required
                  placeholder="Type custom sponsor type (e.g. Title Sponsor, Food Partner...)"
                  value={form.customTier}
                  onChange={(e) => setForm({ ...form, customTier: e.target.value })}
                  className="w-full rounded-sm border border-tape/50 bg-board px-3 py-2 text-sm text-chalk placeholder:text-muted/70 focus:border-tape focus:outline-none"
                />
                {filteredSponsorSuggestions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted/80">Suggestions:</span>
                    {filteredSponsorSuggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, customTier: sug }))}
                        className="rounded-sm border border-chalk/15 bg-board px-2 py-0.5 text-[11px] text-chalk/85 transition hover:border-tape/60 hover:text-tape"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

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

        {/* Live Sponsor Plaque Preview matching the real landing page card */}
        {showCardPreview && (
          <div className="flex flex-col rounded-sm border border-tape/25 bg-board p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-tape">
                <Eye className="size-3.5" /> Live Sponsor Plaque
              </span>
              <span className="text-right text-[11px] text-muted">{tierLabel}</span>
            </div>
            <div className="flex flex-1 items-center justify-center rounded-sm bg-ink/70 p-5">
              {resolvedTier === "COMMUNITY_PARTNER" ? (
                <CommunityPartnerCard
                  preview
                  partner={{
                    name: form.name.trim() || "Partner Organization",
                    logoUrl: form.logoUrl || "",
                    websiteUrl: form.websiteUrl.trim() || "",
                  }}
                />
              ) : (
                <MetallicPlateCard
                  preview
                  sponsor={{
                    name: form.name.trim() || "Sponsor Name",
                    logoUrl: form.logoUrl || "",
                    websiteUrl: form.websiteUrl.trim() || "",
                  }}
                  tier={getTierStyle(resolvedTier, tierLabel)}
                />
              )}
            </div>
          </div>
        )}
      </div>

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
                  {s.tier === "COMMUNITY_PARTNER"
                    ? "Community Partner (Org / Institution)"
                    : baseTiers.find((t) => String(t.key || "").toUpperCase() === String(s.tier || "").toUpperCase())?.label ||
                      formatTierLabel(s.tier)}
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
