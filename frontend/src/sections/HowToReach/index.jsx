import { MapPin, Plane, TrainFront, Bus, Mail, ExternalLink, Info } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useBootstrap } from "@/context/BootstrapContext";
import { RichContent } from "@/lib/textFormat";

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

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-sm border border-[#c8b183]/25 bg-ink/80 p-6">
            <MapPin className="size-6 text-evidence-glow" aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg text-chalk">Campus Venue</h3>
            <p className="mt-2 text-sm text-muted">
              {howToReach?.address || howToReach?.venueName}
            </p>
            {Array.isArray(howToReach?.emails) && howToReach.emails.length > 0 && (
              <div className="mt-3 space-y-1">
                {howToReach.emails.map((email) => (
                  <a
                    key={email}
                    href={`mailto:${email}`}
                    className="flex items-center gap-1.5 text-xs text-muted hover:text-tape"
                  >
                    <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="break-all">{email}</span>
                  </a>
                ))}
              </div>
            )}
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
            const modeLower = String(r.mode || "").toLowerCase();
            const Icon = modeLower.includes("air")
              ? Plane
              : modeLower.includes("rail")
                ? TrainFront
                : Bus;
            return (
              <div key={r.id || idx} className="rounded-sm border border-chalk/10 bg-ink/70 p-6">
                <Icon className="size-6 text-tape" aria-hidden="true" />
                <h3 className="mt-4 font-display text-lg text-chalk">{r.mode}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{r.details}</p>
              </div>
            );
          })}
        </div>

        {howToReach?.helplineNote && (
          <div className="mt-6 rounded-sm border border-tape/25 bg-ink/75 p-5">
            <div className="mb-2 flex items-center gap-2 font-display text-xs uppercase tracking-[0.2em] text-tape">
              <Info className="size-4" aria-hidden="true" /> Travel &amp; Helpline Note
            </div>
            <RichContent text={howToReach.helplineNote} className="text-sm leading-relaxed text-muted" />
          </div>
        )}
      </Container>
    </section>
  );
}
