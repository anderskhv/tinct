/**
 * The "careful hand" highlighter (approved by Anders, 1 Dec 2026): one chisel-tip stroke per line fragment of a
 * highlight, drawn as an SVG at the fragment's true size behind the text.
 *
 * A port of `rnd`, `hash`, `INKS` and `stroke()` from the binding handoff,
 * docs/design/highlight-careful-hand-2026-12-01.html (branch claude/happy-brown-0x2zcz). Every value and formula
 * is copied as written except the inks and the slant of each end (Anders's changes, noted below): band height, edge positions, drift, the ink gradients, landing and lifting
 * ink, the streak and edge filters, the five inks and the seeding. The only change the reader's structure requires:
 * filter and gradient ids are unique in the whole document (the reader has many strokes on screen at once), with
 * a prefix of their own.
 */

/**
 * The five inks: rgb and opacity a, fluorescent highlighter inks (Anders, 1 Dec 2026, in place of the handoff's paler
 * inks). They replace gold, rose, sage, sky and lavender, in that order, in the drawing only.
 */
export const CARE_INKS = {
  warm: { rgb: '255,240,0', a: 0.62 },
  rose: { rgb: '255,70,165', a: 0.44 },
  sage: { rgb: '90,235,70', a: 0.46 },
  sky: { rgb: '40,170,255', a: 0.42 },
  lavender: { rgb: '165,100,255', a: 0.40 },
} as const
/**
 * The same inks on Night paper (Anders, 1 Dec 2026: "the same style on night"). Dark paper cannot be multiplied, so a
 * stroke lies over it as a translucent band; each opacity is 90% of the most that keeps the Night text (#bdb3a7) at
 * 4.5:1 or better against the band on the Night paper (#171411). Today's Night fills give yellow 4.1:1, green 3.6:1.
 */
export const CARE_INKS_NIGHT = {
  warm: { rgb: '255,240,0', a: 0.20 },
  rose: { rgb: '255,70,165', a: 0.36 },
  sage: { rgb: '90,235,70', a: 0.24 },
  sky: { rgb: '40,170,255', a: 0.32 },
  lavender: { rgb: '165,100,255', a: 0.38 },
} as const
export type CareInk = { rgb: string; a: number }
export type CareInkName = keyof typeof CARE_INKS

/** The handoff's seeded generator (xorshift), as written. */
export function careRnd(seed: number): () => number {
  let s = seed >>> 0 || 1
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000 }
}

/** The handoff's string hash (FNV-1a), as written. */
export function careHash(str: string): number {
  let h = 2166136261
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  return h >>> 0
}

/**
 * The seed of one fragment: a stable hash of the highlight's id plus the fragment's index (the spec's rule, Anders
 * 1 Dec 2026), so a highlight keeps exactly the same shape across renders, reloads and devices.
 */
export function careSeed(highlightId: string, fragmentIndex: number): number {
  return careHash(highlightId + fragmentIndex)
}

/**
 * The ids of one stroke's filter and gradients. They are the same every time the same stroke is drawn, so an unchanged
 * highlight gives the same markup (the 3D book prints a page by its markup, book3d/print.ts: a new id on every paint
 * was a new picture, printed without its stroke first, and the highlights blinked, owner video 1 Jan 2027). `key`
 * names the stroke in the document (the reader's own: passage, highlight and fragment), so ids stay unique there;
 * without one, the stroke's own values do.
 */
export function careStrokeId(key: string): string {
  return 'tch' + careHash(key).toString(36) + '-' + key.length.toString(36)
}

/**
 * One stroke, drawn at true size w × h: the handoff's `stroke()`. `first` is the highlight's first fragment (the tip
 * lands there), `last` its last (the tip lifts there). The SVG is (w + 16) × (h + 4), origin at (−8, −2). Without
 * `hug` (the public reader) every value is as before. In the new reader, true hugs the selection to its words and
 * 'saved' also draws the softer, pressure-sensitive pass for a saved highlight. `key`: see careStrokeId.
 */
export function careStroke(w: number, h: number, ink: CareInk, seed: number, first: boolean, last: boolean, hug: boolean | 'saved' = false, key?: string): string {
  const r = careRnd(seed), j = (n: number) => (r() - 0.5) * n, id = careStrokeId(key ?? [seed, w, h, ink.rgb, ink.a, first, last, hug].join('|'))
  // Saved marks use the same individually seeded chisel ends with a more pronounced slant and less bow.
  // The ends (Anders, 1 Dec 2026; the handoff cut both ends straight at one slant, min(0.26 h, 8)). Each end leans its
  // own way and by its own amount: back, upright or forward (from −0.12 h to +0.2 h), never more than 15% of the
  // stroke's width so a short word is not a parallelogram, and bows out a little, as a felt tip's end does. Drawn from a
  // generator of their own so every other value of the stroke stays exactly as the handoff draws it.
  const saved = hug === 'saved'
  const ra = careRnd(seed ^ 0x5bd1e995)
  const lean = () => {
    const slope = -0.12 + ra() * 0.32, cap = Math.min(8, w * 0.15)
    const v = h * (saved ? (slope < 0 ? -1 : 1) * (0.14 + Math.abs(slope) * 0.75) : slope)
    return Math.max(-cap, Math.min(cap, v)) / 2
  }
  const bow = () => h * (0.04 + ra() * (saved ? 0.045 : 0.1))
  const hsL = lean(), hsR = lean(), bowL = bow(), bowR = bow()
  const top = 1.2 + j(0.5), bot = h - 1.2 + j(0.5), drift = j(1.2)
  let x0 = first ? -1.5 + j(1) : -3, x1 = w + (last ? 1.5 + j(1.5) : 3)
  // `hug` (the new reader; owner feedback 18 Dec 2026, "lets do the drawn highlighter"): the same leaning, bowed ends,
  // each drawn inside the fragment, its furthest point at the fragment's own edge, so the tip lands on the first letter
  // and lifts on the last and nothing shows past the words (the ruling of 16 Dec 2026 stands). `e` is how far an end
  // reaches past x0 or x1: the bowed curve's furthest point, or the leaning corner where the lean is the greater.
  if (hug) { const e = (b: number, s: number) => Math.min(s * s < b * b ? b / 2 + s * s / 2 / b : Math.abs(s), w * 0.2); x0 = e(bowL, hsL); x1 = w - e(bowR, hsR) }
  // A saved stroke in the new reader follows the wrist in one shallow arc. Both long edges follow the same
  // curve, opening slightly under pressure, with a shorter sweep on small words. Anchor the tip at both ends.
  const sweep = saved ? Math.min(h * 0.135, w * 0.016, 3.2) : 0
  const arc = sweep * (2 * ra() - 1), bias = sweep * (ra() - 0.5), lift = sweep * (0.26 + ra() * 0.32)
  const bend = (edge: number, t: number, pressure: number) => edge + drift * t + Math.sin(t * Math.PI * (1 + r())) * 0.25
    + 4 * t * (1 - t) * (arc + bias * (2 * t - 1) + pressure * sweep * (1 - t)) - pressure * lift * t * t
  const yT = (t: number) => bend(top, t, -0.94), yB = (t: number) => bend(bot, t, 0.94)
  const d = `M${x0 + hsL},${yT(0)} C${w * 0.3},${yT(0.3)} ${w * 0.7},${yT(0.7)} ${x1 + hsR},${yT(1)} Q${x1 + bowR},${(yT(1) + yB(1)) / 2} ${x1 - hsR},${yB(1)} C${w * 0.7},${yB(0.7)} ${w * 0.3},${yB(0.3)} ${x0 - hsL},${yB(0)} Q${x0 - bowL},${(yT(0) + yB(0)) / 2} ${x0 + hsL},${yT(0)} Z`
  const a = ink.a, c = `rgb(${ink.rgb})`
  const capL = Math.min(14, w * 0.25), capR = Math.min(9, w * 0.2)
  // A few fibres hold less ink. Ease off and pick up again across a narrow track instead of drawing a hard
  // stripe. The tracks lean with the stroke, with a little play as the nib turns. Reuse the gradient and
  // grain, adding no filter passes and keeping the same peak opacity.
  const track = 0.29 + ra() * 0.30, dry = 0.13 + 0.22 * ra(), gap = 0.12 + ra() * 0.08
  const tilt = (drift + (ra() - 0.5) * sweep) / h
  const direction = saved ? ` gradientTransform="matrix(1 ${tilt} 0 1 0 ${-tilt / 2})"` : ''
  const fibres = saved ? [[-0.1, 0.97], [0, dry], [0.07, 0.96], [gap - 0.025, 0.93], [gap, 0.48], [gap + 0.035, 0.95]].map(([delta, density]) =>
    `<stop offset="${(track + delta).toFixed(3)}" stop-color="${c}" stop-opacity="${a * density}"/>`).join('') : ''
  return `<svg width="${w + 16}" height="${h + 4}" viewBox="${-8} ${-2} ${w + 16} ${h + 4}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"${direction}><stop offset="0" stop-color="${c}" stop-opacity="${a * 1.32}"/><stop offset=".16" stop-color="${c}" stop-opacity="${a}"/>${fibres}<stop offset=".84" stop-color="${c}" stop-opacity="${a * 0.96}"/><stop offset="1" stop-color="${c}" stop-opacity="${a * 1.26}"/></linearGradient>
    <linearGradient id="${id}h" gradientUnits="userSpaceOnUse" x1="${x0}" y1="0" x2="${x1}" y2="0">
      <stop offset="0" stop-color="${c}" stop-opacity="${first ? a * 0.55 : 0}"/><stop offset="${capL / w}" stop-color="${c}" stop-opacity="0"/>
      <stop offset="${1 - capR / w}" stop-color="${c}" stop-opacity="0"/><stop offset="1" stop-color="${c}" stop-opacity="${last ? a * 0.4 : 0}"/></linearGradient>
    <filter id="${id}" x="-2%" y="-20%" width="104%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="${(0.006 + r() * 0.004).toFixed(4)} 0.55" numOctaves="2" seed="${seed % 997}" result="n"/>
      <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${saved ? '0.92 0 0 0 0.46' : '0.28 0 0 0 0.8'}" result="m"/>
      <feComposite in="SourceGraphic" in2="m" operator="in" result="s"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="${(seed >> 3) % 997}" result="e"/>
      <feDisplacementMap in="s" in2="e" scale="0.9" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="0.3"/>
    </filter>
  </defs>
  <g filter="url(#${id})"><path d="${d}" fill="url(#${id}v)"/><path d="${d}" fill="url(#${id}h)"/></g></svg>`
}

/**
 * Where a fragment's stroke sits, from the handoff's `draw()`: the SVG's left and top relative to the line, for a
 * fragment whose box is (left, top, bottom) relative to the line, at font size f. Band height h = 1.18 f, centred on
 * the fragment's vertical middle, moved down by 0.04 f; the SVG's 8px left and 2px top margins are taken off.
 */
export function careStrokeBox(fragment: { left: number; top: number; bottom: number; width: number }, fontSize: number): { left: number; top: number; width: number; height: number } {
  const h = fontSize * 1.18, mid = (fragment.top + fragment.bottom) / 2
  return { left: fragment.left - 8, top: mid - h / 2 - 2 + fontSize * 0.04, width: fragment.width, height: h }
}
