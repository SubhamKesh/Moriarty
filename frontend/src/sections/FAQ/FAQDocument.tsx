import { useEffect, useRef, type MouseEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ChevronLeft, ChevronRight, FolderX } from "lucide-react";
import { faqCategories, faqs, type FaqCategoryId } from "@/data/faqs";
import { FAQSeal, FAQStamp } from "./FAQDecor";
import FAQCategories from "./FAQCategories";
import FAQQuestion from "./FAQQuestion";
import FAQEnd from "./FAQEnd";
import FAQNavigation from "./FAQNavigation";
import { pad2 } from "./utils";

type Props = {
  index: number;
  direction: 1 | -1;
  onGo: (index: number) => void;
  onClose: () => void;
};

const total = faqs.length;
const counts = Object.fromEntries(
  faqCategories.map((c) => [c.id, faqs.filter((f) => f.category === c.id).length]),
) as Record<FaqCategoryId, number>;
const starts = faqCategories.map((c) => faqs.findIndex((f) => f.category === c.id));

const meta = [
  ["Document type:", "PARTICIPANT INFORMATION"],
  ["Access level:", "PUBLIC"],
  ["File reference:", "FAQ-001"],
] as const;

export default function FAQDocument({ index, direction, onGo, onClose }: Props) {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  const isEnd = index >= total;
  const item = faqs[Math.min(index, total - 1)];
  const category = faqCategories.find((c) => c.id === item.category) ?? faqCategories[0];
  const inCategory = faqs.filter((f) => f.category === item.category);
  const position = inCategory.findIndex((f) => f.id === item.id) + 1;

  const selectCategory = (id: FaqCategoryId) => onGo(faqs.findIndex((f) => f.category === id));

  // Only turn pages when clicking the explicit left or right page-turning zones
  const handleLeftZoneClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (index > 0) onGo(index - 1);
  };

  const handleRightZoneClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!isEnd) onGo(index + 1);
  };

  return (
    <motion.div
      ref={rootRef}
      tabIndex={-1}
      role="region"
      aria-label="FAQ case file"
      className="faq-doc-wrap outline-none"
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.25 } }}
      transition={{ duration: reduce ? 0 : 0.45, ease: "easeOut" }}
    >
      <p className="sr-only" aria-live="polite">
        {isEnd
          ? "End of document. All participant information reviewed."
          : `Question ${index + 1} of ${total}: ${item.question}`}
      </p>

      <div className="mb-4 flex items-center justify-between gap-4">
        <button type="button" onClick={onClose} className="faq-close">
          <ArrowLeft aria-hidden="true" size={16} />
          <span>Close file</span>
        </button>
        <p className="hidden font-display text-[0.7rem] uppercase tracking-[0.26em] text-muted lg:block">
          Click left/right page edge, scroll, or use ← →
        </p>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-start">
        <FAQCategories
          categories={faqCategories}
          counts={counts}
          activeId={item.category}
          onSelect={selectCategory}
        />

        <div className="faq-doc-shadow relative z-10 min-w-0 flex-1 lg:order-1">
          <article aria-labelledby="faq-doc-title" className="faq-paper faq-doc-paper faq-doc-pad relative">
            <div aria-hidden="true" className="faq-border" />
            <span aria-hidden="true" className="faq-corner faq-corner--tl" />
            <span aria-hidden="true" className="faq-corner faq-corner--tr" />
            <span aria-hidden="true" className="faq-corner faq-corner--bl" />

            <header>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <FAQSeal className="faq-seal-ink faq-doc-seal shrink-0" />
                  <p className="faq-ink font-display text-[0.68rem] uppercase leading-snug tracking-[0.18em] sm:text-sm sm:tracking-[0.24em]">
                    Moriarty Intelligence Department
                  </p>
                </div>
                <div className="hidden sm:block">
                  <FAQStamp />
                </div>
              </div>

              <h2 id="faq-doc-title" className="faq-doc-title faq-ink font-display uppercase tracking-wide">
                Frequently Asked Questions
              </h2>

              <dl className="faq-meta mt-3 grid gap-x-6 gap-y-1 lg:grid-cols-3">
                {meta.map(([k, v]) => (
                  <div key={k} className="flex flex-wrap gap-x-2">
                    <dt className="opacity-65">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <hr className="faq-rule" />
            </header>

            {/* Page content area with explicit left/right page-turn zones */}
            <div className="faq-qwrap">
              <button
                type="button"
                aria-label="Turn to previous page"
                disabled={index <= 0}
                onClick={handleLeftZoneClick}
                className="faq-turn-zone faq-turn-zone--prev"
              >
                <span className="faq-turn-cue" aria-hidden="true">
                  <ChevronLeft size={16} />
                </span>
              </button>

              <button
                type="button"
                aria-label="Turn to next page"
                disabled={isEnd}
                onClick={handleRightZoneClick}
                className="faq-turn-zone faq-turn-zone--next"
              >
                <span className="faq-turn-cue" aria-hidden="true">
                  <ChevronRight size={16} />
                </span>
              </button>

              <div className="faq-page-body">
                <AnimatePresence mode="wait" custom={direction} initial={false}>
                  {isEnd ? (
                    <FAQEnd key="end" direction={direction} onClose={onClose} />
                  ) : (
                    <FAQQuestion
                      key={item.id}
                      item={item}
                      category={category}
                      position={position}
                      categoryCount={inCategory.length}
                      direction={direction}
                    />
                  )}
                </AnimatePresence>
              </div>
            </div>

            <FAQNavigation
              index={index}
              total={total}
              boundaries={starts.slice(1)}
              onPrev={() => onGo(index - 1)}
              onNext={() => onGo(index + 1)}
            />

            {/* Clearly accessible CLOSE FILE button beneath every opened FAQ page */}
            <div className="faq-page-close-bar">
              <button
                type="button"
                onClick={onClose}
                className="faq-page-close-btn"
                aria-label="Close case file and return to closed folder"
              >
                <FolderX aria-hidden="true" size={16} />
                <span>Close File</span>
              </button>
            </div>

            <p className="faq-ink-soft mt-4 flex items-center justify-between font-display text-[0.62rem] uppercase tracking-[0.26em]">
              <span>FAQ-001 · {isEnd ? "END" : `Q${pad2(item.number)}`}</span>
              <span>
                Page {pad2(index + 1)} of {pad2(total + 1)}
              </span>
            </p>

            <span aria-hidden="true" className="faq-fold" />
          </article>
        </div>
      </div>
    </motion.div>
  );
}