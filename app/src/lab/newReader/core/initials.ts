/**
 * The engraved initial that opens every chapter (DESIGN-RULES.md 2.8; build/DATA.md § 1).
 *
 * The drawings are generated at build time (`scripts/initials/make.py`) into `../initials/initials.json`: 26 letters
 * × 7 motifs. Which drawing a chapter gets is the rule below; nothing is chosen by hand.
 */

import { looksLikeHeading, paragraphSetRagged } from '../../labParagraphStyle'

/** Sea motifs are for Moby-Dick only. */
const SEA = ['waves', 'rope', 'harpoons', 'patchwork', 'rigging', 'shells'] as const
/** Every other book. */
const NEUTRAL = ['vines', 'patchwork', 'rope'] as const
const MOBY_DICK: Record<number, string> = { 1: 'waves', 2: 'rope', 3: 'harpoons', 4: 'patchwork', 9: 'rigging', 12: 'shells' }

/** The motif of a chapter's initial; `chapterNumber` is the number printed in the head. */
export function initialMotif(bookId: string, chapterNumber: number): string {
  const n = Math.abs(Math.trunc(chapterNumber))
  if (bookId === 'moby-dick') return MOBY_DICK[n] ?? SEA[(n + 2) % 6]
  return NEUTRAL[n % 3]
}

/** Opening quotation marks and brackets the initial skips (printers drop them), a Bible's verse number before the
 * first word (verse 1 is not printed after the initial; NEW-BEHAVIOUR.md N-57) and the World English Bible's
 * superscription brackets ("¹ <<A Psalm by David.>>", not drawn; LabPassage nrPlainWord). */
const SKIPPED = /^[“‘"'([<\s\u00B9\u00B2\u00B3\u2070-\u2079]+/

/**
 * The letter the initial draws: the first character of the chapter's first paragraph after opening quotation marks
 * and brackets, upper-cased. `null` when it is not A–Z (a digit, É, Æ, a non-Latin letter): then there is no initial.
 */
export function initialLetter(paragraph: string | undefined): string | null {
  if (!paragraph || isStageLine(paragraph) || isSetApartLine(paragraph)) return null
  const first = paragraph.replace(SKIPPED, '').charAt(0).toUpperCase()
  return /^[A-Z]$/.test(first) ? first : null
}

/**
 * A first paragraph that is not running prose: a heading, subtitle, byline, label or line (a paragraph with a recorded
 * kind, which covers verse set as lines), a short all-capitals or title-cased line ("A DOLL'S HOUSE"), or the Project
 * Gutenberg boilerplate a text still opens with. The initial never draws it (owner round, 16 Dec 2026; DATA.md § 1).
 */
export function isSetApartLine(paragraph: string): boolean {
  const text = paragraph.trim()
  // A numbered sonnet label is separate from the poem. A float here
  // would hide the first letters of the hanging verse lines below it.
  if (/^Sonn?et\s+\d+$/i.test(text)) return true
  return paragraphSetRagged(paragraph) || looksLikeHeading(text) || /^(?:the\s+)?project gutenberg\b/i.test(text)
}

/**
 * A play's stage direction or a speaker's label opens the paragraph ("[Enter Chorus.]", "(Aside)", "Enter Romeo.",
 * "SOCRATES. Why have you come…", "FIRST CITIZEN."). The initial never draws it (owner ruling 11 Dec 2026: "never put
 * the drop cap on a stage direction or speaker label"): that chapter opens without an initial.
 */
export function isStageLine(paragraph: string): boolean {
  const text = paragraph.trim()
  if (text.startsWith('[')) return true
  if (/^\([^)]*\)[.\s]*$/.test(text)) return true
  if (/^(Enter|Exit|Exeunt|Re-enter|Re-enters|Enters|Exits|Flourish|Alarum|Alarums|Sennet|Trumpets?|Music)\b/.test(text)) return true
  const label = /^([A-ZÀ-ÞĀ-Ž][A-ZÀ-ÞĀ-Ž'’ -]*[A-ZÀ-ÞĀ-Ž])\s*[.:](\s|$)/.exec(text)
  return !!label && label[1].replace(/[^A-ZÀ-ÞĀ-Ž]/g, '').length >= 3 && !NOT_SPEAKERS.has(label[1])
}

/** Capitals before a full stop that are not a speaker: abbreviations a chapter can open with. */
const NOT_SPEAKERS = new Set(['MRS', 'MME', 'MLLE', 'MESSRS', 'REV', 'HON', 'GEN', 'COL', 'CAPT', 'LIEUT', 'SGT', 'PROF', 'VOL', 'CHAP', 'NO'])

/**
 * Whether the paragraph's first word is the initial's letter alone ("I stuffed a shirt…"). The initial draws the whole
 * word then, and the page hides the word with the space after it, so the next word starts the line (F019, F348).
 */
export function initialIsWord(paragraph: string | undefined): boolean {
  if (!paragraph) return false
  // A Bible chapter's verse 1 number is not printed (N-57): the word after it is the first word ("¹ I will lift up").
  const text = paragraph.trimStart().replace(VERSE_ONE, '')
  const first = text.split(/\s/, 1)[0] ?? ''
  return /^[“‘"'([<]*[A-Za-z]$/.test(first) && /\s/.test(text.charAt(first.length))
}

/** A leading verse number in superscript figures and the space after it. */
const VERSE_ONE = /^[\u00B9\u00B2\u00B3\u2070-\u2079]+\s+/

/** The number printed in a chapter's head: the first number of its title ("Chapter 3 — The Spouter-Inn" → 3). */
export function printedChapterNumber(title: string, fallback: number): number {
  const found = /(\d+)/.exec(title)
  return found ? Number(found[1]) : fallback
}

let drawings: Record<string, string> | null = null
let loading: Promise<void> | null = null

/** The drawings arrive with a second request (build/TESTS.md § 5, V9); the initial's box is reserved before. */
export function loadInitials(): Promise<void> {
  loading ??= import('../initials/initials.json')
    .then(module => { drawings = (module.default as { svg: Record<string, string> }).svg })
    .catch(() => { loading = null })
  return loading ?? Promise.resolve()
}

export function initialsLoaded(): boolean {
  return drawings != null
}

/**
 * The drawing for a letter and motif as SVG markup, with its clip path made unique to this instance (two openings on
 * one screen must not share one id). `null` while the drawings are not loaded or for an unknown key.
 */
export function initialSvg(letter: string, motif: string, uid: string): string | null {
  const svg = drawings?.[`${letter}|${motif}`]
  if (!svg) return null
  const id = `nr-initial-${uid.replace(/[^a-zA-Z0-9_-]/g, '')}`
  return svg.replace(/id="(cl\d*)"/g, `id="${id}"`).replace(/url\(#cl\d*\)/g, `url(#${id})`)
}
