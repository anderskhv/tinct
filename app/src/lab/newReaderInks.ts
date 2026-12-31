/**
 * The new reader's marker inks, in the first page's code (not the lazy marking chunk), so a
 * saved highlight is drawn in its new ink in the same frame as the text. The marking chunk (newReader/marking) arrives
 * on an idle callback 1-2 s after the first page; when the inks lived only there, saved highlights waited for it
 * (Anders, 16 Dec 2026: "I refreshed the page and the highlights changed into some less pleasant colors"). The tokens
 * (`--nr-hl-*`, newReader/tokens.css) come with the core's stylesheet, which main.tsx awaits before the first render.
 *
 * Inks (DESIGN-RULES.md 3.2, 11.3, 11.4; NEW-BEHAVIOUR.md N-26): the stroke production draws (careHighlight.ts
 * careStroke, careStrokeBox kept) in the inks of tokens.css, read from the reader's root so every theme block applies.
 * The stored colour names do not change: `gold` is drawn in soft ochre. Notes (DESIGN-RULES.md 5.5, 11.3): a mark with
 * note text, unless the reader also highlighted it (`inked`), is drawn as a thin underline, not with the marker; its
 * words are named here from the first render, and the underline itself (marks.ts, with its styles) comes with the
 * marking module.
 */
import type { HighlightColor } from '../types'
import type { LabHighlight } from './labHighlights'
import { book3dUp } from './book3dSeam'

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
  const tokens = themeTokens(host)
  const ink = tokens.inks[nrColorToken(color)] ?? null
  if (!ink) return null
  if (!firstPass) return ink
  return { rgb: ink.rgb, a: Math.round(ink.a * tokens.firstPass * 1000) / 1000 }
}

/**
 * The theme's inks, read once per painting pass. The painter draws every stroke in one synchronous loop and appends
 * each stroke as it goes; reading a computed style there forced a style pass per stroke (seconds in the margin reader
 * with hundreds of marks). One read serves the whole pass; the cache is dropped right after it.
 */
type Ink = { rgb: string; a: number }
let cached: { host: Element; inks: Record<string, Ink | null>; firstPass: number } | null = null
function themeTokens(host: Element) {
  if (cached && cached.host === host) return cached
  const style = getComputedStyle(host)
  const inks: Record<string, Ink | null> = {}
  for (const token of ['ochre', 'rose', 'sage', 'sky', 'lavender']) inks[token] = parseRgba(style.getPropertyValue(`--nr-hl-${token}`).trim())
  cached = { host, inks, firstPass: Number.parseFloat(style.getPropertyValue('--nr-hl-first-pass')) || 0.42 }
  queueMicrotask(() => { cached = null })
  return cached
}

/** The reader wrote a note on this mark, however its passage is drawn: it has a number, a card and a line in the notes. */
export function hasNote(mark: Pick<LabHighlight, 'note'> | null | undefined): boolean {
  return !!mark?.note?.trim()
}

// An own book's marks take no unknown field (userBook/ownTextMarksSync.ts), so that they were highlighted is kept here.
const INKED_KEY = 'tinct-nr-notes-inked'
let inkedHere: Set<string> | null = null
function inkedOnDevice(): Set<string> {
  if (inkedHere) return inkedHere
  try { const list = JSON.parse(localStorage.getItem(INKED_KEY) || '[]'); inkedHere = new Set(Array.isArray(list) ? list.filter(id => typeof id === 'string') : []) } catch { inkedHere = new Set() }
  return inkedHere
}
export function keepInkedHere(ids: readonly string[]): void {
  const kept = inkedOnDevice()
  ids.forEach(id => kept.add(id))
  try { localStorage.setItem(INKED_KEY, JSON.stringify([...kept].slice(-400))) } catch { /* kept for this visit only */ }
}

/** A mark the new reader draws as a note (underline and number), not with the marker. */
export function isNoteMark(mark: Pick<LabHighlight, 'note'> & { id?: string; inked?: boolean } | null | undefined): boolean {
  return hasNote(mark) && !mark!.inked && !(mark!.id && inkedOnDevice().has(mark!.id))
}

/** The painted words of note `id` in `line` carry `data-nr-note` (LabPassage, new reader only). */
export function lineHasNote(line: Element, id: string): boolean {
  return !!line.querySelector(`[data-highlight-id="${CSS.escape(id)}"][data-nr-note]`)
}

export type NrMark = Pick<LabHighlight, 'id' | 'note' | 'color'> & { inked?: boolean }

/** A note just begun, no word of it written: with the 3D book it is underlined from the start, never first shown as a highlight. */
const isBegun = (mark: NrMark, openMarkId: string | null) => mark.id === openMarkId && !hasNote(mark) && !mark.inked && !inkedOnDevice().has(mark.id) && book3dUp()

/** The attributes of every word of a saved mark in the new reader: a note's words carry `data-nr-note`, and
 * `data-nr-open` while its card is open. */
export function wordAttributes(mark: NrMark, openMarkId: string | null): Record<string, string> | null {
  if (!isNoteMark(mark) && !isBegun(mark, openMarkId)) return null
  return mark.id === openMarkId ? { 'data-nr-note': '', 'data-nr-open': '' } : { 'data-nr-note': '' }
}

/** What of a mark changes its words in the new reader (LabPassage's stable-line signature). */
export function markSignature(mark: NrMark, openMarkId: string | null): string {
  return `${isNoteMark(mark) || isBegun(mark, openMarkId) ? 'n' : ''}${mark.id === openMarkId ? 'o' : ''}`
}
