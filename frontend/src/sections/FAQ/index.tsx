import "./faq.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, useReducedMotion } from "motion/react";
import { faqs } from "@/data/faqs";
import Container from "@/components/ui/Container";
import { FAQInkFilters } from "./FAQDecor";
import FAQAtmosphere from "./FAQAtmosphere";
import FAQFolder from "./FAQFolder";
import FAQDocument from "./FAQDocument";

type Phase = "closed" | "opening" | "open" | "closing";

const OPEN_MS = 1450;
const CLOSE_MS = 1150;
const TURN_LOCK_MS = 380;
const TOTAL_PAGES = faqs.length + 1; // faqs + final "end of document" page

export default function FAQ() {
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const hasAutoOpenedRef = useRef(false);
  const turnLockRef = useRef(false);
  const turnTimerRef = useRef<number | null>(null);
  const lastScrollYRef = useRef(0);
  const programmaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<Phase>("closed");
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);

  const lockTurn = useCallback(() => {
    if (reduce) return;
    turnLockRef.current = true;
    if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
    turnTimerRef.current = window.setTimeout(() => {
      turnLockRef.current = false;
    }, TURN_LOCK_MS);
  }, [reduce]);

  const markProgrammaticScroll = useCallback(() => {
    programmaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    programmaticScrollTimerRef.current = window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, 650);
  }, []);

  useEffect(() => {
    return () => {
      if (turnTimerRef.current) window.clearTimeout(turnTimerRef.current);
      if (programmaticScrollTimerRef.current) window.clearTimeout(programmaticScrollTimerRef.current);
    };
  }, []);

  // Transition timers for opening / closing states
  useEffect(() => {
    if (phase !== "opening" && phase !== "closing") return;
    const id = window.setTimeout(
      () => setPhase(phase === "opening" ? "open" : "closed"),
      phase === "opening" ? OPEN_MS : CLOSE_MS,
    );
    return () => window.clearTimeout(id);
  }, [phase]);

  const scrollToSection = useCallback(() => {
    markProgrammaticScroll();
    sectionRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [markProgrammaticScroll, reduce]);

  const openFile = useCallback(() => {
    if (phase === "open" || phase === "opening") return;
    hasAutoOpenedRef.current = true;
    setIndex(0);
    setDirection(1);
    setPhase(reduce ? "open" : "opening");
    scrollToSection();
  }, [phase, reduce, scrollToSection]);

  const closeFile = useCallback(() => {
    setIndex(0);
    setDirection(-1);
    turnLockRef.current = false;
    setPhase(reduce ? "closed" : "closing");
    scrollToSection();
  }, [reduce, scrollToSection]);

  const go = useCallback(
    (next: number, options?: { fromScroll?: boolean }) => {
      const clamped = Math.min(Math.max(next, 0), faqs.length);
      if (clamped === index) return;
      if (!options?.fromScroll && turnLockRef.current) return;

      setDirection(clamped > index ? 1 : -1);
      setIndex(clamped);
      lockTurn();
    },
    [index, lockTurn],
  );

  // Scroll-driven opening when scrolling down into the FAQ section + smooth scroll-driven page progression
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;

    const onScroll = () => {
      const currentY = window.scrollY;
      const scrollingDown = currentY > lastScrollYRef.current + 2;
      const scrollingUp = currentY < lastScrollYRef.current - 2;
      lastScrollYRef.current = currentY;

      const section = sectionRef.current;
      if (!section) return;

      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 1;

      // Auto-open once when scrolling down into the resting closed file
      if (
        phase === "closed" &&
        scrollingDown &&
        !hasAutoOpenedRef.current &&
        rect.top <= vh * 0.45 &&
        rect.bottom >= vh * 0.25
      ) {
        hasAutoOpenedRef.current = true;
        setIndex(0);
        setDirection(1);
        setPhase(reduce ? "open" : "opening");
        return;
      }

      // While open, map user scroll progress through the FAQ section to page turns
      if (phase === "open" && !programmaticScrollRef.current && (scrollingDown || scrollingUp)) {
        const scrollableSpan = Math.max(rect.height - vh * 0.55, 1);
        const travelled = Math.min(Math.max(-rect.top, 0), scrollableSpan);
        const progress = travelled / scrollableSpan;
        const targetIndex = Math.min(
          faqs.length,
          Math.max(0, Math.floor(progress * TOTAL_PAGES)),
        );

        if (targetIndex !== index) {
          go(targetIndex, { fromScroll: true });
        }
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [phase, index, go, reduce]);

  // Left / right arrow keys turn pages while the document is open
  useEffect(() => {
    if (phase !== "open") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(index + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(index - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, index, go]);

  return (
    <section
      id="faq"
      ref={sectionRef}
      className="faq-scope faq-env flex min-h-svh items-center"
    >
      <FAQInkFilters />
      <FAQAtmosphere dim={phase === "open"} />
      <Container className="faq-book-container relative z-10">
        {phase !== "open" && <h2 className="sr-only">Frequently asked questions</h2>}
        <AnimatePresence mode="wait" initial={false}>
          {phase === "open" ? (
            <FAQDocument
              key="document"
              index={index}
              direction={direction}
              onGo={(next) => go(next)}
              onClose={closeFile}
            />
          ) : (
            <FAQFolder
              key="folder"
              open={phase === "opening"}
              startOpen={phase === "closing"}
              interactive={phase === "closed"}
              onOpen={openFile}
            />
          )}
        </AnimatePresence>
      </Container>
    </section>
  );
}