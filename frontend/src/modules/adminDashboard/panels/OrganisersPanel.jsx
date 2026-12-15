import { useCallback, useEffect, useState } from "react";
import { Trash, Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const EMPTY = { name: "", role: "", bio: "", linkedin: "", instagram: "", email: "", photoUrl: "" };

export default function OrganisersPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/organisers");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load organisers.");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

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

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/organisers", form);
      toast.success("Organiser saved.");
      setForm(EMPTY);
      load();
    } catch (err) {
      toast.error(err.message || "Could not save organiser.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/organisers/${id}`);
      toast.success("Organiser removed.");
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Organisers Info (No Phone Numbers)</h2>
      <form onSubmit={handleAdd} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
        <input
          required
          placeholder="Full Name *"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <input
          required
          placeholder="Role *"
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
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
        <input
          type="email"
          placeholder="Email Address"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape">
          <Upload className="size-4" /> {uploading ? "Uploading..." : form.photoUrl ? "Photo Ready" : "Upload WebP Photo"}
          <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
        </label>
        <textarea
          rows={2}
          placeholder="Short Bio"
          value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
        />
        <button type="submit" className={buttonClasses("primary", "text-xs sm:col-span-2")}>
          Add Organiser
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((o) => (
          <div key={o.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-4">
            <div>
              <p className="font-display text-sm text-chalk">{o.name}</p>
              <p className="text-xs text-tape">{o.role}</p>
            </div>
            <button type="button" onClick={() => handleDelete(o.id)} className="text-evidence-glow">
              <Trash className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
