/**
 * The clip of a turning leaf (NrLeafCurl leafClip), installed on the window by the chunk that loads once the first page
 * has settled (editions/later.ts), so the reader's first bundle carries none of it (S1 V2).
 *
 * On the desktop's photographed plate the leaf is cut to the paper as the plate draws it. The page's box also holds the
 * board's rim and the stack (realism/plateGeometry.ts), which a leaf cut to the box covered: the landed leaf stood
 * bigger than the page under it until it went, and the leather beside it seemed to move (Anders, 17 Dec 2026, sg1 and
 * sg3). Without the plate a narrow cut by the spine takes the CSS page's head dip (realism/styles.css
 * --nr-page-clip-*), and a whole page keeps the CSS clip of its own (.nr-leaf.is-left/right).
 */
type Side = 'left' | 'right'
type Clip = (side: Side, width: number, height: number, u0: number, u1: number) => string | undefined
interface Outline { f: number; p: number[][] }

/** The photographed paper's head and tail (realism/pages-shade.webp, alpha ≥ 50 %), image px: [x, head y, tail y]. The
 *  stacks' inner edges (plate.json `stacks`) bound it at the fore-edges. Within 1 px of the photograph between samples. */
const PAPER: [number, number, number][] = [[60, 33, 1331], [65, 31, 1333], [80, 27, 1336], [150, 25, 1337], [300, 22, 1339], [500, 17, 1342],
  [700, 12, 1346], [800, 9, 1347], [900, 10, 1346], [1000, 15, 1344], [1070, 23, 1339], [1105, 30, 1335], [1120, 35, 1333], [1123, 36, 1332], [1124, 34, 1333],
  [1128, 34, 1333], [1143, 30, 1335], [1180, 23, 1339], [1250, 16, 1343], [1300, 13, 1345], [1500, 11, 1346], [1700, 16, 1342],
  [1900, 22, 1339], [2050, 26, 1337], [2170, 30, 1335], [2175, 33, 1333], [2181, 36, 1332]]

/** The plate's measures (realism/plate.json, held equal by leafClip.newReader.test.ts; not imported, so this chunk does
 *  not split the plate's geometry out of the first bundle): the pages' head and foot, the spine, the fore-edge's and
 *  spine's unstretched columns, the pages' outer edges. */
export const PLATE = { top: 9, foot: 1347, spine: 1124, outer: 170, inner: 180, left: 30, right: 2211, width: 2244 }

/**
 * The paper of a page `width` × `height` as the plate draws it (realism/plateGeometry.ts `layout`: the head and foot
 * rows and the columns by the spine and the fore-edge keep the photograph's scale, the page's middle stretches):
 * `f` how far it reaches from the spine and `p` the points [u, head px, tail px], u a share of the width.
 */
export function plateOutline(side: Side, width: number, height: number): Outline {
  const s = height / (PLATE.foot - PLATE.top)
  const left = side === 'left'
  // u px from the spine for image column v: true scale by the spine and by the fore-edge, a straight stretch between.
  const fore = (v: number) => width - (left ? v - PLATE.left : PLATE.right - v) * s
  const u = (v: number) => {
    const fromSpine = Math.abs(v - PLATE.spine)
    if (fromSpine <= PLATE.inner) return fromSpine * s
    const edge = left ? PLATE.outer : PLATE.width - PLATE.outer
    if (left ? v <= edge : v >= edge) return fore(v)
    const a = PLATE.inner * s, b = fore(edge)
    return a + ((fromSpine - PLATE.inner) / (Math.abs(edge - PLATE.spine) - PLATE.inner)) * (b - a)
  }
  const p = PAPER.filter(([v]) => (left ? v <= PLATE.spine : v >= PLATE.spine))
    .map(([v, head, tail]) => [u(v) / width, (head - PLATE.top) * s, (PLATE.foot - tail) * s])
  if (left) p.reverse()
  return { f: p[p.length - 1][0], p }
}

/** The paper between u0 and u1 px from the spine, as a clip of that cut's own box. */
export function outlineClip({ f, p }: Outline, side: Side, width: number, height: number, u0: number, u1: number): string {
  const at = (u: number, k: number) => {
    let i = 1
    while (i < p.length - 1 && p[i][0] * width < u) i++
    const a = p[i - 1], b = p[i]
    return a[k] + Math.min(1, Math.max(0, (u / width - a[0]) / (b[0] - a[0] || 1))) * (b[k] - a[k])
  }
  // The photograph blends paper into leather over the last few pixels.
  // Leave that rim visible when both the held sheet and curl cover it:
  // their stacked, antialiased edges would otherwise flash white on landing.
  const rim = 1 + 2.6 * height / (PLATE.foot - PLATE.top)
  const end = Math.max(u0, Math.min(u1, f * width))
  const us = [u0, ...p.map(q => q[0] * width).filter(u => u > u0 && u < end), end]
  const x = (u: number) => (side === 'right' ? u - u0 : u1 - u).toFixed(2)
  return `polygon(${[...us.map(u => `${x(u)}px ${(at(u, 1) + rim).toFixed(2)}px`), ...us.reverse().map(u => `${x(u)}px ${(height - rim - at(u, 2)).toFixed(2)}px`)].join(', ')})`
}

// The stationary leather is still visible above and below the fold on a full-screen book.
// As the leaf turns edge-on its own curved cut compresses. Trim the complete turn against
// the two resting paper outlines as well, so it cannot wash across the exposed binding.
export function spreadClip(width: number, height: number, x0 = 0, y0 = 0): string {
  const edge = (side: Side) => plateOutline(side, width, height).p.map(([u, head, foot]) =>
    [(1 + (side === 'left' ? -u : u)) * width, head + 1, height - foot - 1])
  const line = [...edge('left').reverse(), ...edge('right')]
  const point = ([x, y]: number[]) => `${(x0 + x).toFixed(2)}px ${(y0 + y).toFixed(2)}px`
  return `polygon(${[...line.map(point), ...line.reverse().map(([x, , foot]) => point([x, foot]))].join(', ')})`
}

/** The head dip, u (share of the width from the spine) → px down. */
const DIP: [number, number][] = [[0, 3], [0.007, 2.5], [0.02, 1.7], [0.04, 0.9], [0.07, 0.3], [0.12, 0]]

export function dipClip(side: Side, width: number, u0: number, u1: number): string | undefined {
  const hingeLeft = side === 'right'
  if (u0 >= DIP[DIP.length - 1][0] * width || u1 - u0 >= width) return undefined
  const depth = (u: number) => {
    const f = u / width
    for (let i = 1; i < DIP.length; i++) if (f <= DIP[i][0]) {
      const [a, da] = DIP[i - 1], [b, db] = DIP[i]
      return da + ((f - a) / (b - a)) * (db - da)
    }
    return 0
  }
  const points: string[] = []
  for (let i = 0; i <= 8; i++) {
    const u = u0 + ((u1 - u0) * i) / 8
    points.push(`${(hingeLeft ? u - u0 : u1 - u).toFixed(2)}px ${depth(u).toFixed(2)}px`)
  }
  if (!hingeLeft) points.reverse()
  return `polygon(${points.join(', ')}, 100% 100%, 0 100%)`
}

const outlines = new Map<string, Outline>()
/** The plate is drawn (NrSpreadBook's data-nr-plate "ready"): the leaf is cut to its paper. */
export const leafClip: Clip = (side, width, height, u0, u1) => {
  if (!document.querySelector('[data-nr-plate="ready"]')) return dipClip(side, width, u0, u1)
  const key = `${side}${width}x${height}`
  let outline = outlines.get(key)
  if (!outline) outlines.set(key, outline = plateOutline(side, width, height))
  return outlineClip(outline, side, width, height, u0, u1)
}

// The projected shadow begins at the paper's cut, inside the stationary
// page stack. Both fore-edges are inset by 30 photograph pixels.
export const paperInset = (height: number) => (PAPER[0][0] - PLATE.left) * height / (PLATE.foot - PLATE.top)
if (typeof window !== 'undefined') {
  Object.assign(window, { nrLeafClip: leafClip, nrPaperInset: paperInset })
}
