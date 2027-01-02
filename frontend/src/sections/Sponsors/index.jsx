import { ExternalLink, Building2 } from "lucide-react";
import Container from "@/components/ui/Container";
import { useBootstrap } from "@/context/BootstrapContext";

const METALLIC_TIERS = [
  {
    key: "GOLD",
    title: "Gold Sponsors",
    badge: "GOLD EDITION",
    plateBg:
      "linear-gradient(135deg, #6d4c10 0%, #c89b3c 20%, #f9e6a2 48%, #cca03a 76%, #64450d 100%)",
    borderColor: "#f7e097",
    textColor: "#241602",
    subTextColor: "#4a3006",
    rivetBg: "radial-gradient(circle at 35% 35%, #fff7d6, #7a5512)",
    glow: "hover:shadow-[0_20px_45px_-12px_rgba(235,192,88,0.55)]",
  },
  {
    key: "SILVER",
    title: "Silver Sponsors",
    badge: "SILVER EDITION",
    plateBg:
      "linear-gradient(135deg, #565d66 0%, #b1b9c2 22%, #f4f7fa 50%, #a4adb7 76%, #495059 100%)",
    borderColor: "#e8edf3",
    textColor: "#141920",
    subTextColor: "#333d49",
    rivetBg: "radial-gradient(circle at 35% 35%, #ffffff, #5b636e)",
    glow: "hover:shadow-[0_20px_45px_-12px_rgba(215,225,238,0.45)]",
  },
  {
    key: "BRONZE",
    title: "Bronze Sponsors",
    badge: "BRONZE EDITION",
    plateBg:
      "linear-gradient(135deg, #532b11 0%, #a96432 22%, #eab68c 50%, #9b5929 76%, #49240c 100%)",
    borderColor: "#e9ba92",
    textColor: "#251105",
    subTextColor: "#4f270d",
    rivetBg: "radial-gradient(circle at 35% 35%, #ffe1c8, #633212)",
    glow: "hover:shadow-[0_20px_45px_-12px_rgba(205,127,50,0.5)]",
  },
];

const CRIMSON_TIER = {
  plateBg: "linear-gradient(135deg, #3d070b 0%, #7d171d 50%, #260407 100%)",
  borderColor: "#c8b183",
  innerBorderColor: "rgba(200, 177, 131, 0.28)",
  logoStageClass:
    "bg-[#f6f1e7]/95 ring-1 ring-[#c8b183]/45 shadow-[inset_0_1px_3px_rgba(0,0,0,0.22),0_6px_16px_-6px_rgba(0,0,0,0.65)]",
  textColor: "#f4f1ea",
  subTextColor: "#e5cb85",
  rivetBg: "radial-gradient(circle at 35% 35%, #fff7d6, #7a5512)",
  glow: "hover:shadow-[0_20px_45px_-12px_rgba(193,18,31,0.55)]",
};

export function getTierStyle(tierKey, tierLabel) {
  const key = String(tierKey || "").toUpperCase();
  const metal = METALLIC_TIERS.find((m) => m.key === key);
  if (metal) return metal;
  const label = String(tierLabel || key.replace(/_/g, " ") || "Sponsor").trim();
  return {
    ...CRIMSON_TIER,
    key: key || "CUSTOM",
    title: label,
    badge: label.toUpperCase(),
  };
}

function PlateRivets({ rivetBg }) {
  const cls = "pointer-events-none absolute size-2.5 rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_1px_2px_rgba(0,0,0,0.6)]";
  return (
    <>
      <span aria-hidden className={`${cls} left-2.5 top-2.5`} style={{ background: rivetBg }} />
      <span aria-hidden className={`${cls} right-2.5 top-2.5`} style={{ background: rivetBg }} />
      <span aria-hidden className={`${cls} bottom-2.5 left-2.5`} style={{ background: rivetBg }} />
      <span aria-hidden className={`${cls} bottom-2.5 right-2.5`} style={{ background: rivetBg }} />
    </>
  );
}

export function MetallicPlateCard({ sponsor, tier, preview = false }) {
  const href = sponsor.websiteUrl || sponsor.website_url || sponsor.url || "";
  const logo = sponsor.logoUrl || sponsor.logo_url || sponsor.logo || "";
  const logoStageCls =
    tier.logoStageClass ||
    "bg-white/65 ring-1 ring-black/10 shadow-[inset_0_1px_2px_rgba(255,255,255,0.7),0_4px_12px_-6px_rgba(0,0,0,0.28)]";

  const plate = (
    <div
      className={`group relative flex h-full min-h-[188px] flex-col items-center justify-between gap-3 overflow-hidden rounded-[3px] px-7 py-6 text-center transition duration-300 hover:-translate-y-1.5 ${tier.glow}`}
      style={{
        background: tier.plateBg,
        border: `1.5px solid ${tier.borderColor}`,
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -2px 6px rgba(0,0,0,0.45), 0 14px 28px -12px rgba(0,0,0,0.85)",
      }}
    >
      {/* Inner engraved hairline border */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-2 rounded-[2px] border"
        style={{ borderColor: tier.innerBorderColor || "rgba(0, 0, 0, 0.22)" }}
      />
      {/* Metallic diagonal sheen on hover */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(115deg,transparent_25%,rgba(255,255,255,0.35)_50%,transparent_75%)] transition-transform duration-700 group-hover:translate-x-full"
      />
      <PlateRivets rivetBg={tier.rivetBg} />

      <span
        className="relative z-10 px-3 font-display text-[10px] font-bold uppercase leading-snug tracking-[0.22em] opacity-90"
        style={{ color: tier.subTextColor }}
      >
        {tier.badge}
      </span>

      {logo ? (
        <div
          className={`relative z-10 flex h-20 w-full max-w-[210px] items-center justify-center rounded-[3px] px-4 py-2.5 ${logoStageCls}`}
        >
          <img
            src={logo}
            alt={sponsor.name}
            loading="lazy"
            className="max-h-14 max-w-full object-contain"
          />
        </div>
      ) : (
        <span
          className="relative z-10 my-2 font-serif text-xl font-bold tracking-wide"
          style={{ color: tier.textColor }}
        >
          {sponsor.name}
        </span>
      )}

      <div
        className="relative z-10 flex items-center justify-center gap-1.5 font-display text-xs font-semibold tracking-wider"
        style={{ color: tier.textColor }}
      >
        <span>{sponsor.name}</span>
        {href && <ExternalLink className="size-3.5 shrink-0 opacity-80" aria-hidden="true" />}
      </div>
    </div>
  );

  const wrapperCls = preview
    ? "w-full max-w-[310px]"
    : "w-[78vw] max-w-[290px] shrink-0 snap-center sm:w-auto sm:max-w-none";

  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Visit ${sponsor.name} website (opens in a new tab)`}
      className={`block h-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tape ${wrapperCls}`}
    >
      {plate}
    </a>
  ) : (
    <div className={`h-full ${wrapperCls}`}>{plate}</div>
  );
}

export function CommunityPartnerCard({ partner, preview = false }) {
  const href = partner.websiteUrl || partner.website_url || partner.url || "";
  const logo = partner.logoUrl || partner.logo_url || partner.logo || "";

  const card = (
    <div className="group relative flex h-full min-h-[172px] flex-col items-center justify-between gap-3 overflow-hidden rounded-sm border border-[#c8b183]/35 bg-[linear-gradient(160deg,#221215_0%,#140b0d_100%)] px-6 py-6 text-center shadow-[0_14px_30px_-12px_rgba(0,0,0,0.85)] transition duration-300 hover:-translate-y-1.5 hover:border-[#ebd18a]/70">
      <span aria-hidden className="absolute left-0 top-0 h-4 w-4 bg-[#c8b183]/80 [clip-path:polygon(0_0,100%_0,0_100%)]" />
      <span aria-hidden className="absolute right-0 top-0 h-4 w-4 bg-[#c8b183]/80 [clip-path:polygon(0_0,100%_0,100%_100%)]" />
      <span className="inline-flex items-center gap-1 font-display text-[10px] uppercase tracking-[0.22em] text-[#c8b183]">
        <Building2 className="size-3" aria-hidden="true" /> Partner Institution / Org
      </span>
      {logo ? (
        <div className="flex h-16 w-full max-w-[190px] items-center justify-center rounded-[3px] bg-[#f6f1e7]/95 px-3.5 py-2 ring-1 ring-[#c8b183]/35">
          <img
            src={logo}
            alt={partner.name}
            loading="lazy"
            className="max-h-12 max-w-full object-contain"
          />
        </div>
      ) : (
        <span className="my-2 font-serif text-xl text-[#f2e8d5]">{partner.name}</span>
      )}
      <div className="flex items-center justify-center gap-1.5 text-sm font-medium text-chalk">
        <span>{partner.name}</span>
        {href && <ExternalLink className="size-3.5 shrink-0 text-tape" aria-hidden="true" />}
      </div>
    </div>
  );

  const wrapperCls = preview
    ? "w-full max-w-[290px]"
    : "w-[74vw] max-w-[265px] shrink-0 snap-center sm:w-auto sm:max-w-none";

  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Visit ${partner.name} website (opens in a new tab)`}
      className={`block h-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tape ${wrapperCls}`}
    >
      {card}
    </a>
  ) : (
    <div className={`h-full ${wrapperCls}`}>{card}</div>
  );
}

export default function Sponsors() {
  const { sponsors, sponsorTiers = [], loading } = useBootstrap();
  const list = sponsors || [];

  // Built-in tiers keep their metal; managed extra tiers & ad-hoc custom types get a crimson plate
  const managedKeys = new Set(sponsorTiers.map((t) => String(t.key || "").toUpperCase()));
  const baseGroups = sponsorTiers
    .filter((t) => t.key !== "COMMUNITY_PARTNER")
    .map((t) => {
      const style = METALLIC_TIERS.find((m) => m.key === t.key) || {
        ...CRIMSON_TIER,
        badge: t.label.toUpperCase(),
      };
      return {
        ...style,
        key: t.key,
        title: t.label,
        items: list.filter((s) => String(s.tier || "").toUpperCase() === t.key),
      };
    });

  const extraAdHocKeys = Array.from(
    new Set(
      list
        .map((s) => String(s.tier || "").toUpperCase())
        .filter((k) => k && k !== "COMMUNITY_PARTNER" && !managedKeys.has(k))
    )
  );
  const extraGroups = extraAdHocKeys.map((key) => {
    const label = key
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      ...CRIMSON_TIER,
      badge: label.toUpperCase(),
      key,
      title: label,
      items: list.filter((s) => String(s.tier || "").toUpperCase() === key),
    };
  });

  const sponsorGroups = [...baseGroups, ...extraGroups].filter((g) => g.items.length > 0);

  const communityPartners = list.filter(
    (s) => String(s.tier || "COMMUNITY_PARTNER").toUpperCase() === "COMMUNITY_PARTNER"
  );

  return (
    <section id="sponsors" className="relative overflow-x-clip bg-ink py-24 md:py-32">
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
            Sponsors
          </h2>
          {!loading && list.length === 0 && (
            <p className="mx-auto mt-14 w-fit -rotate-3 border-[3px] border-double border-[#8f1d22] px-10 py-4 font-display text-3xl text-[#e5cb85]">
              Coming soon
            </p>
          )}
          <p hidden={list.length === 0} className="mt-5 max-w-2xl font-sans text-base leading-relaxed text-[#ece3d6]/65">
            Engraved in honour of the industry leaders powering Moriarty Hackathon. Click any plaque to visit their website.
          </p>

          <div className="mt-14 space-y-12">
            {sponsorGroups.map((group) => (
              <div key={group.key}>
                <div className="mb-5 flex items-center justify-between gap-3">
                  <h3 className="font-display text-sm uppercase tracking-[0.28em] text-[#e5cb85]">
                    {group.title}
                  </h3>
                  {group.items.length > 1 && (
                    <span className="font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]/70 sm:hidden">
                      Swipe →
                    </span>
                  )}
                </div>
                <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
                  {group.items.map((s) => (
                    <MetallicPlateCard key={s.id} sponsor={s} tier={group} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Separate Community Partners Section (Institutions & Organisations, NOT Sponsors) */}
          {communityPartners.length > 0 && (
            <div className="mt-20 border-t border-[#c8b183]/20 pt-16">
              <div className="flex items-center gap-4">
                <span aria-hidden className="h-px w-10 bg-[#c8b183]/60" />
                <span className="font-display text-xs uppercase tracking-[0.28em] text-[#c8b183]">
                  Partner Institutions & Organizations
                </span>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <h3 className="font-serif text-[clamp(2.2rem,5vw,3.5rem)] leading-tight text-[#ece3d6]">
                  Community Partners
                </h3>
                {communityPartners.length > 1 && (
                  <span className="shrink-0 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]/70 sm:hidden">
                    Swipe →
                  </span>
                )}
              </div>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#ece3d6]/65">
                Student clubs, colleges, and tech communities collaborating with us to bring innovators together.
              </p>

              <div className="-mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
                {communityPartners.map((partner) => (
                  <CommunityPartnerCard key={partner.id} partner={partner} />
                ))}
              </div>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}
