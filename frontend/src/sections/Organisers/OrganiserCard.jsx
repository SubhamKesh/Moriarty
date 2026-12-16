import { cleanOrganiserRole } from "./chapterUtils";

const initials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

export default function OrganiserCard({ organiser, index, onSelect }) {
  const photo = organiser.photoUrl || organiser.photo_url || organiser.photo || "";
  const displayRole = cleanOrganiserRole(organiser.role);

  return (
    <button
      type="button"
      onClick={() => onSelect?.(organiser)}
      aria-label={`View dossier of ${organiser.name}, ${displayRole}`}
      className="group relative flex h-full w-full flex-col items-center overflow-hidden bg-[linear-gradient(160deg,#5a1219_0%,#34090e_55%,#220609_100%)] px-6 pb-8 pt-10 text-center shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)] ring-1 ring-[#c8b183]/20 transition duration-300 hover:-translate-y-2 hover:shadow-[0_26px_50px_-12px_rgba(120,15,25,0.7)] hover:ring-[#c8b183]/50 focus-visible:outline-2 focus-visible:outline-tape"
    >
      <span
        aria-hidden
        className="absolute left-0 top-0 h-5 w-5 bg-[#c8b183] opacity-90 [clip-path:polygon(0_0,100%_0,0_100%)]"
      />
      <span
        aria-hidden
        className="absolute right-0 top-0 h-5 w-5 bg-[#c8b183] opacity-90 [clip-path:polygon(0_0,100%_0,100%_100%)]"
      />
      <span aria-hidden className="pointer-events-none absolute inset-2 border border-[#c8b183]/25" />

      <span className="font-display text-[10px] uppercase tracking-[0.25em] text-[#c8b183]/70">
        File {String(index + 1).padStart(2, "0")}
      </span>

      <div className="mt-4 h-28 w-28 overflow-hidden rounded-full bg-[#ece3d6] ring-2 ring-[#c8b183]/40">
        {photo ? (
          <img
            src={photo}
            alt={organiser.name}
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover grayscale transition duration-300 group-hover:grayscale-0"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-3xl text-[#5a1219]">
            {initials(organiser.name)}
          </div>
        )}
      </div>

      <h3 className="mt-5 font-serif text-2xl leading-tight text-[#ece3d6]">
        {organiser.name}
      </h3>
      <p className="mt-2 font-display text-xs uppercase tracking-[0.2em] text-[#c8b183]">
        {displayRole}
      </p>
      <span className="mt-4 text-[11px] text-[#ece3d6]/55 transition group-hover:text-tape">
        Click for bio &amp; socials
      </span>
    </button>
  );
}