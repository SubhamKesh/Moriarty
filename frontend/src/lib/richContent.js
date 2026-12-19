const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "div",
  "span",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "del",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "hr",
  "a",
  "mark",
  "sup",
  "sub",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
]);

const DROP_WITH_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "noscript",
  "template",
]);

const ALLOWED_STYLE_PROPS = new Set([
  "color",
  "background-color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-decoration",
  "text-align",
  "line-height",
  "letter-spacing",
  "margin",
  "margin-top",
  "margin-bottom",
  "padding",
  "padding-left",
  "border",
  "border-left",
  "border-radius",
]);

const FONT_SIZE_MAP = {
  1: "0.75rem",
  2: "0.875rem",
  3: "1rem",
  4: "1.125rem",
  5: "1.35rem",
  6: "1.65rem",
  7: "2rem",
};

export function looksLikeHtml(value) {
  if (!value) return false;
  return /<\/?[a-z][\w-]*(\s[^>]*)?>/i.test(String(value));
}

function isSafeHref(url) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return false;
  return /^(https?:\/\/|mailto:|\/|#)/i.test(trimmed);
}

function sanitizeStyle(rawStyle) {
  if (!rawStyle) return "";
  const safeParts = [];
  for (const decl of String(rawStyle).split(";")) {
    const colonIdx = decl.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop) || !val) continue;
    if (/url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:/i.test(val)) continue;
    safeParts.push(`${prop}: ${val}`);
  }
  return safeParts.join("; ");
}

function sanitizeNode(node, doc) {
  if (node.nodeType === 3) {
    return doc.createTextNode(node.nodeValue || "");
  }
  if (node.nodeType !== 1) {
    return null;
  }

  let tag = node.tagName.toLowerCase();
  if (DROP_WITH_CONTENT_TAGS.has(tag)) {
    return null;
  }

  // Convert legacy <font> tags (produced by browser execCommand) into clean <span style="...">
  let extraStyle = [];
  if (tag === "font") {
    tag = "span";
    const color = node.getAttribute("color");
    const face = node.getAttribute("face");
    const size = node.getAttribute("size");
    if (color) extraStyle.push(`color: ${color}`);
    if (face) extraStyle.push(`font-family: ${face}`);
    if (size && FONT_SIZE_MAP[size]) extraStyle.push(`font-size: ${FONT_SIZE_MAP[size]}`);
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const frag = doc.createDocumentFragment();
    for (const child of Array.from(node.childNodes)) {
      const cleanChild = sanitizeNode(child, doc);
      if (cleanChild) frag.appendChild(cleanChild);
    }
    return frag;
  }

  const cleanEl = doc.createElement(tag);

  // Copy safe attributes
  const existingStyle = node.getAttribute("style") || "";
  const mergedStyle = sanitizeStyle(
    [existingStyle, ...extraStyle].filter(Boolean).join("; ")
  );
  if (mergedStyle) {
    cleanEl.setAttribute("style", mergedStyle);
  }

  if (tag === "a") {
    const href = node.getAttribute("href");
    if (isSafeHref(href)) {
      const cleanHref = href.trim();
      cleanEl.setAttribute("href", cleanHref);
      if (/^https?:\/\//i.test(cleanHref)) {
        cleanEl.setAttribute("target", "_blank");
        cleanEl.setAttribute("rel", "noopener noreferrer");
      }
    }
  }

  if (tag === "td" || tag === "th") {
    const colspan = Number(node.getAttribute("colspan"));
    const rowspan = Number(node.getAttribute("rowspan"));
    if (Number.isInteger(colspan) && colspan > 1 && colspan <= 12) {
      cleanEl.setAttribute("colspan", String(colspan));
    }
    if (Number.isInteger(rowspan) && rowspan > 1 && rowspan <= 12) {
      cleanEl.setAttribute("rowspan", String(rowspan));
    }
  }

  for (const child of Array.from(node.childNodes)) {
    const cleanChild = sanitizeNode(child, doc);
    if (cleanChild) cleanEl.appendChild(cleanChild);
  }

  return cleanEl;
}

export function sanitizeRichHtml(input) {
  if (!input) return "";
  const str = String(input);
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return str.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
  }
  const parser = new DOMParser();
  const parsed = parser.parseFromString(str, "text/html");
  const outDoc = document.implementation.createHTMLDocument("");
  const container = outDoc.createElement("div");

  for (const child of Array.from(parsed.body.childNodes)) {
    const clean = sanitizeNode(child, outDoc);
    if (clean) container.appendChild(clean);
  }
  return container.innerHTML;
}

export function stripHtmlToText(input) {
  if (!input) return "";
  const str = String(input);
  if (!looksLikeHtml(str)) return str.trim();
  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(str, "text/html");
    return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  }
  return str.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
