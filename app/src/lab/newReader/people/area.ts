/**
 * Somewhere that is not one spot, drawn as an engraved map would: a stretch of land is hatched, without an outline since
 * the book gives none, and a mountain range is a line of small hills. Hatching and hills keep their size when the map is
 * zoomed; there are only more of them.
 */
import type { Area } from './model'

type Point = [number, number]
const HATCH = 6
const HILL = 17

/** The same uneven edge every time: a pen's, not a ruler's. */
const uneven = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }

export function drawArea(area: Area, at: (lon: number, lat: number) => Point, state: string): string {
  const points = area.at.map(([lon, lat]) => at(lon, lat))
  return `<g class="${state.trim()}">${area.kind === 'range' ? hills(points) : hatch(points)}</g>`
}

/** The rectangle the drawing fills. */
export function areaBox(area: Area, at: (lon: number, lat: number) => Point): [number, number, number, number] {
  const points = area.at.map(([lon, lat]) => at(lon, lat)), xs = points.map(p => p[0]), ys = points.map(p => p[1]), more = area.kind === 'range' ? HILL * .8 : 0
  return [Math.min(...xs) - more, Math.min(...ys) - more, Math.max(...xs) + more, Math.max(...ys) + more]
}

/** Slanting lines (down to the left), cut where they cross the outline. */
export function hatch(points: Point[]): string {
  // Along x + y = c, so each line is found by its c.
  const sums = points.map(([x, y]) => x + y), first = Math.ceil(Math.min(...sums) / HATCH), last = Math.floor(Math.max(...sums) / HATCH)
  if (last - first > 600) return ''
  let d = ''
  for (let n = first; n <= last; n++) {
    const c = n * HATCH, cuts: number[] = []
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length], from = a[0] + a[1] - c, to = b[0] + b[1] - c
      if (from < 0 !== to < 0) cuts.push(a[0] + (b[0] - a[0]) * from / (from - to))
    })
    cuts.sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const x0 = cuts[i] + uneven(n) * 9, x1 = cuts[i + 1] - uneven(n + .5) * 9
      if (x1 - x0 > 3) d += `M${x0.toFixed(1)},${(c - x0).toFixed(1)}L${x1.toFixed(1)},${(c - x1).toFixed(1)}`
    }
  }
  return `<path d="${d}"/>`
}

/** Hills along the line, shaded on the right, every other one a little behind. */
function hills(points: Point[]): string {
  const lengths = points.slice(1).map((b, i) => Math.hypot(b[0] - points[i][0], b[1] - points[i][1])), whole = lengths.reduce((a, b) => a + b, 0)
  const count = Math.min(80, Math.max(3, Math.round(whole / (HILL * .72))))
  const peaks = Array.from({ length: count }, (_, n): [number, number, number] => {
    let left = whole * (n + .5) / count, i = 0
    while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++]
    const f = left / (lengths[i] || 1), a = points[i], b = points[i + 1]
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + (n % 2 ? 4 : -4), HILL * (.5 + uneven(n) * .28)]
  })
  // The nearer ones last, so they stand in front.
  return peaks.sort((a, b) => a[1] - b[1]).map(([x, y, h]) => {
    const p = (dx: number, dy: number) => `${(x + dx * h).toFixed(1)},${(y + dy * h).toFixed(1)}`
    return `<path class="is-hill" d="M${p(-.95, .5)}Q${p(-.4, .1)} ${p(-.12, -.62)}Q${p(.05, -.8)} ${p(.2, -.5)}Q${p(.5, .1)} ${p(.95, .5)}"/>`
      + `<path d="M${p(.12, -.45)}L${p(.02, .4)}M${p(.27, -.2)}L${p(.24, .42)}M${p(.45, .08)}L${p(.45, .44)}"/>`
  }).join('')
}
