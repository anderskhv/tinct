/**
 * Chapter heads of the edge cases (DESIGN-RULES.md 16.3, 7.1; NEW-BEHAVIOUR.md N-60, N-61; STATES.md F338–F345).
 * Pure functions; interface words come from READER_COPY through `t`. Chapter names, part names and book titles are
 * book data: they are set as the edition has them.
 *
 * - A chapter titled with a number prefix ("I. Fyodor Pavlovitch Karamazov", "3. …") or with a name alone ("A Case of
 *   Identity") gets the unit line its edition leaves out: "CHAPTER I." / "Fyodor Pavlovitch Karamazov.",
 *   "CHAPTER 3." / "A Case of Identity." (F341, F342).
 * - Its label in the bar and the pill puts the number first ("Chapter 3 — A Case of Identity" → pill "3 · A Case of…",
 *   rule 7.1); a chapter in a part reads "Book I · Chapter I" in the bar (F342).
 * - A long book title on a head steps down in size to stay on one line, then sets on two balanced lines (F338, F341,
 *   F342: the reference's `bt long` and `bt long2`).
 */
import type { ReaderText } from '../../../../i18n/readerCopy'

const UNIT_WORD = /^\s*(chapter|book|letter|act|part|canto|scene|psalm|psalms|kapitel|bog|brev|prologue|epilogue|preface|introduction|volume)\b/i
const PREFIX = /^\s*([IVXLCDM]+|\d+)\.\s+(\S.*)$/

function stopped(text: string): string {
  return /[.!?…:;]$/.test(text) ? text : `${text}.`
}

/** The chapter's number and name when its title is "I. Name", "3. Name" or a name alone; else null. */
export function edgeChapterParts(title: string, chapterNumber: number): { number: string; name: string } | null {
  const trimmed = title.trim()
  if (!trimmed || /\s[—–]\s/.test(trimmed) || UNIT_WORD.test(trimmed)) return null
  const prefixed = PREFIX.exec(trimmed)
  if (prefixed) return { number: prefixed[1], name: prefixed[2].trim() }
  if (/^\d+$/.test(trimmed)) return null
  return { number: String(chapterNumber), name: trimmed }
}

/** The head's lines for such a chapter, or null to keep the head built from the title (core/text.ts). */
export function edgeHeadLines(title: string, chapterNumber: number, bookTitle: string): { book: string; unit: string; name: string | null } | null {
  const parts = edgeChapterParts(title, chapterNumber)
  if (!parts) return null
  // The unit is the book's own word for its chapters, as its other heads print it ("Chapter 1"): book data, as in
  // the S7 own-book heads (editions/own.ts), not an interface string.
  return { book: bookTitle, unit: stopped(`Chapter ${parts.number}`), name: stopped(parts.name) }
}

/** "Book 1 — The History Of A Family" → "Book 1". The unit of a part's title. */
export function partUnit(partTitle: string): string {
  const at = partTitle.search(/\s+[—–:]\s+/)
  return (at >= 0 ? partTitle.slice(0, at) : partTitle).trim()
}

/** "Book 1" → "Book I": a part's number set in roman, as books that number their chapters in roman set it. */
export function romanUnit(unit: string): string {
  return unit.replace(/\b(\d{1,3})\b/, (_, digits: string) => {
    let n = Number(digits), out = ''
    for (const [value, letters] of [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const) {
      while (n >= value) { out += letters; n -= value }
    }
    return out || digits
  })
}

/** The part's name after its unit: "Book I — The History Of A Family" → "The History Of A Family". */
export function partName(partTitle: string): string | null {
  const at = partTitle.search(/\s+[—–:]\s+/)
  return at >= 0 ? partTitle.slice(at).replace(/^\s+[—–:]\s+/, '').trim() || null : null
}

/**
 * The label the bar and the pill read for a chapter. A chapter in a part whose title has a number prefix:
 * "Book I · Chapter I". A chapter with a number prefix or a name alone: "Chapter 3 — A Case of Identity". Else the
 * title as it is.
 */
export function edgeChapterLabel(title: string, chapterNumber: number, part?: string | null): string {
  const parts = edgeChapterParts(title, chapterNumber)
  if (!parts) return title
  const unit = `Chapter ${parts.number}`
  if (part && PREFIX.test(title.trim())) {
    const roman = /^[IVXLCDM]+$/.test(parts.number)
    return `${roman ? romanUnit(partUnit(part)) : partUnit(part)} · ${unit}`
  }
  return `${unit} — ${parts.name}`
}

/** How a book title fits one line of the head: as it is, a size down (`long`), or two balanced lines (`long2`). */
export type NrTitleFit = 'long' | 'long2' | null

let canvas: HTMLCanvasElement | null = null

/** Widths already measured: LabApp asks on every render, a page turn included (V4). */
const widths = new Map<string, number>()

function textWidth(text: string, font: string): number | null {
  if (typeof document === 'undefined') return null
  const key = `${font}|${text}`
  const known = widths.get(key)
  if (known != null) return known
  const measured = measureWidth(text, font)
  // Measured before the face has loaded, a width is the fallback face's: kept only once the fonts are ready.
  if (measured != null && document.fonts?.status === 'loaded') widths.set(key, measured)
  return measured
}

function measureWidth(text: string, font: string): number | null {
  canvas = canvas ?? document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return null
  context.font = font
  return context.measureText(text).width
}

/**
 * Whether the head's book title (capitals, 48 px × u, tracking .13 em) fits the measure; else whether it fits at the
 * reference's long size (38 px × u, tracking .1 em); else two lines (36 px × u, tracking .08 em). `scale` is the head's
 * scale (u × the text size factor).
 */
export function nrTitleFit(title: string, measure: number, scale: number): NrTitleFit {
  const text = title.toUpperCase()
  const width = (size: number, tracking: number) => {
    const plain = textWidth(text, `500 ${size}px "EB Garamond"`)
    return plain == null ? null : plain + (text.length + 1) * tracking * size
  }
  const normal = width(48 * scale, .13)
  if (normal == null || normal <= measure) return null
  const long = width(38 * scale, .1)
  return long != null && long <= measure ? 'long' : 'long2'
}

/**
 * A part's reading time, from its words at 250 words a minute (STATES.md F342 Data, designer default). Only the form
 * the package words, "{n} chapters · about 1 hour", has a copy row; any other length shows the chapter count alone
 * (QUESTIONS: S7b-questions Q-S7b-13).
 */
export function partLength(chapters: number, words: number | null, t: ReaderText): string {
  if (words != null && words > 0) {
    // Minutes rounded to the nearest 5; from 50 minutes on, the nearest half hour.
    const minutes = Math.round(words / 250 / 5) * 5
    const halfHours = Math.round(words / 250 / 30) / 2
    if (minutes >= 50 && halfHours === 1) return t('nr.part.lengthHour', { n: chapters, h: 1 })
  }
  return t('nr.part.length', { n: chapters })
}
