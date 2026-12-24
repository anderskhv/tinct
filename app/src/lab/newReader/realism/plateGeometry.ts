/**
 * Plate geometry: the pure, tiny part of the photographic book plate (types, the measured geometry, the column layout,
 * `plateStrips` and `plateOverhangs`). It is a static import of the reader so the page-turn tabs can sit flush on the
 * leather before first paint (zero layout shift) and the dock's strip maths needs no drawing code. Everything heavy
 * (the canvas drawer, the cover table) lives in `bookPlate.ts` / `covers.ts` and loads through `plateRuntime.ts`
 * only after `.lab[data-nr-settled="true"]` (TESTS.md V3, the pre-ready bundle budget).
 */
import plateGeo from './plate.json'

export interface PlateGeo {
  size: [number, number]
  board: [number, number, number, number]
  pages: [number, number, number, number]
  spine: number
  insets: { outer: number; inner: number; top: number; bottom: number }
  shadowPad?: number
  stacks: { left: [number, number]; right: [number, number] }
}

export interface LoadedPlate {
  geo: PlateGeo
  pages: CanvasImageSource
  board: HTMLImageElement | null
  /** The leather of the board's deeper foot (board-foot.webp), loaded only while the audio or Talk controls lie on it. */
  foot?: HTMLImageElement | null
}

export interface PlatePageBox {
  x: number
  y: number
  w: number
  h: number
}

export const PLATE_GEO = plateGeo as unknown as PlateGeo

export interface PlateLayout {
  GW: number
  GH: number
  X: (v: number) => number
  S: (v: number) => number
  top: number
  bottom: number
  Lx: number
  Rx: number
  columns: [number, number, number, number][]
  strips: [number, number, number, number]
}

/**
 * The drawing's columns, in device px, shared between `drawBookPlate` and `plateStrips` so both agree to the pixel.
 * Each half has one stretched run (the plain middle of the page); board edges, stacks, margin and gutter keep their
 * true photographic proportions.
 */
export function layout(geo: PlateGeo, pageBox: PlatePageBox, progress: number | undefined, dpr: number): PlateLayout {
  const [gx0, gy0, gx1, gy1] = geo.pages
  const [GW, GH] = geo.size
  const s = (pageBox.h / (gy1 - gy0)) * dpr
  const X = (v: number) => Math.round(v * dpr)
  const S = (v: number) => Math.round(v * s)
  const top = X(pageBox.y) - S(gy0)
  const bottom = X(pageBox.y + pageBox.h) + S(GH - gy1)
  const mid = X(pageBox.x + pageBox.w / 2)
  // Leaves left out of each stack (image px): none without progress. The left stack is the pages already read, so on
  // the first page there is none (the board comes right up to the page); it grows as you read. The right stack is the
  // pages to come and thins the same way towards the end (Anders, 16 Dec 2026: "stack should only appear after some
  // pages have been turned"; was at most 70% of either stack left out). Ported from the design's plate/book-plate.js.
  const [L0, L1] = geo.stacks.left
  const [R0, R1] = geo.stacks.right
  const p = progress == null || !Number.isFinite(progress) ? null : Math.max(0, Math.min(1, progress))
  const cutL = p == null ? 0 : Math.round((L1 - L0) * (1 - p))
  const cutR = p == null ? 0 : Math.round((R1 - R0) * p)
  const left = X(pageBox.x) - S(gx0)
  const right = X(pageBox.x + pageBox.w) + S(GW - gx1)
  const { outer, inner } = geo.insets
  const sp = geo.spine
  // Source columns → destination columns, per half. A cut drops leaves from inside the stack: the board moves in by
  // their width and the page edge stays where the app puts it. Only the third run of each half stretches.
  const Lx = left + S(cutL)
  const Rx = right - S(cutR)
  const l2 = Lx + S(L0) + S(outer - L0 - cutL)
  const r3 = Rx - S(GW - R1) - S(R1 - cutR - (GW - outer))
  const columns: [number, number, number, number][] = [
    [0, L0, Lx, Lx + S(L0)], // left board edge
    [L0 + cutL, outer, Lx + S(L0), l2], // left stack (less the cut) and margin
    [outer, sp - inner, l2, mid - S(inner)], // left page, stretched
    [sp - inner, sp, mid - S(inner), mid], // left gutter
    [sp, sp + inner, mid, mid + S(inner)], // right gutter
    [sp + inner, GW - outer, mid + S(inner), r3], // right page, stretched
    [GW - outer, R1 - cutR, r3, Rx - S(GW - R1)], // right margin and stack (less the cut)
    [R1, GW, Rx - S(GW - R1), Rx], // right board edge
  ]
  return { GW, GH, X, S, top, bottom, Lx, Rx, columns, strips: [l2, mid - S(inner), mid + S(inner), r3] }
}

/**
 * Where the drawn book may stretch, in CSS px from the canvas's left: `[a, b, c, d]`.
 * Between `a` and `b`, and between `c` and `d`, lies the plain middle of each page; outside them the board edges,
 * stacks, margin and gutter keep their true size.
 */
export function plateStrips(
  plate: Pick<LoadedPlate, 'geo'>,
  pageBox: PlatePageBox,
  { progress, dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1 }: { progress?: number; dpr?: number } = {},
): [number, number, number, number] {
  return layout(plate.geo, pageBox, progress, dpr).strips.map(v => v / dpr) as [number, number, number, number]
}

/**
 * Distance (CSS px) the left and right leather boards extend outside `pageBox.x` and `pageBox.x + pageBox.w`,
 * accounting for reading-progress stack cropping (`cutL` / `cutR`). Used to align `.lab-page-prev` and
 * `.lab-page-next` symmetrically on the outer edge of the book where the pages fold behind the board.
 */
export function plateOverhangs(
  plate: Pick<LoadedPlate, 'geo'>,
  pageBox: PlatePageBox,
  { progress, dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1 }: { progress?: number; dpr?: number } = {},
): { left: number; right: number } {
  const { Lx, Rx } = layout(plate.geo, pageBox, progress, dpr)
  return {
    left: pageBox.x - Lx / dpr,
    right: Rx / dpr - (pageBox.x + pageBox.w),
  }
}
