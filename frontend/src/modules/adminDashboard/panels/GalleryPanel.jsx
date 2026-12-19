import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Image, Play, Trash, Upload, Video } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { parseYouTubeUrl } from "@/lib/youtube";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { RichContent } from "@/lib/textFormat";
import { stripHtmlToText } from "@/lib/richContent";

export default function GalleryPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [items, setItems] = useState([]);
  const [mediaType, setMediaType] = useState("PHOTO"); // PHOTO | VIDEO
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/gallery");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load gallery items.");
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
      const up = await uploadImageWebP(file, {
        scope: "admin",
        purpose: "gallery_photo",
      });
      setImageUrl(up.url);
      toast.success(
        mediaType === "VIDEO"
          ? "Video thumbnail compressed (WebP) and uploaded."
          : "Photo compressed (WebP) and uploaded."
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (mediaType === "PHOTO" && !imageUrl) {
      return toast.error("Please upload a photo first.");
    }
    if (mediaType === "VIDEO" && !parseYouTubeUrl(youtubeUrl)) {
      return toast.error("Please enter a valid YouTube video URL.");
    }
    try {
      await api.post("/admin/gallery", {
        mediaType,
        title: title.trim(),
        caption: caption.trim() || null,
        imageUrl: mediaType === "PHOTO" ? imageUrl : imageUrl || null,
        thumbnailUrl: mediaType === "VIDEO" ? imageUrl || null : null,
        youtubeUrl: mediaType === "VIDEO" ? youtubeUrl.trim() : null,
      });
      toast.success(mediaType === "VIDEO" ? "YouTube video post added." : "Photo post added.");
      setTitle("");
      setCaption("");
      setImageUrl("");
      setYoutubeUrl("");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const ytPreview = mediaType === "VIDEO" ? parseYouTubeUrl(youtubeUrl) : null;
  const previewThumb = imageUrl || ytPreview?.defaultThumb || "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-chalk">
          Event Photo & YouTube Video Gallery
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMediaType("PHOTO")}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-display text-xs ${
              mediaType === "PHOTO"
                ? "border-evidence bg-evidence text-chalk"
                : "border-chalk/20 bg-ink text-muted"
            }`}
          >
            <Image className="size-3.5" /> Photo Post
          </button>
          <button
            type="button"
            onClick={() => setMediaType("VIDEO")}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-display text-xs ${
              mediaType === "VIDEO"
                ? "border-evidence bg-evidence text-chalk"
                : "border-chalk/20 bg-ink text-muted"
            }`}
          >
            <Video className="size-3.5" /> YouTube Video
          </button>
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

      <div className={showCardPreview ? "grid gap-6 xl:grid-cols-[1.25fr_0.9fr]" : ""}>
        <form onSubmit={handleSave} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
          <input
            required
            placeholder="Post Name / Title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          />

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape">
            <Upload className="size-4" />
            {uploading
              ? "Uploading..."
              : imageUrl
                ? "WebP Image Ready"
                : mediaType === "VIDEO"
                  ? "Upload Custom Thumbnail (Optional WebP)"
                  : "Upload Photo (WebP) *"}
            <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
          </label>

          {mediaType === "VIDEO" && (
            <input
              required
              placeholder="YouTube Video URL (e.g. https://youtu.be/... or youtube.com/watch?v=...) *"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
            />
          )}

          <div className="sm:col-span-2">
            <RichContentEditor
              label="Caption / Description (optional)"
              value={caption}
              onChange={setCaption}
              placeholder="Write a formatted caption or toggle Raw HTML..."
              minHeight={95}
              defaultPreview={false}
            />
          </div>

          <button type="submit" disabled={uploading} className={buttonClasses("primary", "text-xs sm:col-span-2")}>
            {mediaType === "VIDEO" ? "Publish YouTube Video Post" : "Publish Photo Post"}
          </button>
        </form>

        {/* Live Evidence Locker Gallery Card matching sections/Gallery */}
        {showCardPreview && (
          <div className="flex flex-col rounded-sm border border-tape/25 bg-board p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-tape">
                <Eye className="size-3.5" /> Live Gallery Card
              </span>
              <span className="text-[11px] text-muted">Evidence Locker style</span>
            </div>

            <div className="mx-auto w-full max-w-sm overflow-hidden rounded-sm border border-[#c8b183]/25 bg-ink shadow-xl">
              <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-board">
                {previewThumb ? (
                  <img
                    src={previewThumb}
                    alt={title || "Gallery preview"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-muted/60">
                    {mediaType === "VIDEO" ? <Video className="size-8" /> : <Image className="size-8" />}
                    <span className="font-display text-[11px] uppercase tracking-wider">
                      {mediaType === "VIDEO" ? "Paste YouTube URL or Thumbnail" : "Upload Photo to Preview"}
                    </span>
                  </div>
                )}
                {mediaType === "VIDEO" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                    <span className="grid size-11 place-items-center rounded-full bg-evidence text-chalk shadow-lg">
                      <Play className="ml-0.5 size-5 fill-current" />
                    </span>
                  </span>
                )}
              </div>
              <div className="bg-ink/90 px-4 py-3">
                <p className="font-display text-sm text-chalk">{title || "Untitled Gallery Post"}</p>
                {stripHtmlToText(caption) ? (
                  <RichContent text={caption} className="mt-1 text-xs text-muted" />
                ) : (
                  <p className="mt-0.5 text-xs italic text-muted/65">Caption preview appears here...</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((g) => {
          const isVideo =
            String(g.mediaType || "").toUpperCase() === "VIDEO" || Boolean(g.youtubeUrl);
          const yt = isVideo ? parseYouTubeUrl(g.youtubeUrl) : null;
          const thumb = g.thumbnailUrl || g.imageUrl || g.url || yt?.defaultThumb || "";
          return (
            <div key={g.id} className="overflow-hidden rounded-sm border border-chalk/15 bg-ink">
              <div className="relative aspect-[16/10] w-full bg-board">
                {thumb && <img src={thumb} alt={g.title || g.caption || "Gallery"} className="h-full w-full object-cover" />}
                {isVideo && (
                  <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-sm bg-evidence px-2 py-0.5 font-display text-[10px] text-chalk">
                    <Play className="size-3 fill-current" /> YouTube
                  </span>
                )}
              </div>
              <div className="flex items-start justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm text-chalk">{g.title || "Untitled"}</p>
                  {g.caption && <p className="truncate text-xs text-muted">{stripHtmlToText(g.caption)}</p>}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.delete(`/admin/gallery/${g.id}`);
                      toast.success("Post deleted.");
                      await Promise.all([load(), refresh?.()]);
                    } catch (err) {
                      toast.error(err.message);
                    }
                  }}
                  className="shrink-0 text-evidence-glow"
                >
                  <Trash className="size-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
