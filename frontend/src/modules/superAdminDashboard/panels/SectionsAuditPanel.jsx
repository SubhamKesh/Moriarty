import { useCallback, useEffect, useState } from "react";
import { Search, Eye, Trash2 } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { MODULAR_ADMIN_SECTIONS } from "@/lib/constants";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

function formatTimestamp(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? String(ts) : d.toLocaleString();
}

export default function SectionsAuditPanel() {
  const toast = useToast();
  const { siteSections, refresh } = useBootstrap();
  const [sections, setSections] = useState(siteSections || []);
  const [savingSections, setSavingSections] = useState(false);

  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [actorFilter, setActorFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [inspectLog, setInspectLog] = useState(null);
  const [deleteLogTarget, setDeleteLogTarget] = useState(null); // null | { mode: "single", log } | { mode: "all" }
  const [deletingLog, setDeletingLog] = useState(false);

  const loadSections = useCallback(async () => {
    try {
      const secRes = await api.get("/superadmin/sections");
      const list = Array.isArray(secRes?.items || secRes) ? (secRes.items || secRes) : [];
      if (list.length > 0) {
        setSections(
          list.map((s, i) => ({
            ...s,
            isVisible: s.isVisible ?? s.visible ?? true,
            visible: s.isVisible ?? s.visible ?? true,
            sortOrder: s.sortOrder ?? s.order ?? i + 1,
            order: s.sortOrder ?? s.order ?? i + 1,
          }))
        );
      }
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const logRes = await api.get("/superadmin/audit-logs", {
        query: {
          page: auditPage,
          limit: 30,
          actorEmail: actorFilter.trim() || undefined,
          action: actionFilter.trim() || undefined,
          sectionKey: sectionFilter || undefined,
        },
      });
      setLogs(logRes?.items || (Array.isArray(logRes) ? logRes : []));
      setAuditTotalPages(Math.max(1, logRes?.totalPages || logRes?.meta?.totalPages || 1));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingLogs(false);
    }
  }, [auditPage, actorFilter, actionFilter, sectionFilter, toast]);

  useEffect(() => {
    loadSections();
  }, [loadSections]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const confirmDeleteLog = async () => {
    if (!deleteLogTarget || deletingLog) return;
    setDeletingLog(true);
    try {
      if (deleteLogTarget.mode === "all") {
        await api.delete("/superadmin/audit-logs");
        toast.success("All audit logs cleared from database.");
        setInspectLog(null);
        setAuditPage(1);
      } else {
        await api.delete(`/superadmin/audit-logs/${deleteLogTarget.log.id}`);
        toast.success("Audit log entry deleted.");
        if (inspectLog?.id === deleteLogTarget.log.id) setInspectLog(null);
      }
      setDeleteLogTarget(null);
      await loadLogs();
    } catch (err) {
      toast.error(err.message || "Could not delete audit log.");
    } finally {
      setDeletingLog(false);
    }
  };

  const toggleVisible = (key) => {
    setSections((prev) =>
      prev.map((s) => {
        if (s.key !== key) return s;
        const nextVis = !(s.isVisible ?? s.visible ?? true);
        return { ...s, isVisible: nextVis, visible: nextVis };
      })
    );
  };

  const saveSections = async () => {
    if (savingSections) return;
    setSavingSections(true);
    try {
      const payload = sections.map((s, i) => ({
        key: s.key,
        isVisible: s.isVisible ?? s.visible ?? true,
        sortOrder: s.sortOrder ?? s.order ?? i + 1,
      }));
      await api.put("/superadmin/sections", { sections: payload });
      toast.success("Landing section visibility saved.");
      refresh?.();
      loadLogs();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSections(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl text-chalk">Landing Section Visibility</h2>
            <p className="mt-0.5 text-xs text-muted">
              Toggle which landing page sections are shown to visitors.
            </p>
          </div>
          <button
            type="button"
            disabled={savingSections}
            onClick={saveSections}
            className={buttonClasses("primary", "text-xs disabled:opacity-50")}
          >
            {savingSections ? "Saving..." : "Save Visibility"}
          </button>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {sections.map((s) => {
            const checked = Boolean(s.isVisible ?? s.visible ?? true);
            return (
              <label
                key={s.key}
                className="flex cursor-pointer items-center justify-between rounded-sm border border-chalk/15 bg-ink px-4 py-2.5 text-sm transition hover:border-tape/40"
              >
                <span className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleVisible(s.key)}
                    className="accent-evidence"
                  />
                  <span className="text-chalk">{s.label || s.key}</span>
                </span>
                <span
                  className={`rounded-sm border px-2 py-0.5 font-display text-[10px] uppercase ${
                    checked
                      ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-300"
                      : "border-chalk/15 bg-board text-muted"
                  }`}
                >
                  {checked ? "Visible" : "Hidden"}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl text-chalk">Audit Logs</h3>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setDeleteLogTarget({ mode: "all" })}
              className="inline-flex items-center gap-1.5 rounded-sm border border-evidence/50 bg-evidence/10 px-3 py-1.5 font-display text-xs text-evidence-glow transition hover:border-evidence hover:bg-evidence/20"
            >
              <Trash2 className="size-3.5" /> Clear All Logs
            </button>
          )}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-3.5 text-muted" />
            <input
              type="search"
              value={actorFilter}
              onChange={(e) => {
                setActorFilter(e.target.value);
                setAuditPage(1);
              }}
              placeholder="Filter by actor email..."
              className="w-full rounded-sm border border-chalk/20 bg-ink py-2 pl-8 pr-3 text-xs text-chalk"
            />
          </div>
          <input
            type="search"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setAuditPage(1);
            }}
            placeholder="Exact action (e.g. APPROVE_PAYMENT)"
            className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-chalk"
          />
          <select
            value={sectionFilter}
            onChange={(e) => {
              setSectionFilter(e.target.value);
              setAuditPage(1);
            }}
            className="rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-xs text-chalk"
          >
            <option value="">All Sections</option>
            {MODULAR_ADMIN_SECTIONS.map((sec) => (
              <option key={sec.key} value={sec.key}>
                {sec.short}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto rounded-sm border border-chalk/15">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-chalk/15 bg-ink font-display uppercase text-tape">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chalk/10 bg-board">
              {loadingLogs ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">Loading audit logs...</td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">No audit logs found.</td>
                </tr>
              ) : (
                logs.map((l) => {
                  const hasDetails = Boolean(l.beforeSnapshot || l.afterSnapshot || l.ipAddress);
                  return (
                    <tr key={l.id} className="hover:bg-ink/30">
                      <td className="px-4 py-2.5 whitespace-nowrap text-muted">{formatTimestamp(l.createdAt)}</td>
                      <td className="px-4 py-2.5 text-chalk">{l.actorEmail || l.actor || "—"}</td>
                      <td className="px-4 py-2.5 font-mono text-tape">{l.action}</td>
                      <td className="px-4 py-2.5 text-muted">{l.target || "—"}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {hasDetails && (
                            <button
                              type="button"
                              onClick={() => setInspectLog(l)}
                              className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2 py-1 text-[11px] text-chalk hover:border-tape"
                            >
                              <Eye className="size-3" /> View
                            </button>
                          )}
                          <button
                            type="button"
                            title="Delete audit log entry"
                            onClick={() => setDeleteLogTarget({ mode: "single", log: l })}
                            className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 bg-evidence/10 px-2 py-1 text-[11px] text-evidence-glow transition hover:border-evidence hover:bg-evidence/20"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {auditTotalPages > 1 && (
          <div className="flex justify-center gap-3 text-xs">
            <button type="button" disabled={auditPage <= 1} onClick={() => setAuditPage((p) => p - 1)} className="rounded-sm border border-chalk/20 px-3 py-1 disabled:opacity-40">
              Prev
            </button>
            <span className="py-1 text-muted">Page {auditPage} / {auditTotalPages}</span>
            <button type="button" disabled={auditPage >= auditTotalPages} onClick={() => setAuditPage((p) => p + 1)} className="rounded-sm border border-chalk/20 px-3 py-1 disabled:opacity-40">
              Next
            </button>
          </div>
        )}
      </div>

      <Modal open={Boolean(inspectLog)} onClose={() => setInspectLog(null)} title="Audit Log Details">
        {inspectLog && (
          <div className="max-h-[75vh] space-y-3 overflow-y-auto text-xs">
            <div className="grid gap-1.5 rounded-sm border border-chalk/10 bg-ink p-3 sm:grid-cols-2">
              <p className="text-muted">Timestamp: <span className="text-chalk">{formatTimestamp(inspectLog.createdAt)}</span></p>
              <p className="text-muted">Actor: <span className="text-chalk">{inspectLog.actorEmail || "—"}</span></p>
              <p className="text-muted">Action: <span className="font-mono text-tape">{inspectLog.action}</span></p>
              <p className="text-muted">IP Address: <span className="font-mono text-chalk">{inspectLog.ipAddress || "—"}</span></p>
            </div>
            {inspectLog.beforeSnapshot && (
              <div>
                <p className="mb-1 font-display uppercase text-muted">Before</p>
                <pre className="overflow-x-auto rounded-sm border border-chalk/10 bg-ink p-3 font-mono text-[11px] text-chalk/85">
                  {JSON.stringify(inspectLog.beforeSnapshot, null, 2)}
                </pre>
              </div>
            )}
            {inspectLog.afterSnapshot && (
              <div>
                <p className="mb-1 font-display uppercase text-tape">After</p>
                <pre className="overflow-x-auto rounded-sm border border-chalk/10 bg-ink p-3 font-mono text-[11px] text-chalk/85">
                  {JSON.stringify(inspectLog.afterSnapshot, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deleteLogTarget)}
        onClose={() => !deletingLog && setDeleteLogTarget(null)}
        title={deleteLogTarget?.mode === "all" ? "Clear All Audit Logs" : "Delete Audit Log Entry"}
      >
        {deleteLogTarget && (
          <div className="space-y-4 text-sm">
            {deleteLogTarget.mode === "all" ? (
              <p className="text-chalk/90">
                Permanently delete <strong className="text-chalk">all audit log records</strong> from the database? This cannot be undone.
              </p>
            ) : (
              <p className="text-chalk/90">
                Permanently delete audit log <strong className="font-mono text-tape">#{deleteLogTarget.log.id}</strong> ({deleteLogTarget.log.action})?
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingLog}
                onClick={() => setDeleteLogTarget(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingLog}
                onClick={confirmDeleteLog}
                className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
              >
                <Trash2 className="size-3.5" /> {deletingLog ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
