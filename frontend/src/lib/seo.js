import seoConfig from "../../seo/seo-keywords.json";

export const SEO_CONFIG = seoConfig;

const ROUTE_TO_PAGE_KEY = {
  "/": "home",
  "/register": "register",
  "/faq": "faq",
  "/how-to-reach": "how-to-reach",
  "/notices": "notices",
  "/gallery": "gallery",
  "/terms": "terms",
};

const PRIVATE_PREFIXES = [
  "/login",
  "/superadmin",
  "/forgot-password",
  "/register/onboarding",
  "/onboarding",
  "/dashboard",
  "/payment",
  "/submit-ppt",
  "/round-2",
  "/offline-round",
  "/final-results",
  "/change-password",
  "/judge",
  "/admin",
];

function normalizePathname(pathname = "/") {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

function withTrailingSlash(route = "/") {
  if (!route || route === "/") return "/";
  return route.endsWith("/") ? route : `${route}/`;
}

export function isPrivateRoute(pathname) {
  const norm = normalizePathname(pathname);
  return PRIVATE_PREFIXES.some((prefix) => norm === prefix || norm.startsWith(`${prefix}/`));
}

export function resolveSeoForLocation(pathname = "/", search = "") {
  const norm = normalizePathname(pathname);
  const { global: g, pages, inviteCard } = SEO_CONFIG;
  const origin = g.canonicalOrigin;

  // Private / auth / admin / judge / participant routes
  if (isPrivateRoute(norm)) {
    return {
      title: `Portal | ${g.siteName}`,
      description: pages.home.metaDescription,
      canonical: `${origin}${withTrailingSlash(norm)}`,
      robots: "noindex, nofollow",
      ogTitle: pages.home.ogTitle,
      ogDescription: pages.home.ogDescription,
      ogImage: `${origin}${g.defaultOgImage}`,
      ogImageAlt: g.defaultOgImageAlt,
      twitterTitle: pages.home.twitterTitle,
      twitterDescription: pages.home.twitterDescription,
      twitterImage: `${origin}${g.defaultOgImage}`,
      keywords: "",
      jsonLd: [],
    };
  }

  // /organisers/:chapter (noindex, follow until real chapter profiles are live)
  if (norm.startsWith("/organisers/")) {
    const page = pages.organisers;
    const chapter = norm.split("/")[2]?.toUpperCase() || "";
    const title = chapter ? `${chapter} Chapter Organisers | ${g.siteName}` : page.titleTemplate;
    return {
      title,
      description: page.metaDescription,
      canonical: `${origin}${withTrailingSlash(norm)}`,
      robots: page.indexable ? "index, follow" : page.robots || "noindex, follow",
      ogTitle: page.ogTitle,
      ogDescription: page.ogDescription,
      ogImage: `${origin}${g.defaultOgImage}`,
      ogImageAlt: g.defaultOgImageAlt,
      twitterTitle: page.twitterTitle,
      twitterDescription: page.twitterDescription,
      twitterImage: `${origin}${g.defaultOgImage}`,
      keywords: [page.primaryKeyword, ...page.secondaryKeywords].join(", "),
      jsonLd: buildJsonLd(norm, page),
    };
  }

  const pageKey = ROUTE_TO_PAGE_KEY[norm];
  if (!pageKey || !pages[pageKey]) {
    // 404 Not Found
    return {
      title: `Page Not Found | ${g.siteName}`,
      description: pages.home.metaDescription,
      canonical: `${origin}/`,
      robots: "noindex, nofollow",
      ogTitle: pages.home.ogTitle,
      ogDescription: pages.home.ogDescription,
      ogImage: `${origin}${g.defaultOgImage}`,
      ogImageAlt: g.defaultOgImageAlt,
      twitterTitle: pages.home.twitterTitle,
      twitterDescription: pages.home.twitterDescription,
      twitterImage: `${origin}${g.defaultOgImage}`,
      keywords: "",
      jsonLd: [],
    };
  }

  const page = pages[pageKey];
  const params = new URLSearchParams(search || "");
  const isInvite = norm === "/register" && Boolean(params.get("ref"));

  const ogImagePath = isInvite ? inviteCard.ogImage : g.defaultOgImage;
  const ogImageAlt = isInvite ? g.inviteOgImageAlt : g.defaultOgImageAlt;

  return {
    title: page.titleTemplate,
    description: page.metaDescription,
    canonical: `${origin}${withTrailingSlash(norm)}`,
    robots: page.indexable ? "index, follow" : page.robots || "noindex, follow",
    ogTitle: isInvite ? inviteCard.ogTitle : page.ogTitle,
    ogDescription: isInvite ? inviteCard.ogDescription : page.ogDescription,
    ogImage: `${origin}${ogImagePath}`,
    ogImageAlt,
    twitterTitle: isInvite ? inviteCard.twitterTitle : page.twitterTitle,
    twitterDescription: isInvite ? inviteCard.twitterDescription : page.twitterDescription,
    twitterImage: `${origin}${ogImagePath}`,
    keywords: [
      page.primaryKeyword,
      ...(page.secondaryKeywords || []),
      ...(page.locationKeywords || []),
    ].join(", "),
    jsonLd: buildJsonLd(norm, page),
  };
}

export function buildJsonLd(pathname, page) {
  const { global: g } = SEO_CONFIG;
  const origin = g.canonicalOrigin;
  const ev = g.event;
  const org = g.organization;
  const isFreeEvent = Boolean(
    ev.isAccessibleForFree ?? (Number(ev.softwareFeeInr) === 0 && Number(ev.hardwareFeeInr) === 0)
  );

  const orgSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: org.name,
    alternateName: org.alternateName,
    url: `${origin}/`,
    sameAs: org.sameAs,
  };
  if (org.logoUrl && !org.logoUrl.includes("PLACEHOLDER")) {
    orgSchema.logo = org.logoUrl;
  }
  if (ev.contactEmail && !ev.contactEmail.includes("PLACEHOLDER")) {
    orgSchema.email = ev.contactEmail;
  }

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: g.siteName,
    url: `${origin}/`,
    inLanguage: g.language,
  };

  const eventSchema = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: ev.officialName,
    description: SEO_CONFIG.pages.home.metaDescription,
    startDate: ev.startDate,
    endDate: ev.endDate,
    isAccessibleForFree: isFreeEvent,
    eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    image: [`${origin}${g.defaultOgImage}`],
    location: [
      {
        "@type": "VirtualLocation",
        url: `${origin}/`,
      },
      {
        "@type": "Place",
        name: ev.venue.name,
        address: {
          "@type": "PostalAddress",
          streetAddress: ev.venue.streetAddress,
          addressLocality: ev.venue.addressLocality,
          addressRegion: ev.venue.addressRegion,
          postalCode: ev.venue.postalCode,
          addressCountry: ev.venue.addressCountry,
        },
      },
    ],
    organizer: {
      "@type": "Organization",
      name: org.name,
      url: `${origin}/`,
    },
    offers: [
      {
        "@type": "Offer",
        name: isFreeEvent
          ? "Software Track Registration (Free Entry)"
          : "Software Track Registration (per member)",
        price: String(ev.softwareFeeInr),
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: `${origin}/register/`,
        validFrom: ev.registrationOpens,
        validThrough: ev.registrationDeadline,
      },
      {
        "@type": "Offer",
        name: isFreeEvent
          ? "Hardware Track Registration (Free Entry)"
          : "Hardware Track Registration (per member)",
        price: String(ev.hardwareFeeInr),
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: `${origin}/register/`,
        validFrom: ev.registrationOpens,
        validThrough: ev.registrationDeadline,
      },
    ],
  };

  const schemas = [orgSchema, websiteSchema];
  if (pathname === "/" || pathname === "/register" || pathname === "/how-to-reach") {
    schemas.push(eventSchema);
  }

  if (pathname !== "/") {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: g.siteName, item: `${origin}/` },
        {
          "@type": "ListItem",
          position: 2,
          name: page?.ogTitle || g.siteName,
          item: `${origin}${withTrailingSlash(pathname)}`,
        },
      ],
    });
  }

  if (pathname === "/faq") {
    const trackAnswer = isFreeEvent
      ? `Entry is completely free for both tracks. Software track allows ${ev.softwareTeamSize} (with special recognition for the best solo participant), and Hardware track allows ${ev.hardwareTeamSize}.`
      : `Software track allows ${ev.softwareTeamSize} at ₹${ev.softwareFeeInr} per member (with special recognition for the best solo participant). Hardware track allows ${ev.hardwareTeamSize} at ₹${ev.hardwareFeeInr} per member.`;

    schemas.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Who is eligible for MORIARTY 2K27?",
          acceptedAnswer: {
            "@type": "Answer",
            text: ev.eligibility,
          },
        },
        {
          "@type": "Question",
          name: isFreeEvent
            ? "What are the Software and Hardware team sizes and is entry free?"
            : "What are the Software and Hardware team sizes and registration fees?",
          acceptedAnswer: {
            "@type": "Answer",
            text: trackAnswer,
          },
        },
        {
          "@type": "Question",
          name: "What is the total prize pool for MORIARTY 2K27?",
          acceptedAnswer: {
            "@type": "Answer",
            text: `MORIARTY 2K27 features a ${ev.prizePoolText} total prize pool along with solo recognition, certificates, and surprises.`,
          },
        },
        {
          "@type": "Question",
          name: "When and where is the offline hackathon finale held?",
          acceptedAnswer: {
            "@type": "Answer",
            text: `The 24-hour offline hackathon and Hardware finale take place on 16–17 March 2027 at ${ev.venue.name}, ${ev.venue.streetAddress}, ${ev.venue.addressLocality}, ${ev.venue.addressRegion} ${ev.venue.postalCode}.`,
          },
        },
        {
          "@type": "Question",
          name: "What are the registration and Round 1 PPT submission deadlines?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Registration opens on 16 Dec 2026 (7:00 PM IST), Round 1 PPT submission opens on 1 Jan 2027 (10:00 PM IST), and both registration and Round 1 submission close on 13 Feb 2027 (11:59 PM IST).",
          },
        },
      ],
    });
  }

  return schemas;
}
