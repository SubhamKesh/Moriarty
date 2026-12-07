// A framework-free typewriter. It never re-renders React: it owns two text nodes and rewrites
// their `data` at most once per animation frame.
//
//   typed element : the letters already "struck"
//   caret element : zero-width, draws the block caret over the next letter
//   rest element  : the letters still to come, same font but transparent, so the paragraph keeps
//                   its final size and line breaks from the first frame (no layout jumping)
//
// Timing is clock based, not frame based: a slow device skips letters instead of slowing down.

export type TypewriterOptions = {
  startDelayMs: number;
  charsPerSecond: number;
  /** 0 to 1: random variation of each keystroke. */
  jitter: number;
  pauseMs: { comma: number; sentence: number };
};

/** schedule[k] = ms after the start at which k letters are visible. schedule[0] = 0. */
export function buildSchedule(
  text: string,
  o: Pick<TypewriterOptions, "charsPerSecond" | "jitter" | "pauseMs">,
  rnd: () => number = Math.random,
): Float64Array {
  const base = 1000 / Math.max(1, o.charsPerSecond);
  const out = new Float64Array(text.length + 1);
  let t = 0;
  for (let i = 0; i < text.length; i++) {
    let step = base * (1 + o.jitter * (rnd() * 2 - 1));
    const prev = i > 0 ? text.charAt(i - 1) : "";
    if (prev === "," || prev === ";" || prev === ":") step += o.pauseMs.comma;
    else if (prev === "." || prev === "!" || prev === "?") step += o.pauseMs.sentence;
    t += Math.max(1, step);
    out[i + 1] = t;
  }
  return out;
}

type Els = { typed: HTMLElement; rest: HTMLElement; caret?: HTMLElement | null };

export function createTypewriter(
  els: Els,
  text: string,
  opts: TypewriterOptions,
  keepCaret: boolean,
) {
  const typedNode = document.createTextNode("");
  const restNode = document.createTextNode(text);
  els.typed.replaceChildren(typedNode);
  els.rest.replaceChildren(restNode);

  const schedule = buildSchedule(text, opts);
  let shown = 0;
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let timer = 0;
  let started = false;
  let done = false;

  const render = (n: number) => {
    shown = n;
    typedNode.data = text.slice(0, n);
    restNode.data = text.slice(n);
  };

  const finish = () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    if (shown !== text.length) render(text.length);
    done = true;
    els.caret?.classList.remove("is-typing");
    els.caret?.classList.add(keepCaret ? "is-idle" : "is-done");
  };

  const tick = (now: number) => {
    // Clamp so a background tab does not "fast-forward" the whole paragraph on return.
    elapsed += Math.min(now - last, 100);
    last = now;
    let n = shown;
    while (n < text.length && (schedule[n + 1] as number) <= elapsed) n++;
    if (n !== shown) render(n);
    if (shown >= text.length) finish();
    else raf = requestAnimationFrame(tick);
  };

  return {
    start() {
      if (started) return;
      started = true;
      els.caret?.classList.add("is-typing");
      timer = window.setTimeout(() => {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }, opts.startDelayMs);
    },
    /** Jump to the full text (used when the user prefers reduced motion). */
    finish,
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      els.typed.replaceChildren();
      els.rest.replaceChildren();
      els.caret?.classList.remove("is-typing", "is-done", "is-idle");
    },
    get isDone() {
      return done;
    },
  };
}
