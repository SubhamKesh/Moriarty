import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setMaintenanceHandler } from "@/lib/apiClient";
import { site as fallbackSite } from "@/data/site";
import { DEFAULT_THEMES } from "@/sections/Theme/themeData";
import { prizes as fallbackPrizes } from "@/data/prizes";
import { SPONSOR_TIERS } from "@/lib/constants";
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
  { key: "swags", label: "Swags", visible: true, order: 6.5 },
  { key: "registration", label: "Registration CTA", visible: true, order: 7 },
  { key: "sponsors", label: "Sponsors", visible: true, order: 8 },
  { key: "collaborators", label: "Collaborators", visible: true, order: 8.5 },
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
    contactEmail: "",
    brochurePdfUrl: "",
    sopPdfUrl: "",
    whatsappChannelUrl: "",
    discordServerUrl: "https://discord.gg/xpfjXZRpn",
    prizeDisplayMode: "SINGLE_SUMMARY",
    prizeSummaryText: "₹1 Lakh+",
    prizeSummarySubtitle: "Total Prize Pool across Hardware & Software Tracks",
    socials: [
      { platform: "facebook", label: "Facebook", href: "https://www.facebook.com/share/18qwJAe6EW" },
      { platform: "instagram", label: "Instagram", href: "https://www.instagram.com/gcett_b.centenary" },
      { platform: "youtube", label: "YouTube", href: "https://youtube.com/@gcettbofficial" },
      { platform: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/school/gcettberhampore" },
    ],
    developers: [
      { name: "Moriarty Web Team", role: "Frontend & Backend Engineering" },
    ],
    hardwareFee: 99,
    softwareFee: 49,
  },
  maintenance: {
    isEnabled: false,
    title: "Scheduled Maintenance",
    messageMd:
      "The **Moriarty Portal** is currently undergoing scheduled maintenance.\n\nPlease check back shortly.",
    expectedEndAt: null,
    showLandingBanner: true,
    allowPublicSubpages: true,
    contactNote: null,
    updatedAt: null,
  },
  siteSections: DEFAULT_SECTIONS,
    themes: DEFAULT_THEMES,
  notices: [
    {
      id: "n-1",
      type: "PROBLEM_STATEMENT",
      title: "Jan 1 Problem Statements Release",
      summary: "Official problem statements across all hackathon themes will be linked here on January 1.",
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
  sponsors: [],
  sponsorTiers: SPONSOR_TIERS,
  gallery: [],
  swags: [],
  collaborators: [],
  organisers: fallbackOrganisers.map((o) => ({
    ...o,
    bio: o.bio || "Core member of the Moriarty organising committee.",
    linkedin: o.linkedin || "",
    instagram: o.instagram || "",
    email: o.email || "",
  })),
howToReach: {
    venueName: "Government College of Engineering & Textile Technology, Berhampore",
    address: "4, Cantonment Road, P.O. Berhampore, District Murshidabad, West Bengal, India — 742101",
    emails: ["gcettb@gmail.com", "principal@gcettb.ac.in"],
    mapUrl: "https://maps.google.com/?q=Government+College+of+Engineering+and+Textile+Technology+Berhampore",
    routes: [
      {
        mode: "By Air",
        details:
          "The nearest airport, Netaji Subhash Chandra Bose International Airport (CCU), Kolkata, is approximately 185 km from Berhampore and is well connected to major Indian cities including Mumbai, Delhi, Chennai, and Bengaluru. Taxis, buses, and trains are available from the airport to Berhampore.",
      },
      {
        mode: "By Rail",
        details:
          "Coming from Sealdah or Howrah, the nearest railway stations to GCETTB are Berhampore Court and Khagraghat Road respectively. Autos, e-rickshaws (toto), and taxis are readily available from both stations.",
      },
      {
        mode: "By Road",
        details:
          "Berhampore is well connected by road. State-run buses ply regularly to Murshidabad from Kolkata, Burdwan, Rampurhat, Suri, Bolpur, Malda, and Krishnanagar; and taxis can also be hired from these locations. NBSTC, SBSTC, and WBTC buses, along with AC Volvo services, operate from Esplanade (Kolkata) and Siliguri.",
      },
    ],
  },
  faqs: fallbackFaqs,
};

/*
  Adapter between GET /public/bootstrap (backend field names) and what the landing sections read.
  Backend names are mapped onto the names the sections already use; the original fields are kept too.
*/
const SPONSOR_TIER_ORDER = ["GOLD", "SILVER", "BRONZE", "COMMUNITY_PARTNER"];

function adaptBootstrap(res) {
  const out = { ...res };

  // sections: backend returns only the VISIBLE CMS sections as [{ sectionKey, displayName, sortOrder }].
  // The landing page also has fixed sections the backend does not manage (hero, about, registration, contact),
  // which always stay visible. CMS-managed sections that are missing from the list are hidden, and the visible
  // ones are ordered by the backend sortOrder inside the slots the CMS sections occupy in the default layout.
  if (Array.isArray(res.sections)) {
    const byKey = new Map();
    res.sections.forEach((s) => {
      const k = s.sectionKey ?? s.key;
      if (!k) return;
      byKey.set(k, {
        key: k,
        label: s.displayName ?? s.label,
        order: Number.isFinite(Number(s.sortOrder ?? s.order)) ? Number(s.sortOrder ?? s.order) : 999,
        visible: s.isVisible ?? s.visible ?? true,
      });
    });

    const hasExplicitVisibility = res.sections.some(
      (s) => s.isVisible !== undefined || s.visible !== undefined
    );

    const merged = DEFAULT_SECTIONS.map((d, idx) => {
      const remote = byKey.get(d.key);
      if (remote) {
        return {
          ...d,
          label: remote.label || d.label,
          visible: Boolean(remote.visible),
          order: remote.order,
        };
      }
      // Backward compatibility if backend only returns visible CMS rows without hero/about/registration/contact
      const isCoreUnseeded = ["hero", "about", "registration", "contact", "swags", "collaborators"].includes(d.key);
      return {
        ...d,
        visible: hasExplicitVisibility ? true : isCoreUnseeded,
        order: idx + 1,
      };
    })
      .filter((s) => s.visible)
      .sort((a, b) => a.order - b.order);

    out.siteSections = merged.map((m, i) => ({ ...m, order: i + 1 }));
  }

  if (res.siteSettings) {
    const ss = res.siteSettings;
    out.siteSettings = {
      ...ss,
      prizeSummaryText: ss.prizeSummaryText ?? ss.prizeSummaryHeadline,
      prizeSummarySubtitle: ss.prizeSummarySubtitle ?? ss.prizeSummarySubtext,
    };
  }

  if (Array.isArray(res.notices)) {
    out.notices = res.notices.map((n) => ({
      ...n,
      type: n.type ?? n.noticeType,
      summary: n.summary ?? n.bodyText,
      externalUrl: n.externalUrl ?? n.externalDocUrl,
    }));
  }

  if (Array.isArray(res.timeline)) {
    out.timeline = res.timeline.map((t) => ({
      ...t,
      date: t.date ?? t.dateLabel,
      label: t.label ?? t.exhibitLabel,
      image: t.image ?? t.imageUrl,
      placeholder: t.placeholder ?? t.isPlaceholder,
    }));
  }

  if (Array.isArray(res.prizes)) {
    out.prizes = res.prizes.map((p) => ({ ...p, rank: p.rank ?? p.rankPosition }));
  }

  if (Array.isArray(res.organisers)) {
    out.organisers = res.organisers.map((o) => ({
      ...o,
      photo: o.photo ?? o.photoUrl,
      group: o.group ?? o.teamGroup,
      linkedin: o.linkedin ?? o.linkedinUrl,
      instagram: o.instagram ?? o.instagramUrl,
    }));
  }

  // sponsors come grouped by tier: { GOLD: [], SILVER: [], ... } -> flat list with `tier`
  if (res.sponsors && !Array.isArray(res.sponsors) && typeof res.sponsors === "object") {
    const extraTiers = Object.keys(res.sponsors).filter((k) => !SPONSOR_TIER_ORDER.includes(k));
    const orderedTiers = [...SPONSOR_TIER_ORDER, ...extraTiers];
    out.sponsors = orderedTiers.flatMap((tier) =>
      (Array.isArray(res.sponsors[tier]) ? res.sponsors[tier] : []).map((s) => ({
        ...s,
        tier,
        logo: s.logo ?? s.logoUrl,
        url: s.url ?? s.websiteUrl,
      }))
    );
  } else if (Array.isArray(res.sponsors)) {
    out.sponsors = res.sponsors.map((s) => ({ ...s, logo: s.logo ?? s.logoUrl, url: s.url ?? s.websiteUrl }));
  }

  if (Array.isArray(res.gallery)) {
    out.gallery = res.gallery.map((g) => ({ ...g, image: g.image ?? g.imageUrl }));
  }

  if (res.howToReach && typeof res.howToReach === "object") {
    const h = res.howToReach;
    out.howToReach = {
      ...h,
      venueName: h.venueName ?? h.collegeName,
      address: h.address ?? h.addressLine,
      mapUrl: h.mapUrl ?? h.googleMapsUrl,
    };
  }

  return out;
}

const BootstrapContext = createContext(null);

export function BootstrapProvider({ children }) {
  const [data, setData] = useState(DEFAULT_BOOTSTRAP);
  const [loading, setLoading] = useState(true);
  const [isFallback, setIsFallback] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const raw = await api.get("/public/bootstrap", { skipAuthRedirect: true });
      const res = raw && typeof raw === "object" ? adaptBootstrap(raw) : raw;
      if (res && typeof res === "object") {
        setData((prev) => ({
          ...prev,
          ...res,
          siteSettings: { ...prev.siteSettings, ...(res.siteSettings || res.site_settings || {}) },
          maintenance: res.maintenance
            ? { ...prev.maintenance, ...res.maintenance }
            : prev.maintenance,
          siteSections:
            Array.isArray(res.siteSections || res.site_sections) && (res.siteSections || res.site_sections).length > 0
              ? res.siteSections || res.site_sections
              : prev.siteSections,
          themes: Array.isArray(res.themes) && res.themes.length > 0 ? res.themes : prev.themes,
          notices: Array.isArray(res.notices) ? res.notices : prev.notices,
          timeline: Array.isArray(res.timeline) && res.timeline.length > 0 ? res.timeline : prev.timeline,
          prizes: Array.isArray(res.prizes) && res.prizes.length > 0 ? res.prizes : prev.prizes,
          sponsors: Array.isArray(res.sponsors) ? res.sponsors : prev.sponsors,
          sponsorTiers: Array.isArray(res.sponsorTiers) ? res.sponsorTiers : prev.sponsorTiers,
          gallery: Array.isArray(res.gallery) ? res.gallery : prev.gallery,
          organisers: Array.isArray(res.organisers) && res.organisers.length > 0 ? res.organisers : prev.organisers,
          swags: Array.isArray(res.swags) ? res.swags : prev.swags,
          collaborators: Array.isArray(res.collaborators) ? res.collaborators : prev.collaborators,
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

  useEffect(() => {
    setMaintenanceHandler((details) => {
      setData((prev) => ({
        ...prev,
        maintenance: {
          ...prev.maintenance,
          ...(details && typeof details === "object" ? details : {}),
          isEnabled: true,
        },
      }));
      refresh();
    });
    return () => setMaintenanceHandler(null);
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
