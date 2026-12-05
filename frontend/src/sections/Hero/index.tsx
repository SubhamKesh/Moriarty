import { site } from "@/data/site";
import { useCountdown } from "@/hooks/useCountdown";
import Container from "@/components/ui/Container";
import { buttonClasses } from "@/components/ui/buttonStyles";

// Owner: Person 1.
// TODO: replace this static hero with the storytelling animation / video.
// Keep: poster fallback, muted autoPlay loop playsInline, dark overlay, reduced-motion support.
export default function Hero() {
  const t = useCountdown(site.startDate);
  const units = [
    ["Days", t.days],
    ["Hours", t.hours],
    ["Minutes", t.minutes],
    ["Seconds", t.seconds],
  ] as const;

  return (
    <section id="hero" className="relative flex min-h-screen items-center bg-ink pt-16">
      <Container className="text-center">
        <h1 className="font-display text-5xl md:text-7xl">{site.name}</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted">{site.tagline}</p>

        <div className="mt-10 flex justify-center gap-4">
          {units.map(([label, value]) => (
            <div key={label} className="w-20 border border-chalk/15 py-3">
              <div className="font-display text-3xl tabular-nums">
                {String(value).padStart(2, "0")}
              </div>
              <div className="text-xs text-muted">{label}</div>
            </div>
          ))}
        </div>

        <div className="mt-10 flex justify-center gap-4">
          <a href="#about" className={buttonClasses("ghost")}>
            Read the brief
          </a>
        </div>
      </Container>
    </section>
  );
}
