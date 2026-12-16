import { useCallback, useEffect, useState } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function SectionsAuditPanel() {
  const toast = useToast();
  const { siteSections, refresh } = useBootstrap();
  const [sections, setSections] = useState(siteSections || []);
  const [logs, setLogs] = useState([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);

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
    try {
      const logRes = await api.get("/superadmin/audit-logs", {
        query: { page: auditPage, limit: 30 },
      });
      setLogs(logRes?.items || (Array.isArray(logRes) ? logRes : []));
      setAuditTotalPages(Math.max(1, logRes?.totalPages || logRes?.meta?.totalPages || 1));
    } catch (err) {
      toast.error(err.message);
    }
  }, [auditPage, toast]);

  useEffect(() => {
    loadSections();
  }, [loadSections]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const move = (idx, delta) => {
    const next = [...sections];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setSections(next.map((s, i) => ({ ...s, sortOrder: i + 1, order: i + 1 })));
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
    try {
      const payload = sections.map((s, i) => ({
        key: s.key,
        isVisible: s.isVisible ?? s.visible ?? true,
        sortOrder: i + 1,
      }));
      await api.put("/superadmin/sections", { sections: payload });
      toast.success("Landing section visibility & order saved.");
      refresh?.();
      loadLogs();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-chalk">Landing Section Visibility & Order</h2>
          <button type="button" onClick={saveSections} className={buttonClasses("primary", "text-xs")}>
            Save Layout
          </button>
        </div>
        <div className="space-y-2">
          {sections.map((s, idx) => {
            const checked = s.isVisible ?? s.visible ?? true;
            return (
              <div key={s.key} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink px-4 py-2.5 text-sm">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={Boolean(checked)}
                    onChange={() => toggleVisible(s.key)}
                    className="accent-evidence"
                  />
                  <span>{s.label || s.key}</span>
                </label>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => move(idx, -1)} className="rounded-sm border border-chalk/20 p-1 text-muted hover:text-chalk">
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button type="button" onClick={() => move(idx, 1)} className="rounded-sm border border-chalk/20 p-1 text-muted hover:text-chalk">
                    <ArrowDown className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="font-display text-xl text-chalk">Audit Logs</h3>
        <div className="overflow-x-auto rounded-sm border border-chalk/15">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-chalk/15 bg-ink font-display uppercase text-tape">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chalk/10 bg-board">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-muted">No audit logs yet.</td>
                </tr>
              ) : (
                logs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 text-muted">{l.createdAt}</td>
                    <td className="px-4 py-2.5 text-chalk">{l.actorEmail || l.actor || "—"}</td>
                    <td className="px-4 py-2.5 text-tape">{l.action}</td>
                    <td className="px-4 py-2.5 text-muted">{l.target || "—"}</td>
                  </tr>
                ))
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
    </div>
  );
}
