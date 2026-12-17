import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/lib/apiClient";
import { useToast } from "@/components/ui/Toast";

export default function InquiriesPanel() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(async () => {
    try {
      const res = await api.get("/admin/inquiries", {
        query: { status: filter === "ALL" ? "" : filter, page, limit: 25 },
      });
      setItems(res?.items || (Array.isArray(res) ? res : []));
      setTotalPages(Math.max(1, res?.totalPages || res?.meta?.totalPages || 1));
    } catch (err) {
      toast.error(err.message || "Could not load inquiries.");
    }
  }, [filter, page, toast]);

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
          {["ALL", "NEW", "READ", "RESOLVED"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setFilter(st);
                setPage(1);
              }}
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
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm text-chalk">{item.subject || "General Inquiry"}</p>
                    <span className="rounded-sm border border-chalk/15 px-1.5 py-0.5 text-[10px] uppercase text-tape">
                      {item.status || "NEW"}
                    </span>
                  </div>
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

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs disabled:opacity-40">
            <ChevronLeft className="size-4" /> Prev
          </button>
          <span className="font-display text-xs text-muted">Page {page} of {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1 text-xs disabled:opacity-40">
            Next <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
