import { useCallback, useEffect, useState } from "react";
import { Trash, Upload } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function GalleryPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [caption, setCaption] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/gallery");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "gallery_photo" });
      setImageUrl(up.url);
      toast.success("Photo compressed (WebP) and uploaded.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!imageUrl) return toast.error("Upload an image first.");
    try {
      await api.post("/admin/gallery", { imageUrl, caption: caption.trim() });
      toast.success("Added to event gallery.");
      setImageUrl("");
      setCaption("");
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Event Photo Gallery (WebP)</h2>
      <form onSubmit={handleSave} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-3">
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape">
          <Upload className="size-4" /> {uploading ? "Uploading..." : imageUrl ? "WebP Ready" : "Upload Photo"}
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>
        <input
          placeholder="Caption (optional)"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        />
        <button type="submit" className={buttonClasses("primary", "text-xs")}>
          Add Photo
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-3">
        {items.map((g) => (
          <div key={g.id} className="overflow-hidden rounded-sm border border-chalk/15 bg-ink">
            <img src={g.imageUrl || g.url} alt={g.caption || "Gallery"} className="aspect-[4/3] w-full object-cover" />
            <div className="flex items-center justify-between p-3">
              <span className="truncate text-xs text-muted">{g.caption || "Untitled"}</span>
              <button
                type="button"
                onClick={async () => {
                  await api.delete(`/admin/gallery/${g.id}`);
                  load();
                }}
                className="text-evidence-glow"
              >
                <Trash className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
