import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CircleCheck, TriangleAlert, Info, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message, type = "info", duration = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      if (duration > 0) {
        window.setTimeout(() => remove(id), duration);
      }
    },
    [remove]
  );

  const api = useMemo(
    () => ({
      success: (m) => push(m, "success"),
      error: (m) => push(m, "error", 6000),
      info: (m) => push(m, "info"),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
        {toasts.map((t) => {
          const Icon =
            t.type === "success" ? CircleCheck : t.type === "error" ? TriangleAlert : Info;
          const border =
            t.type === "success"
              ? "border-emerald-500/50 bg-[#101c16]"
              : t.type === "error"
                ? "border-evidence/70 bg-[#230c0e]"
                : "border-[#c8b183]/40 bg-[#17120f]";
          return (
            <div
              key={t.id}
              role="status"
              className={`flex items-start gap-3 rounded-sm border px-4 py-3 text-sm text-chalk shadow-lg ${border}`}
            >
              <Icon className="mt-0.5 size-4 shrink-0 text-tape" />
              <p className="flex-1">{t.message}</p>
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => remove(t.id)}
                className="text-muted hover:text-chalk"
              >
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

const NOOP_TOAST = { success: () => {}, error: () => {}, info: () => {} };

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return NOOP_TOAST;
  }
  return ctx;
}
