import { useMemo, useState } from "react";
import { ExternalLink, Megaphone, FileText, Trophy } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useBootstrap } from "@/context/BootstrapContext";
import { NOTICE_TYPES } from "@/lib/constants";
import { RichContent } from "@/lib/textFormat";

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

export default function NoticesSection({ standalone = false }) {
  const { notices, themes } = useBootstrap();
  const [activeType, setActiveType] = useState("ALL");
  const [selectedTheme, setSelectedTheme] = useState("ALL");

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

  return (
    <section
      id="notices"
      className={`relative bg-board ${standalone ? "min-h-screen pt-28 pb-20" : "py-24"}`}
    >
      <Container>
        <SectionHeading as={standalone ? "h1" : "h2"}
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
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-sm border border-chalk/10 bg-ink/50 p-10 text-center text-muted">
            No notices match the selected filter yet.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filtered.map((n) => {
              const typeKey = (n.type || "GENERAL").toUpperCase();
              const meta = TYPE_META[typeKey] || TYPE_META.GENERAL;
              const Icon = meta.icon;
              const link = n.externalUrl || n.external_url || n.link || "";
              const themeLabel =
                n.themeName ||
                n.theme_name ||
                themes?.find((t) => String(t.id) === String(n.themeId || n.theme_id))?.title;

              return (
                <article
                  key={n.id}
                  className="flex min-w-0 flex-col justify-between rounded-sm border border-[#c8b183]/20 bg-ink/80 p-5 transition hover:border-[#c8b183]/50 sm:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-0.5 font-display text-[11px] uppercase tracking-wider ${meta.badge}`}
                      >
                        <Icon className="size-3" aria-hidden="true" />
                        {meta.label}
                      </span>
                      {themeLabel && (
                        <span className="rounded-sm border border-tape/30 px-2 py-0.5 text-xs text-tape">
                          {themeLabel}
                        </span>
                      )}
                      {n.publishedAt && (
                        <span className="ml-auto text-xs text-muted">{n.publishedAt}</span>
                      )}
                    </div>
                    <h3 className="mt-3 font-display text-xl text-chalk">{n.title}</h3>
                    {(n.summary || n.body || n.description) && (
                      <RichContent
                        text={n.summary || n.body || n.description}
                        className="mt-2 text-sm leading-relaxed text-muted"
                      />
                    )}
                  </div>

                  {link && (
                    <div className="mt-5 pt-3 border-t border-chalk/10">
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
            })}
          </div>
        )}
      </Container>
    </section>
  );
}
