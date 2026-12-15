import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";

export default function InquiriesPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("ALL");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/inquiries", {
        query: { status: filter === "ALL" ? "" : filter },
      });
      setItems(res?.items || (Array.isArray(res) ? res : []));
    } catch (err) {
      toast.error(err.message || "Could not load inquiries.");
    }
  }, [filter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/admin/inquiries/${id}`, { status });
      toast.success(`Marked as ${status}`);
      load();
    } catch (err) {
      toast.error(err.message || "Could not update status.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-chalk">Contact Form Inquiries</h2>
        <div className="flex gap-2">
          {["ALL", "OPEN", "READ", "RESOLVED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-sm border px-3 py-1 font-display text-xs ${
                filter === st ? "border-evidence bg-evidence text-chalk" : "border-chalk/15 bg-ink text-muted"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <p className="rounded-sm border border-chalk/10 bg-ink p-8 text-center text-sm text-muted">
            No inquiries in this view.
          </p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="rounded-sm border border-chalk/15 bg-ink p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm text-chalk">{item.subject || "General Inquiry"}</p>
                  <p className="text-xs text-muted">
                    {item.name} ({item.email})
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {["READ", "RESOLVED"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateStatus(item.id, st)}
                      className="rounded-sm border border-chalk/20 px-2.5 py-1 text-[11px] text-tape hover:border-tape"
                    >
                      Mark {st}
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-sm text-chalk/85">{item.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
