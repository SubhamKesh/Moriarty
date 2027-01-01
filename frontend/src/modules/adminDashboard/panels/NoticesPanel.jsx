import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Trash, X } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import RichContentEditor from "@/components/ui/RichContentEditor";
import { stripHtmlToText } from "@/lib/richContent";
import { NoticeCard } from "@/sections/Notices";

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
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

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

  const editingNotice = useMemo(
    () => items.find((n) => n.id === editingId) || null,
    [items, editingId]
  );

  const previewNotice = useMemo(
    () => ({
      id: editingId ?? "preview",
      type: resolvedNoticeType || "GENERAL",
      noticeType: resolvedNoticeType || "GENERAL",
      themeId: form.themeId ? Number(form.themeId) : null,
      title: form.title.trim() || "Notice Title Preview",
      bodyText:
        form.bodyText ||
        "Start typing your announcement above to preview how the notice card will look on the landing page—including automatic Read more collapsing for longer notices.",
      externalDocUrl: form.externalDocUrl.trim() || "",
      publishedAt: editingNotice?.publishedAt || "Live Preview",
    }),
    [editingId, editingNotice, form.bodyText, form.externalDocUrl, form.themeId, form.title, resolvedNoticeType]
  );

  const handleEdit = (n) => {
    const rawType = normalizeTypeKey(n.noticeType || n.type) || "GENERAL";
    const isKnownOption = noticeTypeOptions.some((opt) => opt.key === rawType);
    setEditingId(n.id);
    setForm({
      noticeType: isKnownOption ? rawType : CUSTOM_SENTINEL,
      customType: isKnownOption ? "" : formatTypeLabel(rawType),
      title: n.title || "",
      bodyText: n.bodyText ?? n.summary ?? "",
      themeId: n.themeId ? String(n.themeId) : "",
      externalDocUrl: n.externalDocUrl ?? n.externalUrl ?? "",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!resolvedNoticeType) {
      return toast.error("Please enter a custom notice type name.");
    }
    if (!stripHtmlToText(form.bodyText)) {
      return toast.error("Please enter notice content.");
    }
    const payload = {
      noticeType: resolvedNoticeType,
      title: form.title.trim(),
      bodyText: form.bodyText.trim(),
      themeId: form.themeId ? Number(form.themeId) : null,
      externalDocUrl: form.externalDocUrl.trim() || null,
    };

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/admin/notices/${editingId}`, payload);
        toast.success("Notice updated.");
      } else {
        await api.post("/admin/notices", payload);
        toast.success("Notice published.");
      }
      setEditingId(null);
      setForm(EMPTY);
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/notices/${id}`);
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY);
      }
      toast.success("Notice deleted.");
      await Promise.all([load(), refresh?.()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl text-chalk">Notices &amp; Problem Statements</h2>
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className={`grid gap-3 rounded-sm border bg-ink p-5 sm:grid-cols-2 ${
          editingId ? "border-tape/60" : "border-chalk/15"
        }`}
      >
        {editingId && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-tape/30 bg-tape/10 px-3 py-2 text-xs text-tape sm:col-span-2">
            <span>
              Editing existing notice: <strong className="text-chalk">{editingNotice?.title || `#${editingId}`}</strong>
            </span>
            <button
              type="button"
              onClick={handleCancelEdit}
              className="inline-flex items-center gap-1 rounded-sm border border-tape/40 px-2 py-0.5 text-[11px] text-tape transition hover:border-chalk hover:text-chalk"
            >
              <X className="size-3" aria-hidden="true" />
              Cancel Edit
            </button>
          </div>
        )}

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
            defaultPreview={false}
            splitPreview={false}
          />
        </div>

        {/* Live Notice Card Preview (exact landing page / notices card with Read more collapse) */}
        <div className="space-y-2 rounded-sm border border-chalk/10 bg-board/70 p-4 sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-[11px] uppercase tracking-wider text-tape">
              Live Notice Card Preview
            </span>
            <span className="text-[11px] text-muted">
              Matches landing page &amp; /notices/ (auto-collapses long notices)
            </span>
          </div>
          <div className="max-w-[420px]">
            <NoticeCard notice={previewNotice} themes={themes} standalone />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className={buttonClasses("primary", "flex-1 text-xs")}
          >
            {saving ? "Saving..." : editingId ? "Save Changes" : "Publish Notice"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className={buttonClasses("ghost", "text-xs")}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="space-y-2.5">
        {items.map((n) => (
          <div
            key={n.id}
            className={`flex items-center justify-between gap-4 rounded-sm border bg-ink p-4 transition ${
              editingId === n.id ? "border-tape/60" : "border-chalk/15"
            }`}
          >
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
            <div className="flex shrink-0 items-center gap-3">
              <button
                type="button"
                onClick={() => handleEdit(n)}
                aria-label={`Edit notice ${n.title}`}
                title="Edit notice"
                className="text-tape transition hover:text-chalk"
              >
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(n.id)}
                aria-label={`Delete notice ${n.title}`}
                title="Delete notice"
                className="text-evidence-glow transition hover:text-chalk"
              >
                <Trash className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
