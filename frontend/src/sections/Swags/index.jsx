import { useEffect, useState } from "react";
import { Gift, Sparkles } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useBootstrap } from "@/context/BootstrapContext";
import "./swags.css";

export default function Swags() {
  const { swags = [] } = useBootstrap();
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = swags.length;
  const at = (i) => swags[((i % count) + count) % count];

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (paused || reduced || count < 2) return;
    const id = window.setInterval(() => setStep((s) => s + 1), 2400);
    return () => window.clearInterval(id);
  }, [paused, count]);

  const slots = count > 1 ? [-2, -1, 0, 1, 2] : [0];
  const activeItem = count > 0 ? at(step) : null;

  return (
    <section id="swags" className="relative scroll-mt-16 overflow-x-clip bg-board py-20 md:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_45%_at_80%_20%,rgba(143,29,34,0.22),transparent_70%)]"
      />
      <Container>
        <div className="relative">
          <SectionHeading
            title="Swags"
            subtitle={
              count
                ? "Limited-edition Moriarty 2K27 merchandise & participant takeaways."
                : "Exclusive Moriarty 2K27 merchandise & participant takeaways."
            }
          />

          {count === 0 ? (
            <div className="mx-auto mt-10 max-w-2xl rounded-sm border border-[#c8b183]/25 bg-[linear-gradient(155deg,#24080b_0%,#120608_60%,#0a0607_100%)] p-8 text-center shadow-[0_22px_50px_-16px_rgba(0,0,0,0.85)] md:p-12">
              <div className="mx-auto grid size-12 place-items-center rounded-full border border-[#c8b183]/35 bg-[#c8b183]/10 text-[#c8b183]">
                <Gift className="size-5" aria-hidden="true" />
              </div>
              <div className="mt-6">
                <p className="swag-soon font-display">Coming Soon</p>
              </div>
              <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed text-[#ece3d6]/70">
                Official Moriarty 2K27 swags, stickers, and limited-edition participant kits are currently being sealed in the vault. Check back shortly for the full reveal.
              </p>
              <div className="mt-6 inline-flex items-center gap-1.5 rounded-sm border border-[#c8b183]/20 bg-ink/70 px-3 py-1 font-display text-[10px] uppercase tracking-[0.22em] text-[#c8b183]">
                <Sparkles className="size-3" aria-hidden="true" /> Case Evidence Pending Reveal
              </div>
            </div>
          ) : (
            <div className="mt-10">
              <div
                className="swag-stage"
                tabIndex={0}
                aria-label="Swags carousel. Hover or focus to pause."
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
              >
                {slots.map((pos) => {
                  const item = at(step + pos);
                  return (
                    <figure key={`${step + pos}-${item.id || item.name}`} className="swag-card" data-pos={pos} aria-hidden={pos !== 0}>
                      <img src={item.imageUrl} alt={item.name} />
                    </figure>
                  );
                })}
              </div>

              {activeItem && (
                <div className="mt-7 text-center">
                  {activeItem.category && (
                    <span className="inline-block rounded-sm border border-[#c8b183]/35 bg-[#c8b183]/10 px-2.5 py-0.5 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]">
                      {activeItem.category}
                    </span>
                  )}
                  <p className="mt-2 font-display text-xl text-tape">{activeItem.name}</p>
                  {activeItem.description && (
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
                      {activeItem.description}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
