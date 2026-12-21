#!/usr/bin/env node
/**
 * Build-time SEO validator for frontend/seo/seo-keywords.json.
 * Zero external dependencies — uses only Node.js built-ins.
 * Run via: npm run seo:check
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEO_FILE = path.resolve(__dirname, "../seo/seo-keywords.json");

const errors = [];
const warnings = [];

function fail(msg) {
  errors.push(msg);
}

function warn(msg) {
  warnings.push(msg);
}

if (!fs.existsSync(SEO_FILE)) {
  console.error(`❌ SEO check failed: Missing ${SEO_FILE}`);
  process.exit(1);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(SEO_FILE, "utf8"));
} catch (err) {
  console.error(`❌ SEO check failed: Invalid JSON in seo-keywords.json — ${err.message}`);
  process.exit(1);
}

// 1. Top-level sections
for (const key of ["_help", "global", "inviteCard", "pages"]) {
  if (!data[key] || typeof data[key] !== "object") {
    fail(`Missing required top-level object "${key}".`);
  }
}

// 2. Global checks
if (data.global) {
  const reqGlobal = ["siteName", "canonicalOrigin", "language", "ogLocale", "defaultOgImage", "inviteOgImage"];
  for (const field of reqGlobal) {
    if (!data.global[field] || typeof data.global[field] !== "string") {
      fail(`global.${field} must be a non-empty string.`);
    }
  }
  if (data.global.canonicalOrigin && !/^https:\/\/[^/]+$/.test(data.global.canonicalOrigin)) {
    fail(`global.canonicalOrigin must be an https:// origin with no trailing slash (got "${data.global.canonicalOrigin}").`);
  }
  for (const arrField of ["brandKeywords", "locationKeywords"]) {
    if (!Array.isArray(data.global[arrField]) || data.global[arrField].length === 0) {
      fail(`global.${arrField} must be a non-empty array.`);
    }
  }
  // Guard against accidental phone numbers in SEO config
  const rawJson = JSON.stringify(data);
  if (/\+91[\s-]?\d{5}[\s-]?\d{5}|\b[6-9]\d{9}\b/.test(rawJson)) {
    fail("Phone number detected in seo-keywords.json — remove phone numbers per privacy/SEO rule.");
  }
  // Surface placeholders as warnings (not hard build failures)
  if (data.global.event?.contactEmail === "CONTACT_EMAIL_PLACEHOLDER") {
    warn("global.event.contactEmail is still a placeholder (omitted from JSON-LD until set).");
  }
  if (data.global.organization?.logoUrl === "ORGANIZATION_LOGO_URL_PLACEHOLDER") {
    warn("global.organization.logoUrl is still a placeholder (omitted from Organization JSON-LD until set).");
  }
}

// 3. Invite card checks
if (data.inviteCard) {
  for (const f of ["ogTitle", "ogDescription", "twitterTitle", "twitterDescription", "ogImage"]) {
    if (!data.inviteCard[f] || typeof data.inviteCard[f] !== "string") {
      fail(`inviteCard.${f} must be a non-empty string.`);
    }
  }
  if (data.inviteCard.ogDescription && (data.inviteCard.ogDescription.length < 70 || data.inviteCard.ogDescription.length > 160)) {
    fail(`inviteCard.ogDescription must be 70–160 chars (got ${data.inviteCard.ogDescription.length}).`);
  }
}

// 4. Per-page checks
const REQUIRED_STRING_FIELDS = [
  "route",
  "primaryKeyword",
  "titleTemplate",
  "metaDescription",
  "ogTitle",
  "ogDescription",
  "twitterTitle",
  "twitterDescription",
];

const REQUIRED_ARRAY_FIELDS = [
  "secondaryKeywords",
  "longTailKeywords",
  "questionKeywords",
  "locationKeywords",
  "brandKeywords",
];

const seenPrimary = new Map();
const seenRoutes = new Map();

if (data.pages && typeof data.pages === "object") {
  for (const [pageKey, page] of Object.entries(data.pages)) {
    if (!page || typeof page !== "object") {
      fail(`pages.${pageKey} must be an object.`);
      continue;
    }

    for (const f of REQUIRED_STRING_FIELDS) {
      if (typeof page[f] !== "string" || page[f].trim().length === 0) {
        fail(`pages.${pageKey}.${f} is missing or empty.`);
      }
    }

    for (const f of REQUIRED_ARRAY_FIELDS) {
      if (!Array.isArray(page[f]) || page[f].length === 0) {
        fail(`pages.${pageKey}.${f} must be a non-empty array.`);
      } else if (page[f].some((item) => typeof item !== "string" || item.trim().length === 0)) {
        fail(`pages.${pageKey}.${f} contains an empty or non-string entry.`);
      }
    }

    // Route uniqueness
    if (page.route) {
      if (!page.route.startsWith("/")) {
        fail(`pages.${pageKey}.route must start with "/" (got "${page.route}").`);
      }
      if (seenRoutes.has(page.route)) {
        fail(`Duplicate route "${page.route}" in pages.${seenRoutes.get(page.route)} and pages.${pageKey}.`);
      }
      seenRoutes.set(page.route, pageKey);
    }

    // Primary keyword uniqueness
    if (page.primaryKeyword) {
      const norm = page.primaryKeyword.trim().toLowerCase();
      if (seenPrimary.has(norm)) {
        fail(`Duplicate primaryKeyword "${page.primaryKeyword}" in pages.${seenPrimary.get(norm)} and pages.${pageKey}.`);
      }
      seenPrimary.set(norm, pageKey);
    }

    // Title length (<= 60 chars)
    if (page.titleTemplate && page.titleTemplate.length > 60) {
      fail(`pages.${pageKey}.titleTemplate is ${page.titleTemplate.length} chars (max 60): "${page.titleTemplate}"`);
    }

    // Meta description length (70–160 chars)
    if (page.metaDescription) {
      const len = page.metaDescription.length;
      if (len < 70 || len > 160) {
        fail(`pages.${pageKey}.metaDescription is ${len} chars (must be 70–160).`);
      }
    }

    // Basic keyword stuffing check:
    // - No more than 12 total keywords per array
    // - Primary keyword shouldn't repeat > 2 times inside metaDescription
    for (const arrField of REQUIRED_ARRAY_FIELDS) {
      if (Array.isArray(page[arrField]) && page[arrField].length > 12) {
        fail(`pages.${pageKey}.${arrField} has ${page[arrField].length} entries (max 12 to prevent keyword stuffing).`);
      }
    }
    if (page.primaryKeyword && page.metaDescription) {
      const escaped = page.primaryKeyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const matches = page.metaDescription.match(new RegExp(escaped, "gi")) || [];
      if (matches.length > 2) {
        fail(`pages.${pageKey}.metaDescription repeats primaryKeyword "${page.primaryKeyword}" ${matches.length} times (keyword stuffing).`);
      }
    }
  }
}

if (warnings.length > 0) {
  console.log("⚠️  SEO Warnings:");
  for (const w of warnings) console.log(`   - ${w}`);
}

if (errors.length > 0) {
  console.error(`\n❌ SEO check failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`   - ${e}`);
  process.exit(1);
}

console.log(`✅ SEO check passed (${Object.keys(data.pages || {}).length} routes validated in seo-keywords.json).`);
