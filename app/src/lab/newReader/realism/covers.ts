/**
 * Calibrated leather cover lookup (STEPS.md step 7; owner ruling, Anders, 15 Dec 2026: "closest").
 *
 * Each book uses the nearest of the six calibrated leathers in `covers.json`:
 *   1. Direct lookup in `cover-map.json` (128 mapped books).
 *   2. For a book missing from the map (e.g. a user-added book or new catalogue addition), computes the nearest
 *      leather in CIELAB with lightness at half weight (`[0.5, 1, 1]`), matching `plate/map-covers.py`.
 */
import coversData from './covers.json'
import coverMapData from './cover-map.json'

export interface LeatherCover {
  id: string
  name: string
  top: string
  bottom: string
}

/** core/cloth.ts `DEFAULT_CLOTH`, not imported: the cloth table is in the reader's first bundle and must not become a file of its own (V9). leatherBook.parity.test.ts holds the two together. */
export const NO_CLOTH = { top: '#3b3329', bottom: '#2d271f' } as const

const COVERS: readonly LeatherCover[] = (coversData as { covers: LeatherCover[] }).covers
const COVERS_BY_ID: Record<string, LeatherCover> = Object.fromEntries(COVERS.map(c => [c.id, c]))
const COVER_MAP: Record<string, string> = (coverMapData as { books: Record<string, string> }).books

function parseHexRgb(color: string): [number, number, number] | null {
  const s = color.trim()
  const hex = s.match(/^#([0-9a-f]{6})$/i)?.[1]
  if (hex) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ]
  }
  const rgb = s.match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])]
  return null
}

function mixRgb(a: [number, number, number], b: [number, number, number]): [number, number, number] {
  return [
    Math.round((a[0] + b[0]) / 2),
    Math.round((a[1] + b[1]) / 2),
    Math.round((a[2] + b[2]) / 2),
  ]
}

/** sRGB [0..255] → CIE L*a*b* (D65), matching OpenCV `cv2.cvtColor(BGR/255, COLOR_BGR2LAB)`. */
function rgbToLab([r8, g8, b8]: [number, number, number]): [number, number, number] {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const r = lin(r8)
  const g = lin(g8)
  const b = lin(b8)
  // sRGB → XYZ (D65)
  const x = (r * 0.412453 + g * 0.35758 + b * 0.180423) / 0.950456
  const y = r * 0.212671 + g * 0.71516 + b * 0.072169
  const z = (r * 0.019334 + g * 0.119193 + b * 0.950227) / 1.088754
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)
  const L = y > 0.008856 ? 116 * fy - 16 : 903.3 * y
  const A = 500 * (fx - fy)
  const B = 200 * (fy - fz)
  return [L, A, B]
}

const COVER_LABS: readonly [LeatherCover, [number, number, number]][] = COVERS.map(c => {
  const top = parseHexRgb(c.top) ?? [42, 58, 47]
  const bot = parseHexRgb(c.bottom) ?? top
  return [c, rgbToLab(mixRgb(top, bot))]
})

/** Computes the nearest of the six calibrated leathers in CIELAB with lightness at half weight (`map-covers.py`). */
export function nearestLeatherCover(top: string, bottom: string): LeatherCover {
  const t = parseHexRgb(top)
  const b = parseHexRgb(bottom) ?? t
  if (!t || !b) return COVERS_BY_ID.forest ?? COVERS[0]
  const target = rgbToLab(mixRgb(t, b))
  let best = COVERS[0]
  let bestDist = Infinity
  for (const [cover, lab] of COVER_LABS) {
    const dL = (target[0] - lab[0]) * 0.5
    const dA = target[1] - lab[1]
    const dB = target[2] - lab[2]
    const d = dL * dL + dA * dA + dB * dB
    if (d < bestDist) {
      bestDist = d
      best = cover
    }
  }
  return best
}

/**
 * Returns the calibrated leather cover for `bookId` from `cover-map.json`, or computes the nearest leather
 * from the book's cloth colours (`fallbackTop` / `fallbackBottom`) when `bookId` is absent from the map. A book with no
 * cloth of its own either is bound as the library's shelf binds it (library_2/leather-book.js `leatherOf`): its cover
 * changed from green to near black as it left the shelf (Anders, 26 Dec 2026, The Gambler).
 */
export function leatherCoverForBook(
  bookId: string | null | undefined,
  fallbackTop: string,
  fallbackBottom: string,
): LeatherCover {
  const id = bookId?.trim()
  if (id) {
    const mapped = COVER_MAP[id]
    if (mapped && COVERS_BY_ID[mapped]) return COVERS_BY_ID[mapped]
  }
  if (fallbackTop === NO_CLOTH.top && fallbackBottom === NO_CLOTH.bottom) return COVERS_BY_ID.forest
  return nearestLeatherCover(fallbackTop, fallbackBottom)
}
