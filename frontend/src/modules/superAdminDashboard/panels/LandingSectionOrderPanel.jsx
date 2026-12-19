import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  Bell,
  Building2,
  CalendarClock,
  ClipboardCheck,
  Eye,
  EyeOff,
  Gift,
  GripVertical,
  Handshake,
  Images,
  Info,
  Layers,
  MapPin,
  MessageSquare,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const LANDING_SECTIONS_CATALOG = [
  { key: "hero", label: "Hero Banner", anchor: "#hero", icon: Sparkles, accent: "border-[#e5a83b]/50 bg-[#e5a83b]/15 text-[#f3c569]" },
  { key: "about", label: "About Moriarty", anchor: "#about", icon: Info, accent: "border-chalk/25 bg-chalk/10 text-chalk" },
  { key: "themes", label: "Hackathon Themes", anchor: "#themes", icon: Layers, accent: "border-[#38bdf8]/45 bg-[#38bdf8]/10 text-[#7dd3fc]" },
  { key: "notices", label: "Notices & Bulletins", anchor: "#notices", icon: Bell, accent: "border-evidence/50 bg-evidence/15 text-evidence-glow" },
  { key: "timeline", label: "Event Timeline", anchor: "#timeline", icon: CalendarClock, accent: "border-amber-400/45 bg-amber-500/10 text-amber-300" },
  { key: "prizes", label: "Prize Pool", anchor: "#prizes", icon: Award, accent: "border-[#e5a83b]/50 bg-[#e5a83b]/10 text-[#f3c569]" },
  { key: "swags", label: "Swags Showcase", anchor: "#swags", icon: Gift, accent: "border-pink-400/45 bg-pink-500/10 text-pink-300" },
  { key: "registration", label: "Registration CTA", anchor: "#register", icon: ClipboardCheck, accent: "border-evidence/60 bg-evidence/20 text-chalk" },
  { key: "sponsors", label: "Sponsors", anchor: "#sponsors", icon: Handshake, accent: "border-emerald-400/45 bg-emerald-500/10 text-emerald-300" },
  { key: "collaborators", label: "Collaborators", anchor: "#collaborators", icon: Share2, accent: "border-violet-400/45 bg-violet-500/10 text-violet-300" },
  { key: "gallery", label: "Photo & Video Gallery", anchor: "#gallery", icon: Images, accent: "border-sky-400/45 bg-sky-500/10 text-sky-300" },
  { key: "organisers", label: "Organisers", anchor: "#organisers", icon: Building2, accent: "border-tape/45 bg-tape/10 text-tape" },
  { key: "how_to_reach", label: "How to Reach GCETTB", anchor: "#how-to-reach", icon: MapPin, accent: "border-teal-400/45 bg-teal-500/10 text-teal-300" },
  { key: "contact", label: "Contact Us", anchor: "#contact", icon: MessageSquare, accent: "border-chalk/25 bg-chalk/10 text-chalk" },
];

const LANDING_KEY_SET = new Set(LANDING_SECTIONS_CATALOG.map((s) => s.key));
const CATALOG_BY_KEY = Object.fromEntries(LANDING_SECTIONS_CATALOG.map((s) => [s.key, s]));

function buildDefaultOrderedList() {
  return LANDING_SECTIONS_CATALOG.map((item, idx) => ({
    key: item.key,
    label: item.label,
    isVisible: true,
    sortOrder: idx + 1,
  }));
}

function hydrateFromServer(serverList) {
  const byKey = new Map();
  if (Array.isArray(serverList)) {
    for (const row of serverList) {
      const k = row.sectionKey ?? row.key;
      if (k && LANDING_KEY_SET.has(k)) {
        byKey.set(k, {
          key: k,
          label: CATALOG_BY_KEY[k]?.label || row.displayName || row.label || k,
          isVisible: row.isVisible ?? row.visible ?? true,
          sortOrder: Number.isFinite(Number(row.sortOrder ?? row.order))
            ? Number(row.sortOrder ?? row.order)
            : 999,
        });
      }
    }
  }

  const merged = LANDING_SECTIONS_CATALOG.map((item, idx) => {
    const found = byKey.get(item.key);
    if (found) return found;
    return {
      key: item.key,
      label: item.label,
      isVisible: true,
      sortOrder: idx + 1,
    };
  });

  merged.sort((a, b) => a.sortOrder - b.sortOrder);
  return merged.map((s, idx) => ({ ...s, sortOrder: idx + 1 }));
}

export default function LandingSectionOrderPanel() {
  const toast = useToast();
  const { refresh } = useBootstrap();

  const [sections, setSections] = useState(buildDefaultOrderedList);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Drag-and-drop state
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/superadmin/sections");
      const raw = Array.isArray(res?.items || res) ? res.items || res : [];
      const hydrated = hydrateFromServer(raw);
      setSections(hydrated);
      setSavedSnapshot(JSON.stringify(hydrated.map((s) => ({ k: s.key, v: s.isVisible }))));
    } catch (err) {
      toast.error(err.message || "Could not load landing page section order.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const hasUnsavedChanges = useMemo(() => {
    if (loading || !savedSnapshot) return false;
    return JSON.stringify(sections.map((s) => ({ k: s.key, v: s.isVisible }))) !== savedSnapshot;
  }, [sections, savedSnapshot, loading]);

  const moveItem = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= sections.length || fromIdx === toIdx) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next.map((s, i) => ({ ...s, sortOrder: i + 1 }));
    });
  };

  const toggleVisible = (key) => {
    setSections((prev) =>
      prev.map((s) => (s.key === key ? { ...s, isVisible: !s.isVisible } : s))
    );
  };

  const resetToDefault = () => {
    setSections(buildDefaultOrderedList());
    toast.info("Default order restored in editor. Click Save Order to publish.");
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const payload = sections.map((s, idx) => ({
        sectionKey: s.key,
        key: s.key,
        displayName: s.label,
        isVisible: Boolean(s.isVisible),
        sortOrder: idx + 1,
      }));
      await api.put("/superadmin/sections", { sections: payload });
      setSavedSnapshot(JSON.stringify(sections.map((s) => ({ k: s.key, v: s.isVisible }))));
      toast.success("Landing page section order saved and published live!");
      refresh?.();
    } catch (err) {
      toast.error(err.message || "Could not save landing page order.");
    } finally {
      setSaving(false);
    }
  };

  const visibleCount = sections.filter((s) => s.isVisible).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl text-chalk">Landing Page Section Order</h2>
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#e5a83b]/40 bg-[#e5a83b]/10 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-[#f3c569]">
              <ArrowUpDown className="size-3" /> {visibleCount} / {sections.length} Visible
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Drag and drop sections (or use the up/down controls) to rearrange the exact top-to-bottom sequence on the Moriarty 2K27 landing page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasUnsavedChanges && (
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-amber-500/50 bg-amber-950/40 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-tape">
              <span className="size-1.5 rounded-full bg-tape animate-pulse" />
              Unsaved changes
            </span>
          )}
          <button
            type="button"
            disabled={saving || loading}
            onClick={resetToDefault}
            className={buttonClasses("ghost", "gap-1.5 text-xs disabled:opacity-50")}
          >
            <RotateCcw className="size-3.5" /> Reset Default
          </button>
          <button
            type="button"
            disabled={saving || loading || !hasUnsavedChanges}
            onClick={handleSave}
            className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-45")}
          >
            <Save className="size-3.5" /> {saving ? "Saving..." : "Save Section Order"}
          </button>
        </div>
      </div>

      {/* 2-Column Sequencer + Live Wireframe Map */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_340px] xl:items-start">
        {/* Left: Drag-and-Drop Reorder List */}
        <div className="rounded-sm border border-chalk/15 bg-board p-4 shadow-lg">
          <div className="mb-3 flex items-center justify-between border-b border-chalk/10 pb-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-tape">
              Drag Rows or Use Arrows to Reorder
            </p>
            <span className="font-mono text-[10px] text-muted">
              Navbar &amp; Footer remain pinned
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-muted">Loading landing sections...</div>
          ) : (
            <div className="space-y-2">
              {sections.map((sec, idx) => {
                const meta = CATALOG_BY_KEY[sec.key] || {};
                const Icon = meta.icon || Layers;
                const isDragging = dragIndex === idx;
                const isDropTarget = overIndex === idx && dragIndex !== null && dragIndex !== idx;

                return (
                  <div
                    key={sec.key}
                    draggable
                    onDragStart={(e) => {
                      setDragIndex(idx);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(idx));
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (overIndex !== idx) setOverIndex(idx);
                    }}
                    onDragLeave={() => {
                      if (overIndex === idx) setOverIndex(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dragIndex !== idx) {
                        moveItem(dragIndex, idx);
                      }
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    className={`group flex items-center justify-between gap-3 rounded-sm border px-3.5 py-2.5 transition ${
                      isDropTarget
                        ? "border-[#e5a83b] bg-[#e5a83b]/10 shadow-[0_0_18px_rgba(229,168,59,0.18)]"
                        : isDragging
                          ? "border-tape/60 bg-ink/40 opacity-50"
                          : sec.isVisible
                            ? "border-chalk/15 bg-ink hover:border-chalk/30"
                            : "border-chalk/10 bg-ink/45 opacity-65 hover:opacity-90"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        title="Drag to reorder"
                        className="cursor-grab text-muted transition group-hover:text-tape active:cursor-grabbing"
                      >
                        <GripVertical className="size-4" />
                      </span>

                      <span className="flex size-6 shrink-0 items-center justify-center rounded-sm border border-chalk/15 bg-board font-mono text-[11px] font-semibold text-tape">
                        {String(idx + 1).padStart(2, "0")}
                      </span>

                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-sm border ${
                          meta.accent || "border-chalk/20 bg-board text-chalk"
                        }`}
                      >
                        <Icon className="size-4" />
                      </span>

                      <div className="min-w-0">
                        <p className="truncate font-display text-sm text-chalk">{sec.label}</p>
                        <p className="font-mono text-[10px] text-muted">
                          {meta.anchor || `#${sec.key}`} · <span className="opacity-75">{sec.key}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleVisible(sec.key)}
                        title={sec.isVisible ? "Hide section on landing page" : "Show section on landing page"}
                        className={`inline-flex items-center gap-1 rounded-sm border px-2 py-1 font-mono text-[10px] uppercase transition ${
                          sec.isVisible
                            ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-300 hover:border-emerald-400"
                            : "border-chalk/15 bg-board text-muted hover:border-chalk/35 hover:text-chalk"
                        }`}
                      >
                        {sec.isVisible ? (
                          <>
                            <Eye className="size-3" /> Visible
                          </>
                        ) : (
                          <>
                            <EyeOff className="size-3" /> Hidden
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, idx - 1)}
                        title="Move up"
                        className="rounded-sm border border-chalk/15 bg-board p-1.5 text-chalk/80 transition hover:border-tape hover:text-tape disabled:opacity-25"
                      >
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sections.length - 1}
                        onClick={() => moveItem(idx, idx + 1)}
                        title="Move down"
                        className="rounded-sm border border-chalk/15 bg-board p-1.5 text-chalk/80 transition hover:border-tape hover:text-tape disabled:opacity-25"
                      >
                        <ArrowDown className="size-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Sticky Live Mini-Page Wireframe Preview */}
        <div className="xl:sticky xl:top-6">
          <div className="overflow-hidden rounded-sm border border-[#e5a83b]/30 bg-board shadow-xl">
            <div className="flex items-center justify-between border-b border-chalk/10 bg-ink px-4 py-2.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#f3c569]">
                <Sparkles className="size-3.5" /> Live Landing Page Map
              </span>
              <span className="font-mono text-[10px] text-muted">Top → Bottom</span>
            </div>

            <div className="space-y-1.5 p-4">
              {/* Pinned Navbar */}
              <div className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                <span>Navbar (Pinned Top)</span>
                <span className="text-[9px] text-tape">FIXED</span>
              </div>

              {/* Dynamic Ordered Sections */}
              <div className="space-y-1.5 py-1">
                {sections.map((sec, idx) => {
                  const meta = CATALOG_BY_KEY[sec.key] || {};
                  const Icon = meta.icon || Layers;
                  if (!sec.isVisible) {
                    return (
                      <div
                        key={sec.key}
                        className="flex items-center justify-between rounded-sm border border-dashed border-chalk/10 bg-ink/25 px-3 py-1 font-mono text-[10px] text-muted/50 line-through"
                      >
                        <span>{sec.label}</span>
                        <span>HIDDEN</span>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={sec.key}
                      className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink px-3 py-2 transition"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[10px] text-tape">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <Icon className="size-3.5 shrink-0 text-chalk/75" />
                        <span className="truncate font-display text-xs text-chalk">
                          {sec.label}
                        </span>
                      </div>
                      <span className="font-mono text-[9px] text-muted">
                        {meta.anchor || `#${sec.key}`}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Pinned Footer */}
              <div className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
                <span>Footer &amp; Developers</span>
                <span className="text-[9px] text-tape">FIXED</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
