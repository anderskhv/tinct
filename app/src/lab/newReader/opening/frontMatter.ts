/**
 * Slice S6's pure rules: the title page's parts (build/DATA.md § 3, § 9, § 11), the roman folios of the front
 * matter, the quiet lines' priority (INTERACTION.md R-154) and The End's figures (build/DATA.md § 5).
 * Nothing here reads storage or the network; the components and LabApp hand the data in.
 */
import type { EditionDifficulty } from '../../editionDifficulty'
import { EARLIER_BOOK_ID, PRIVATE_BOOK_ID, TALLY_STARTED_DAY, type LedgerRow } from '../../../readingTime/model'
import type { LabHighlight } from '../../labHighlights'

// ── Difficulty (DATA.md § 3) ─────────────────────────────────────────────────────────────────────────────────────

/** Production's three levels as dots of five: Easy 2, Medium 3, Hard 4. No level, no line. */
export function difficultyFilled(level: EditionDifficulty | undefined): number | null {
  return level === 'Easy' ? 2 : level === 'Medium' ? 3 : level === 'Hard' ? 4 : null
}

export function difficultyDots(filled: number): string {
  return '●'.repeat(filled) + '○'.repeat(Math.max(0, 5 - filled))
}

// ── The opening line (DESIGN-RULES.md 15.3; DATA.md § 11) ─────────────────────────────────────────────────────────

export const OPENING_LINE_CHARS = 100

/**
 * The first words of chapter 1, cut at the last whole word within 100 characters, then "…", in quotation marks.
 * Not the first sentence, and not cut at a sentence end. A text of 100 characters or fewer is shown whole.
 */
export function openingLine(paragraphs: readonly string[] | null | undefined, max = OPENING_LINE_CHARS): string | null {
  if (!paragraphs?.length) return null
  // The book text marks italics with _ or * (the reader draws them); the quoted line shows the words alone.
  const text = paragraphs.map(paragraph => String(paragraph ?? '')).join(' ').replace(/[_*]+/g, '').replace(/\s+/g, ' ').trim()
  if (!text) return null
  if (text.length <= max) return `“${text}”`
  const head = text.slice(0, max + 1)
  const cut = head.lastIndexOf(' ')
  const words = (cut > 0 ? head.slice(0, cut) : text.slice(0, max)).replace(/[\s,;:—–-]+$/u, '')
  return `“${words}…”`
}

// ── Roman folios (front matter) ───────────────────────────────────────────────────────────────────────────────────

export function romanFolio(n: number): string {
  if (!Number.isFinite(n) || n < 1) return ''
  const table: Array<[number, string]> = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]
  let rest = Math.floor(n)
  let out = ''
  for (const [value, letters] of table) while (rest >= value) { out += letters; rest -= value }
  return out
}

/**
 * Where the front matter's pages stand. On the spread the title page faces chapter 1's first page, the book's landing
 * (owner ruling 9 Dec 2026, item 11: the opening lands on [title page | chapter 1], the cover never shown twice); the
 * author block and the introduction come before it, one page turn back, two columns a spread, each leaf with the
 * running head and the folio after the title page's iii (as a printed book's half-title is i and its back ii). The phone
 * shows one column a page, the title page as i.
 */
export interface FrontLeaf {
  /** The flow's column shown on this leaf. */
  column: number | null
  folio: string
  /** The running head "introduction": on every leaf after the title page. */
  runningHead: boolean
}

export function frontSpread(spread: number, withTitle = false): { left: FrontLeaf; right: FrontLeaf } {
  const left = 2 * Math.max(0, spread)
  // With the title page in the flow (a layout with no landing spread: the margin reader, Compare), it is the first leaf,
  // iii, with no running head.
  const first = withTitle ? 3 : 4
  const title = withTitle && left === 0
  return {
    left: { column: left, folio: romanFolio(first + left), runningHead: !title },
    right: { column: left + 1, folio: romanFolio(first + left + 1), runningHead: true },
  }
}

export function frontPhonePage(page: number): FrontLeaf {
  return { column: page, folio: romanFolio(page + 1), runningHead: false }
}

/** How many spreads the introduction's columns fill on the spread: two a spread. */
export function frontSpreadCount(columns: number): number {
  return Math.max(1, Math.ceil(Math.max(0, columns) / 2))
}

// ── Quiet lines (INTERACTION.md R-154) ────────────────────────────────────────────────────────────────────────────

export type NrNoticeKind = 'account' | 'offline' | 'finding-place' | 'late-place' | 'further-place' | 'last-position' | 'back-to-reading' | 'welcome-back' | 'undo'

/** Highest first: an undo line · moved to your latest place · continue from chapter N · last position · back to reading · welcome back. */
const NOTICE_ORDER: NrNoticeKind[] = ['finding-place', 'undo', 'late-place', 'further-place', 'last-position', 'back-to-reading', 'welcome-back', 'offline', 'account']

/** The one line that shows when several are due (R-154: only one quiet line at a time). */
export function pickNotice<T extends { kind: NrNoticeKind }>(candidates: ReadonlyArray<T | null | undefined | false>): T | null {
  let best: T | null = null
  for (const candidate of candidates) {
    if (!candidate) continue
    if (!best || NOTICE_ORDER.indexOf(candidate.kind) < NOTICE_ORDER.indexOf(best.kind)) best = candidate
  }
  return best
}

// ── The End's figures (DATA.md § 5) ───────────────────────────────────────────────────────────────────────────────

export interface EndFigures {
  /** The ledger's first and last day of reading this book ("YYYY-MM-DD"), each null when it may not be shown. */
  begun: string | null
  finished: string | null
  /** Only one day of reading: "read on 7 December" in place of the two dates. */
  readOn: string | null
  chapters: number
  highlights: number
  notes: number
  /** Whole hours listened, shown only when at least 1. */
  hours: number
}

export function endFigures(input: {
  bookId: string
  privateBook: boolean
  chapters: number
  /** Ledger rows (the account's and this device's pending ones); null when the ledger could not be read or is off. */
  ledger: readonly LedgerRow[] | null
  marks: readonly LabHighlight[]
  /** Chapter notes for this book kept apart from the marks (the chapter-note kind is in the marks already). */
  extraNotes?: number
}): EndFigures {
  const own = input.marks.filter(mark => (mark.bookId ?? '') === input.bookId)
  const notes = own.filter(mark => mark.kind === 'chapter' || !!mark.note?.trim()).length + (input.extraNotes ?? 0)
  const highlights = own.filter(mark => mark.kind !== 'chapter' && !mark.note?.trim()).length
  let begun: string | null = null
  let finished: string | null = null
  let readOn: string | null = null
  let hours = 0
  if (input.ledger && !input.privateBook && input.bookId !== PRIVATE_BOOK_ID) {
    const rows = input.ledger.filter(row => row.bookId === input.bookId && row.read + row.listen > 0)
    const days = [...new Set(rows.map(row => row.day))].sort()
    const earlier = input.ledger.some(row => row.bookId === EARLIER_BOOK_ID && row.read + row.listen > 0)
    if (days.length === 1) readOn = days[0]
    else if (days.length > 1) {
      finished = days[days.length - 1]
      begun = days[0] === TALLY_STARTED_DAY || days[0] < TALLY_STARTED_DAY || earlier ? null : days[0]
    }
    const listen = rows.reduce((sum, row) => sum + Math.max(0, row.listen), 0)
    hours = Math.floor(listen / 3600)
  }
  return { begun, finished, readOn, chapters: input.chapters, highlights, notes, hours: hours >= 1 ? hours : 0 }
}

/** "14 November" in the reader's language; the year only when begun and finished differ in year. */
export function endDate(day: string, lang: string, withYear = false): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return day
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return date.toLocaleDateString(lang === 'da' ? 'da-DK' : 'en-GB', { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC' })
}
