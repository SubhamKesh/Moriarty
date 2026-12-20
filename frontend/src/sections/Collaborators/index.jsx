import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Handshake, Sparkles } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useBootstrap } from "@/context/BootstrapContext";

export function CollaboratorCard({ collaborator }) {
  const name = collaborator?.name || "Collaborator Name";
  const roleLabel = collaborator?.roleLabel || "Collaborator";
  const logoUrl = collaborator?.logoUrl || collaborator?.logo_url || "";
  const websiteUrl = collaborator?.websiteUrl || collaborator?.website_url || "";
  const description = collaborator?.description || "";
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  const content = (
    <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-sm border border-[#c8b183]/25 bg-[linear-gradient(155deg,#24080b_0%,#120608_60%,#0a0607_100%)] p-6 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.85)] transition duration-300 hover:-translate-y-1 hover:border-[#c8b183]/55">
      <span
        aria-hidden
        className="absolute left-0 top-0 h-4 w-4 bg-[#c8b183]/85 [clip-path:polygon(0_0,100%_0,0_100%)]"
      />
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-sm border border-[#c8b183]/30 bg-ink/75 px-2 py-0.5 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]">
            {roleLabel}
          </span>
          {websiteUrl && (
            <ExternalLink
              className="size-3.5 text-muted transition group-hover:text-tape"
              aria-hidden="true"
            />
          )}
        </div>

        <div className="mt-5 flex min-h-[6.5rem] items-center justify-center rounded-sm border border-[#c8b183]/20 bg-[radial-gradient(65%_85%_at_50%_50%,rgba(200,177,131,0.11),rgba(9,6,7,0.85)_75%)] px-5 py-4 transition group-hover:border-[#c8b183]/45">
          {logoUrl && !logoFailed ? (
            <img
              src={logoUrl}
              alt={name}
              loading="lazy"
              onError={() => setLogoFailed(true)}
              className="max-h-16 w-auto max-w-[85%] object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
            />
          ) : (
            <span className="font-display text-sm uppercase tracking-[0.18em] text-[#c8b183]/70">
              {name}
            </span>
          )}
        </div>

        <h3 className="mt-5 font-serif text-2xl tracking-tight text-[#ece3d6]">{name}</h3>
        {description && (
          <p className="mt-2 text-xs leading-relaxed text-[#ece3d6]/65">{description}</p>
        )}
      </div>

      {websiteUrl && (
        <p className="mt-5 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]/80 group-hover:text-tape">
          Visit Collaborator →
        </p>
      )}
    </div>
  );

  if (websiteUrl) {
    return (
      <a
        href={websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block h-full focus-visible:outline-2 focus-visible:outline-tape"
      >
        {content}
      </a>
    );
  }
  return content;
}

export default function Collaborators() {
  const { collaborators = [] } = useBootstrap();
  const count = collaborators.length;
  const railRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const syncScrollControls = () => {
    const el = railRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    syncScrollControls();
    const el = railRef.current;
    if (!el) return undefined;
    el.addEventListener("scroll", syncScrollControls, { passive: true });
    window.addEventListener("resize", syncScrollControls);
    return () => {
      el.removeEventListener("scroll", syncScrollControls);
      window.removeEventListener("resize", syncScrollControls);
    };
  }, [count]);

  const scrollRail = (direction) => {
    const el = railRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.75));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  return (
    <section
      id="collaborators"
      className="relative scroll-mt-16 overflow-x-clip bg-ink py-20 md:py-24"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_45%_at_18%_30%,rgba(143,29,34,0.24),transparent_70%)]"
      />
      <Container>
        <div className="relative">
          <SectionHeading
            title="Collaborators"
            subtitle={
              count
                ? "Student communities, technical clubs, and ecosystem partners collaborating on Moriarty 2K27."
                : "Student communities, technical clubs, and ecosystem partners joining Moriarty 2K27."
            }
          />

          {count === 0 ? (
            <div className="mx-auto mt-10 max-w-2xl rounded-sm border border-[#c8b183]/25 bg-[linear-gradient(155deg,#24080b_0%,#120608_60%,#0a0607_100%)] p-8 text-center shadow-[0_22px_50px_-16px_rgba(0,0,0,0.85)] md:p-12">
              <div className="mx-auto grid size-12 place-items-center rounded-full border border-[#c8b183]/35 bg-[#c8b183]/10 text-[#c8b183]">
                <Handshake className="size-5" aria-hidden="true" />
              </div>
              <div className="mt-6">
                <p
                  className="mx-auto w-fit border-[3px] border-double border-evidence px-10 py-4 font-display text-[1.75rem] text-evidence-glow"
                  style={{ rotate: "-4deg" }}
                >
                  Coming Soon
                </p>
              </div>
              <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed text-[#ece3d6]/70">
                Campus clubs, developer communities, and official collaborators joining forces for Moriarty 2K27 will be announced here shortly.
              </p>
              <div className="mt-6 inline-flex items-center gap-1.5 rounded-sm border border-[#c8b183]/20 bg-ink/70 px-3 py-1 font-display text-[10px] uppercase tracking-[0.22em] text-[#c8b183]">
                <Sparkles className="size-3" aria-hidden="true" /> Alliance Dossier Opening Soon
              </div>
            </div>
          ) : (
            <div className="mt-10">
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="font-display text-[10px] uppercase tracking-[0.22em] text-[#c8b183]/75">
                  Side Scroll · {count} {count === 1 ? "Partner" : "Partners"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => scrollRail(-1)}
                    disabled={!canPrev}
                    aria-label="Scroll collaborators left"
                    className="grid size-9 place-items-center rounded-sm border border-[#c8b183]/30 bg-ink/80 text-[#c8b183] transition hover:border-[#c8b183]/65 hover:text-tape disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollRail(1)}
                    disabled={!canNext}
                    aria-label="Scroll collaborators right"
                    className="grid size-9 place-items-center rounded-sm border border-[#c8b183]/30 bg-ink/80 text-[#c8b183] transition hover:border-[#c8b183]/65 hover:text-tape disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="relative">
                <div
                  ref={railRef}
                  tabIndex={0}
                  aria-label="Collaborators horizontal list"
                  className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 pt-1 scroll-smooth focus-visible:outline-2 focus-visible:outline-tape [scrollbar-color:rgba(200,177,131,0.4)_transparent] [scrollbar-width:thin]"
                >
                  {collaborators.map((c) => (
                    <div
                      key={c.id || c.name}
                      className="w-[82vw] max-w-[330px] shrink-0 snap-center sm:w-[320px] sm:snap-start lg:w-[350px]"
                    >
                      <CollaboratorCard collaborator={c} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
