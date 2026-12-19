import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Container from "@/components/ui/Container";
import { useBootstrap } from "@/context/BootstrapContext";
import {
  CHAPTERS,
  getEffectiveOrganisers,
  resolveOrganiserChapter,
} from "./chapterUtils";
import { GdgLogo, IeeeLogo } from "./ChapterLogos";

const LOGO_COMPONENTS = {
  ieee: IeeeLogo,
  gdg: GdgLogo,
};

export default function Organisers() {
  const { organisers, siteSettings } = useBootstrap();
  const effectiveOrganisers = useMemo(
    () => getEffectiveOrganisers(organisers),
    [organisers]
  );

  const counts = useMemo(() => {
    const map = { ieee: 0, gdg: 0 };
    for (const o of effectiveOrganisers) {
      const ch = resolveOrganiserChapter(o);
      if (map[ch] !== undefined) map[ch] += 1;
    }
    return map;
  }, [effectiveOrganisers]);

  return (
    <section id="organisers" className="relative overflow-x-clip bg-ink py-24 md:py-32">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_20%_25%,rgba(110,18,24,0.35),transparent_70%),radial-gradient(45%_40%_at_90%_90%,rgba(110,18,24,0.2),transparent_70%)]"
      />
      <Container>
        <div className="relative">
          <div className="flex items-center gap-4">
            <span aria-hidden className="h-px w-12 bg-[#8f1d22]" />
            <span className="font-display text-xs uppercase tracking-[0.3em] text-[#c8b183]">
              Case Archive · Chapter IV
            </span>
          </div>
          <div className="mt-5 flex items-baseline justify-between gap-3">
            <h2 className="font-serif text-[clamp(3rem,8vw,5.5rem)] leading-[0.95] tracking-tight text-[#ece3d6]">
              Organisers
            </h2>
            <span className="shrink-0 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]/70 md:hidden">
              Swipe →
            </span>
          </div>
          <p className="mt-5 max-w-2xl font-sans text-base leading-relaxed text-[#ece3d6]/65">
            Select a student chapter dossier to inspect its organising committee, roles, and direct contact links.
          </p>

          <div className="-mx-5 mt-14 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-2 md:gap-8 md:overflow-visible md:px-0 md:pb-0">
            {CHAPTERS.map((chapter) => {
              const LogoSvg = LOGO_COMPONENTS[chapter.key];
              const customLogoUrl =
                chapter.key === "ieee"
                  ? siteSettings?.ieeeLogoUrl
                  : siteSettings?.gdgLogoUrl;
              const memberCount = counts[chapter.key] || 0;

              return (
                <Link
                  key={chapter.key}
                  to={`/organisers/${chapter.key}`}
                  aria-label={`Open ${chapter.name} organisers directory`}
                  className="group relative flex w-[84vw] max-w-[360px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-sm bg-[linear-gradient(155deg,#2a090d_0%,#160709_55%,#0e0708_100%)] p-8 shadow-[0_22px_50px_-14px_rgba(0,0,0,0.9)] ring-1 ring-[#c8b183]/25 transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_60px_-12px_rgba(143,29,34,0.45)] hover:ring-[#c8b183]/60 focus-visible:outline-2 focus-visible:outline-tape md:w-auto md:max-w-none md:p-10"
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-2.5 border border-[#c8b183]/15 transition group-hover:border-[#c8b183]/35"
                  />
                  <span
                    aria-hidden
                    className="absolute left-0 top-0 h-6 w-6 bg-[#c8b183] opacity-90 [clip-path:polygon(0_0,100%_0,0_100%)]"
                  />

                  <div>
                    <div className="flex items-center justify-end">
                      <span className="rounded-sm border border-[#c8b183]/25 bg-ink/70 px-2.5 py-1 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]">
                        {memberCount} {memberCount === 1 ? "Member" : "Members"}
                      </span>
                    </div>

                    <div className="mt-8 flex min-h-[8.5rem] items-center justify-center rounded-sm border border-[#c8b183]/20 bg-[radial-gradient(65%_85%_at_50%_50%,rgba(200,177,131,0.11),rgba(9,6,7,0.82)_75%)] px-6 py-5 transition group-hover:border-[#c8b183]/45">
                      {customLogoUrl ? (
                        <img
                          src={customLogoUrl}
                          alt={chapter.name}
                          className="max-h-24 w-auto max-w-[85%] object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
                        />
                      ) : (
                        <LogoSvg className="h-14 w-auto" />
                      )}
                    </div>

                    <h3 className="mt-7 font-serif text-3xl tracking-tight text-[#ece3d6] md:text-4xl">
                      {chapter.name}
                    </h3>
                    <p className="mt-1.5 font-display text-xs uppercase tracking-[0.2em] text-[#c8b183]">
                      {chapter.subtitle}
                    </p>
                    <p className="mt-4 text-sm leading-relaxed text-[#ece3d6]/65">
                      {chapter.description}
                    </p>
                  </div>

                  <div className="mt-8 flex items-center justify-between border-t border-[#c8b183]/15 pt-5">
                    <span className="font-display text-xs uppercase tracking-[0.22em] text-[#ece3d6] transition group-hover:text-tape">
                      Inspect Committee Roster
                    </span>
                    <span className="flex size-9 items-center justify-center rounded-sm border border-[#c8b183]/30 text-[#c8b183] transition group-hover:border-tape group-hover:bg-tape group-hover:text-ink">
                      <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}