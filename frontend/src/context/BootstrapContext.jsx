import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/apiClient";
import { site as fallbackSite } from "@/data/site";
import { themes as fallbackThemes } from "@/data/themes";
import { prizes as fallbackPrizes } from "@/data/prizes";
import { sponsors as fallbackSponsors } from "@/data/sponsors";
import { organisers as fallbackOrganisers } from "@/data/organisers";
import { timeline as fallbackTimeline } from "@/data/timeline";
import { faqs as fallbackFaqs } from "@/data/faqs";

const DEFAULT_SECTIONS = [
  { key: "hero", label: "Hero", visible: true, order: 1 },
  { key: "about", label: "About", visible: true, order: 2 },
  { key: "themes", label: "Themes", visible: true, order: 3 },
  { key: "notices", label: "Notices", visible: true, order: 4 },
  { key: "timeline", label: "Timeline", visible: true, order: 5 },
  { key: "prizes", label: "Prize Pool", visible: true, order: 6 },
  { key: "registration", label: "Registration CTA", visible: true, order: 7 },
  { key: "sponsors", label: "Sponsors", visible: true, order: 8 },
  { key: "gallery", label: "Gallery", visible: true, order: 9 },
  { key: "organisers", label: "Organisers", visible: true, order: 10 },
  { key: "how_to_reach", label: "How to Reach", visible: true, order: 11 },
  { key: "contact", label: "Contact", visible: true, order: 12 },
];

const DEFAULT_BOOTSTRAP = {
  siteSettings: {
    name: "Moriarty 2K27",
    tagline: fallbackSite.tagline,
    venue: fallbackSite.venue,
    contactEmail: fallbackSite.contact?.email || "team@moriartyhackathon.in",
    brochurePdfUrl: "",
    sopPdfUrl: "",
    whatsappChannelUrl: "",
    prizeDisplayMode: "SINGLE_SUMMARY",
    prizeSummaryText: "₹1 Lakh+",
    prizeSummarySubtitle: "Total Prize Pool across Hardware & Software Tracks",
    socials: [
      { platform: "instagram", label: "Instagram", href: "https://instagram.com" },
      { platform: "linkedin", label: "LinkedIn", href: "https://linkedin.com" },
      { platform: "github", label: "GitHub", href: "https://github.com" },
    ],
    developers: [
      { name: "Moriarty Web Team", role: "Frontend & Backend Engineering" },
    ],
    hardwareFee: 100,
    softwareFee: 49,
  },
  siteSections: DEFAULT_SECTIONS,
  themes: fallbackThemes.map((t, i) => ({ id: `theme-${i + 1}`, ...t })),
  notices: [
    {
      id: "n-1",
      type: "PROBLEM_STATEMENT",
      title: "Jan 1 Problem Statements Release",
      summary: "Official problem statements across all hackathon themes will be linked here on January 1.",
      themeId: "theme-1",
      themeName: "Cipher & Deduction",
      externalUrl: "",
      publishedAt: "2027-01-01",
    },
    {
      id: "n-2",
      type: "GENERAL",
      title: "PPT Submission Guidelines",
      summary: "Max 15 MB (.pdf, .ppt, or .pptx) and up to 6 pages. No template or file-naming format required—state your theme inside the PPT.",
      publishedAt: "2026-12-15",
    },
  ],
  timeline: fallbackTimeline,
  prizes: fallbackPrizes,
  sponsors: fallbackSponsors.map((s, idx) => ({
    ...s,
    tier: ["GOLD", "SILVER", "BRONZE", "COMMUNITY_PARTNER"][idx % 4],
    websiteUrl: s.websiteUrl || s.url || "",
  })),
  gallery: [],
  organisers: fallbackOrganisers.map((o) => ({
    ...o,
    bio: o.bio || "Core member of the Moriarty organising committee.",
    linkedin: o.linkedin || "",
    instagram: o.instagram || "",
    email: o.email || "",
  })),
  howToReach: {
    venueName: fallbackSite.venue,
    address: "College Campus Main Auditorium",
    mapUrl: "https://maps.google.com",
    routes: [
      { mode: "Rail", details: "Nearest railway station is 15 minutes away by cab or auto-rickshaw." },
      { mode: "Road", details: "Direct city bus and cab connectivity to the main college gate." },
    ],
  },
  faqs: fallbackFaqs,
};

const BootstrapContext = createContext(null);

export function BootstrapProvider({ children }) {
  const [data, setData] = useState(DEFAULT_BOOTSTRAP);
  const [loading, setLoading] = useState(true);
  const [isFallback, setIsFallback] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get("/public/bootstrap", { skipAuthRedirect: true });
      if (res && typeof res === "object") {
        setData((prev) => ({
          ...prev,
          ...res,
          siteSettings: { ...prev.siteSettings, ...(res.siteSettings || res.site_settings || {}) },
          siteSections:
            Array.isArray(res.siteSections || res.site_sections) && (res.siteSections || res.site_sections).length > 0
              ? res.siteSections || res.site_sections
              : prev.siteSections,
          themes: Array.isArray(res.themes) && res.themes.length > 0 ? res.themes : prev.themes,
          notices: Array.isArray(res.notices) ? res.notices : prev.notices,
          timeline: Array.isArray(res.timeline) && res.timeline.length > 0 ? res.timeline : prev.timeline,
          prizes: Array.isArray(res.prizes) && res.prizes.length > 0 ? res.prizes : prev.prizes,
          sponsors: Array.isArray(res.sponsors) ? res.sponsors : prev.sponsors,
          gallery: Array.isArray(res.gallery) ? res.gallery : prev.gallery,
          organisers: Array.isArray(res.organisers) && res.organisers.length > 0 ? res.organisers : prev.organisers,
          howToReach: res.howToReach || res.how_to_reach || prev.howToReach,
        }));
        setIsFallback(false);
      }
    } catch {
      setIsFallback(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ ...data, loading, isFallback, refresh }),
    [data, loading, isFallback, refresh]
  );

  return <BootstrapContext.Provider value={value}>{children}</BootstrapContext.Provider>;
}

export function useBootstrap() {
  const ctx = useContext(BootstrapContext);
  if (!ctx) throw new Error("useBootstrap must be used inside BootstrapProvider");
  return ctx;
}
