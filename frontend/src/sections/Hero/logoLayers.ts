/** Auto-generated from logo-layers/manifest.json — positions are % of the 1600×533 logo canvas. */
export type Layer = { src: string; left: number; top: number; width: number; height: number }

export const LAYERS = {
  M: { src: '/assets/logo/M.webp', left: 20.25, top: 44.09, width: 13.75, height: 39.587 },
  O_ring: { src: '/assets/logo/O_ring.webp', left: 32.062, top: 47.28, width: 9.125, height: 31.707 },
  R_1: { src: '/assets/logo/R_1.webp', left: 40.188, top: 45.966, width: 11.625, height: 33.771 },
  I_king: { src: '/assets/logo/I_king.webp', left: 46.5, top: 41.088, width: 5.188, height: 29.644 },
  A: { src: '/assets/logo/A.webp', left: 49.812, top: 45.591, width: 9.125, height: 30.206 },
  R_2: { src: '/assets/logo/R_2.webp', left: 57.938, top: 46.154, width: 7.812, height: 27.392 },
  T: { src: '/assets/logo/T.webp', left: 64.688, top: 46.154, width: 6.688, height: 25.141 },
  Y: { src: '/assets/logo/Y.webp', left: 68.562, top: 42.402, width: 10.938, height: 35.46 },
  handle: { src: '/assets/logo/handle.webp', left: 39.375, top: 74.672, width: 4.812, height: 15.572 },
  fingerprint: { src: '/assets/logo/fingerprint.webp', left: 34.438, top: 55.159, width: 4.812, height: 16.51 },
  k27: { src: '/assets/logo/2K27.webp', left: 51.438, top: 67.917, width: 20.812, height: 31.144 },
  backdrop: { src: '/assets/logo/backdrop.webp', left: 19.062, top: 0.0, width: 61.125, height: 92.12 },
} satisfies Record<string, Layer>

/** Where the handle meets the lens ring, as % inside the handle image (transform-origin). */
export const HANDLE_PIVOT = '-23.4% -31.3%'

/** Letters in reading order: M O R I A R T Y */
export const LETTER_ORDER = ['M', 'O_ring', 'R_1', 'I_king', 'A', 'R_2', 'T', 'Y'] as const

/** Lens ring bounds (% of canvas) for the focus pulse. */
export const LENS_BOX: Layer = { src: '', left: 32.0, top: 46.9, width: 8.75, height: 26.3 }

/**
 * Fetch + decode every logo layer ahead of time (called while the intro video is still playing), so the
 * hero mounts with the images already in memory and the letters can start moving on the very first frame
 * instead of hitching while the images load. Kept in module scope so the browser can't garbage-collect them.
 */
const preloaded: HTMLImageElement[] = []
let loading: Promise<void>[] | null = null
export function preloadLogo(onProgress?: (done: number, total: number) => void): Promise<void> {
  if (!loading) {
    loading = Object.values(LAYERS).map((layer) => {
      const img = new Image()
      img.src = layer.src
      preloaded.push(img)
      return (img.decode ? img.decode() : Promise.resolve()).catch(() => {})
    })
  }
  let done = 0
  const total = loading.length
  return Promise.all(loading.map((load) => load.then(() => onProgress?.(++done, total)))).then(() => {})
}