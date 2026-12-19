import { useEffect, useRef, useState } from "react";
import { inputBorderClass } from "@/components/ui/FieldError";

export default function SuggestionInput({
  value,
  onChange,
  suggestions = [],
  loading = false,
  placeholder = "",
  hasError = false,
  allowCustomFallback = true,
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const trimmed = String(value || "").trim();
  const hasExactMatch = suggestions.some((s) => s.toLowerCase() === trimmed.toLowerCase());
  const showPanel = open && trimmed.length > 0 && !hasExactMatch;

  useEffect(() => {
    setActiveIndex(-1);
  }, [value, suggestions.length]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const pick = (text) => {
    onChange(text);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (!showPanel || suggestions.length === 0) {
      if (e.key === "Escape") setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      pick(suggestions[activeIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        className={`w-full rounded-sm border ${inputBorderClass(hasError)} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none`}
      />

      {showPanel && (
        <div className="mt-1.5 rounded-sm border border-[#c8b183]/30 bg-[#121114] p-2 shadow-xl">
          {suggestions.length > 0 ? (
            <>
              <p className="mb-1.5 px-1 text-[10px] uppercase tracking-wider text-muted">
                Suggestions — click to add{loading ? " (searching more...)" : ""}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((item, idx) => (
                  <button
                    key={item}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(item);
                    }}
                    className={`rounded-sm border px-2.5 py-1 text-left text-xs transition ${
                      idx === activeIndex
                        ? "border-tape bg-tape/20 text-chalk"
                        : "border-chalk/15 bg-board text-chalk/90 hover:border-tape/60 hover:text-tape"
                    }`}
                  >
                    + {item}
                  </button>
                ))}
              </div>
            </>
          ) : loading ? (
            <p className="px-1 py-1 text-xs text-muted">Searching suggestions...</p>
          ) : (
            allowCustomFallback && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(trimmed);
                }}
                className="w-full rounded-sm border border-dashed border-chalk/20 bg-board/60 px-2.5 py-1.5 text-left text-xs text-muted hover:border-tape/50 hover:text-chalk"
              >
                No match found — keep <strong className="text-tape">"{trimmed}"</strong>
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
