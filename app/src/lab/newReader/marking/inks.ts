/**
 * The new reader's marker inks (DESIGN-RULES.md 3.2, 11.3, 11.4; NEW-BEHAVIOUR.md N-26): the stroke production draws
 * (careHighlight.ts careStroke, careStrokeBox kept) in the inks of tokens.css, read from the reader's root so every
 * theme block applies. The stored colour names do not change: `gold` is drawn in soft ochre.
 */
import type { HighlightColor } from '../../../types'

/** The five colours in the order the bar shows them (rule 11.4): soft ochre first. Stored names. */
export const NR_COLORS: readonly HighlightColor[] = ['gold', 'rose', 'sage', 'sky', 'lavender']

/** Stored colour (or useTextRangeHighlights' run colour, `warm` for gold) → its token name. */
const TOKEN: Record<string, string> = { gold: 'ochre', warm: 'ochre', rose: 'rose', sage: 'sage', sky: 'sky', lavender: 'lavender' }

export function nrColorToken(color: string): string {
  return TOKEN[color] ?? 'ochre'
}

/** `rgba(r,g,b,a)` → { rgb: 'r,g,b', a }. */
export function parseRgba(value: string): { rgb: string; a: number } | null {
  const match = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/.exec(value)
  if (!match) return null
  return { rgb: `${Math.round(Number(match[1]))},${Math.round(Number(match[2]))},${Math.round(Number(match[3]))}`, a: match[4] === undefined ? 1 : Number(match[4]) }
}

/**
 * The ink a saved highlight of `color` is drawn in under `root` (`--nr-hl-<token>` of the theme), or null outside the
 * new reader. `firstPass`: the thin pass while selecting (`--nr-hl-first-pass` of the full ink).
 */
export function markerInk(root: Element, color: string, firstPass = false): { rgb: string; a: number } | null {
  const host = root.closest('.lab[data-new-reader="1"]')
  if (!host) return null
  const style = getComputedStyle(host)
  const ink = parseRgba(style.getPropertyValue(`--nr-hl-${nrColorToken(color)}`).trim())
  if (!ink) return null
  if (!firstPass) return ink
  const share = Number.parseFloat(style.getPropertyValue('--nr-hl-first-pass')) || 0.42
  return { rgb: ink.rgb, a: Math.round(ink.a * share * 1000) / 1000 }
}
