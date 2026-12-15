function buildSchedule(text, o, rnd = Math.random) {
  const base = 1e3 / Math.max(1, o.charsPerSecond);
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
function createTypewriter(els, text, opts, keepCaret) {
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
  const render = (n) => {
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
  const tick = (now) => {
    elapsed += Math.min(now - last, 100);
    last = now;
    let n = shown;
    while (n < text.length && schedule[n + 1] <= elapsed) n++;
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
    }
  };
}
export {
  buildSchedule,
  createTypewriter
};
