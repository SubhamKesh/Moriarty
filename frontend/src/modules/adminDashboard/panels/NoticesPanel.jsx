import { useCallback, useEffect, useMemo, useState } from "react";
import { Trash } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { stripHtmlToText } from "@/lib/richContent";

const BUILTIN_NOTICE_TYPES = [
  { key: "GENERAL", label: "General Notice" },
  { key: "PROBLEM_STATEMENT", label: "Jan 1 Problem Statement" },
  { key: "RESULT", label: "Result Announcement" },
];

const NOTICE_TYPE_SUGGESTIONS = [
  "Workshop",
  "Mentorship",
  "Deadline Update",
  "Schedule Change",
  "Venue Update",
  "Judging Criteria",
  "Submission Guide",
  "Important Alert",
  "Rule Update",
  "Live Stream",
  "PPT Guidelines",
  "Hardware Kit Notice",
  "Team Formation",
  "Registration Update",
  "Payment Update",
  "Shortlist Release",
  "Check-in & Reporting",
  "Accommodation Info",
  "Food & Refreshments",
  "Wi-Fi & Lab Access",
  "Prize Announcement",
  "Certificate Info",
  "Safety & Conduct",
  "Emergency Notice",
];

const CUSTOM_SENTINEL = "__CUSTOM__";
const EMPTY = { noticeType: "GENERAL", customType: "", title: "", bodyText: "", themeId: "", externalDocUrl: "" };

function normalizeTypeKey(raw) {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function formatTypeLabel(key) {
  const builtin = BUILTIN_NOTICE_TYPES.find((t) => t.key === key);
  if (builtin) return builtin.label;
  return String(key || "GENERAL")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function NoticesPanel() {
  const toast = useToast();
  const { themes, refresh } = useBootstrap();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/notices");
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load notices.");
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const noticeTypeOptions = useMemo(() => {
    const known = new Set(BUILTIN_NOTICE_TYPES.map((t) => t.key));
    const extras = [];
    for (const n of items) {
      const k = normalizeTypeKey(n.noticeType || n.type);
      if (k && !known.has(k)) {
        known.add(k);
        extras.push({ key: k, label: `${formatTypeLabel(k)} (Custom)` });
      }
    }
    return [...BUILTIN_NOTICE_TYPES, ...extras];
  }, [items]);

  const resolvedNoticeType =
    form.noticeType === CUSTOM_SENTINEL ? normalizeTypeKey(form.customType) : form.noticeType;

  const filteredNoticeSuggestions = useMemo(() => {
    const q = form.customType.trim().toLowerCase();
    const existingCustom = items
      .map((n) => normalizeTypeKey(n.noticeType || n.type))
      .filter((k) => k && !BUILTIN_NOTICE_TYPES.some((b) => b.key === k))
      .map((k) => formatTypeLabel(k));
    const pool = Array.from(new Set([...existingCustom, ...NOTICE_TYPE_SUGGESTIONS]));
    if (!q) return pool.slice(0, 8);
    return pool.filter((s) => s.toLowerCase().includes(q) && s.toLowerCase() !== q).slice(0, 8);
  }, [form.customType, items]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!resolvedNoticeType) {
      return toast.error("Please enter a custom notice type name.");
    }
    if (!stripHtmlToText(form.bodyText)) {
      return toast.error("Please enter notice content.");
    }
    try {
      await api.post("/admin/notices", {
        noticeType: resolvedNoticeType,
        title: form.title.trim(),
        bodyText: form.bodyText.trim(),
        themeId: form.themeId ? Number(form.themeId) : null,
        externalDocUrl: form.externalDocUrl.trim() || null,
      });
      toast.success("Notice published.");
      setForm(EMPTY);
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/notices/${id}`);
      toast.success("Notice deleted.");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Notices &amp; Problem Statements</h2>
      <form onSubmit={handleAdd} className="grid gap-3 rounded-sm border border-chalk/15 bg-ink p-5 sm:grid-cols-2">
        <div className="space-y-2">
          <select
            value={form.noticeType}
            onChange={(e) => setForm({ ...form, noticeType: e.target.value })}
            className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
          >
            {noticeTypeOptions.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
            <option value={CUSTOM_SENTINEL}>+ Custom Notice Type...</option>
          </select>

          {form.noticeType === CUSTOM_SENTINEL && (
            <div className="space-y-1.5">
              <input
                required
                placeholder="Type custom notice type (e.g. Workshop, Mentorship...)"
                value={form.customType}
                onChange={(e) => setForm({ ...form, customType: e.target.value })}
                className="w-full rounded-sm border border-tape/50 bg-board px-3 py-2 text-sm text-chalk placeholder:text-muted/70 focus:border-tape focus:outline-none"
              />
              {filteredNoticeSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-muted/80">Suggestions:</span>
                  {filteredNoticeSuggestions.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, customType: sug }))}
                      className="rounded-sm border border-chalk/15 bg-board px-2 py-0.5 text-[11px] text-chalk/85 transition hover:border-tape/60 hover:text-tape"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              )}
              {resolvedNoticeType && (
                <p className="text-[11px] text-muted">
                  Saved as badge: <span className="font-display uppercase text-tape">{formatTypeLabel(resolvedNoticeType)}</span>
                </p>
              )}
            </div>
          )}
        </div>

        <select
          value={form.themeId}
          onChange={(e) => setForm({ ...form, themeId: e.target.value })}
          className="h-fit rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk"
        >
          <option value="">Optional Theme Tag</option>
          {(themes || []).map((t) => (
            <option key={t.id} value={t.id}>{t.title}</option>
          ))}
        </select>

        <input
          required
          placeholder="Notice Title *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
        />
        <input
          placeholder="External Google Doc / Sheet URL (optional)"
          value={form.externalDocUrl}
          onChange={(e) => setForm({ ...form, externalDocUrl: e.target.value })}
          className="rounded-sm border border-chalk/20 bg-board px-3 py-2 text-sm text-chalk sm:col-span-2"
        />
        <div className="sm:col-span-2">
          <RichContentEditor
            label="Notice Body / Announcement"
            required
            value={form.bodyText}
            onChange={(val) => setForm((prev) => ({ ...prev, bodyText: val }))}
            placeholder="Write a formatted notice or switch to Raw HTML..."
            minHeight={150}
            defaultPreview
            splitPreview
            previewTitle="Live Notice Preview"
          />
        </div>
        <button type="submit" className={buttonClasses("primary", "text-xs sm:col-span-2")}>
          Publish Notice
        </button>
      </form>

      <div className="space-y-2.5">
        {items.map((n) => (
          <div key={n.id} className="flex items-center justify-between gap-4 rounded-sm border border-chalk/15 bg-ink p-4">
            <div className="min-w-0">
              <span className="font-display text-[10px] uppercase text-tape">
                {formatTypeLabel(n.noticeType || n.type)}
              </span>
              <p className="text-sm font-medium text-chalk">{n.title}</p>
              {(n.bodyText || n.summary) && (
                <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                  {stripHtmlToText(n.bodyText || n.summary)}
                </p>
              )}
            </div>
            <button type="button" onClick={() => handleDelete(n.id)} className="shrink-0 text-evidence-glow">
              <Trash className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
