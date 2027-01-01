import { useEffect, useRef, useState } from "react";
import { Gift } from "lucide-react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { useBootstrap } from "@/context/BootstrapContext";
import "./swags.css";

const AUTO_SCROLL_MS = 2500;

export default function Swags() {
  const { swags = [] } = useBootstrap();
  const items = Array.isArray(swags) ? swags : [];

  const [step, setStep] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document === "undefined" ? true : !document.hidden
  );
  const touchStartRef = useRef({ x: null, y: null });
  const mouseStartXRef = useRef(null);
  const wheelLockRef = useRef(0);

  const count = items.length;
  const at = (i) => items[((i % count) + count) % count];

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || dragging || !tabVisible) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setStep((s) => s + 1);
    }, AUTO_SCROLL_MS);

    return () => window.clearTimeout(timer);
  }, [count, paused, dragging, tabVisible, step]);

  // 1. Mobile Touch Swipe
  const handleTouchStart = (e) => {
    if (count < 2 || !e.touches.length) return;
    setPaused(true);
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchMove = (e) => {
    if (touchStartRef.current.x === null || !e.touches.length) return;
    const diffX = e.touches[0].clientX - touchStartRef.current.x;
    const diffY = e.touches[0].clientY - touchStartRef.current.y;

    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 10) {
      if (e.cancelable) e.preventDefault();
    }
  };

  const handleTouchEnd = (e) => {
    setPaused(false);
    if (touchStartRef.current.x === null || count < 2 || !e.changedTouches.length) return;
    const diffX = e.changedTouches[0].clientX - touchStartRef.current.x;
    const diffY = e.changedTouches[0].clientY - touchStartRef.current.y;

    if (Math.abs(diffX) > Math.abs(diffY) && Math.abs(diffX) > 30) {
      setStep((s) => s + (diffX < 0 ? 1 : -1));
    }

    touchStartRef.current = { x: null, y: null };
  };

  const handleTouchCancel = () => {
    touchStartRef.current = { x: null, y: null };
    setPaused(false);
  };

  // 2. Desktop Mouse Drag
  const handleMouseDown = (e) => {
    if (count < 2) return;
    mouseStartXRef.current = e.clientX;
    setDragging(true);
  };

  const handleMouseUp = (e) => {
    if (mouseStartXRef.current === null || count < 2) return;
    const diffX = e.clientX - mouseStartXRef.current;

    if (Math.abs(diffX) > 35) {
      setStep((s) => s + (diffX < 0 ? 1 : -1));
    }

    mouseStartXRef.current = null;
    setDragging(false);
  };

  const handleMouseEnter = () => {
    setPaused(true);
  };

  const handleMouseLeave = () => {
    mouseStartXRef.current = null;
    setDragging(false);
    setPaused(false);
  };

  // 3. Trackpad Horizontal Scroll
  const handleWheel = (e) => {
    if (count < 2 || Math.abs(e.deltaX) < 30) return;
    e.preventDefault();

    const now = Date.now();
    if (now - wheelLockRef.current < 550) return;
    wheelLockRef.current = now;

    setStep((s) => s + (e.deltaX > 0 ? 1 : -1));
  };

  const slots = count > 1 ? [-2, -1, 0, 1, 2] : [0];
  const activeItem = count > 0 ? at(step) : null;

  return (
    <section id="swags" className="relative scroll-mt-16 overflow-x-clip bg-board py-20 md:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_45%_at_80%_20%,rgba(143,29,34,0.22),transparent_70%)]"
      />
      <Container>
        <div className="relative">
          <SectionHeading
            title="Swags and Benefits"
            subtitle={
              count
                ? "Limited-edition Moriarty 2K27 merchandise & participant takeaways."
                : "Exclusive Moriarty 2K27 merchandise & participant takeaways."
            }
          />

          {count === 0 ? (
            <div className="mx-auto mt-10 max-w-2xl rounded-sm border border-[#c8b183]/25 bg-[linear-gradient(155deg,#24080b_0%,#120608_60%,#0a0607_100%)] p-8 text-center shadow-[0_22px_50px_-16px_rgba(0,0,0,0.85)] md:p-12">
              <div className="mx-auto grid size-12 place-items-center rounded-full border border-[#c8b183]/35 bg-[#c8b183]/10 text-[#c8b183]">
                <Gift className="size-5" aria-hidden="true" />
              </div>
              <div className="my-6">
                <p className="swag-soon font-display">Coming Soon</p>
              </div>
            </div>
          ) : (
            <div className="mt-10">
              <div
                className={`swag-stage ${dragging ? "is-dragging" : ""}`}
                tabIndex={0}
                aria-label="Swags carousel. Auto-advances; swipe left or right to browse."
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onTouchCancel={handleTouchCancel}
                onMouseEnter={handleMouseEnter}
                onMouseDown={handleMouseDown}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseLeave}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                onWheel={handleWheel}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") setStep((s) => s + 1);
                  if (e.key === "ArrowLeft") setStep((s) => s - 1);
                }}
              >
                {slots.map((pos) => {
                  const virtualIndex = step + pos;
                  const item = at(virtualIndex);
                  return (
                    <figure
                      key={virtualIndex}
                      className="swag-card"
                      data-pos={pos}
                      aria-hidden={pos !== 0}
                    >
                      <img src={item.imageUrl} alt={item.name} draggable={false} />
                    </figure>
                  );
                })}
              </div>

              {count > 1 && (
                <p className="mt-3 text-center font-display text-[11px] uppercase tracking-[0.22em] text-[#c8b183]/70">
                  Swipe to browse ({((step % count) + count) % count + 1} / {count})
                </p>
              )}

              {activeItem && (
                <div className="mt-5 text-center">
                  {activeItem.category && (
                    <span className="inline-block rounded-sm border border-[#c8b183]/35 bg-[#c8b183]/10 px-2.5 py-0.5 font-display text-[10px] uppercase tracking-[0.2em] text-[#c8b183]">
                      {activeItem.category}
                    </span>
                  )}
                  <p className="mt-2 font-display text-xl text-tape">{activeItem.name}</p>
                  {activeItem.description && (
                    <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
                      {activeItem.description}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}