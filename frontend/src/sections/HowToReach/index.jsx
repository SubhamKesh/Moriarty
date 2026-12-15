import { MapPin, TrainFront, Bus, ExternalLink } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useBootstrap } from "@/context/BootstrapContext";

export default function HowToReachSection({ standalone = false }) {
  const { howToReach } = useBootstrap();
  const routes = howToReach?.routes || [];

  return (
    <section
      id="how-to-reach"
      className={`bg-board ${standalone ? "min-h-screen pt-28 pb-20" : "py-24"}`}
    >
      <Container>
        <SectionHeading
          eyebrow="Coordinates"
          title="How to Reach College"
          subtitle={howToReach?.venueName || "Find the fastest way to our campus venue."}
        />

        <div className="grid gap-6 md:grid-cols-3">
          <div className="rounded-sm border border-[#c8b183]/25 bg-ink/80 p-6">
            <MapPin className="size-6 text-evidence-glow" aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg text-chalk">Campus Venue</h3>
            <p className="mt-2 text-sm text-muted">
              {howToReach?.address || howToReach?.venueName}
            </p>
            {howToReach?.mapUrl && (
              <a
                href={howToReach.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 font-display text-xs text-tape hover:text-chalk"
              >
                Open in Google Maps <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>

          {routes.map((r, idx) => {
            const Icon = String(r.mode || "").toLowerCase().includes("rail") ? TrainFront : Bus;
            return (
              <div key={r.id || idx} className="rounded-sm border border-chalk/10 bg-ink/70 p-6">
                <Icon className="size-6 text-tape" aria-hidden="true" />
                <h3 className="mt-4 font-display text-lg text-chalk">{r.mode}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{r.details}</p>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
