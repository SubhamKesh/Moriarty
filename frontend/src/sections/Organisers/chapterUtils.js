// Shared helper so both public pages and the Admin/SuperAdmin panel resolve
// IEEE GCETTB vs GDG GCETTB consistently, even if the backend only persists
// `role` or `club`/`chapter` fields.

export const CHAPTERS = [
  {
    key: "ieee",
    code: "IEEE",
    name: "IEEE GCETTB",
    shortName: "IEEE",
    subtitle: "IEEE Student Branch · GCETTB",
    dossierTag: "Division Alpha · Case File 01",
    description:
      "Technical architecture, research standards, and hardware-software systems coordination for Moriarty 2K27.",
    accent: "#2f74b5",
  },
  {
    key: "gdg",
    code: "GDG",
    name: "GDG GCETTB",
    shortName: "GDG",
    subtitle: "Google Developer Groups · GCETTB",
    dossierTag: "Division Beta · Case File 02",
    description:
      "Developer community operations, product engineering tracks, and campus outreach for Moriarty 2K27.",
    accent: "#d51e2a",
  },
];

// Hardcoded fallback organisers shown when the backend returns no organisers yet
export const DEFAULT_ORGANISERS = [
  {
    id: "fallback-ieee-1",
    chapter: "IEEE",
    club: "IEEE",
    name: "Gunsan Droses",
    role: "[IEEE] Lead Organiser",
    bio: "Coordinating technical tracks and case operations for IEEE GCETTB.",
    email: "gnr1234@gmail.com",
    linkedin: "https://linkedin.com",
    instagram: "https://instagram.com",
    photoUrl: "",
  },
  {
    id: "fallback-ieee-2",
    chapter: "IEEE",
    club: "IEEE",
    name: "Theb Eatles",
    role: "[IEEE] Technical Coordinator",
    bio: "Managing hardware-software systems and event logistics for IEEE GCETTB.",
    email: "beatle3456@gmail.com",
    linkedin: "https://linkedin.com",
    instagram: "https://instagram.com",
    photoUrl: "",
  },
  {
    id: "fallback-gdg-1",
    chapter: "GDG",
    club: "GDG",
    name: "Radi O'head",
    role: "[GDG] Lead Organiser",
    bio: "Directing developer community outreach and hackathon workshops for GDG GCETTB.",
    email: "headradio67@gmail.com",
    linkedin: "https://linkedin.com",
    instagram: "https://instagram.com",
    photoUrl: "",
  },
  {
    id: "fallback-gdg-2",
    chapter: "GDG",
    club: "GDG",
    name: "Nirva Na",
    role: "[GDG] Event Coordinator",
    bio: "Overseeing participant experience and stage operations for GDG GCETTB.",
    email: "ihaveagun@gmail.com",
    linkedin: "https://linkedin.com",
    instagram: "https://instagram.com",
    photoUrl: "",
  },
];

const CHAPTER_PREFIX_RE = /^\[(IEEE|GDG)\]\s*/i;

const PLACEHOLDER_NAMES = new Set([
  "organiser one",
  "organiser two",
  "organiser three",
  "organiser four",
]);

export function getEffectiveOrganisers(organisers) {
  if (!Array.isArray(organisers) || organisers.length === 0) {
    return DEFAULT_ORGANISERS;
  }
  const hasRealData = organisers.some(
    (o) => o?.name && !PLACEHOLDER_NAMES.has(String(o.name).trim().toLowerCase())
  );
  return hasRealData ? organisers : DEFAULT_ORGANISERS;
}

/**
 * Resolves which chapter ("ieee" | "gdg") an organiser belongs to.
 */
export function resolveOrganiserChapter(organiser = {}) {
  const raw =
    organiser.chapter ||
    organiser.club ||
    organiser.organisation ||
    organiser.organization ||
    "";
  const normalized = String(raw).trim().toLowerCase();
  if (normalized.includes("gdg")) return "gdg";
  if (normalized.includes("ieee")) return "ieee";

  const role = String(organiser.role || "");
  const match = role.match(CHAPTER_PREFIX_RE);
  if (match) return match[1].toLowerCase();
  if (/\bgdg\b/i.test(role)) return "gdg";
  return "ieee";
}

/**
 * Strips any `[IEEE]` or `[GDG]` storage prefix from `role` for clean display.
 */
export function cleanOrganiserRole(role = "") {
  return String(role || "").replace(CHAPTER_PREFIX_RE, "").trim();
}

/**
 * Encodes chapter into payload so both upgraded backends (reading `club`/`chapter`)
 * and current backends (persisting `role`) preserve the chapter assignment.
 */
export function encodeOrganiserPayload(form) {
  const chapterKey = form.chapter === "gdg" ? "gdg" : "ieee";
  const tag = chapterKey.toUpperCase();
  const cleanRole = cleanOrganiserRole(form.role);
  return {
    name: form.name.trim(),
    role: `[${tag}] ${cleanRole}`,
    club: tag,
    chapter: tag,
    bio: form.bio?.trim() || "",
    linkedin: form.linkedin?.trim() || "",
    instagram: form.instagram?.trim() || "",
    email: form.email?.trim() || "",
    photoUrl: form.photoUrl?.trim() || "",
  };
}

export function getChapterMeta(key) {
  return CHAPTERS.find((c) => c.key === String(key || "").toLowerCase()) || null;
}