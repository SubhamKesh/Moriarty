import { useCallback, useEffect, useMemo, useState } from "react";
import { Lock, Pencil, Plus, Trash, Upload, X } from "lucide-react";
import { Navigate } from "react-router-dom";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { ROLES } from "@/lib/constants";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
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
  const { refresh } = useBootstrap();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState("ieee");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = user?.role === ROLES.SUPER_ADMIN;
  const isPermittedAdmin =
    user?.role === ROLES.ADMIN && Array.isArray(permissions) && permissions.includes("organisers");
  const canEdit = isSuperAdmin || isPermittedAdmin;

  const load = useCallback(async () => {
    if (!canEdit) return;
    try {
      const res = await api.get("/admin/organisers");
      setItems(res?.items || (Array.isArray(res) ? res : []));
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-chalk">Organisers Manager</h2>
          <p className="mt-1 text-xs text-muted">
            Manage IEEE GCETTB and GDG GCETTB committee members. Once saved, live records replace the default fallback list.
          </p>
        </div>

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
      </div>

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