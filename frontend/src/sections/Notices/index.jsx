import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Megaphone,
  FileText,
  Trophy,
} from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useBootstrap } from "@/context/BootstrapContext";
import { NOTICE_TYPES } from "@/lib/constants";
import { RichContent } from "@/lib/textFormat";

const COLLAPSED_MAX_HEIGHT = 160;

const TYPE_META = {
  GENERAL: { label: "General", icon: Megaphone, badge: "bg-chalk/10 text-chalk" },
  PROBLEM_STATEMENT: { label: "Problem Statement", icon: FileText, badge: "bg-evidence/20 text-evidence-glow" },
  RESULT: { label: "Result", icon: Trophy, badge: "bg-tape/20 text-tape" },
};

function formatNoticeTypeLabel(key) {
  if (TYPE_META[key]?.label) return TYPE_META[key].label;
  return String(key || "GENERAL")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function NoticeCard({ notice: n, themes, standalone = false }) {
  const [expanded, setExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const bodyRef = useRef(null);

  const typeKey = String(n.type || n.noticeType || "GENERAL").toUpperCase();
  const meta = TYPE_META[typeKey] || TYPE_META.GENERAL;
  const Icon = meta.icon;
  const badgeLabel = formatNoticeTypeLabel(typeKey);
  const link = n.externalUrl || n.external_url || n.externalDocUrl || n.link || "";
  const bodyContent = n.summary || n.body || n.bodyText || n.description || "";
  const themeLabel =
    n.themeName ||
    n.theme_name ||
    themes?.find((t) => String(t.id) === String(n.themeId || n.theme_id))?.title;

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || !bodyContent) {
      setIsOverflowing(false);
      return;
    }

    const measure = () => {
      setIsOverflowing(el.scrollHeight > COLLAPSED_MAX_HEIGHT + 12);
    };

    measure();
    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      if (ro) ro.disconnect();
    };
  }, [bodyContent]);

  return (
    <article
      className={`flex min-w-0 flex-col justify-between rounded-sm border border-[#c8b183]/20 bg-ink/80 p-5 transition hover:border-[#c8b183]/50 sm:p-6 ${
        standalone
          ? ""
          : "w-[85vw] max-w-[340px] shrink-0 snap-start sm:w-[360px] sm:max-w-none md:w-[400px] lg:w-[420px]"
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-0.5 font-display text-[11px] uppercase tracking-wider ${meta.badge}`}
          >
            <Icon className="size-3" aria-hidden="true" />
            {badgeLabel}
          </span>
          {n.publishedAt && (
            <span className="ml-auto shrink-0 text-xs text-muted">{n.publishedAt}</span>
          )}
        </div>
        {themeLabel && (
          <div className="mt-2">
            <span className="inline-block max-w-full truncate rounded-sm border border-tape/30 px-2 py-0.5 text-xs text-tape">
              {themeLabel}
            </span>
          </div>
        )}
        <h3 className="mt-3 font-display text-xl text-chalk">{n.title}</h3>
        {bodyContent && (
          <div className="mt-2">
            <div
              ref={bodyRef}
              className={`relative transition-[max-height] duration-300 ${
                !expanded && isOverflowing ? "max-h-[160px] overflow-hidden" : ""
              }`}
            >
              <RichContent
                text={bodyContent}
                className="text-sm leading-relaxed text-muted"
              />
              {!expanded && isOverflowing && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-ink via-ink/85 to-transparent"
                />
              )}
            </div>
            {isOverflowing && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                className="mt-2 inline-flex items-center gap-1 font-display text-xs uppercase tracking-wider text-tape transition hover:text-chalk"
              >
                {expanded ? (
                  <>
                    Show less
                    <ChevronUp className="size-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    Read more
                    <ChevronDown className="size-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {link && (
        <div className="mt-5 border-t border-chalk/10 pt-3">
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-display text-xs text-tape hover:text-chalk"
          >
            Open Document / Sheet
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </article>
  );
}

export default function NoticesSection({ standalone = false }) {
  const { notices, themes } = useBootstrap();
  const [activeType, setActiveType] = useState("ALL");
  const [selectedTheme, setSelectedTheme] = useState("ALL");
  const trackRef = useRef(null);
  const [scrollState, setScrollState] = useState({
    canLeft: false,
    canRight: false,
    isOverflowing: false,
  });

  const dynamicNoticeTypes = useMemo(() => {
    const known = new Set(NOTICE_TYPES.map((t) => t.key));
    const extras = [];
    for (const n of notices || []) {
      const k = String(n.type || n.noticeType || "GENERAL").toUpperCase();
      if (k && !known.has(k)) {
        known.add(k);
        extras.push({ key: k, label: formatNoticeTypeLabel(k) });
      }
    }
    return [...NOTICE_TYPES, ...extras];
  }, [notices]);

  const filtered = useMemo(() => {
    return (notices || []).filter((n) => {
      const nType = (n.type || "GENERAL").toUpperCase();
      if (activeType !== "ALL" && nType !== activeType) return false;
      const nTheme = n.themeId || n.theme_id || "";
      if (selectedTheme !== "ALL" && String(nTheme) !== String(selectedTheme)) return false;
      return true;
    });
  }, [notices, activeType, selectedTheme]);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setScrollState({
      canLeft: el.scrollLeft > 4,
      canRight: el.scrollLeft < maxScroll - 4,
      isOverflowing: maxScroll > 4,
    });
  }, []);

  // Reset scroll position when filters change and keep arrow states synced
  useEffect(() => {
    if (standalone) return;
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: 0, behavior: "auto" });
    updateScrollState();

    const onScroll = () => updateScrollState();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateScrollState);

    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateScrollState);
      ro.observe(el);
    }

    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateScrollState);
      if (ro) ro.disconnect();
    };
  }, [standalone, filtered.length, activeType, selectedTheme, updateScrollState]);

  const scrollByCard = useCallback((direction) => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.querySelector("article");
    const step = firstCard ? firstCard.getBoundingClientRect().width + 20 : Math.round(el.clientWidth * 0.8);
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }, []);

  const handleTrackKeyDown = useCallback(
    (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        scrollByCard(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        scrollByCard(-1);
      }
    },
    [scrollByCard]
  );

  return (
    <section
      id="notices"
      className={`relative overflow-x-clip bg-board ${standalone ? "min-h-screen pt-28 pb-20" : "py-24"}`}
    >
      <Container>
        <SectionHeading
          as={standalone ? "h1" : "h2"}
          eyebrow="Official Dispatches"
          title="Notices & Problem Statements"
          subtitle="Stay updated on announcements, Jan 1 theme-wise Problem Statements (Google Docs/Sheets), and round results."
        />

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {dynamicNoticeTypes.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveType(t.key)}
                className={`rounded-sm border px-3.5 py-1.5 font-display text-xs transition ${
                  activeType === t.key
                    ? "border-evidence bg-evidence text-chalk"
                    : "border-chalk/15 bg-ink/60 text-muted hover:text-chalk"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex w-full items-center gap-3 sm:w-auto">
            <select
              aria-label="Filter notices by theme"
              value={selectedTheme}
              onChange={(e) => setSelectedTheme(e.target.value)}
              className="w-full min-w-0 max-w-full rounded-sm border border-chalk/20 bg-ink px-3 py-1.5 text-sm text-chalk focus:border-tape focus:outline-none sm:w-auto sm:max-w-xs"
            >
              <option value="ALL">All Themes</option>
              {(themes || []).map((th) => (
                <option key={th.id || th.title} value={th.id || th.title}>
                  {th.title}
                </option>
              ))}
            </select>

            {!standalone && scrollState.isOverflowing && (
              <div className="hidden shrink-0 items-center gap-1.5 sm:flex" aria-label="Scroll notices">
                <button
                  type="button"
                  onClick={() => scrollByCard(-1)}
                  disabled={!scrollState.canLeft}
                  aria-label="Scroll notices left"
                  className="inline-flex size-8 items-center justify-center rounded-sm border border-chalk/20 bg-ink/80 text-chalk transition hover:border-tape hover:text-tape disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByCard(1)}
                  disabled={!scrollState.canRight}
                  aria-label="Scroll notices right"
                  className="inline-flex size-8 items-center justify-center rounded-sm border border-chalk/20 bg-ink/80 text-chalk transition hover:border-tape hover:text-tape disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-sm border border-chalk/10 bg-ink/50 p-10 text-center text-muted">
            No notices match the selected filter yet.
          </div>
        ) : standalone ? (
          <div className="grid items-start gap-5 md:grid-cols-2">
            {filtered.map((n) => (
              <NoticeCard key={n.id} notice={n} themes={themes} standalone />
            ))}
          </div>
        ) : (
          <div className="relative">
            {scrollState.canLeft && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-board to-transparent sm:w-12"
              />
            )}
            {scrollState.canRight && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-board to-transparent sm:w-12"
              />
            )}

            <div
              ref={trackRef}
              tabIndex={0}
              role="region"
              aria-label="Notices horizontal list"
              onKeyDown={handleTrackKeyDown}
              className="notices-scroll flex items-start gap-5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-4 focus:outline-none focus-visible:ring-1 focus-visible:ring-tape/60"
            >
              {filtered.map((n) => (
                <NoticeCard key={n.id} notice={n} themes={themes} />
              ))}
            </div>

            {scrollState.isOverflowing && (
              <p className="mt-1 text-right font-display text-[11px] tracking-wider text-muted/80 sm:hidden">
                Swipe horizontally for more →
              </p>
            )}
          </div>
        )}
      </Container>
    </section>
  );
}
