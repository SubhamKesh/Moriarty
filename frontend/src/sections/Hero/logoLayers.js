const LAYERS = {
  M: { src: "/assets/logo/M.webp", left: 20.25, top: 44.09, width: 13.75, height: 39.587 },
  O_ring: { src: "/assets/logo/O_ring.webp", left: 32.062, top: 47.28, width: 9.125, height: 31.707 },
  R_1: { src: "/assets/logo/R_1.webp", left: 40.188, top: 45.966, width: 11.625, height: 33.771 },
  I_king: { src: "/assets/logo/I_king.webp", left: 46.5, top: 41.088, width: 5.188, height: 29.644 },
  A: { src: "/assets/logo/A.webp", left: 49.812, top: 45.591, width: 9.125, height: 30.206 },
  R_2: { src: "/assets/logo/R_2.webp", left: 57.938, top: 46.154, width: 7.812, height: 27.392 },
  T: { src: "/assets/logo/T.webp", left: 64.688, top: 46.154, width: 6.688, height: 25.141 },
  Y: { src: "/assets/logo/Y.webp", left: 68.562, top: 42.402, width: 10.938, height: 35.46 },
  handle: { src: "/assets/logo/handle.webp", left: 39.375, top: 74.672, width: 4.812, height: 15.572 },
  fingerprint: { src: "/assets/logo/fingerprint.webp", left: 34.438, top: 55.159, width: 4.812, height: 16.51 },
  k27: { src: "/assets/logo/2K27.webp", left: 51.438, top: 67.917, width: 20.812, height: 31.144 },
  backdrop: { src: "/assets/logo/backdrop.webp", left: 19.062, top: 0, width: 61.125, height: 92.12 }
};
const HANDLE_PIVOT = "-23.4% -31.3%";
const LETTER_ORDER = ["M", "O_ring", "R_1", "I_king", "A", "R_2", "T", "Y"];
const LENS_BOX = { src: "", left: 32, top: 46.9, width: 8.75, height: 26.3 };
const preloaded = [];
let loading = null;
function preloadLogo(onProgress) {
  if (!loading) {
    loading = Object.values(LAYERS).map((layer) => {
      const img = new Image();
      img.src = layer.src;
      preloaded.push(img);
      return (img.decode ? img.decode() : Promise.resolve()).catch(() => {
      });
    });
  }
  let done = 0;
  const total = loading.length;
  return Promise.all(loading.map((load) => load.then(() => onProgress?.(++done, total)))).then(() => {
  });
}
export {
  HANDLE_PIVOT,
  LAYERS,
  LENS_BOX,
  LETTER_ORDER,
  preloadLogo
};
