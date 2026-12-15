import { useCallback, useEffect, useState } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

export default function SectionsAuditPanel() {
  const toast = useToast();
  const { siteSections } = useBootstrap();
  const [sections, setSections] = useState(siteSections || []);
  const [logs, setLogs] = useState([]);

  const load = useCallback(async () => {
    try {
      const [secRes, logRes] = await Promise.all([
        api.get("/superadmin/sections").catch(() => null),
        api.get("/superadmin/audit-logs", { query: { page: 1, limit: 30 } }).catch(() => []),
      ]);
      if (Array.isArray(secRes?.items || secRes)) {
        setSections(secRes.items || secRes);
      }
      setLogs(logRes?.items || (Array.isArray(logRes) ? logRes : []));
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const move = (idx, delta) => {
    const next = [...sections];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setSections(next.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const toggleVisible = (key) => {
    setSections((prev) =>
      prev.map((s) => (s.key === key ? { ...s, visible: s.visible === false } : s))
    );
  };

  const saveSections = async () => {
    try {
      await api.put("/superadmin/sections", { sections });
      toast.success("Landing section visibility & order saved.");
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
          {sections.map((s, idx) => (
            <div key={s.key} className="flex items-center justify-between rounded-sm border border-chalk/15 bg-ink px-4 py-2.5 text-sm">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={s.visible !== false}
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
          ))}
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
                    <td className="px-4 py-2.5 text-chalk">{l.actorEmail || l.actor}</td>
                    <td className="px-4 py-2.5 text-tape">{l.action}</td>
                    <td className="px-4 py-2.5 text-muted">{l.target || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
