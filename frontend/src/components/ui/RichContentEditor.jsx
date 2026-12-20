import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Eye,
  EyeOff,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Palette,
  RemoveFormatting,
  Strikethrough,
  Type,
  Underline,
} from "lucide-react";
import { RichContent } from "@/lib/textFormat";
import { looksLikeHtml, sanitizeRichHtml, stripHtmlToText } from "@/lib/richContent";

const FONT_OPTIONS = [
  { label: "Default Sans", value: "Inter Variable, system-ui, sans-serif" },
  { label: "Typewriter (Display)", value: '"Special Elite", "Courier New", monospace' },
  { label: "Editorial Serif", value: '"IM Fell English", Georgia, serif' },
  { label: "Handwritten", value: '"Caveat", cursive' },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, monospace" },
];

const SIZE_OPTIONS = [
  { label: "Small", value: "2" },
  { label: "Normal", value: "3" },
  { label: "Large", value: "4" },
  { label: "XL", value: "5" },
];

const BLOCK_OPTIONS = [
  { label: "Paragraph", value: "p" },
  { label: "Heading 1", value: "h1" },
  { label: "Subheading (H2)", value: "h2" },
  { label: "Heading 3", value: "h3" },
  { label: "Blockquote", value: "blockquote" },
];

const QUICK_COLORS = [
  { label: "Chalk", hex: "#f4f1ea" },
  { label: "Tape Gold", hex: "#d9c46a" },
  { label: "Crimson", hex: "#ff3b47" },
  { label: "Emerald", hex: "#34d399" },
  { label: "Sky", hex: "#38bdf8" },
  { label: "Muted", hex: "#9a948a" },
];

const HTML_SNIPPETS = [
  { label: "<h2>", code: "<h2>Subheading</h2>\n" },
  { label: "<p>", code: "<p>Write paragraph text here...</p>\n" },
  { label: "Highlight", code: '<span style="color: #d9c46a; font-weight: 600;">Important</span>' },
  { label: "<ul>", code: "<ul>\n  <li>First point</li>\n  <li>Second point</li>\n</ul>\n" },
  { label: "<a>", code: '<a href="https://moriarty.gcettb.in">Link text</a>' },
];

function plainTextToEditorHtml(raw) {
  if (!raw) return "";
  const str = String(raw);
  if (looksLikeHtml(str)) return sanitizeRichHtml(str);
  return str
    .split(/\n\s*\n/)
    .map((para) => {
      const escaped = para
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");
      return `<p>${escaped}</p>`;
    })
    .join("");
}

export default function RichContentEditor({
  value = "",
  onChange,
  label = "",
  placeholder = "Write formatted content here...",
  minHeight = 140,
  required = false,
  defaultPreview = true,
  previewTitle = "Live Preview",
  splitPreview = false,
  className = "",
}) {
  const editorRef = useRef(null);
  const rawRef = useRef(null);
  const savedRangeRef = useRef(null);
  const lastEmittedRef = useRef(value);

  const [rawMode, setRawMode] = useState(false);
  const [showPreview, setShowPreview] = useState(defaultPreview);
  const [textColor, setTextColor] = useState("#d9c46a");
  const [bgColor, setBgColor] = useState("#3b2f10");
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [linkUrl, setLinkUrl] = useState("https://");

  // Sync external value changes (initial load, form reset, mode switch) into contentEditable
  useEffect(() => {
    if (rawMode) return;
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current || el.innerHTML === "") {
      el.innerHTML = plainTextToEditorHtml(value);
      lastEmittedRef.current = value;
    }
  }, [value, rawMode]);

  const emitFromEditor = () => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    const isEmpty = !stripHtmlToText(html) && !/<hr|<img|<table/i.test(html);
    const nextVal = isEmpty ? "" : sanitizeRichHtml(html);
    lastEmittedRef.current = nextVal;
    onChange?.(nextVal);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const runCmd = (command, commandValue = null) => {
    restoreSelection();
    try {
      document.execCommand("styleWithCSS", false, true);
    } catch {
      // Some browsers ignore styleWithCSS; sanitizer normalizes <font> tags cleanly.
    }
    document.execCommand(command, false, commandValue);
    saveSelection();
    emitFromEditor();
  };

  const applyBlockFormat = (tag) => {
    if (!tag) return;
    runCmd("formatBlock", `<${tag}>`);
  };

  const handleOpenLinkBox = () => {
    saveSelection();
    setLinkUrl("https://");
    setShowLinkBox((prev) => !prev);
  };

  const handleInsertLink = () => {
    const clean = linkUrl.trim();
    if (!/^(https?:\/\/|mailto:|\/|#)/i.test(clean)) return;
    restoreSelection();
    const sel = window.getSelection();
    if (sel && sel.isCollapsed) {
      document.execCommand(
        "insertHTML",
        false,
        `<a href="${clean.replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer">${clean}</a>`
      );
    } else {
      document.execCommand("createLink", false, clean);
    }
    setShowLinkBox(false);
    emitFromEditor();
  };

  const handleToggleMode = (nextRaw) => {
    if (nextRaw === rawMode) return;
    setShowLinkBox(false);
    if (nextRaw) {
      // Switching Visual -> Raw HTML
      const currentHtml = editorRef.current ? sanitizeRichHtml(editorRef.current.innerHTML) : value;
      const isEmpty = !stripHtmlToText(currentHtml) && !/<hr|<table/i.test(currentHtml);
      const nextVal = isEmpty ? "" : currentHtml;
      lastEmittedRef.current = nextVal;
      onChange?.(nextVal);
      setRawMode(true);
    } else {
      // Switching Raw HTML -> Visual
      lastEmittedRef.current = "__force_sync__";
      setRawMode(false);
    }
  };

  const insertRawSnippet = (snippet) => {
    const el = rawRef.current;
    const current = String(value || "");
    if (!el) {
      onChange?.(current + snippet);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = current.slice(0, start) + snippet + current.slice(end);
    lastEmittedRef.current = next;
    onChange?.(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const isEmptyValue = !stripHtmlToText(value);
  const toolbarBtn =
    "inline-flex items-center justify-center rounded-sm border border-chalk/15 bg-ink/80 p-1.5 text-muted transition hover:border-tape/50 hover:text-chalk";

  return (
    <div className={`space-y-2 ${className}`.trim()}>
      {/* Header row: Label + Mode Switch + Live Preview Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label ? (
          <label className="text-xs font-medium text-muted">
            {label} {required && <span className="text-evidence-glow">*</span>}
          </label>
        ) : (
          <span className="text-[11px] uppercase tracking-wider text-muted">Formatted Content</span>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {/* Visual / Raw HTML Switch */}
          <div className="inline-flex rounded-sm border border-chalk/20 bg-ink p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => handleToggleMode(false)}
              className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 transition ${
                !rawMode
                  ? "bg-evidence font-display text-chalk"
                  : "text-muted hover:text-chalk"
              }`}
            >
              <Type className="size-3" /> Visual
            </button>
            <button
              type="button"
              onClick={() => handleToggleMode(true)}
              className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 transition ${
                rawMode
                  ? "bg-tape font-display text-ink font-semibold"
                  : "text-muted hover:text-chalk"
              }`}
            >
              <Code2 className="size-3" /> Raw HTML
            </button>
          </div>

          {/* Live Preview Toggle */}
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className={`inline-flex items-center gap-1 rounded-sm border px-2.5 py-1 text-[11px] transition ${
              showPreview
                ? "border-tape/50 bg-tape/15 text-tape"
                : "border-chalk/20 bg-ink text-muted hover:text-chalk"
            }`}
          >
            {showPreview ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
            {showPreview ? "Preview On" : "Show Preview"}
          </button>
        </div>
      </div>

      {/* Main Editor + Optional Live Preview */}
      <div className={showPreview && splitPreview ? "grid gap-4 xl:grid-cols-2" : "space-y-3"}>
        {/* Editor Box */}
        <div className="overflow-hidden rounded-sm border border-chalk/20 bg-board">
          {!rawMode ? (
            <>
              {/* Visual Formatting Toolbar */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-chalk/15 bg-ink/70 p-2">
                {/* Block / Heading */}
                <select
                  aria-label="Heading or paragraph style"
                  defaultValue="p"
                  onChange={(e) => {
                    applyBlockFormat(e.target.value);
                    e.target.value = "p";
                  }}
                  className="rounded-sm border border-chalk/15 bg-board px-2 py-1 text-[11px] text-chalk focus:border-tape focus:outline-none"
                >
                  {BLOCK_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </select>

                {/* Font Family */}
                <select
                  aria-label="Font family"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) runCmd("fontName", e.target.value);
                    e.target.value = "";
                  }}
                  className="rounded-sm border border-chalk/15 bg-board px-2 py-1 text-[11px] text-chalk focus:border-tape focus:outline-none"
                >
                  <option value="">Font...</option>
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>

                {/* Font Size */}
                <select
                  aria-label="Font size"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) runCmd("fontSize", e.target.value);
                    e.target.value = "";
                  }}
                  className="rounded-sm border border-chalk/15 bg-board px-2 py-1 text-[11px] text-chalk focus:border-tape focus:outline-none"
                >
                  <option value="">Size...</option>
                  {SIZE_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>

                <span className="mx-0.5 h-5 w-px bg-chalk/15" />

                {/* Basic Inline Styles */}
                <button
                  type="button"
                  title="Bold (Ctrl+B)"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("bold")}
                  className={toolbarBtn}
                >
                  <Bold className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Italic (Ctrl+I)"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("italic")}
                  className={toolbarBtn}
                >
                  <Italic className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Underline (Ctrl+U)"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("underline")}
                  className={toolbarBtn}
                >
                  <Underline className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Strikethrough"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("strikeThrough")}
                  className={toolbarBtn}
                >
                  <Strikethrough className="size-3.5" />
                </button>

                <span className="mx-0.5 h-5 w-px bg-chalk/15" />

                {/* Text Color Picker + Quick Swatches */}
                <div className="inline-flex items-center gap-1 rounded-sm border border-chalk/15 bg-ink/80 px-1.5 py-0.5">
                  <Palette className="size-3 text-tape" />
                  <input
                    type="color"
                    title="Pick text color"
                    value={textColor}
                    onChange={(e) => {
                      setTextColor(e.target.value);
                      runCmd("foreColor", e.target.value);
                    }}
                    className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                  {QUICK_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={`Text color: ${c.label}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setTextColor(c.hex);
                        runCmd("foreColor", c.hex);
                      }}
                      style={{ backgroundColor: c.hex }}
                      className="size-3.5 rounded-full border border-chalk/30 transition hover:scale-110"
                    />
                  ))}
                </div>

                {/* Highlight Color */}
                <div className="inline-flex items-center gap-1 rounded-sm border border-chalk/15 bg-ink/80 px-1.5 py-0.5">
                  <Highlighter className="size-3 text-muted" />
                  <input
                    type="color"
                    title="Highlight background color"
                    value={bgColor}
                    onChange={(e) => {
                      setBgColor(e.target.value);
                      runCmd("hiliteColor", e.target.value);
                    }}
                    className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                  />
                </div>

                <span className="mx-0.5 h-5 w-px bg-chalk/15" />

                {/* Lists & Alignment */}
                <button
                  type="button"
                  title="Bullet list"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("insertUnorderedList")}
                  className={toolbarBtn}
                >
                  <List className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Numbered list"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("insertOrderedList")}
                  className={toolbarBtn}
                >
                  <ListOrdered className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Align left"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("justifyLeft")}
                  className={toolbarBtn}
                >
                  <AlignLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Align center"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("justifyCenter")}
                  className={toolbarBtn}
                >
                  <AlignCenter className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Align right"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("justifyRight")}
                  className={toolbarBtn}
                >
                  <AlignRight className="size-3.5" />
                </button>

                <span className="mx-0.5 h-5 w-px bg-chalk/15" />

                {/* Link, Divider, Clear Formatting */}
                <button
                  type="button"
                  title="Insert link"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleOpenLinkBox}
                  className={toolbarBtn}
                >
                  <Link2 className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Insert horizontal divider"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("insertHorizontalRule")}
                  className={toolbarBtn}
                >
                  <Minus className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Clear formatting"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => runCmd("removeFormat")}
                  className={toolbarBtn}
                >
                  <RemoveFormatting className="size-3.5" />
                </button>
              </div>

              {/* Inline Link Popover */}
              {showLinkBox && (
                <div className="flex flex-wrap items-center gap-2 border-b border-chalk/15 bg-ink px-3 py-2 text-xs">
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="flex-1 min-w-[180px] rounded-sm border border-chalk/20 bg-board px-2.5 py-1 text-xs text-chalk focus:border-tape focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleInsertLink}
                    className="rounded-sm bg-tape px-2.5 py-1 font-display text-[11px] text-ink font-semibold"
                  >
                    Apply Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLinkBox(false)}
                    className="rounded-sm border border-chalk/20 px-2 py-1 text-[11px] text-muted hover:text-chalk"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* ContentEditable Surface */}
              <div className="relative">
                {isEmptyValue && (
                  <div className="pointer-events-none absolute left-3.5 top-3 text-sm text-muted/60">
                    {placeholder}
                  </div>
                )}
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={emitFromEditor}
                  onKeyUp={saveSelection}
                  onMouseUp={saveSelection}
                  onBlur={emitFromEditor}
                  style={{ minHeight: `${minHeight}px` }}
                  className="rich-content-prose w-full bg-ink/40 px-3.5 py-3 text-sm leading-relaxed text-chalk focus:outline-none [&_h1]:font-display [&_h1]:text-2xl [&_h1]:text-chalk [&_h2]:font-display [&_h2]:text-xl [&_h2]:text-tape [&_h3]:font-display [&_h3]:text-base [&_h3]:text-chalk [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-tape/60 [&_blockquote]:pl-3 [&_blockquote]:italic [&_a]:text-tape [&_a]:underline"
                />
              </div>
            </>
          ) : (
            /* Raw HTML Mode */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-chalk/15 bg-ink/80 px-2.5 py-1.5">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-[10px] uppercase tracking-wider text-tape">Insert:</span>
                  {HTML_SNIPPETS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => insertRawSnippet(s.code)}
                      className="rounded-sm border border-chalk/15 bg-board px-1.5 py-0.5 font-mono text-[10px] text-chalk/85 hover:border-tape/60 hover:text-tape"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <span className="text-[10px] text-muted">
                  Safe HTML tags & inline styles allowed (scripts auto-stripped)
                </span>
              </div>
              <textarea
                ref={rawRef}
                value={value}
                onChange={(e) => {
                  lastEmittedRef.current = e.target.value;
                  onChange?.(e.target.value);
                }}
                placeholder="<h2 style='color:#d9c46a'>Heading</h2>&#10;<p>Enter raw HTML here...</p>"
                style={{ minHeight: `${minHeight}px` }}
                className="w-full resize-y bg-ink/80 p-3 font-mono text-xs leading-relaxed text-tape/95 focus:outline-none"
              />
            </>
          )}
        </div>

        {/* Live Preview Pane */}
        {showPreview && (
          <div className="flex flex-col rounded-sm border border-tape/25 bg-ink/90">
            <div className="flex items-center justify-between border-b border-chalk/10 px-3 py-1.5">
              <span className="flex items-center gap-1.5 font-display text-[11px] uppercase tracking-wider text-tape">
                <Eye className="size-3" /> {previewTitle}
              </span>
              <span className="text-[10px] text-muted">
                {rawMode ? "Sanitized Raw HTML" : "Rendered Output"}
              </span>
            </div>
            <div
              className="flex-1 p-4"
              style={{ minHeight: splitPreview ? `${minHeight}px` : "72px" }}
            >
              {isEmptyValue ? (
                <p className="text-xs italic text-muted">
                  Start typing or formatting above to see the live preview here...
                </p>
              ) : (
                <RichContent text={value} />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Hidden input to keep native HTML5 required validation working */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={isEmptyValue ? "" : "ok"}
          onChange={() => {}}
          className="sr-only"
        />
      )}
    </div>
  );
}
