import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Pencil, Trash, Upload, X } from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { BOOK_ASSETS, TRACKS, autoRef } from "@/sections/Theme/themeData";
import { getThemePlaceholderSvg } from "@/sections/Theme/ThemePlaceholders";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { RichContent } from "@/lib/textFormat";
import { stripHtmlToText } from "@/lib/richContent";

const EMPTY = { track: "SOFTWARE", title: "", subtitle: "", desc: "", photoUrl: "", refCode: "", sortOrder: 1 };
const FIELD = "rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk";

export default function ThemesPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showCardPreview, setShowCardPreview] = useState(true);
  const [previewImgOk, setPreviewImgOk] = useState(true);
  const [previewViewport, setPreviewViewport] = useState("DESKTOP"); // DESKTOP | MOBILE
  const [previewTrackSwitch, setPreviewTrackSwitch] = useState("SOFTWARE");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/themes");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPreviewImgOk(Boolean(form.photoUrl));
  }, [form.photoUrl]);

  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  const reset = () => {
    setForm(EMPTY);
    setEditingId(null);
  };

  const startEdit = (t) => {
    setEditingId(t.id);
    setForm({
      track: String(t.track || "SOFTWARE").toUpperCase(),
      title: t.title || "",
      subtitle: t.subtitle || "",
      desc: t.desc ?? t.description ?? "",
      photoUrl: t.photoUrl || t.photo || t.imageUrl || "",
      refCode: t.refCode || t.ref || "",
      sortOrder: t.sortOrder ?? 1,
    });
  };

  const handleImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "theme_photo" });
      setForm((p) => ({ ...p, photoUrl: up.url }));
      toast.success("Theme image uploaded (WebP).");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sync = () => Promise.all([load(), refresh()]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stripHtmlToText(form.desc)) {
      return toast.error("Please enter a theme description.");
    }
    setBusy(true);
    const body = {
      track: form.track,
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      refCode: form.refCode || autoRef(form.title),
      description: form.desc.trim(),
      photoUrl: form.photoUrl || null,
      sortOrder: Number(form.sortOrder) || 1,
    };
    try {
      if (editingId !== null) await api.put(`/admin/themes/${editingId}`, body);
      else await api.post("/admin/themes", body);
      toast.success(editingId !== null ? "Theme updated." : "Theme added.");
      reset();
      await sync();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Delete "${t.title}"?`)) return;
    try {
      await api.delete(`/admin/themes/${t.id}`);
      if (editingId === t.id) reset();
      await sync();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const previewIndex = Math.max(0, (Number(form.sortOrder) || 1) - 1);
  const previewNo = String(previewIndex + 1).padStart(2, "0");
  const previewTotal = String(Math.max(items.length, 1)).padStart(2, "0");
  const previewRef = form.refCode || autoRef(form.title || "THEME");
  const previewFocus = form.subtitle
    ? form.subtitle.split(/[·,|]/).map((s) => s.trim()).filter(Boolean)
    : [];
  const previewPlaceholderSvg = getThemePlaceholderSvg({
    ref: previewRef,
    title: form.title,
    subtitle: form.subtitle,
  });
  const rightBg = BOOK_ASSETS.pages[previewIndex % BOOK_ASSETS.pages.length];
  const leftBg = BOOK_ASSETS.pages[(previewIndex + BOOK_ASSETS.pages.length - 1) % BOOK_ASSETS.pages.length];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-chalk">Hackathon Themes</h2>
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
          {showCardPreview ? "Live Book View On" : "Show Live Book View"}
        </button>
      </div>

      <div className={showCardPreview ? "grid gap-6 xl:grid-cols-[1.05fr_1.15fr]" : ""}>
        <form onSubmit={handleSubmit} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
          <select aria-label="Track" value={form.track} onChange={set("track")} className={FIELD}>
            {TRACKS.map((t) => (
              <option key={t.key} value={t.key}>{t.label}</option>
            ))}
            <option value="BOTH">Both tracks</option>
          </select>
          <input required placeholder="Theme Title *" value={form.title} onChange={set("title")} className={FIELD} />
          <input placeholder="Subtitle / Focus Chips (separate with · or ,)" value={form.subtitle} onChange={set("subtitle")} className={FIELD} />
          <input type="number" aria-label="Display order" placeholder="Display Order" value={form.sortOrder} onChange={set("sortOrder")} className={FIELD} />
          <input placeholder="Ref Code (optional, e.g. MOR-PE-01)" value={form.refCode} onChange={set("refCode")} className={`${FIELD} sm:col-span-2`} />
          <div className="sm:col-span-2">
            <RichContentEditor
              label="Theme Description"
              required
              value={form.desc}
              onChange={(val) => setForm((p) => ({ ...p, desc: val }))}
              placeholder="Write the theme dossier description or toggle Raw HTML..."
              minHeight={130}
              defaultPreview={false}
            />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-sm border border-chalk/20 bg-board px-3 py-2 text-xs text-tape">
              <Upload className="size-4" /> {form.photoUrl ? "Replace Exhibit Image" : "Upload Exhibit Image"} (4:3.4 Polaroid, e.g. 800×680 px)
              <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
            </label>
            {form.photoUrl && (
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, photoUrl: "" }))}
                className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 bg-evidence/10 px-3 py-2 text-xs text-evidence-glow hover:bg-evidence/20"
                title="Remove uploaded image and fall back to theme placeholder"
              >
                <X className="size-3.5" /> Use Placeholder
              </button>
            )}
          </div>
          <button type="submit" disabled={busy} className={buttonClasses("primary", "text-xs disabled:opacity-60 sm:col-span-2")}>
            {editingId !== null ? "Update Theme" : "Add Theme"}
          </button>
          {editingId !== null && (
            <button type="button" onClick={reset} className={buttonClasses("ghost", "text-xs sm:col-span-2")}>
              Cancel Edit
            </button>
          )}
        </form>

        {/* Live 2-Page Casebook Spread Preview matching sections/Theme/ThemeBook */}
        {showCardPreview && (
          <div className="flex flex-col rounded-sm border border-tape/25 bg-board p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-tape">
                <Eye className="size-3.5" /> Live Casebook Spread
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {form.track === "BOTH" && (
                  <div className="inline-flex rounded-sm border border-chalk/20 bg-board p-0.5 text-[10px]">
                    {["HARDWARE", "SOFTWARE"].map((trk) => (
                      <button
                        key={trk}
                        type="button"
                        onClick={() => setPreviewTrackSwitch(trk)}
                        className={`rounded-sm px-2 py-0.5 font-display uppercase ${previewTrackSwitch === trk ? "bg-evidence text-chalk" : "text-muted"}`}
                      >
                        {trk}
                      </button>
                    ))}
                  </div>
                )}
                <div className="inline-flex rounded-sm border border-chalk/20 bg-board p-0.5 text-[10px]">
                  {[
                    { id: "DESKTOP", label: "Desktop" },
                    { id: "MOBILE", label: "Mobile" },
                  ].map((vp) => (
                    <button
                      key={vp.id}
                      type="button"
                      onClick={() => setPreviewViewport(vp.id)}
                      className={`rounded-sm px-2 py-0.5 font-display uppercase ${previewViewport === vp.id ? "bg-[#7a1118] text-[#f3ead8]" : "text-muted"}`}
                    >
                      {vp.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-muted">{form.track === "BOTH" ? previewTrackSwitch : form.track} Track · {previewRef}</span>
              </div>
            </div>

            <div className={`grid flex-1 overflow-hidden rounded-sm shadow-2xl ${previewViewport === "MOBILE" ? "mx-auto w-full max-w-[360px] grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
              {/* Left Mirrored Backpage + Pin-Free Polaroid */}
              <div className="relative flex min-h-[340px] flex-col justify-between p-6 text-[#0e0704]">
                <img
                  src={leftBg}
                  alt=""
                  className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-fill brightness-110 contrast-95"
                />
                <div
                  className="pointer-events-none absolute inset-[6%] rounded-lg"
                  style={{
                    background:
                      "radial-gradient(ellipse at 50% 50%, rgba(248,238,214,0.64) 0%, rgba(243,229,198,0.40) 64%, rgba(238,222,188,0) 96%)",
                  }}
                />
                <div className="relative z-10 flex items-center justify-between border-b border-[#1c0f09]/55 pb-1.5 font-display text-[10px] font-bold uppercase tracking-wider text-[#1c0f09]">
                  <span>Exhibit Photograph</span>
                  <span>{previewRef}</span>
                </div>

                <div className="relative z-10 my-auto flex items-center justify-center py-4">
                  <div className="w-[86%] max-w-[230px] -rotate-2 bg-[#f5efe2] p-2 pb-3 shadow-xl ring-1 ring-[#3c2618]/20">
                    <div className="relative aspect-[4/3.4] w-full overflow-hidden border border-[#d51e2a]/35 bg-[#141011]">
                      <span
                        className="block h-full w-full"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{ __html: previewPlaceholderSvg }}
                      />
                      {previewImgOk && form.photoUrl && (
                        <img
                          src={form.photoUrl}
                          alt={form.title || "Theme"}
                          className="absolute inset-0 z-10 h-full w-full object-cover"
                          onError={() => setPreviewImgOk(false)}
                        />
                      )}
                      <span
                        className="pointer-events-none absolute inset-0 z-20"
                        style={{ background: "radial-gradient(circle at center, transparent 42%, rgba(8,5,6,0.68) 100%)" }}
                      />
                    </div>
                    <div className="mt-2 text-center">
                      <p className="font-display text-[10px] font-bold tracking-wider text-[#7a0b12]">
                        EXHIBIT · {previewRef}
                      </p>
                      <p className="truncate font-serif text-[11px] font-semibold italic text-[#21130c]">
                        {form.title || "Untitled Theme"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between border-t border-dashed border-[#1c0f09]/50 pt-1.5 font-display text-[9px] font-bold uppercase tracking-wider text-[#1e100a]">
                  <span className="text-[#7a0b12]">← Prev</span>
                  <span>Folio {previewNo} · {form.track === "BOTH" ? previewTrackSwitch : form.track}</span>
                </div>
              </div>

              {/* Right Active Parchment Page */}
              <div className="relative flex min-h-[340px] flex-col justify-between p-6 text-[#0e0704]">
                <img
                  src={rightBg}
                  alt=""
                  className="pointer-events-none absolute inset-0 h-full w-full object-fill brightness-110 contrast-95"
                />
                <div
                  className="pointer-events-none absolute inset-[6%] rounded-lg"
                  style={{
                    background:
                      "radial-gradient(ellipse at 50% 50%, rgba(248,238,214,0.64) 0%, rgba(243,229,198,0.40) 64%, rgba(238,222,188,0) 96%)",
                  }}
                />
                <div className="relative z-10 flex items-center justify-between border-b border-[#1c0f09]/55 pb-1.5">
                  <span className="font-display text-[10px] font-bold uppercase tracking-wider text-[#1a0d08]">
                    Dossier {previewNo} / {previewTotal}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-[#7a0b12]/80 bg-[#fcf2de]/80 px-1.5 py-0.5 font-display text-[9px] font-bold uppercase text-[#7a0b12]">
                    <span className="size-1.5 rounded-full bg-[#d51e2a]" />
                    Classified
                  </span>
                </div>

                <div className="relative z-10 my-auto space-y-2.5 py-3">
                  <p className="font-display text-[10px] font-bold uppercase tracking-widest text-[#7a0b12]">
                    {form.track === "BOTH" ? previewTrackSwitch : form.track} Track · {previewRef}
                  </p>
                  <h3 className="font-serif text-lg font-black leading-snug text-[#0b0503]">
                    {form.title || "Untitled Theme"}
                  </h3>
                  <div className="h-0.5 w-12 rounded bg-[#7a0b12]" />

                  {previewFocus.length > 0 && (
                    <div>
                      <p className="mb-1 font-display text-[9px] font-bold uppercase tracking-[0.16em] text-[#5e2a17]">Key Investigation Areas</p>
                      <div className="flex flex-wrap gap-1">
                      {previewFocus.map((chip) => (
                        <span
                          key={chip}
                          className="rounded border border-[#23120a]/45 bg-[#faf0da]/80 px-1.5 py-0.5 font-serif text-[11px] font-bold text-[#120805]"
                        >
                          {chip}
                        </span>
                      ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="mb-1 font-display text-[9px] font-bold uppercase tracking-[0.16em] text-[#5e2a17]">Case Brief</p>
                    <div className="font-serif text-xs font-semibold leading-relaxed text-[#0f0704]">
                    {stripHtmlToText(form.desc) ? (
                      <RichContent text={form.desc} className="font-serif text-xs font-semibold leading-relaxed !text-[#120804] [&_*]:!text-[#120804]" />
                    ) : (
                      <p className="italic opacity-75">
                        Theme case-file description appears here as you type...
                      </p>
                    )}
                    </div>
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between border-t border-dashed border-[#1c0f09]/50 pt-1.5 font-display text-[9px] font-bold uppercase tracking-wider text-[#1e100a]">
                  <span className="text-[#7a0b12]">Moriarty 2K27 · Archive</span>
                  <span className="text-[#7a0b12]">Next →</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {items.map((t) => (
          <div key={t.id} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink p-4">
            <div>
              <p className="font-display text-sm text-chalk">{t.title}</p>
              <p className="text-xs text-muted">{t.track}{t.subtitle ? ` · ${t.subtitle}` : ""}</p>
            </div>
            <div className="flex gap-3">
              <button type="button" aria-label={`Edit ${t.title}`} onClick={() => startEdit(t)} className="text-tape">
                <Pencil className="size-4" />
              </button>
              <button type="button" aria-label={`Delete ${t.title}`} onClick={() => handleDelete(t)} className="text-evidence-glow">
                <Trash className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
