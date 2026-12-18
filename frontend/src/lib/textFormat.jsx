export function ParagraphText({ text, className = "space-y-4 leading-relaxed" }) {
  if (!text) return null;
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
