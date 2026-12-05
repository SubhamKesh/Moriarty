import type { Sponsor } from "@/data/sponsors";
import CaseFilePaper from "@/components/ui/CaseFilePaper";

export default function SponsorCard({ sponsor }: { sponsor: Sponsor }) {
  const content = (
    <CaseFilePaper className="flex h-24 w-56 items-center justify-center">
      {sponsor.logo ? (
        <img
          src={sponsor.logo}
          alt={sponsor.name}
          className="max-h-14 object-contain"
          loading="lazy"
        />
      ) : (
        <span className="font-display text-lg">{sponsor.name}</span>
      )}
    </CaseFilePaper>
  );
  return sponsor.url ? (
    <a href={sponsor.url} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  ) : (
    content
  );
}
