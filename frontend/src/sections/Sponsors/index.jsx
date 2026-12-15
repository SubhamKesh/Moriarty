import { ExternalLink } from "lucide-react";
import Container from "@/components/ui/Container";
import { useBootstrap } from "@/context/BootstrapContext";
import { SPONSOR_TIERS } from "@/lib/constants";

const TIER_STYLES = {
  GOLD: "border-[#d9c46a]/60 bg-[#221a0e]/70 text-[#f3df8a]",
  SILVER: "border-slate-300/40 bg-slate-900/50 text-slate-200",
  BRONZE: "border-amber-700/50 bg-[#1e130d]/70 text-amber-300",
  COMMUNITY_PARTNER: "border-evidence/40 bg-[#1d0c0f]/70 text-[#ece3d6]",
};

export default function Sponsors() {
  const { sponsors } = useBootstrap();

  const grouped = SPONSOR_TIERS.map((tier) => ({
    ...tier,
    items: (sponsors || []).filter(
      (s) => String(s.tier || "COMMUNITY_PARTNER").toUpperCase() === tier.key
    ),
  })).filter((g) => g.items.length > 0);

  return (
    <section id="sponsors" className="relative overflow-hidden bg-ink py-24 md:py-32">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_78%_28%,rgba(110,18,24,0.38),transparent_70%),radial-gradient(45%_40%_at_8%_92%,rgba(110,18,24,0.2),transparent_70%)]"
      />
      <Container>
        <div className="relative">
          <div className="flex items-center gap-4">
            <span aria-hidden className="h-px w-12 bg-[#8f1d22]" />
            <span className="font-display text-xs uppercase tracking-[0.3em] text-[#c8b183]">
              Case Archive · Chapter III
            </span>
          </div>
          <h2 className="mt-5 font-serif text-[clamp(3rem,8vw,5.5rem)] leading-[0.95] tracking-tight text-[#ece3d6]">
            Sponsors & Partners
          </h2>
          <p className="mt-5 max-w-2xl font-sans text-base leading-relaxed text-[#ece3d6]/65">
            We are proud to partner with visionary organizations and communities supporting the next generation of builders.
          </p>

          <div className="mt-14 space-y-12">
            {grouped.map((group) => (
              <div key={group.key}>
                <h3 className="mb-5 font-display text-sm uppercase tracking-[0.25em] text-[#c8b183]">
                  {group.label}
                </h3>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {group.items.map((s) => {
                    const href = s.websiteUrl || s.website_url || s.url || "";
                    const logo = s.logoUrl || s.logo_url || s.logo || "";
                    const content = (
                      <div
                        className={`flex h-full flex-col items-center justify-center gap-3 rounded-sm border p-6 text-center transition hover:-translate-y-1 ${TIER_STYLES[group.key]}`}
                      >
                        {logo ? (
                          <img
                            src={logo}
                            alt={s.name}
                            loading="lazy"
                            className="h-14 w-auto max-w-[160px] object-contain"
                          />
                        ) : (
                          <span className="font-display text-lg">{s.name}</span>
                        )}
                        <div className="flex items-center gap-1.5 text-sm font-medium text-chalk">
                          <span>{s.name}</span>
                          {href && <ExternalLink className="size-3.5 text-muted" aria-hidden="true" />}
                        </div>
                      </div>
                    );

                    return href ? (
                      <a
                        key={s.id}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block h-full"
                      >
                        {content}
                      </a>
                    ) : (
                      <div key={s.id} className="h-full">
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
