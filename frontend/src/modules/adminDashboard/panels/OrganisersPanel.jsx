import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Image as ImageIcon, Lock, Pencil, Plus, RotateCcw, Save, Trash, Upload, X } from "lucide-react";
import { Navigate } from "react-router-dom";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { ROLES } from "@/lib/constants";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import OrganiserCard from "@/sections/Organisers/OrganiserCard";
import { GdgLogo, IeeeLogo } from "@/sections/Organisers/ChapterLogos";
import {
  CHAPTERS,
  cleanOrganiserRole,
  encodeOrganiserPayload,
  resolveOrganiserChapter,
} from "@/sections/Organisers/chapterUtils";

const EMPTY = {
  chapter: "ieee",
  name: "",
  role: "",
  bio: "",
  linkedin: "",
  instagram: "",
  email: "",
  photoUrl: "",
};

export default function OrganisersPanel() {
  const { user, permissions } = useAuth();
  const { siteSettings, refresh } = useBootstrap();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState("ieee");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(true);
  const [chapterLogos, setChapterLogos] = useState({
    ieeeLogoUrl: siteSettings?.ieeeLogoUrl || "",
    gdgLogoUrl: siteSettings?.gdgLogoUrl || "",
  });
  const [uploadingLogo, setUploadingLogo] = useState(null);
  const [savingLogos, setSavingLogos] = useState(false);

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const isPermittedAdmin =
    user?.role === ROLES.ADMIN && Array.isArray(permissions) && permissions.includes("organisers");
  const canEdit = isSuperAdmin || isPermittedAdmin;

  const load = useCallback(async () => {
    if (!canEdit) return;
    try {
      const [res, logoRes] = await Promise.all([
        api.get("/admin/organisers"),
        api.get("/admin/organisers/chapter-logos").catch(() => null),
      ]);
      setItems(res?.items || (Array.isArray(res) ? res : []));
      if (logoRes) {
        setChapterLogos({
          ieeeLogoUrl: logoRes.ieeeLogoUrl || "",
          gdgLogoUrl: logoRes.gdgLogoUrl || "",
        });
      }
    } catch (err) {
      toast.error(err.message || "Could not load organisers.");
    }
  }, [canEdit, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredItems = useMemo(
    () => items.filter((o) => resolveOrganiserChapter(o) === activeTab),
    [items, activeTab]
  );

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!canEdit) {
    return (
      <div className="mx-auto max-w-md rounded-sm border border-chalk/15 bg-ink p-8 text-center">
        <Lock className="mx-auto size-7 text-tape" />
        <h2 className="mt-3 font-display text-lg text-chalk">Super Admin Privilege Required</h2>
        <p className="mt-2 text-sm text-muted">
          You do not have permission to edit Organisers. Ask a Super Admin to enable the{" "}
          <span className="text-chalk">Organisers</span> privilege for your account.
        </p>
      </div>
    );
  }

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "organiser_photo" });
      setForm((p) => ({ ...p, photoUrl: up.url }));
      toast.success("Organiser photo compressed (WebP) & uploaded.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const startEdit = (organiser) => {
    const chapter = resolveOrganiserChapter(organiser);
    setEditingId(organiser.id);
    setActiveTab(chapter);
    setForm({
      chapter,
      name: organiser.name || "",
      role: cleanOrganiserRole(organiser.role),
      bio: organiser.bio || "",
      linkedin: organiser.linkedinUrl || organiser.linkedin || "",
      instagram: organiser.instagramUrl || organiser.instagram || "",
      email: organiser.email || "",
      photoUrl: organiser.photoUrl || organiser.photo_url || organiser.photo || "",
    });
  };

  const resetForm = (nextChapter = activeTab) => {
    setEditingId(null);
    setForm({ ...EMPTY, chapter: nextChapter });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = encodeOrganiserPayload(form);
      if (editingId) {
        await api.put(`/admin/organisers/${editingId}`, payload);
        toast.success("Organiser updated.");
      } else {
        await api.post("/admin/organisers", payload);
        toast.success("Organiser added.");
      }
      resetForm(form.chapter);
      setActiveTab(form.chapter);
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message || "Could not save organiser.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/organisers/${id}`);
      if (editingId === id) resetForm();
      toast.success("Organiser removed.");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleChapterLogoUpload = async (chapterKey, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(chapterKey);
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "organiser_photo" });
      const field = chapterKey === "ieee" ? "ieeeLogoUrl" : "gdgLogoUrl";
      setChapterLogos((prev) => ({ ...prev, [field]: up.url }));
      toast.success(`${chapterKey.toUpperCase()} logo uploaded. Click Save Logos to publish.`);
    } catch (err) {
      toast.error(err.message || "Logo upload failed.");
    } finally {
      setUploadingLogo(null);
      e.target.value = "";
    }
  };

  const handleSaveChapterLogos = async () => {
    setSavingLogos(true);
    try {
      const res = await api.put("/admin/organisers/chapter-logos", {
        ieeeLogoUrl: chapterLogos.ieeeLogoUrl.trim() || null,
        gdgLogoUrl: chapterLogos.gdgLogoUrl.trim() || null,
      });
      setChapterLogos({
        ieeeLogoUrl: res?.ieeeLogoUrl || "",
        gdgLogoUrl: res?.gdgLogoUrl || "",
      });
      toast.success("IEEE & GDG chapter logos updated.");
      await refresh?.();
    } catch (err) {
      toast.error(err.message || "Could not save chapter logos.");
    } finally {
      setSavingLogos(false);
    }
  };

  const previewOrganiser = {
    name: form.name.trim() || "Organiser Name",
    role: form.role.trim() || "Lead Organiser",
    photoUrl: form.photoUrl,
    bio: form.bio.trim(),
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-chalk">Organisers Manager</h2>
          <p className="mt-1 text-xs text-muted">
            Manage IEEE GCETTB and GDG GCETTB committee members. Once saved, live records replace the default fallback list.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-sm border border-chalk/15 bg-ink p-1">
            {CHAPTERS.map((ch) => {
              const count = items.filter((o) => resolveOrganiserChapter(o) === ch.key).length;
              return (
                <button
                  key={ch.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(ch.key);
                    if (!editingId) setForm((prev) => ({ ...prev, chapter: ch.key }));
                  }}
                  className={`rounded-sm px-3 py-1.5 font-display text-xs transition ${
                    activeTab === ch.key
                      ? "bg-evidence text-chalk"
                      : "text-muted hover:text-chalk"
                  }`}
                >
                  {ch.name} ({count})
                </button>
              );
            })}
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
      </div>

      {/* Modular Chapter Logos (IEEE & GDG) */}
      <div className="rounded-sm border border-chalk/15 bg-ink p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-display text-xs uppercase tracking-widest text-tape">
              <ImageIcon className="size-3.5" /> Chapter Logos (IEEE &amp; GDG)
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Upload custom PNG/WebP/SVG logos or paste a URL. Leave blank to use the built-in vector emblem on the landing &amp; chapter pages.
            </p>
          </div>
          <button
            type="button"
            disabled={savingLogos || Boolean(uploadingLogo)}
            onClick={handleSaveChapterLogos}
            className="inline-flex items-center gap-1.5 rounded-sm bg-evidence px-3.5 py-1.5 font-display text-xs text-chalk transition hover:bg-evidence-glow disabled:opacity-50"
          >
            <Save className="size-3.5" />
            {savingLogos ? "Saving..." : "Save Chapter Logos"}
          </button>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {[
            { key: "ieee", field: "ieeeLogoUrl", title: "IEEE GCETTB Logo", FallbackSvg: IeeeLogo },
            { key: "gdg", field: "gdgLogoUrl", title: "GDG GCETTB Logo", FallbackSvg: GdgLogo },
          ].map(({ key, field, title, FallbackSvg }) => {
            const url = chapterLogos[field];
            const isUploading = uploadingLogo === key;
            return (
              <div key={key} className="rounded-sm border border-chalk/10 bg-board/80 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs uppercase tracking-wider text-chalk">
                    {title}
                  </span>
                  <span
                    className={`rounded-sm border px-1.5 py-0.5 font-display text-[10px] uppercase tracking-wider ${
                      url
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-chalk/15 bg-ink text-muted"
                    }`}
                  >
                    {url ? "Custom Logo" : "Default SVG"}
                  </span>
                </div>

                {/* Live Public Card Logo Box Preview */}
                <div className="mt-3 flex min-h-[7rem] items-center justify-center rounded-sm border border-[#c8b183]/20 bg-[radial-gradient(65%_85%_at_50%_50%,rgba(200,177,131,0.11),rgba(9,6,7,0.85)_75%)] px-5 py-4">
                  {url ? (
                    <img
                      src={url}
                      alt={title}
                      className="max-h-20 w-auto max-w-[85%] object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
                    />
                  ) : (
                    <FallbackSvg className="h-12 w-auto" />
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="url"
                    value={url}
                    onChange={(e) =>
                      setChapterLogos((prev) => ({ ...prev, [field]: e.target.value }))
                    }
                    placeholder="https://... (or upload image)"
                    className="min-w-0 flex-1 rounded-sm border border-chalk/15 bg-ink px-2.5 py-1.5 text-xs text-chalk placeholder:text-muted/70 focus:border-tape focus:outline-none"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-sm border border-tape/40 bg-tape/10 px-2.5 py-1.5 text-xs font-medium text-tape hover:bg-tape/20">
                    <Upload className="size-3.5" />
                    {isUploading ? "Uploading..." : "Upload"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={(e) => handleChapterLogoUpload(key, e)}
                      disabled={isUploading}
                      className="hidden"
                    />
                  </label>
                  {url && (
                    <button
                      type="button"
                      onClick={() => setChapterLogos((prev) => ({ ...prev, [field]: "" }))}
                      title="Reset to default SVG"
                      className="inline-flex items-center gap-1 rounded-sm border border-chalk/15 px-2 py-1.5 text-xs text-muted hover:border-chalk/30 hover:text-chalk"
                    >
                      <RotateCcw className="size-3.5" /> Reset
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={showCardPreview ? "grid gap-6 xl:grid-cols-[1.3fr_0.8fr]" : ""}>
        <form
          onSubmit={handleSubmit}
          className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2"
        >
          <div className="flex items-center justify-between sm:col-span-2">
            <span className="font-display text-xs uppercase tracking-widest text-tape">
              {editingId ? "Editing Organiser Dossier" : "Add New Organiser"}
            </span>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="inline-flex items-center gap-1 text-xs text-muted hover:text-chalk"
              >
                <X className="size-3.5" /> Cancel Edit
              </button>
            )}
          </div>

          <select
            aria-label="Chapter"
            value={form.chapter}
            onChange={(e) => setForm({ ...form, chapter: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          >
            {CHAPTERS.map((ch) => (
              <option key={ch.key} value={ch.key}>
                {ch.name}
              </option>
            ))}
          </select>

          <input
            required
            placeholder="Full Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />

          <input
            required
            placeholder="Post / Role (e.g. Lead Organiser, Tech Lead) *"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />

          <input
            type="email"
            placeholder="Email Address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />

          <input
            placeholder="LinkedIn URL"
            value={form.linkedin}
            onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />

          <input
            placeholder="Instagram URL"
            value={form.instagram}
            onChange={(e) => setForm({ ...form, instagram: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape sm:col-span-2">
            <Upload className="size-4" />
            {uploading
              ? "Compressing & Uploading WebP..."
              : form.photoUrl
                ? "Photo Uploaded (Click to Replace)"
                : "Upload Organiser Photo (WebP, 600x600, max 2MB)"}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} className="hidden" />
          </label>

          <input
            maxLength={160}
            placeholder="Short one-sentence bio (revealed when visitor clicks the card)"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
          />

          <button
            type="submit"
            disabled={saving || uploading}
            className={buttonClasses("primary", "inline-flex items-center justify-center gap-1.5 text-xs sm:col-span-2")}
          >
            <Plus className="size-4" />
            {saving ? "Saving..." : editingId ? "Save Changes" : `Add to ${form.chapter.toUpperCase()} GCETTB`}
          </button>
        </form>

        {/* Live Organiser Dossier Card Preview using actual OrganiserCard */}
        {showCardPreview && (
          <div className="flex flex-col rounded-sm border border-tape/25 bg-board p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-tape">
                <Eye className="size-3.5" /> Live Organiser Card
              </span>
              <span className="text-[11px] uppercase text-muted">{form.chapter} GCETTB</span>
            </div>
            <div className="mx-auto w-full max-w-[260px]">
              <OrganiserCard organiser={previewOrganiser} index={filteredItems.length} />
            </div>
            {previewOrganiser.bio && (
              <p className="mt-3 rounded-sm border border-chalk/10 bg-ink/80 px-3 py-2 text-center text-xs italic text-muted">
                Modal bio: "{previewOrganiser.bio}"
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {filteredItems.length === 0 ? (
          <p className="rounded-sm border border-dashed border-chalk/15 bg-ink/50 p-6 text-center text-xs text-muted sm:col-span-2">
            No live backend organisers under {activeTab.toUpperCase()} GCETTB yet (public site is currently showing the built-in fallback list).
          </p>
        ) : (
          filteredItems.map((o) => {
            const photo = o.photoUrl || o.photo_url || o.photo;
            return (
              <div
                key={o.id}
                className="flex items-center justify-between gap-3 rounded-sm border border-chalk/15 bg-ink p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {photo ? (
                    <img
                      src={photo}
                      alt={o.name}
                      className="size-11 shrink-0 rounded-full object-cover ring-1 ring-tape/40"
                    />
                  ) : (
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-board font-serif text-sm text-tape">
                      {o.name?.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm text-chalk">{o.name}</p>
                    <p className="truncate text-xs text-tape">{cleanOrganiserRole(o.role)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(o)}
                    aria-label={`Edit ${o.name}`}
                    className="rounded-sm border border-chalk/15 p-1.5 text-muted transition hover:border-tape hover:text-chalk"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(o.id)}
                    aria-label={`Delete ${o.name}`}
                    className="rounded-sm border border-chalk/15 p-1.5 text-evidence-glow transition hover:border-evidence-glow"
                  >
                    <Trash className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}