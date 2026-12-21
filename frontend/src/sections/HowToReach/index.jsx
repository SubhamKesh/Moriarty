import { useState } from "react";
import { Mail, ExternalLink, Info } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useBootstrap } from "@/context/BootstrapContext";
import { RichContent } from "@/lib/textFormat";
import "./how-to-reach.css";

function RouteAmbientLayer({ kind }) {
  if (kind === "air") {
    return (
      <div className="htr-air-track">
        <div className="htr-air-path" />
        <div className="htr-plane-wrap">
          <svg viewBox="0 0 120 120" fill="currentColor" width="100%" height="100%">
            <path d="M108 57c4 0 7 2 7 3s-3 3-7 3H74l-26 36h-10l12-36H26l-9 12H10l5-15-5-15h7l9 12h24L38 21h10l26 36h34z" />
          </svg>
        </div>
      </div>
    );
  }
  if (kind === "rail") {
    return (
      <div className="htr-rail-track">
        <div className="htr-rail-lines" />
        <div className="htr-train-wrap">
          <svg viewBox="0 0 280 60" fill="currentColor" width="100%" height="100%">
            <rect x="4" y="16" width="76" height="30" rx="4" />
            <rect x="12" y="22" width="14" height="10" rx="1.5" fill="#131011" />
            <rect x="32" y="22" width="14" height="10" rx="1.5" fill="#131011" />
            <rect x="52" y="22" width="14" height="10" rx="1.5" fill="#131011" />
            <circle cx="20" cy="50" r="5" />
            <circle cx="64" cy="50" r="5" />
            <rect x="80" y="34" width="10" height="4" />
            <rect x="90" y="16" width="76" height="30" rx="4" />
            <rect x="98" y="22" width="14" height="10" rx="1.5" fill="#131011" />
            <rect x="118" y="22" width="14" height="10" rx="1.5" fill="#131011" />
            <rect x="138" y="22" width="14" height="10" rx="1.5" fill="#131011" />
            <circle cx="106" cy="50" r="5" />
            <circle cx="150" cy="50" r="5" />
            <rect x="166" y="34" width="10" height="4" />
            <path d="M176 16h66c14 0 28 8 34 20l4 10H176V16z" />
            <path d="M226 22h22c7 0 13 4 16 10h-38V22z" fill="#131011" />
            <circle cx="196" cy="50" r="5" />
            <circle cx="250" cy="50" r="5" />
          </svg>
        </div>
      </div>
    );
  }
  return (
    <div className="htr-road-track">
      <div className="htr-road-lane" />
      <div className="htr-bus-wrap">
        <svg viewBox="0 0 180 60" fill="currentColor" width="100%" height="100%">
          <path d="M10 14h136c12 0 22 8 24 20l2 14H10V14z" />
          <rect x="20" y="20" width="22" height="12" rx="2" fill="#131011" />
          <rect x="48" y="20" width="22" height="12" rx="2" fill="#131011" />
          <rect x="76" y="20" width="22" height="12" rx="2" fill="#131011" />
          <rect x="104" y="20" width="22" height="12" rx="2" fill="#131011" />
          <path d="M132 20h20c6 0 10 4 12 12h-32V20z" fill="#131011" />
          <circle cx="42" cy="50" r="7" />
          <circle cx="136" cy="50" r="7" />
        </svg>
      </div>
    </div>
  );
}

export default function HowToReachSection({ standalone = false }) {
  const { howToReach } = useBootstrap();
  const routes = howToReach?.routes || [];
  const [activeKey, setActiveKey] = useState(null);

  const toggleCard = (key) => {
    setActiveKey((cur) => (cur === key ? null : key));
  };

  return (
    <section
      id="how-to-reach"
      className={`bg-board ${standalone ? "min-h-screen pt-28 pb-20" : "py-24"}`}
    >
      <Container>
        <SectionHeading
          as={standalone ? "h1" : "h2"}
          eyebrow="Coordinates"
          title="How to Reach College"
          subtitle={howToReach?.venueName || "Find the fastest way to our campus venue."}
        />

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div
            role="button"
            tabIndex={0}
            aria-pressed={activeKey === "campus"}
            onClick={() => toggleCard("campus")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggleCard("campus");
              }
            }}
            className={`htr-card htr-card--venue ${activeKey === "campus" ? "is-active" : ""}`}
          >
            <div className="htr-bg-layer" aria-hidden="true">
              <video
                className="htr-venue-video"
                src="/media/gcettb-sketch-bg.mp4"
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
              />
              <div className="htr-venue-scrim" />
            </div>
            <div className="htr-content">
              <h3 className="font-display text-lg text-chalk">Campus Venue</h3>
              <p className="mt-2 text-sm text-muted">
                {howToReach?.address || howToReach?.venueName}
              </p>
              {Array.isArray(howToReach?.emails) && howToReach.emails.length > 0 && (
                <div className="mt-3 space-y-1">
                  {howToReach.emails.map((email) => (
                    <a
                      key={email}
                      href={`mailto:${email}`}
                      onClick={(e) => e.stopPropagation()}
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
                  onClick={(e) => e.stopPropagation()}
                  className="mt-4 inline-flex items-center gap-1.5 font-display text-xs text-tape hover:text-chalk"
                >
                  Open in Google Maps <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>
          </div>

          {routes.map((r, idx) => {
            const modeLower = String(r.mode || "").toLowerCase();
            const kind = modeLower.includes("air")
              ? "air"
              : modeLower.includes("rail")
                ? "rail"
                : "road";
            const key = r.id || `route-${idx}`;
            const isActive = activeKey === key;

            return (
              <div
                key={key}
                role="button"
                tabIndex={0}
                aria-pressed={isActive}
                onClick={() => toggleCard(key)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleCard(key);
                  }
                }}
                className={`htr-card ${isActive ? "is-active" : ""}`}
              >
                <div className="htr-bg-layer" aria-hidden="true">
                  <RouteAmbientLayer kind={kind} />
                </div>
                <div className="htr-content">
                  <h3 className="font-display text-lg text-chalk">{r.mode}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{r.details}</p>
                </div>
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
