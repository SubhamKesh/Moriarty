const noiseSvg = "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .25  0 0 0 0 .17  0 0 0 0 .08  0 0 0 .2 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>";
const NOISE = `url("data:image/svg+xml,${encodeURIComponent(noiseSvg)}")`;
const PAPER_BACKGROUND = [
  "radial-gradient(ellipse at 50% 45%, transparent 52%, color-mix(in oklab, var(--color-paper-dark) 75%, transparent) 100%)",
  "radial-gradient(circle at 84% 10%, color-mix(in oklab, var(--color-tape) 20%, transparent), transparent 30%)",
  "radial-gradient(circle at 10% 92%, color-mix(in oklab, var(--color-paper-dark) 55%, transparent), transparent 26%)",
  NOISE
].join(",");
const DESK_BACKGROUND = [
  "radial-gradient(ellipse at 50% 40%, transparent 40%, rgb(0 0 0 / 0.45) 100%)",
  "repeating-linear-gradient(90deg, rgb(255 255 255 / 0.012) 0 2px, transparent 2px 9px)"
].join(",");
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function wornEdge(seed) {
  const rnd = mulberry32(seed * 9973 + 17);
  const jit = () => rnd() * 0.9;
  const n = 14;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(`${(i / n * 100).toFixed(1)}% ${jit().toFixed(2)}%`);
  for (let i = 1; i <= n; i++) pts.push(`${(100 - jit()).toFixed(2)}% ${(i / n * 100).toFixed(1)}%`);
  for (let i = 1; i <= n; i++) pts.push(`${(100 - i / n * 100).toFixed(1)}% ${(100 - jit()).toFixed(2)}%`);
  for (let i = 1; i < n; i++) pts.push(`${jit().toFixed(2)}% ${(100 - i / n * 100).toFixed(1)}%`);
  return `polygon(${pts.join(",")})`;
}
export {
  DESK_BACKGROUND,
  PAPER_BACKGROUND,
  wornEdge
};
