// The open book as one cross-section. x runs across, the gutter at 0; z comes off the table, the boards' inner face
// at 0; y is up the page. Everything that is paper follows it: the two open pages, the edges of the block, a leaf on its way.
export const NS = 45 // stations along a page
export const LAY = 7 // layers shown up the block's edge
export const S = Array.from({ length: NS }, (_, i) => { const t = i / (NS - 1); return 0.55 * t * t + 0.45 * t ** 1.15 }) // closer together near the gutter

/** How far the foot of the pile stands out past its top, for each cm of thickness: what lets you see the edges from above. */
export const FAN = 0.46

/** A page over a pile `T` thick, as points at S along its own length. k: how far up the pile (1 the top). */
function profile(W, T, zg, k, out) {
  const N = 200, reach = W * 1.02, lam = W * (0.05 + 0.03 * k)
  const hump = (0.16 + 0.1 * T) * k, z0 = zg * k
  const f = (x) => z0 + (T * k - z0 + hump * Math.exp(-((x / (W * 0.62)) ** 2))) * (1 - Math.exp(-x / lam))
  let len = 0, px = 0, pz = f(0), j = 0
  out.length = 0; out.push([0, pz])
  for (let i = 1; i <= N * 1.2 && out.length < NS; i++) {
    const x = (i / N) ** 1.5 * reach, z = f(x), d = Math.hypot(x - px, z - pz)
    while (out.length < NS && S[out.length] * W <= len + d) { const t = (S[out.length] * W - len) / d; out.push([px + (x - px) * t, pz + (z - pz) * t]) }
    len += d; px = x; pz = z
  }
  // the block fans out toward the bottom, as a rounded spine makes it
  const fan = (1 - k) * T * FAN
  for (j = 0; j < out.length; j++) out[j][0] += fan * S[j]
  return out
}

export class Section {
  constructor(W, total) { this.W = W; this.total = total; this.side = [0, 1].map(() => Array.from({ length: LAY }, () => [])); this.flat = [0, 1].map(() => Array.from({ length: LAY }, () => [])) }

  /** read: 0…1 of the book behind you. cradle: how far each half is raised (rad); shut: 0 open … 1 closed. */
  set(read, cradle, shut) {
    // (even at the first page a few leaves lie on the left: endpapers, and the cloth hinge under them)
    const { W, total } = this, r = 0.15 + 0.7 * read, T = [total * r, total * (1 - r)]
    const zg = 0.04 + 0.12 * Math.min(T[0], T[1])
    this.T = T
    this.ang = [cradle * (1 - shut) + Math.PI * shut, cradle * (1 - shut)]
    // the boards slide out with the pile, so the leather always shows beyond it
    this.slide = T.map((t) => (t * FAN - 0.08) * (1 - shut))
    this.hinge = ((T[0] + T[1]) / 2 + 0.02) * Math.sin((Math.PI / 2) * shut) ** 2
    for (const sd of [0, 1]) for (let l = 0; l < LAY; l++) {
      const pts = profile(W, T[sd], zg, l / (LAY - 1), this.flat[sd][l])
      this.side[sd][l] = pts.map(([x, z]) => this.put(sd, x, z))
    }
    // the way each open page runs, for the leaves that go from one to the other
    this.run = [0, 1].map((sd) => {
      const p = this.side[sd][LAY - 1], a = [], d = []
      for (let i = 1; i < NS; i++) {
        let t = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])
        if (!sd && t < -Math.PI / 2 + 0.01) t += 2 * Math.PI
        a.push(t); d.push(Math.hypot(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]))
      }
      return { a, d, o: p[0] }
    })
    return this
  }

  /** A point of one half, x measured outward from the gutter, stood up by that half's angle about the hinge. */
  put(sd, x, z) {
    const a = this.ang[sd], h = this.hinge, c = Math.cos(a), s = Math.sin(a)
    const X = x * c - (z - h) * s
    return [sd ? X : -X, h + x * s + (z - h) * c]
  }

  /** A leaf at t (0 lying right … 1 lying left). lead > 0: its free edge goes ahead of it. */
  leaf(t, lead, out) {
    const [L, R] = [this.run[0], this.run[1]], b = Math.sin(Math.PI * t)
    let x = R.o[0] + (L.o[0] - R.o[0]) * t, z = R.o[1] + (L.o[1] - R.o[1]) * t
    out[0][0] = x; out[0][1] = z
    for (let i = 1; i < NS; i++) {
      const s = S[i]
      let T = t + lead * b * (s ** 1.4 - 0.36)
      T = T < 0 ? 0 : T > 1 ? 1 : T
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
export function openSky(p, n, left, right) {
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
