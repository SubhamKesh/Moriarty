const SIZE = {
  md: "h-40 w-64",
  lg: "h-48 w-80"
};
function SponsorCard({
  sponsor,
  exhibit,
  size = "md",
  tilt = 0
}) {
  const footer = [
    exhibit !== void 0 ? `Exhibit ${String(exhibit).padStart(2, "0")}` : null,
    sponsor.tier ?? null
  ].filter(Boolean).join(" \xB7 ");
  const card = <div
    className="group relative transition-transform duration-300 ease-out [rotate:var(--tilt)] hover:-translate-y-2 hover:[rotate:0deg]"
    style={{ "--tilt": `${tilt}deg` }}
  >
      {
    /* red pin (the thread in <SponsorMarquee thread /> passes through it) */
  }
      <span
    aria-hidden
    className="absolute -top-1.5 left-1/2 z-20 h-3 w-3 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ff7a7a,#b3121b_60%,#6e0b10)] shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
  />

      <div
    className={`${SIZE[size]} relative flex flex-col items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#5a1219_0%,#34090e_55%,#220609_100%)] px-6 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)] ring-1 ring-[#c8b183]/20 transition-shadow duration-300 group-hover:shadow-[0_26px_50px_-12px_rgba(120,15,25,0.7)] group-hover:ring-[#c8b183]/50`}
  >
        {
    /* gold corner tabs */
  }
        <span
    aria-hidden
    className="absolute left-0 top-0 h-5 w-5 bg-[#c8b183] opacity-90 [clip-path:polygon(0_0,100%_0,0_100%)]"
  />
        <span
    aria-hidden
    className="absolute right-0 top-0 h-5 w-5 bg-[#c8b183] opacity-90 [clip-path:polygon(0_0,100%_0,100%_100%)]"
  />
        {
    /* thin gold inset frame */
  }
        <span
    aria-hidden
    className="pointer-events-none absolute inset-2 border border-[#c8b183]/25"
  />

        {sponsor.logo ? <span className="mb-5 flex h-20 w-full max-w-[12.5rem] items-center justify-center rounded-sm bg-[#f6f1e7] px-4 py-2.5 shadow-inner ring-1 ring-[#c8b183]/35">
            <img
    src={sponsor.logo}
    alt={sponsor.name}
    className={`${size === "lg" ? "max-h-14" : "max-h-12"} max-w-full object-contain transition duration-300`}
    loading="lazy"
    draggable={false}
  />
          </span> : <span className="mb-5 font-serif text-2xl leading-tight text-[#ece3d6] text-center">
            {sponsor.name}
          </span>}

        {footer && <span className="absolute bottom-3 left-3 right-3 text-center font-display text-[9px] uppercase leading-tight tracking-[0.18em] text-[#c8b183]/85">
            {footer}
          </span>}
      </div>
    </div>;
  return sponsor.url ? <a
    href={sponsor.url}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={`${sponsor.name} (opens in a new tab)`}
    className="block outline-none focus-visible:ring-2 focus-visible:ring-[#c8b183]"
  >
      {card}
    </a> : card;
}
export {
  SponsorCard as default
};
