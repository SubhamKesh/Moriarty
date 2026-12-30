import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Plus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  Inbox,
  Mail,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const STATUS_META = {
  NEW: {
    label: "New",
    badge: "border-evidence/60 bg-evidence/20 text-chalk",
    border: "border-l-evidence",
  },
  READ: {
    label: "Read",
    badge: "border-tape/50 bg-tape/15 text-tape",
    border: "border-l-tape",
  },
  RESOLVED: {
    label: "Resolved",
    badge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    border: "border-l-emerald-500",
  },
};

function formatDateTime(val) {
  if (!val) return "";
  try {
    return new Date(val).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return String(val);
  }
}

function getInitials(name) {
  return (
    String(name || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

export default function InquiriesPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Inline note editor state
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");

  // Notification recipient emails state
  const [notifyEmails, setNotifyEmails] = useState([]);
  const [newEmailInput, setNewEmailInput] = useState("");
  const [savingEmails, setSavingEmails] = useState(false);

  const loadNotifyEmails = useCallback(async () => {
    try {
      const res = await api.get("/admin/inquiries/notification-emails");
      setNotifyEmails(Array.isArray(res?.emails) ? res.emails : []);
    } catch {
      // Non-blocking
    }
  }, []);

  const saveNotifyEmails = async (nextEmails, successMsg) => {
    setSavingEmails(true);
    try {
      const res = await api.put("/admin/inquiries/notification-emails", { emails: nextEmails });
      setNotifyEmails(Array.isArray(res?.emails) ? res.emails : nextEmails);
      toast.success(successMsg);
    } catch (err) {
      toast.error(err.message || "Could not update notification emails.");
    } finally {
      setSavingEmails(false);
    }
  };

  const handleAddNotifyEmail = async (e) => {
    e.preventDefault();
    const parts = newEmailInput
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (!parts.length) return;
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalid = parts.find((em) => !emailRe.test(em));
    if (invalid) {
      toast.error(`Invalid email address: ${invalid}`);
      return;
    }
    const merged = [...new Set([...notifyEmails, ...parts])];
    setNewEmailInput("");
    await saveNotifyEmails(merged, "Inquiry notification email added.");
  };

  const handleRemoveNotifyEmail = async (emailToRemove) => {
    const next = notifyEmails.filter((em) => em !== emailToRemove);
    await saveNotifyEmails(next, "Notification email removed.");
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/inquiries", {
        query: { status: filter === "ALL" ? "" : filter, page, limit: 25 },
      });
      const list = res?.items || (Array.isArray(res) ? res : []);
      setItems(list);
      setTotalPages(Math.max(1, res?.totalPages || res?.meta?.totalPages || 1));
      setTotalCount(res?.total ?? res?.meta?.total ?? list.length);
    } catch (err) {
      toast.error(err.message || "Could not load inquiries.");
    } finally {
      setLoading(false);
    }
  }, [filter, page, toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadNotifyEmails();
  }, [loadNotifyEmails]);

  const counts = useMemo(() => {
    const c = { ALL: items.length, NEW: 0, READ: 0, RESOLVED: 0 };
    items.forEach((item) => {
      const st = (item.status || "NEW").toUpperCase();
      if (st in c) c[st] += 1;
    });
    return c;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const haystack = [
        item.name || item.senderName,
        item.email || item.senderEmail,
        item.subject,
        item.message,
        item.internalNote,
        `#${item.id}`,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, search]);

  const updateInquiry = async (id, payload, successMessage) => {
    setBusyId(id);
    try {
      await api.patch(`/admin/inquiries/${id}`, payload);
      toast.success(successMessage);
      if (editingNoteId === id && payload.internalNote !== undefined) {
        setEditingNoteId(null);
        setNoteDraft("");
      }
      await load();
    } catch (err) {
      toast.error(err.message || "Could not update inquiry.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDeleteInquiry = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/inquiries/${deleteTarget.id}`);
      toast.success("Inquiry deleted from database.");
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err.message || "Could not delete inquiry.");
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyEmail = async (email) => {
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      toast.success("Email copied to clipboard.");
    } catch {
      toast.error("Could not copy email.");
    }
  };

  const startEditNote = (item) => {
    setEditingNoteId(item.id);
    setNoteDraft(item.internalNote || "");
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-chalk">Contact Form Inquiries</h2>
          <p className="mt-1 text-xs text-muted">
            Review visitor questions, reply directly by email, track resolution status, and leave internal team notes.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-sm border border-chalk/20 bg-board px-3 py-1.5 font-display text-xs text-chalk hover:border-tape disabled:opacity-50"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Inquiry Notification Email Recipients */}
      <div className="rounded-sm border border-tape/30 bg-board/90 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <BellRing className="mt-0.5 size-4 shrink-0 text-tape" />
            <div>
              <h3 className="font-display text-xs uppercase tracking-wider text-tape">
                New Inquiry Email Alerts
              </h3>
              <p className="mt-0.5 text-[11px] text-muted">
                Every address below automatically receives an email whenever someone submits the Contact Form.
              </p>
            </div>
          </div>
          <form onSubmit={handleAddNotifyEmail} className="flex w-full max-w-md items-center gap-2">
            <input
              type="email"
              value={newEmailInput}
              onChange={(e) => setNewEmailInput(e.target.value)}
              placeholder="Add notification email (e.g. team@gcettb.in)"
              disabled={savingEmails}
              className="min-w-0 flex-1 rounded-sm border border-chalk/20 bg-ink px-3 py-1.5 text-xs text-chalk placeholder:text-muted/70 focus:border-tape focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={savingEmails || !newEmailInput.trim()}
              className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-tape/60 bg-tape/15 px-3 py-1.5 font-display text-xs text-tape hover:bg-tape/25 disabled:opacity-50"
            >
              <Plus className="size-3.5" /> Add
            </button>
          </form>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {notifyEmails.length === 0 ? (
            <span className="text-[11px] italic text-muted">
              No alert emails configured yet — add an email above to receive instant alerts.
            </span>
          ) : (
            notifyEmails.map((em) => (
              <span
                key={em}
                className="inline-flex items-center gap-1.5 rounded-sm border border-chalk/20 bg-ink px-2.5 py-1 text-xs text-chalk"
              >
                <Mail className="size-3 text-tape" />
                <span>{em}</span>
                <button
                  type="button"
                  disabled={savingEmails}
                  onClick={() => handleRemoveNotifyEmail(em)}
                  title={`Remove ${em}`}
                  className="ml-0.5 rounded p-0.5 text-muted hover:bg-evidence/20 hover:text-evidence-glow disabled:opacity-40"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            key: "ALL",
            label: "In View",
            value: filter === "ALL" ? totalCount : counts.ALL,
            icon: Inbox,
            tone: "text-chalk",
          },
          {
            key: "NEW",
            label: "New / Unread",
            value: counts.NEW,
            icon: MessageSquareText,
            tone: "text-evidence-glow",
          },
          {
            key: "READ",
            label: "Read / Reviewing",
            value: counts.READ,
            icon: Eye,
            tone: "text-tape",
          },
          {
            key: "RESOLVED",
            label: "Resolved",
            value: counts.RESOLVED,
            icon: CheckCircle2,
            tone: "text-emerald-400",
          },
        ].map((stat) => {
          const Icon = stat.icon;
          const active = filter === stat.key;
          return (
            <button
              key={stat.key}
              type="button"
              onClick={() => {
                setFilter(stat.key);
                setPage(1);
              }}
              className={`rounded-sm border p-3.5 text-left transition ${
                active
                  ? "border-tape/60 bg-board shadow-sm"
                  : "border-chalk/10 bg-ink/80 hover:border-chalk/25"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-[11px] uppercase tracking-wider text-muted">
                  {stat.label}
                </span>
                <Icon className={`size-4 ${stat.tone}`} />
              </div>
              <p className={`mt-1.5 font-display text-2xl ${stat.tone}`}>{stat.value}</p>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-chalk/10 bg-board/80 p-3">
        <div className="flex flex-wrap gap-1.5">
          {["ALL", "NEW", "READ", "RESOLVED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setFilter(st);
                setPage(1);
              }}
              className={`rounded-sm border px-3 py-1 font-display text-xs transition ${
                filter === st
                  ? "border-evidence bg-evidence text-chalk"
                  : "border-chalk/15 bg-ink text-muted hover:text-chalk"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sender, subject, message..."
            className="w-full rounded-sm border border-chalk/15 bg-ink py-1.5 pl-8 pr-8 text-xs text-chalk placeholder:text-muted/70 focus:border-tape focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-chalk"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Inquiries List */}
      <div className="space-y-3">
        {loading && items.length === 0 ? (
          <div className="rounded-sm border border-chalk/10 bg-ink p-10 text-center text-sm text-muted">
            Loading inquiries...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-sm border border-chalk/10 bg-ink p-10 text-center">
            <Inbox className="mx-auto size-7 text-muted/60" />
            <p className="mt-2 font-display text-sm text-chalk">
              {search ? "No inquiries match your search." : "No inquiries in this view."}
            </p>
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="mt-2 text-xs text-tape hover:underline"
              >
                Clear search filter
              </button>
            )}
          </div>
        ) : (
          filteredItems.map((item) => {
            const status = (item.status || "NEW").toUpperCase();
            const meta = STATUS_META[status] || STATUS_META.NEW;
            const senderName = item.name || item.senderName || "Anonymous Visitor";
            const senderEmail = item.email || item.senderEmail || "";
            const isBusy = busyId === item.id;
            const isEditingNote = editingNoteId === item.id;

            const replyHref = senderEmail
              ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(senderEmail)}&su=${encodeURIComponent(
                  `Re: ${item.subject || "Moriarty 2K27 Inquiry"}`
                )}&body=${encodeURIComponent(
                  `Hi ${senderName},\n\nThank you for reaching out to MORIARTY 2K27.\n\n`
                )}`
              : "";

            return (
              <article
                key={item.id}
                className={`rounded-sm border border-chalk/15 border-l-2 ${meta.border} bg-ink p-4 transition hover:border-chalk/25`}
              >
                {/* Top Row: Identity, Subject, Status, Actions */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-tape/30 bg-board font-display text-xs text-tape">
                      {getInitials(senderName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-sm text-chalk">
                          {item.subject || "General Inquiry"}
                        </h3>
                        <span
                          className={`rounded-sm border px-1.5 py-0.5 font-display text-[10px] uppercase tracking-wider ${meta.badge}`}
                        >
                          {meta.label}
                        </span>
                        <span className="font-mono text-[11px] text-muted/70">#{item.id}</span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        <span className="font-medium text-chalk/85">{senderName}</span>
                        {senderEmail && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="size-3 text-tape/80" />
                            <span>{senderEmail}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyEmail(senderEmail)}
                              title="Copy email"
                              className="ml-0.5 rounded p-0.5 text-muted hover:bg-board hover:text-chalk"
                            >
                              <Copy className="size-3" />
                            </button>
                          </span>
                        )}
                        {item.createdAt && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted/80">
                            <Clock className="size-3" />
                            {formatDateTime(item.createdAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {replyHref && (
                      <a
                        href={replyHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Reply directly in Gmail"
                        className="inline-flex items-center gap-1 rounded-sm border border-tape/40 bg-tape/10 px-2.5 py-1 text-[11px] font-medium text-tape hover:bg-tape/20"
                      >
                        <Mail className="size-3" /> Reply in Gmail
                      </a>
                    )}

                    {status === "NEW" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateInquiry(item.id, { status: "READ" }, "Marked as Read.")}
                        className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-[11px] text-chalk/90 hover:border-tape disabled:opacity-50"
                      >
                        <Eye className="size-3" /> Mark Read
                      </button>
                    )}

                    {status !== "RESOLVED" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          updateInquiry(item.id, { status: "RESOLVED" }, "Marked as Resolved.")
                        }
                        className="inline-flex items-center gap-1 rounded-sm border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-3" /> Resolve
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => updateInquiry(item.id, { status: "READ" }, "Reopened inquiry.")}
                        className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-[11px] text-muted hover:border-tape hover:text-chalk disabled:opacity-50"
                      >
                        <RotateCcw className="size-3" /> Reopen
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        isEditingNote ? setEditingNoteId(null) : startEditNote(item)
                      }
                      className={`inline-flex items-center gap-1 rounded-sm border px-2.5 py-1 text-[11px] transition ${
                        isEditingNote || item.internalNote
                          ? "border-tape/50 bg-board text-tape"
                          : "border-chalk/15 text-muted hover:border-chalk/30 hover:text-chalk"
                      }`}
                    >
                      <StickyNote className="size-3" />
                      {item.internalNote ? "Edit Note" : "Add Note"}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      title="Delete inquiry from database"
                      onClick={() => setDeleteTarget(item)}
                      className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 bg-evidence/10 px-2 py-1 text-[11px] text-evidence-glow transition hover:border-evidence hover:bg-evidence/20 disabled:opacity-50"
                    >
                      <Trash2 className="size-3" /> Delete
                    </button>
                  </div>
                </div>

                {/* Message Body */}
                <div className="mt-3 rounded-sm border border-chalk/10 bg-board/60 p-3.5">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-chalk/90">
                    {item.message}
                  </p>
                </div>

                {/* Saved Internal Note Display */}
                {item.internalNote && !isEditingNote && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-sm border border-tape/25 bg-tape/5 px-3 py-2 text-xs">
                    <StickyNote className="mt-0.5 size-3.5 shrink-0 text-tape" />
                    <div className="min-w-0 flex-1">
                      <span className="font-display uppercase tracking-wider text-tape">
                        Internal Note:{" "}
                      </span>
                      <span className="whitespace-pre-wrap text-chalk/85">{item.internalNote}</span>
                    </div>
                  </div>
                )}

                {/* Inline Note Editor */}
                {isEditingNote && (
                  <div className="mt-3 space-y-2 rounded-sm border border-tape/30 bg-board p-3">
                    <label className="block font-display text-[11px] uppercase tracking-wider text-tape">
                      Internal Staff Note (only visible to admins)
                    </label>
                    <textarea
                      rows={2}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Add follow-up context, who replied, or resolution details..."
                      className="w-full rounded-sm border border-chalk/15 bg-ink p-2.5 text-xs text-chalk placeholder:text-muted/70 focus:border-tape focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(null);
                          setNoteDraft("");
                        }}
                        className="rounded-sm border border-chalk/15 px-3 py-1 text-xs text-muted hover:text-chalk"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          updateInquiry(
                            item.id,
                            { status, internalNote: noteDraft },
                            "Internal note saved."
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-sm bg-evidence px-3 py-1 font-display text-xs text-chalk transition hover:bg-evidence-glow disabled:opacity-50"
                      >
                        <Save className="mr-1 inline size-3.5" /> Save Note
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs text-chalk disabled:opacity-40"
          >
            <ChevronLeft className="size-4" /> Prev
          </button>
          <span className="font-display text-xs text-muted">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs text-chalk disabled:opacity-40"
          >
            Next <ChevronRight className="size-4" />
          </button>
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Inquiry"
      >
        {deleteTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-chalk/90">
              Permanently delete inquiry <strong className="text-chalk">#{deleteTarget.id}</strong> from{" "}
              <strong className="text-tape">{deleteTarget.name || deleteTarget.senderName || "Visitor"}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDeleteInquiry}
                className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
              >
                <Trash2 className="size-3.5" /> {deleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
