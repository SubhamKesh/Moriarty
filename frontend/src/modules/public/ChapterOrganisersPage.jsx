import { useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, Mail } from "lucide-react";
import Container from "@/components/ui/Container";
import Modal from "@/components/ui/Modal";
import { InstagramIcon, LinkedinIcon } from "@/components/ui/SocialIcons";
import { useBootstrap } from "@/context/BootstrapContext";
import OrganiserCard from "@/sections/Organisers/OrganiserCard";
import { GdgLogo, IeeeLogo } from "@/sections/Organisers/ChapterLogos";
import {
  CHAPTERS,
  cleanOrganiserRole,
  getChapterMeta,
  getEffectiveOrganisers,
  resolveOrganiserChapter,
} from "@/sections/Organisers/chapterUtils";

const LOGO_COMPONENTS = {
  ieee: IeeeLogo,
  gdg: GdgLogo,
};

export default function ChapterOrganisersPage() {
  const { chapter } = useParams();
  const meta = getChapterMeta(chapter);
  const { organisers, siteSettings } = useBootstrap();
  const [active, setActive] = useState(null);

  const effectiveOrganisers = useMemo(
    () => getEffectiveOrganisers(organisers),
    [organisers]
  );

  const members = useMemo(() => {
    if (!meta) return [];
    return effectiveOrganisers.filter((o) => resolveOrganiserChapter(o) === meta.key);
  }, [effectiveOrganisers, meta]);

  if (!meta) {
    return <Navigate to="/#organisers" replace />;
  }

  const LogoSvg = LOGO_COMPONENTS[meta.key];
  const customLogoUrl =
    meta.key === "ieee" ? siteSettings?.ieeeLogoUrl : siteSettings?.gdgLogoUrl;

  return (
    <main className="min-h-screen bg-ink text-[#ece3d6]">
      <section className="relative overflow-hidden py-16 md:py-24">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_18%_20%,rgba(110,18,24,0.38),transparent_70%),radial-gradient(45%_40%_at_88%_88%,rgba(110,18,24,0.22),transparent_70%)]"
        />
        <Container>
          <div className="relative">
            {/* Top navigation bar: Back to landing + quick switch between IEEE & GDG */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#c8b183]/15 pb-6">
              <Link
                to="/#organisers"
                className="inline-flex items-center gap-2 font-display text-xs uppercase tracking-[0.22em] text-[#c8b183] transition hover:text-tape"
              >
                <ArrowLeft className="size-4" /> Back to Organisers
              </Link>

              <div className="flex items-center gap-2" role="group" aria-label="Switch chapter">
                {CHAPTERS.map((c) => (
                  <Link
                    key={c.key}
                    to={`/organisers/${c.key}`}
                    className={`rounded-sm border px-3 py-1.5 font-display text-[11px] uppercase tracking-[0.2em] transition ${
                      c.key === meta.key
                        ? "border-tape bg-[#5a1219] text-[#ece3d6]"
                        : "border-[#c8b183]/20 bg-board/60 text-[#ece3d6]/65 hover:border-[#c8b183]/50 hover:text-[#ece3d6]"
                    }`}
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>

            {/* Chapter Hero Header */}
            <div className="mt-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="mt-0 font-serif text-[clamp(2.75rem,7vw,5rem)] leading-[0.95] tracking-tight text-[#ece3d6]">
                  {meta.name}
                </h1>
                <p className="mt-3 max-w-2xl font-sans text-base leading-relaxed text-[#ece3d6]/65">
                  {meta.description} Click any organiser card to inspect their bio, email, and social profiles.
                </p>
              </div>

              <div className="flex shrink-0 items-center justify-center rounded-sm border border-[#c8b183]/20 bg-[radial-gradient(65%_85%_at_50%_50%,rgba(200,177,131,0.11),rgba(9,6,7,0.85)_75%)] px-6 py-4">
                {customLogoUrl ? (
                  <img src={customLogoUrl} alt={meta.name} className="max-h-20 w-auto max-w-[220px] object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]" />
                ) : (
                  <LogoSvg className="h-12 w-auto" />
                )}
              </div>
            </div>

            {/* Organiser Cards Grid (Photo, Name & Post visible; Bio, Socials & Email on click) */}
            <ul className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {members.map((o, i) => (
                <li key={o.id || `${meta.key}-${i}`}>
                  <OrganiserCard organiser={o} index={i} onSelect={setActive} />
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* Detail Modal on Organiser Click */}
      <Modal
        open={Boolean(active)}
        onClose={() => setActive(null)}
        title={active?.name || "Organiser"}
      >
        {active && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              {(active.photoUrl || active.photo_url || active.photo) && (
                <img
                  src={active.photoUrl || active.photo_url || active.photo}
                  alt={active.name}
                  className="size-16 rounded-full object-cover ring-2 ring-[#c8b183]/40"
                />
              )}
              <div>
                <span className="inline-block rounded-sm border border-[#c8b183]/30 bg-[#5a1219]/60 px-2 py-0.5 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]">
                  {meta.name}
                </span>
                <p className="mt-1 font-display text-xs uppercase tracking-widest text-[#c8b183]">
                  {cleanOrganiserRole(active.role)}
                </p>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-chalk/85">
              {active.bio || `Core committee member representing ${meta.name}.`}
            </p>

            {(active.linkedin || active.instagram || active.email) && (
              <div className="flex items-center gap-3 pt-2">
                {active.linkedin && (
                  <a
                    href={active.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${active.name} on LinkedIn`}
                    className="rounded-sm border border-chalk/20 p-2.5 text-chalk transition hover:border-tape hover:text-tape"
                  >
                    <LinkedinIcon className="size-4" />
                  </a>
                )}
                {active.instagram && (
                  <a
                    href={active.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${active.name} on Instagram`}
                    className="rounded-sm border border-chalk/20 p-2.5 text-chalk transition hover:border-tape hover:text-tape"
                  >
                    <InstagramIcon className="size-4" />
                  </a>
                )}
                {active.email && (
                  <a
                    href={`mailto:${active.email}`}
                    aria-label={`Email ${active.name}`}
                    className="rounded-sm border border-chalk/20 p-2.5 text-chalk transition hover:border-tape hover:text-tape"
                  >
                    <Mail className="size-4" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </main>
  );
}