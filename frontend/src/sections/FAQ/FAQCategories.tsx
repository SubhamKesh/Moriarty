import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import type { FaqCategory, FaqCategoryId } from "@/data/faqs";
import { pad2 } from "./utils";

type Props = {
  categories: FaqCategory[];
  counts: Record<FaqCategoryId, number>;
  activeId: FaqCategoryId;
  onSelect: (id: FaqCategoryId) => void;
};

/** Archival index dividers. Hangs off the right edge of the page on lg+, scrolls sideways on mobile. */
export default function FAQCategories({ categories, counts, activeId, onSelect }: Props) {
  const reduce = useReducedMotion();
  const listRef = useRef<HTMLUListElement>(null);

  // Keep the active tab in view on the horizontal (mobile) selector.
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !active || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({
      left: active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2,
      behavior: reduce ? "auto" : "smooth",
    });
  }, [activeId, reduce]);

  return (
    <nav aria-label="Case file index" className="relative z-20 lg:order-2 lg:w-48 lg:shrink-0 lg:pt-14">
      <ul
        ref={listRef}
        className="faq-noscrollbar relative flex items-end gap-1 overflow-x-auto px-1 pt-2 lg:flex-col lg:items-stretch lg:gap-2.5 lg:overflow-visible lg:px-0 lg:pt-0"
      >
        {categories.map((c, i) => {
          const active = c.id === activeId;
          return (
            <li key={c.id} className="shrink-0 lg:shrink">
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(c.id)}
                className={cn("faq-tab faq-paper", active && "faq-tab--active")}
              >
                <span className="flex items-baseline gap-2">
                  <span className="faq-red text-[0.7rem] tracking-[0.2em]">{pad2(i + 1)}</span>
                  <span className="text-[0.72rem] leading-tight tracking-[0.1em] sm:text-xs">{c.label}</span>
                </span>
                <span className="text-[0.62rem] tracking-[0.22em] opacity-70">
                  {pad2(counts[c.id])} QUESTIONS
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
