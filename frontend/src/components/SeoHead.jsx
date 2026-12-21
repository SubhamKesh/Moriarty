import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { resolveSeoForLocation } from "@/lib/seo";

function setMeta(attrName, attrValue, content) {
  if (typeof document === "undefined") return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonical(href) {
  if (typeof document === "undefined") return;
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function setJsonLd(schemas) {
  if (typeof document === "undefined") return;
  document.head
    .querySelectorAll('script[type="application/ld+json"][data-seo-managed="true"]')
    .forEach((node) => node.remove());

  for (const schema of schemas || []) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.dataset.seoManaged = "true";
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  }
}

export default function SeoHead() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    const seo = resolveSeoForLocation(pathname, search);
    document.title = seo.title;
    setCanonical(seo.canonical);
    setMeta("name", "description", seo.description);
    setMeta("name", "robots", seo.robots);
    setMeta("name", "keywords", seo.keywords);

    setMeta("property", "og:title", seo.ogTitle);
    setMeta("property", "og:description", seo.ogDescription);
    setMeta("property", "og:url", seo.canonical);
    setMeta("property", "og:image", seo.ogImage);
    setMeta("property", "og:image:alt", seo.ogImageAlt);

    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", seo.twitterTitle);
    setMeta("name", "twitter:description", seo.twitterDescription);
    setMeta("name", "twitter:image", seo.twitterImage);
    setMeta("name", "twitter:image:alt", seo.ogImageAlt);

    setJsonLd(seo.jsonLd);
  }, [pathname, search]);

  return null;
}
