import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bold,
  Calendar,
  Check,
  Copy,
  Eye,
  Heading2,
  Italic,
  Link2,
  List,
  Power,
  Save,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { FormattedMarkdown } from "@/lib/textFormat";

function toLocalDatetimeValue(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDatetimeValue(localStr) {
  if (!localStr || !localStr.trim()) return null;
  const d = new Date(localStr);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export default function MaintenancePanel() {
  const toast = useToast();
  const { refresh: refreshBootstrap } = useBootstrap();
  const textareaRef = useRef(null);
  const dateInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [confirmEnable, setConfirmEnable] = useState(false);

  const [form, setForm] = useState({
    isEnabled: false,
    title: "Scheduled Maintenance",
    messageMd: "",
    expectedEndLocal: "",
    showLandingBanner: true,
    allowPublicSubpages: true,
    contactNote: "",
    updatedAt: null,
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/superadmin/maintenance");
      if (res) {
        setForm({
          isEnabled: Boolean(res.isEnabled),
          title: res.title || "Scheduled Maintenance",
          messageMd: res.messageMd || "",
          expectedEndLocal: toLocalDatetimeValue(res.expectedEndAt),
          showLandingBanner: res.showLandingBanner !== false,
          allowPublicSubpages: res.allowPublicSubpages !== false,
          contactNote: res.contactNote || "",
          updatedAt: res.updatedAt || null,
        });
      }
    } catch (err) {
      toast.error(err.message || "Failed to load maintenance settings.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const persist = async (nextState, successMessage) => {
    setSaving(true);
    try {
      const payload = {
        isEnabled: Boolean(nextState.isEnabled),
        title: nextState.title.trim(),
        messageMd: nextState.messageMd.trim(),
        expectedEndAt: fromLocalDatetimeValue(nextState.expectedEndLocal),
        showLandingBanner: Boolean(nextState.showLandingBanner),
        allowPublicSubpages: Boolean(nextState.allowPublicSubpages),
        contactNote: nextState.contactNote.trim() || null,
      };
      const updated = await api.put("/superadmin/maintenance", payload);
      setForm({
        isEnabled: Boolean(updated.isEnabled),
        title: updated.title || nextState.title,
        messageMd: updated.messageMd || nextState.messageMd,
        expectedEndLocal: toLocalDatetimeValue(updated.expectedEndAt),
        showLandingBanner: updated.showLandingBanner !== false,
        allowPublicSubpages: updated.allowPublicSubpages !== false,
        contactNote: updated.contactNote || "",
        updatedAt: updated.updatedAt || null,
      });
      setConfirmEnable(false);
      toast.success(successMessage);
      refreshBootstrap?.();
    } catch (err) {
      toast.error(err.message || "Failed to save maintenance settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleClick = () => {
    if (form.isEnabled) {
      persist({ ...form, isEnabled: false }, "Maintenance mode turned OFF. Portal is live.");
    } else {
      setConfirmEnable(true);
    }
  };

  const handleConfirmEnable = () => {
    persist(
      { ...form, isEnabled: true },
      "Maintenance mode turned ON. Only Super Admin has full access."
    );
  };

  const handleSaveContent = (e) => {
    e.preventDefault();
    persist(form, "Maintenance settings and message saved.");
  };

  const insertFormat = (prefix, suffix = "", placeholder = "text") => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? form.messageMd.length;
    const end = el.selectionEnd ?? form.messageMd.length;
    const selected = form.messageMd.slice(start, end) || placeholder;
    const next =
      form.messageMd.slice(0, start) + prefix + selected + suffix + form.messageMd.slice(end);
    setForm((prev) => ({ ...prev, messageMd: next }));
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  };

  const superAdminLoginUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/superadmin/login`
      : "https://moriarty.gcettb.in/superadmin/login";

  const copyBypassUrl = async () => {
    try {
      await navigator.clipboard.writeText(superAdminLoginUrl);
      setCopiedUrl(true);
      toast.success("Super Admin login URL copied.");
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      toast.error("Unable to copy URL.");
    }
  };

  if (loading) {
    return (
      <div className="rounded-sm border border-chalk/15 bg-board p-6 text-sm text-muted">
        Loading maintenance controls...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-2xl text-chalk">
            <Wrench className="size-5 text-tape" /> Maintenance Mode Control
          </h2>
          <p className="mt-1 text-xs text-muted">
            When enabled, normal visitors can view the landing page, while login, registration, and all
            User/Judge/Admin portals show your maintenance page. Only Super Admin keeps full access.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-display text-xs uppercase tracking-wider ${
              form.isEnabled
                ? "border-evidence bg-evidence/20 text-chalk"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            <span
              className={`size-2 rounded-full ${form.isEnabled ? "bg-evidence animate-pulse" : "bg-emerald-400"}`}
            />
            {form.isEnabled ? "Maintenance ON" : "Portal Live"}
          </span>

          <button
            type="button"
            disabled={saving}
            onClick={handleToggleClick}
            className={`inline-flex items-center gap-2 rounded-sm px-4 py-2 font-display text-xs uppercase tracking-wider transition disabled:opacity-50 ${
              form.isEnabled
                ? "border border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                : "bg-evidence text-chalk hover:opacity-90"
            }`}
          >
            <Power className="size-3.5" />
            {form.isEnabled ? "Turn OFF" : "Turn ON"}
          </button>
        </div>
      </div>

      {confirmEnable && !form.isEnabled && (
        <div className="rounded-sm border border-evidence/60 bg-[#1a0d0f] p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-tape" />
            <div className="flex-1 space-y-2 text-xs">
              <p className="font-display text-sm text-chalk">Enable Maintenance Mode Now?</p>
              <p className="text-muted">
                All active <strong className="text-chalk">User</strong>, <strong className="text-chalk">Judge</strong>,
                and <strong className="text-chalk">Admin</strong> sessions will be blocked on their next request, and
                public login/registration will display your maintenance page. Your Super Admin session remains active.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleConfirmEnable}
                  className={buttonClasses("primary", "text-xs")}
                >
                  {saving ? "Enabling..." : "Confirm & Enable Maintenance"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmEnable(false)}
                  className="rounded-sm border border-chalk/20 px-3 py-1.5 text-xs text-muted hover:text-chalk"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-sm border border-tape/30 bg-[#181409] px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-tape">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              <strong>Super Admin Recovery Login:</strong> If your session expires during maintenance, sign in at{" "}
              <code className="rounded bg-ink px-1.5 py-0.5 text-chalk">{superAdminLoginUrl}</code>
            </span>
          </div>
          <button
            type="button"
            onClick={copyBypassUrl}
            className="inline-flex items-center gap-1 rounded-sm border border-tape/40 px-2.5 py-1 text-[11px] text-tape hover:bg-tape hover:text-ink"
          >
            {copiedUrl ? <Check className="size-3" /> : <Copy className="size-3" />}
            {copiedUrl ? "Copied" : "Copy URL"}
          </button>
        </div>
      </div>

      <form onSubmit={handleSaveContent} className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-4 rounded-sm border border-chalk/15 bg-board p-5">
          <h3 className="font-display text-lg text-chalk">Configuration & Message</h3>

          <div>
            <label className="mb-1 block text-xs text-muted">Headline Title</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              maxLength={160}
              required
              className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              placeholder="Scheduled Maintenance"
            />
          </div>

          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs text-muted">Formatted Message (Markdown)</label>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  title="Heading"
                  onClick={() => insertFormat("\n## ", "\n", "Update Details")}
                  className="rounded-sm border border-chalk/15 bg-ink p-1.5 text-muted hover:text-chalk"
                >
                  <Heading2 className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Bold"
                  onClick={() => insertFormat("**", "**", "important notice")}
                  className="rounded-sm border border-chalk/15 bg-ink p-1.5 text-muted hover:text-chalk"
                >
                  <Bold className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Italic"
                  onClick={() => insertFormat("*", "*", "emphasis")}
                  className="rounded-sm border border-chalk/15 bg-ink p-1.5 text-muted hover:text-chalk"
                >
                  <Italic className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Bullet list"
                  onClick={() => insertFormat("\n- ", "", "List item")}
                  className="rounded-sm border border-chalk/15 bg-ink p-1.5 text-muted hover:text-chalk"
                >
                  <List className="size-3.5" />
                </button>
                <button
                  type="button"
                  title="Link"
                  onClick={() => insertFormat("[", "](https://moriarty.gcettb.in)", "link text")}
                  className="rounded-sm border border-chalk/15 bg-ink p-1.5 text-muted hover:text-chalk"
                >
                  <Link2 className="size-3.5" />
                </button>
              </div>
            </div>
            <textarea
              ref={textareaRef}
              rows={8}
              value={form.messageMd}
              onChange={(e) => setForm((prev) => ({ ...prev, messageMd: e.target.value }))}
              required
              className="w-full rounded-sm border border-chalk/20 bg-ink p-3 font-mono text-xs leading-relaxed text-chalk focus:border-tape focus:outline-none"
              placeholder="Write your maintenance message using **bold**, *italic*, headings (##), bullet lists (- item), and [links](https://...)."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-muted">
                Expected End Time (Optional Countdown)
              </label>
              <div className="relative flex items-center">
                <input
                  ref={dateInputRef}
                  type="datetime-local"
                  value={form.expectedEndLocal}
                  onChange={(e) => setForm((prev) => ({ ...prev, expectedEndLocal: e.target.value }))}
                  style={{ colorScheme: "dark" }}
                  className="w-full rounded-sm border border-chalk/20 bg-ink py-2 pl-3 pr-10 text-xs text-chalk focus:border-tape focus:outline-none [&::-webkit-calendar-picker-indicator]:pointer-events-none [&::-webkit-calendar-picker-indicator]:opacity-0"
                />
                <button
                  type="button"
                  title="Pick date & time"
                  aria-label="Open date and time picker"
                  onClick={() => {
                    dateInputRef.current?.showPicker?.();
                    dateInputRef.current?.focus();
                  }}
                  className="absolute right-1.5 inline-flex items-center justify-center rounded-sm border border-tape/50 bg-tape/15 p-1 text-tape transition hover:bg-tape hover:text-ink"
                >
                  <Calendar className="size-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted">Support / Contact Note (Optional)</label>
              <input
                type="text"
                value={form.contactNote}
                onChange={(e) => setForm((prev) => ({ ...prev, contactNote: e.target.value }))}
                maxLength={255}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-chalk focus:border-tape focus:outline-none"
                placeholder="For urgent team queries, email us below."
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-chalk/10 pt-3 text-xs">
            <label className="flex items-center gap-2.5 text-chalk">
              <input
                type="checkbox"
                checked={form.showLandingBanner}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, showLandingBanner: e.target.checked }))
                }
                className="accent-evidence"
              />
              Show a notice banner at the top of the Landing Page during maintenance
            </label>

            <label className="flex items-center gap-2.5 text-chalk">
              <input
                type="checkbox"
                checked={form.allowPublicSubpages}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, allowPublicSubpages: e.target.checked }))
                }
                className="accent-evidence"
              />
              Keep public info subpages accessible (/faq, /notices, /gallery, /terms, /how-to-reach)
            </label>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-muted">
              {form.updatedAt ? `Last updated: ${new Date(form.updatedAt).toLocaleString()}` : ""}
            </span>
            <button
              type="submit"
              disabled={saving}
              className={buttonClasses("primary", "inline-flex items-center gap-2 text-xs")}
            >
              <Save className="size-3.5" />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>

        <div className="space-y-3 rounded-sm border border-chalk/15 bg-board p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-lg text-chalk">
              <Eye className="size-4 text-tape" /> Live Visitor Preview
            </h3>
            <span className="text-[11px] text-muted">How blocked routes render</span>
          </div>

          <div className="rounded-sm border border-chalk/15 bg-ink p-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-sm border border-tape/40 bg-tape/10 text-tape">
                <Wrench className="size-4" />
              </span>
              <div>
                <p className="font-display text-[10px] uppercase tracking-[0.22em] text-tape">
                  Portal Maintenance Mode
                </p>
                <p className="font-display text-xl text-chalk">
                  {form.title || "Scheduled Maintenance"}
                </p>
              </div>
            </div>

            <div className="mt-5 border-t border-chalk/10 pt-5 text-sm text-chalk/90">
              <FormattedMarkdown text={form.messageMd} />
            </div>

            {form.expectedEndLocal && (
              <div className="mt-4 rounded-sm border border-tape/30 bg-board px-3 py-2 text-xs text-tape">
                Countdown active until{" "}
                <strong className="text-chalk">
                  {new Date(form.expectedEndLocal).toLocaleString()}
                </strong>
              </div>
            )}

            {form.contactNote && (
              <p className="mt-4 rounded-sm border border-chalk/10 bg-board px-3 py-2 text-xs text-muted">
                {form.contactNote}
              </p>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
