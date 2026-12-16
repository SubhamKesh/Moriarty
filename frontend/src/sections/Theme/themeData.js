/*
  Theme data helpers for the Themes section.

  Shape of one theme (what the backend / bootstrap should send):
    {
      id?:       number | string
      track:     "HARDWARE" | "SOFTWARE"   (case-insensitive)
      title:     string
      subtitle?: string
      desc:      string
      photoUrl?: string                    (Cloudinary secure_url; "photo" / "imageUrl" also accepted)
      ref?:      string                    (e.g. "MOR-AI"; auto-generated from the title if missing)
      scene?:    "ai" | "cyber" | "chain" | "robot" | "fin" | "earth"   (optional built-in backdrop)
    }

  If the backend is unreachable (themes prop missing), DEFAULT_THEMES is used. If the API sends a list, the list is the source of truth;
  a track with no themes shows "No themes announced".
*/

export const TRACKS = [
  { key: "HARDWARE", label: "Themes for Hardware", kicker: "Track 01" },
  { key: "SOFTWARE", label: "Themes for Software", kicker: "Track 02" }
];

/* Built-in software themes (offline fallback). Hardware has none yet.
   Photos live in public/themes/software/. */
export const DEFAULT_THEMES = [
  { track: "SOFTWARE", title: "Human Experience & Productivity", ref: "MOR-HX", photo: "/themes/software/brain.webp",
    desc: "Software that improves how people live, think and work: productivity tools, wellbeing apps, accessibility and personal AI." },
  { track: "SOFTWARE", title: "Climate & Sustainability Systems", ref: "MOR-CS", photo: "/themes/software/sustain.webp",
    desc: "Software for climate resilience and sustainable living: carbon tracking, energy optimisation, agri-tech and environmental monitoring." },
  { track: "SOFTWARE", title: "HealthTech & Bio Platforms", ref: "MOR-HB", photo: "/themes/software/health.webp",
    desc: "Software that improves healthcare and biological research: telemedicine, health records, diagnostics and wellness tracking." },
  { track: "SOFTWARE", title: "Learning & Knowledge Systems", ref: "MOR-LK", photo: "/themes/software/learning.webp",
    desc: "Software for learning and knowledge sharing: online platforms, AI tutors, digital libraries and credentialing tools." },
  { track: "SOFTWARE", title: "Work, Finance & Digital Economy", ref: "MOR-WF", photo: "/themes/software/fintech.webp",
    desc: "Software for creating and exchanging value: fintech, SaaS, remote work, the creator economy and digital marketplaces." },
  { track: "SOFTWARE", title: "Infrastructure, Mobility & Smart Systems", ref: "MOR-IM", photo: "/themes/software/smartsys.webp",
    desc: "Software that runs large-scale physical systems: logistics, mobility, smart cities, IoT control and infrastructure monitoring." },
  { track: "SOFTWARE", title: "Trust, Identity & Security", ref: "MOR-TI", photo: "/themes/software/security.webp",
    desc: "Software that builds trust and safety online: authentication, identity, cybersecurity, privacy and fraud detection." },
  { track: "SOFTWARE", title: "Media, Social & Interactive Platforms", ref: "MOR-MS", photo: "/themes/software/media.webp",
    desc: "Software for content, community and play: social platforms, creator tools, gaming, live streaming and immersive worlds." },
  { track: "SOFTWARE", title: "Public Systems, Governance & Civic Tech", ref: "MOR-PG", photo: "/themes/software/publicsys.webp",
    desc: "Software for governments and society: citizen services, civic engagement, public data and crisis response." },
  { track: "SOFTWARE", title: "Developer Tools & Software Infrastructure", ref: "MOR-DT", photo: "/themes/software/devtools.webp",
    desc: "Software that helps developers build and scale: APIs, SDKs, cloud tooling, databases, testing and low-code platforms." }
];

export const autoRef = (title) => {
  const letters = String(title || "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  return `MOR-${letters || "XX"}`;
};

/* Accepts whatever the API sends and returns clean, render-ready themes.
   Anything without a title or a valid track is dropped. */
export function normalizeThemes(list) {
  if (!Array.isArray(list)) return [];
  return list
    .flatMap((t, i) => {
      const track = String(t?.track ?? "").toUpperCase();
      const title = String(t?.title ?? "").trim();
      if (!title || (track !== "HARDWARE" && track !== "SOFTWARE" && track !== "BOTH")) return [];
      /* Backend field names (description / refCode / sceneKey / photoUrl) are read first; the older
         desc / ref / scene / photo names stay supported for the built-in fallback data. */
      const base = {
        subtitle: t.subtitle ? String(t.subtitle) : "",
        desc: t.description ?? t.desc ?? "",
        ref: t.refCode || t.ref || autoRef(title),
        scene: t.sceneKey ?? t.scene,
        photo: t.photoUrl ?? t.photo ?? t.imageUrl ?? ""
      };
      /* track BOTH (allowed by the backend) shows the theme under both tracks */
      const tracks = track === "BOTH" ? ["HARDWARE", "SOFTWARE"] : [track];
      return tracks.map((tr) => ({
        key: `${t.id ?? `${title}-${i}`}-${tr}`,
        track: tr,
        title,
        ...base
      }));
    });
}