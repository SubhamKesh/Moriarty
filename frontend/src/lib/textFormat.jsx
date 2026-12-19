import { looksLikeHtml, sanitizeRichHtml } from "./richContent";

const RICH_PROSE_CLASSES = [
  "rich-content-prose text-sm leading-relaxed text-chalk/90",
  "[&_h1]:font-display [&_h1]:text-2xl [&_h1]:text-chalk [&_h1]:mt-3 [&_h1]:mb-2",
  "[&_h2]:font-display [&_h2]:text-xl [&_h2]:text-tape [&_h2]:mt-3 [&_h2]:mb-1.5",
  "[&_h3]:font-display [&_h3]:text-base [&_h3]:text-chalk [&_h3]:mt-2.5 [&_h3]:mb-1",
  "[&_h4]:font-display [&_h4]:text-sm [&_h4]:text-chalk [&_h4]:mt-2 [&_h4]:mb-1",
  "[&_p]:mb-2.5 last:[&_p]:mb-0",
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ul]:mb-2.5",
  "[&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_ol]:mb-2.5",
  "[&_blockquote]:border-l-2 [&_blockquote]:border-tape/60 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-chalk/80 [&_blockquote]:my-2.5",
  "[&_a]:text-tape [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-chalk",
  "[&_hr]:border-chalk/15 [&_hr]:my-3",
  "[&_code]:rounded [&_code]:bg-ink [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_code]:text-tape",
  "[&_pre]:rounded-sm [&_pre]:bg-ink [&_pre]:p-3 [&_pre]:overflow-x-auto [&_pre]:my-2.5 [&_pre]:text-xs",
  "[&_table]:w-full [&_table]:border-collapse [&_table]:my-3 [&_table]:text-xs",
  "[&_th]:border [&_th]:border-chalk/20 [&_th]:bg-ink/70 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:text-tape",
  "[&_td]:border [&_td]:border-chalk/15 [&_td]:px-2.5 [&_td]:py-1.5",
  "[&_mark]:rounded-sm [&_mark]:px-1",
].join(" ");

export function RichContent({ text, className = "" }) {
  if (!text) return null;
  const raw = String(text);
  if (looksLikeHtml(raw)) {
    const clean = sanitizeRichHtml(raw);
    return (
      <div
        className={`${RICH_PROSE_CLASSES} ${className}`.trim()}
        dangerouslySetInnerHTML={{ __html: clean }}
      />
    );
  }
  return <FormattedMarkdown text={raw} className={className || "space-y-3 leading-relaxed"} />;
}

export function ParagraphText({ text, className = "space-y-4 leading-relaxed" }) {
  if (!text) return null;
  if (looksLikeHtml(text)) {
    return <RichContent text={text} className={className} />;
  }
  const paragraphs = String(text)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <div className={className}>
      {paragraphs.map((p, idx) => (
        <p key={idx}>{p}</p>
      ))}
    </div>
  );
}

export function downloadCsv(filename, headers, rows) {
  const escape = (val) => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const lines = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function isSafeHref(url) {
  return /^(https?:\/\/|mailto:)/i.test(String(url || "").trim());
}

function renderInlineMarkdown(line, keyPrefix) {
  const tokenRegex = /(\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*)/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let idx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    if (match[2] && match[3]) {
      const href = match[3].trim();
      if (isSafeHref(href)) {
        parts.push(
          <a
            key={`${keyPrefix}-a-${idx}`}
            href={href}
            target={href.startsWith("mailto:") ? undefined : "_blank"}
            rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
            className="text-tape underline underline-offset-2 hover:text-chalk"
          >
            {match[2]}
          </a>
        );
      } else {
        parts.push(match[2]);
      }
    } else if (match[4]) {
      parts.push(
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-chalk">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded bg-ink px-1.5 py-0.5 font-mono text-xs text-tape"
        >
          {match[5]}
        </code>
      );
    } else if (match[6]) {
      parts.push(
        <em key={`${keyPrefix}-i-${idx}`} className="italic text-chalk/90">
          {match[6]}
        </em>
      );
    }
    lastIndex = tokenRegex.lastIndex;
    idx += 1;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

export function FormattedMarkdown({ text, className = "space-y-3 leading-relaxed" }) {
  if (!text) return null;
  if (looksLikeHtml(text)) {
    return <RichContent text={text} className={className} />;
  }
  const lines = String(text).replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInlineMarkdown(headingMatch[2], `h-${i}`);
      const cls =
        level === 1
          ? "font-display text-lg text-chalk"
          : level === 2
            ? "font-display text-base text-tape"
            : "font-display text-sm text-chalk";
      blocks.push(
        <h3 key={`h-${i}`} className={cls}>
          {content}
        </h3>
      );
      i += 1;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      const start = i;
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[-*]\s+/, "");
        items.push(<li key={`li-${i}`}>{renderInlineMarkdown(itemText, `li-${i}`)}</li>);
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${start}`} className="list-disc space-y-1.5 pl-5 text-chalk/90">
          {items}
        </ul>
      );
      continue;
    }

    const paraLines = [];
    const start = i;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^#{1,3}\s+/.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${start}`} className="text-chalk/90">
        {renderInlineMarkdown(paraLines.join(" "), `p-${start}`)}
      </p>
    );
  }

  return <div className={className}>{blocks}</div>;
}
