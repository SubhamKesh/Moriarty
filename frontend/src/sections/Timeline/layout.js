import { BOARD, CAMERA, CARD, DECOR_PINS, THREAD } from "./config";
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const f = (n) => n.toFixed(1);
const cyc = (arr, i) => arr[i % arr.length];
function string(id, a, b, junction, sagScale = 1) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const sag = Math.min(THREAD.maxSag, dist * THREAD.sagRatio) * sagScale;
  const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sag };
  return {
    id,
    d: `M ${f(a.x)} ${f(a.y)} Q ${f(c.x)} ${f(c.y)} ${f(b.x)} ${f(b.y)}`,
    // Quadratic bezier at t = 0.5.
    mid: { x: 0.25 * a.x + 0.5 * c.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * c.y + 0.25 * b.y },
    junction
  };
}
function pinWorld(cx, cy, w, h, rotate, frac) {
  const vx = (frac.x - 0.5) * w;
  const vy = (frac.y - 0.5) * h;
  const a = rotate * Math.PI / 180;
  return {
    x: cx + vx * Math.cos(a) - vy * Math.sin(a),
    y: cy + vx * Math.sin(a) + vy * Math.cos(a)
  };
}
function computeLayout(items, mode) {
  const n = items.length;
  const landscape = mode === "landscape";
  const card = CARD[mode];
  let width;
  let height;
  if (landscape) {
    const B = BOARD.landscape;
    width = B.padX * 2 + card.width + B.stepX * Math.max(0, n - 1);
    height = B.height;
  } else {
    const B = BOARD.portrait;
    width = B.width;
    height = B.padY * 2 + card.height + B.stepY * Math.max(0, n - 1);
  }
  const placements = items.map((item, i) => {
    const rotate = cyc(CARD.rotations, i);
    let cx;
    let cy;
    let frac;
    if (landscape) {
      const B = BOARD.landscape;
      const top = i % 2 === 0;
      cx = B.padX + card.width / 2 + B.stepX * i + cyc(B.jitterX, i);
      cy = height * (top ? B.rows[0] : B.rows[1]) + cyc(B.jitterY, i);
      frac = { x: 0.5 + cyc(B.pinShiftX, i), y: top ? 0.965 : 0.035 };
    } else {
      const B = BOARD.portrait;
      const left = i % 2 === 0;
      cx = width * (left ? B.cols[0] : B.cols[1]) + cyc(B.jitterX, i);
      cy = B.padY + card.height / 2 + B.stepY * i + cyc(B.jitterY, i);
      frac = { x: left ? 0.975 : 0.025, y: 0.5 + cyc(B.pinShiftY, i) };
    }
    return {
      index: i,
      item,
      variant: i % 2 === 0 ? "clipping" : "dossier",
      cx,
      cy,
      w: card.width,
      h: card.height,
      rotate,
      pin: pinWorld(cx, cy, card.width, card.height, rotate, frac)
    };
  });
  const pinOf = (i) => placements[i].pin;
  const threads = [];
  for (let i = 0; i < n - 1; i++) {
    const junction = THREAD.junctionEvery > 0 && i % THREAD.junctionEvery === 0;
    threads.push(string(`t${i}`, pinOf(i), pinOf(i + 1), junction));
  }
  const web = [];
  if (THREAD.webSkip > 0) {
    for (let i = 0; i + THREAD.webSkip < n; i++) {
      const bottomRow = landscape && i % 2 === 1;
      web.push(string(`w${i}`, pinOf(i), pinOf(i + THREAD.webSkip), false, bottomRow ? -0.35 : 1));
    }
  }
  if (landscape && n > 2) web.push(string("w-close", pinOf(n - 1), pinOf(0), false));
  const decor = DECOR_PINS[mode].map((p, i) => ({
    id: `d${i}`,
    x: p.x * width,
    y: p.y * height,
    rotate: cyc([-8, 6, -4, 9, -6, 5], i)
  }));
  return { mode, width, height, placements, threads, web, decor };
}
function closeZoom(p, vw, camH, mode) {
  const z = Math.min(
    CAMERA.closeWidthFrac[mode] * vw / p.w,
    CAMERA.closeHeightFrac * camH / p.h
  );
  return clamp(z, CAMERA.minZoom, CAMERA.maxZoom);
}
function fitZoom(layout, vw, camH) {
  return Math.min(vw / layout.width, camH / layout.height) * CAMERA.fitMargin;
}
function focusCenter(p, zoom, vw, mode) {
  const off = mode === "landscape" ? CAMERA.focusOffsetX * vw / zoom : 0;
  return { x: p.cx + (p.index % 2 === 0 ? off : -off), y: p.cy };
}
const boardCenter = (layout) => ({
  x: layout.width / 2,
  y: layout.height / 2
});
export {
  boardCenter,
  closeZoom,
  computeLayout,
  fitZoom,
  focusCenter
};
