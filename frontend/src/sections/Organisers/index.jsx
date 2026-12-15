import { useState } from "react";
import { Mail } from "lucide-react";
import { LinkedinIcon, InstagramIcon } from "@/components/ui/SocialIcons";
import Container from "@/components/ui/Container";
import Modal from "@/components/ui/Modal";
import { useBootstrap } from "@/context/BootstrapContext";
import OrganiserCard from "./OrganiserCard";

export default function Organisers() {
  const { organisers } = useBootstrap();
  const [active, setActive] = useState(null);

  return (
    <section id="organisers" className="relative overflow-hidden bg-ink py-24 md:py-32">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_20%_25%,rgba(110,18,24,0.35),transparent_70%),radial-gradient(45%_40%_at_90%_90%,rgba(110,18,24,0.2),transparent_70%)]"
      />
      <Container>
        <div className="relative">
          <div className="flex items-center gap-4">
            <span aria-hidden className="h-px w-12 bg-[#8f1d22]" />
            <span className="font-display text-xs uppercase tracking-[0.3em] text-[#c8b183]">
              Case Archive · Chapter IV
            </span>
          </div>
          <h2 className="mt-5 font-serif text-[clamp(3rem,8vw,5.5rem)] leading-[0.95] tracking-tight text-[#ece3d6]">
            Organisers
          </h2>
          <p className="mt-5 max-w-2xl font-sans text-base leading-relaxed text-[#ece3d6]/65">
            Meet the team behind the investigation. Click any dossier card to read their bio and connect.
          </p>

          <ul className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {(organisers || []).map((o, i) => (
              <li key={o.id || i}>
                <OrganiserCard organiser={o} index={i} onSelect={setActive} />
              </li>
            ))}
          </ul>
        </div>
      </Container>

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
                <p className="font-display text-xs uppercase tracking-widest text-[#c8b183]">
                  {active.role}
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-chalk/85">
              {active.bio || "Core member of the Moriarty organising committee."}
            </p>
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
          </div>
        )}
      </Modal>
    </section>
  );
}
