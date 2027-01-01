// The open book as one cross-section. x runs across, the gutter at 0; z comes off the table, the boards' inner face
// at 0; y is up the page. Everything that is paper follows it: the two open pages, the edges of the block, a leaf on its way.
export const NS = 45 // stations along a page
export const LAY = 7 // layers shown up the block's edge
export const S: number[] = Array.from({ length: NS }, (_, i) => { const t = i / (NS - 1); return 0.55 * t * t + 0.45 * t ** 1.15 }) // closer together near the gutter

/** How far the foot of the pile stands out past its top, for each cm of thickness: what lets you see the edges from above. */
export const FAN = 0.46
/** The whole pile of a book of the usual length, in cm. */
export const USUAL = 2.1
/** How thick a book of so many words is. A short one is thin; a long one is on thinner paper, the Bible a quarter over the usual: past that its pages lean too much to read well. */
export const thickness = (words: number) => words > 0 ? USUAL * Math.max(0.42, Math.min(1.25, (words / 60000) ** (words < 60000 ? 0.33 : 0.08))) : USUAL

/** A page over a pile `T` thick, as points at S along its own length. k: how far up the pile (1 the top). */
type Point = [number, number]
export type Line = Point[]

function profile(W: number, T: number, zg: number, k: number, spread: number, out: Line): Line {
  const N = 200, reach = W * 1.02, lam = W * (0.034 + (0.044 + 0.09 * Math.min(1, Math.max(0, zg - T))) * k) // down from the fold to a thin pile it goes gently
  const hump = (0.16 + 0.1 * T) * k, z0 = zg * k
  const f = (x: number) => z0 + (T * k - z0 + hump * Math.exp(-((x / (W * 0.62)) ** 2))) * (1 - Math.exp(-x / lam))
  let len = 0, px = 0, pz = f(0), j = 0
  out.length = 0; out.push([0, pz])
  for (let i = 1; i <= N * 1.2 && out.length < NS; i++) {
    const x = (i / N) ** 1.5 * reach, z = f(x), d = Math.hypot(x - px, z - pz)
    while (out.length < NS && S[out.length] * W <= len + d) { const t = (S[out.length] * W - len) / d; out.push([px + (x - px) * t, pz + (z - pz) * t]) }
    len += d; px = x; pz = z
  }
  // the block fans out toward the bottom, as a rounded spine makes it
  const fan = (1 - k) * T * spread
  for (j = 0; j < out.length; j++) out[j][0] += fan * S[j]
  return out
}

/** The boards reach this far past the foot of the pile: a thin rim of leather. */
export class Section {
  readonly side: Line[][] = [0, 1].map(() => Array.from({ length: LAY }, () => []))
  private readonly flat: Line[][] = [0, 1].map(() => Array.from({ length: LAY }, () => []))
  private run: { a: number[]; d: number[]; o: Point }[] = []
  T: Point = [1, 1]
  slide: Point = [0, 0]
  private readonly spread: number
  constructor(readonly W: number, readonly total: number) { this.spread = FAN * Math.min(1, USUAL / total) }

  /** read: 0…1 of the book behind you. The left has only the leaves you have turned: a leaf and its board at the first page. */
  set(read: number): this {
    const { W, total } = this, r = 0.012 + (1 - 0.142) * read
    this.T = [total * r, total * (1 - r)]
    // Both pages go into the one fold. A thick block lifts it: on neither side does a page climb out of it further than in a usual book.
    const zg = Math.max(0.04 + 0.12 * Math.min(...this.T), Math.max(...this.T) - 1.85)
    // The boards slide out with the pile, so the leather always shows beyond it.
    this.slide = this.T.map(t => t * this.spread) as Point
    for (const sd of [0, 1]) for (let l = 0; l < LAY; l++) this.side[sd][l] = profile(W, this.T[sd], zg, l / (LAY - 1), this.spread, this.flat[sd][l]).map(([x, z]) => this.put(sd, x, z))
    // The way each open page runs, for the leaves that go from one to the other.
    this.run = [0, 1].map(sd => {
      const p = this.side[sd][LAY - 1], a: number[] = [], d: number[] = []
      for (let i = 1; i < NS; i++) {
        let t = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])
        if (!sd && t < -Math.PI / 2 + 0.01) t += 2 * Math.PI
        a.push(t); d.push(Math.hypot(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]))
      }
      return { a, d, o: p[0] }
    })
    return this
  }

  /** A point of one half, x measured outward from the gutter. */
  put(sd: number, x: number, z: number): Point { return [sd ? x : -x, z] }

  /** A leaf at t (0 lying right … 1 lying left). lead > 0: its free edge goes ahead of it. */
  leaf(t: number, lead: number, out: Line): Line {
    const [L, R] = this.run, b = Math.sin(Math.PI * t)
    let x = R.o[0] + (L.o[0] - R.o[0]) * t, z = R.o[1] + (L.o[1] - R.o[1]) * t
    out[0][0] = x; out[0][1] = z
    for (let i = 1; i < NS; i++) {
      const s = S[i], T = Math.max(0, Math.min(1, t + lead * b * (s ** 1.4 - 0.36)))
      const a = R.a[i - 1] + (L.a[i - 1] - R.a[i - 1]) * T, d = R.d[i - 1] + (L.d[i - 1] - R.d[i - 1]) * T
      x += Math.cos(a) * d; z += Math.sin(a) * d
      out[i][0] = x; out[i][1] = z
    }
    return out
  }
}

/**
 * How much of the room each point sees. For a point with its normal, everything on its left hides the sky from the left
 * horizon up, everything on its right from the right; what is left open between them is its light.
 * pts, nrm: [x, z]; left, right: lists of point lists.
 */
export function openSky(p: Point, n: Point, left: Line[], right: Line[]): number {
  const na = Math.atan2(n[1], n[0])
  let lo = na - Math.PI / 2, hi = na + Math.PI / 2
  for (const L of left) for (let i = 1; i < L.length; i += 2) {
    const dx = L[i][0] - p[0], dz = L[i][1] - p[1]
    if (dx * dx + dz * dz < 0.02) continue
    let a = Math.atan2(dz, dx); if (a < -Math.PI / 2) a += 2 * Math.PI
    if (a < hi) hi = a
  }
  for (const L of right) for (let i = 1; i < L.length; i += 2) {
    const dx = L[i][0] - p[0], dz = L[i][1] - p[1]
    if (dx * dx + dz * dz < 0.02) continue
    let a = Math.atan2(dz, dx); if (a < -Math.PI / 2) a += 2 * Math.PI
    if (a > lo) lo = a
  }
  if (hi <= lo) return 0
  return Math.max(0, (Math.sin(hi - na) - Math.sin(lo - na)) / 2)
}
