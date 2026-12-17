import { useEffect, useState } from "react";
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
    const id = window.setInterval(() => setStep((s) => s + 1), 1500);
    return () => window.clearInterval(id);
  }, [paused, count]);

  // Slots -2..2 around the active one; the outer two are invisible entry/exit points
  const slots = count > 1 ? [-2, -1, 0, 1, 2] : [0];

  return (
    <section id="swags" className="scroll-mt-16 bg-board py-20">
      <Container>
        <SectionHeading title="Swags" subtitle={count ? "What you can take home from the case." : undefined} />
        {count === 0 ? (
          <p className="swag-soon font-display">Coming soon</p>
        ) : (
          <>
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
                  <figure key={step + pos} className="swag-card" data-pos={pos} aria-hidden={pos !== 0}>
                    <img src={item.imageUrl} alt={item.name} />
                  </figure>
                );
              })}
            </div>
            <p className="mt-8 text-center font-display text-xl text-tape">{at(step).name}</p>
          </>
        )}
      </Container>
    </section>
  );
}
