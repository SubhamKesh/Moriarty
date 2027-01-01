#!/usr/bin/env node
/**
 * Zero-dependency post-build SEO prerenderer for Hostinger Shared Hosting.
 * Reads frontend/seo/seo-keywords.json and dist/index.html, then writes:
 *   - public/robots.txt + dist/robots.txt
 *   - public/sitemap.xml + dist/sitemap.xml
 *   - public/site.webmanifest + dist/site.webmanifest
 *   - Static prerendered HTML for /, /register/, /faq/, /how-to-reach/, /notices/, /gallery/
 *   - Static noindex,follow shells for /terms/, /organisers/ieee/, /organisers/gdg/
 *   - dist/register-invite.html (for .htaccess rewrite on /register?ref=CODE)
 *   - dist/404.html (noindex, nofollow)
 *
 * Uses only Node.js built-ins — zero extra dependencies.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SEO_FILE = path.join(ROOT, "seo", "seo-keywords.json");
const DIST_DIR = path.join(ROOT, "dist");
const PUBLIC_DIR = path.join(ROOT, "public");

// 1. Validate seo-keywords.json first
execFileSync(process.execPath, [path.join(__dirname, "seo-check.mjs")], { stdio: "inherit" });

const seo = JSON.parse(fs.readFileSync(SEO_FILE, "utf8"));
const { global: g, pages, inviteCard } = seo;
const origin = g.canonicalOrigin;
const ev = g.event;
const org = g.organization;
const isFreeEvent = Boolean(
  ev.isAccessibleForFree ?? (Number(ev.softwareFeeInr) === 0 && Number(ev.hardwareFeeInr) === 0)
);

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function withTrailingSlash(route = "/") {
  if (!route || route === "/") return "/";
  return route.endsWith("/") ? route : `${route}/`;
}

function ogImageMime(url = "") {
  if (/\.jpe?g(\?|$)/i.test(url)) return "image/jpeg";
  if (/\.png(\?|$)/i.test(url)) return "image/png";
  if (/\.webp(\?|$)/i.test(url)) return "image/webp";
  return "";
}

// 2. Generate robots.txt, sitemap.xml, site.webmanifest (written to both public/ and dist/)
const robotsTxt = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /login",
  "Disallow: /forgot-password",
  "Disallow: /change-password",
  "Disallow: /onboarding",
  "Disallow: /register/onboarding",
  "Disallow: /dashboard",
  "Disallow: /payment",
  "Disallow: /submit-ppt",
  "Disallow: /round-2",
  "Disallow: /offline-round",
  "Disallow: /final-results",
  "Disallow: /judge",
  "Disallow: /admin",
  "Disallow: /superadmin",
  "",
  `Sitemap: ${origin}/sitemap.xml`,
  "",
].join("\n");

const today = new Date().toISOString().slice(0, 10);
const sitemapEntries = Object.values(pages)
  .filter((p) => p.indexable && p.inSitemap && !p.route.includes(":"))
  .map(
    (p) => `  <url>
    <loc>${origin}${withTrailingSlash(p.route)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${p.changefreq || "weekly"}</changefreq>
    <priority>${Number(p.sitemapPriority ?? 0.7).toFixed(1)}</priority>
  </url>`
  )
  .join("\n");

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries}
</urlset>
`;

const manifestJson = JSON.stringify(
  {
    name: ev.officialName,
    short_name: g.siteName,
    description: pages.home.metaDescription,
    start_url: "/",
    display: "standalone",
    background_color: g.themeColor,
    theme_color: g.themeColor,
    lang: g.language,
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ],
  },
  null,
  2
);

for (const dir of [PUBLIC_DIR, DIST_DIR]) {
  if (!fs.existsSync(dir)) continue;
  fs.writeFileSync(path.join(dir, "robots.txt"), robotsTxt, "utf8");
  fs.writeFileSync(path.join(dir, "sitemap.xml"), sitemapXml, "utf8");
  fs.writeFileSync(path.join(dir, "site.webmanifest"), manifestJson, "utf8");
}

// 3. Build JSON-LD schemas (matching frontend/src/lib/seo.js)
function buildSchemas(route, page) {
  const orgSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: org.name,
    alternateName: org.alternateName,
    url: `${origin}/`,
    sameAs: org.sameAs,
  };
  if (org.logoUrl && !org.logoUrl.includes("PLACEHOLDER")) orgSchema.logo = org.logoUrl;
  if (ev.contactEmail && !ev.contactEmail.includes("PLACEHOLDER")) orgSchema.email = ev.contactEmail;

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
    description: pages.home.metaDescription,
    startDate: ev.startDate,
    endDate: ev.endDate,
    isAccessibleForFree: isFreeEvent,
    eventAttendanceMode: "https://schema.org/MixedEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    image: [`${origin}${g.defaultOgImage}`],
    location: [
      { "@type": "VirtualLocation", url: `${origin}/` },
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
    organizer: { "@type": "Organization", name: org.name, url: `${origin}/` },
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

  const list = [orgSchema, websiteSchema];
  if (route === "/" || route === "/register" || route === "/how-to-reach") {
    list.push(eventSchema);
  }
  if (route !== "/" && page) {
    list.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: g.siteName, item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: page.ogTitle, item: `${origin}${withTrailingSlash(route)}` },
      ],
    });
  }
  if (route === "/faq") {
    const trackAnswer = isFreeEvent
      ? `Entry is completely free for both tracks. Software track allows ${ev.softwareTeamSize} (with special recognition for the best solo participant), and Hardware track allows ${ev.hardwareTeamSize}.`
      : `Software track allows ${ev.softwareTeamSize} at ₹${ev.softwareFeeInr} per member (with special recognition for the best solo participant). Hardware track allows ${ev.hardwareTeamSize} at ₹${ev.hardwareFeeInr} per member.`;

    list.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Who is eligible for MORIARTY 2K27?",
          acceptedAnswer: { "@type": "Answer", text: ev.eligibility },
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
  return list;
}

// 4. Semantic crawlable fallback HTML inside <div id="root"> (replaced cleanly by React on mount)
function buildFallbackBody(route, title, description) {
  const nav = `<nav aria-label="Primary"><a href="/">Home</a> | <a href="/register/">Register</a> | <a href="/faq/">FAQ</a> | <a href="/how-to-reach/">How to Reach</a> | <a href="/notices/">Notices</a> | <a href="/gallery/">Gallery</a></nav>`;
  if (route === "/") {
    const tracksLine = isFreeEvent
      ? `<li><strong>Tracks &amp; Entry:</strong> Free Entry — Software (${esc(ev.softwareTeamSize)}) &amp; Hardware (${esc(ev.hardwareTeamSize)})</li>`
      : `<li><strong>Tracks &amp; Fees:</strong> Software (${esc(ev.softwareTeamSize)}, ₹${ev.softwareFeeInr}/member) &amp; Hardware (${esc(ev.hardwareTeamSize)}, ₹${ev.hardwareFeeInr}/member)</li>`;
    return `<main style="background:#0c0c0e;color:#ece3d6;font-family:system-ui,sans-serif;padding:2rem;max-width:960px;margin:0 auto">${nav}<h1>${esc(ev.officialName)}</h1><p>${esc(ev.tagline)} ${esc(ev.motto)}</p><p>${esc(description)}</p><ul><li><strong>Organisers:</strong> ${esc(org.name)} (${esc(ev.edition)})</li><li><strong>Format:</strong> ${esc(ev.attendanceMode)} — Online Round 1 PPT &amp; Round 2 Screening + Offline 24-Hour Finale on 16–17 March 2027</li><li><strong>Venue:</strong> ${esc(ev.venue.name)}, ${esc(ev.venue.streetAddress)}, ${esc(ev.venue.addressLocality)}, ${esc(ev.venue.addressRegion)} ${esc(ev.venue.postalCode)}</li><li><strong>Eligibility:</strong> ${esc(ev.eligibility)}</li>${tracksLine}<li><strong>Prize Pool:</strong> ${esc(ev.prizePoolText)}</li></ul></main>`;
  }
  return `<main style="background:#0c0c0e;color:#ece3d6;font-family:system-ui,sans-serif;padding:2rem;max-width:960px;margin:0 auto">${nav}<h1>${esc(title)}</h1><p>${esc(description)}</p><p>${esc(ev.officialName)} · ${esc(ev.venue.name)}, ${esc(ev.venue.addressLocality)}, ${esc(ev.venue.addressRegion)} · ${esc(ev.prizePoolText)} Prize Pool.</p></main>`;
}

// 5. Transform dist/index.html into per-route static HTML files
const templatePath = path.join(DIST_DIR, "index.html");
if (!fs.existsSync(templatePath)) {
  console.log("ℹ️  dist/index.html not found — wrote robots.txt, sitemap.xml, site.webmanifest to public/. Run `npm run build` to prerender routes.");
  process.exit(0);
}

const baseHtml = fs.readFileSync(templatePath, "utf8");

function renderPageHtml({
  route,
  title,
  description,
  canonical,
  robots,
  ogTitle,
  ogDescription,
  ogImage,
  ogImageAlt,
  twitterTitle,
  twitterDescription,
  keywords,
  schemas,
}) {
  const mime = ogImageMime(ogImage);
  const seoBlock = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    keywords ? `<meta name="keywords" content="${esc(keywords)}" />` : "",
    `<meta name="robots" content="${esc(robots)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:site_name" content="${esc(g.siteName)}" />`,
    `<meta property="og:locale" content="${esc(g.ogLocale)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${esc(ogTitle)}" />`,
    `<meta property="og:description" content="${esc(ogDescription)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    `<meta property="og:image" content="${esc(ogImage)}" />`,
    mime ? `<meta property="og:image:type" content="${esc(mime)}" />` : "",
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(ogImageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(twitterTitle)}" />`,
    `<meta name="twitter:description" content="${esc(twitterDescription)}" />`,
    `<meta name="twitter:image" content="${esc(ogImage)}" />`,
    `<meta name="twitter:image:alt" content="${esc(ogImageAlt)}" />`,
    ...schemas.map(
      (s) => `<script type="application/ld+json" data-seo-managed="true">${JSON.stringify(s)}</script>`
    ),
  ]
    .filter(Boolean)
    .join("\n    ");

  let html = baseHtml.replace(
    /<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/,
    `<!-- SEO_HEAD_START -->\n    ${seoBlock}\n    <!-- SEO_HEAD_END -->`
  );
  html = html.replace(
    /<div id="root"><\/div>/,
    `<div id="root">${buildFallbackBody(route, title, description)}</div>`
  );
  return html;
}

function writeOut(relFile, html) {
  const full = path.join(DIST_DIR, relFile);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html, "utf8");
}

const written = [];

for (const page of Object.values(pages)) {
  if (page.route.includes(":")) continue;
  const canonical = `${origin}${withTrailingSlash(page.route)}`;
  const html = renderPageHtml({
    route: page.route,
    title: page.titleTemplate,
    description: page.metaDescription,
    canonical,
    robots: page.indexable ? "index, follow" : page.robots || "noindex, follow",
    ogTitle: page.ogTitle,
    ogDescription: page.ogDescription,
    ogImage: `${origin}${g.defaultOgImage}`,
    ogImageAlt: g.defaultOgImageAlt,
    twitterTitle: page.twitterTitle,
    twitterDescription: page.twitterDescription,
    keywords: [page.primaryKeyword, ...page.secondaryKeywords, ...page.locationKeywords].join(", "),
    schemas: buildSchemas(page.route, page),
  });
  const outRel = page.route === "/" ? "index.html" : `${page.route.slice(1)}/index.html`;
  writeOut(outRel, html);
  written.push(outRel);
}

// Chapter organiser shells (noindex, follow until real chapter profiles are populated)
for (const ch of ["ieee", "gdg"]) {
  const page = pages.organisers;
  const route = `/organisers/${ch}`;
  const html = renderPageHtml({
    route,
    title: `${ch.toUpperCase()} Organisers | ${g.siteName}`,
    description: page.metaDescription,
    canonical: `${origin}${withTrailingSlash(route)}`,
    robots: page.indexable ? "index, follow" : page.robots || "noindex, follow",
    ogTitle: page.ogTitle,
    ogDescription: page.ogDescription,
    ogImage: `${origin}${g.defaultOgImage}`,
    ogImageAlt: g.defaultOgImageAlt,
    twitterTitle: page.twitterTitle,
    twitterDescription: page.twitterDescription,
    keywords: [page.primaryKeyword, ...page.secondaryKeywords].join(", "),
    schemas: buildSchemas(route, page),
  });
  const outRel = `organisers/${ch}/index.html`;
  writeOut(outRel, html);
  written.push(outRel);
}

// Static Invite Card HTML for /register?ref=CODE (served via .htaccess internal rewrite)
const regPage = pages.register;
writeOut(
  "register-invite.html",
  renderPageHtml({
    route: "/register",
    title: regPage.titleTemplate,
    description: regPage.metaDescription,
    canonical: `${origin}/register/`,
    robots: "index, follow",
    ogTitle: inviteCard.ogTitle,
    ogDescription: inviteCard.ogDescription,
    ogImage: `${origin}${inviteCard.ogImage}`,
    ogImageAlt: g.inviteOgImageAlt,
    twitterTitle: inviteCard.twitterTitle,
    twitterDescription: inviteCard.twitterDescription,
    keywords: [regPage.primaryKeyword, ...regPage.secondaryKeywords].join(", "),
    schemas: buildSchemas("/register", regPage),
  })
);
written.push("register-invite.html");

// Static 404.html (noindex, nofollow)
writeOut(
  "404.html",
  renderPageHtml({
    route: "/404",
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
    keywords: "",
    schemas: [],
  })
);
written.push("404.html");

console.log(`✅ Prerendered ${written.length} static SEO HTML files + robots.txt, sitemap.xml, site.webmanifest:`);
console.log(`   ${written.join(", ")}`);
