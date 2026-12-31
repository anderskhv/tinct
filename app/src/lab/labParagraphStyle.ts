/**
 * Presentation of any book beyond running prose: subheadings, list items,
 * labels, a chapter's subtitle and byline, links, and a book's title opening.
 * Applied at render time only.
 *
 * Every edition keeps the same shape -- chapters of plain paragraph strings --
 * so positions (`paragraphIndex:wordIndex`), highlights, word counts,
 * pagination and the companion's context are untouched. What a paragraph IS (a
 * heading, a list item, a line of verse) travels beside it in the chapter
 * (`kinds`, `links`: types/index.ts), for a built-in edition's chapter JSON
 * and a reader's own converted EPUB alike, and is registered here as the
 * chapter loads (`registerChapterStructure`), looked up by paragraph TEXT,
 * exactly as verse lineation is (labVerseLines.ts): the reader paints a
 * paragraph through several components and measurement copies, and every one
 * of them already has the paragraph's text. A chapter that records nothing
 * stays prose, except that a heading line is still kept with the text after
 * it (`looksLikeHeading`).
 *
 * A bare web address in the text ("https://youtu.be/…") is a link wherever it
 * appears; it is shown as its domain with an arrow ("youtu.be ↗") and opens in
 * a new tab. The address itself stays the stored word, so copying, highlights
 * and positions see the real text.
 */

import type { Chapter, ParagraphKind } from '../types'
import { isFigureToken, registerFigures } from './labFigures'

/**
 * A book's own kinds, and two the reader derives from the text itself:
 * `index`, a run of short items separated by bullets (isSeparatedList), and
 * `argument`, the prose argument a verse translation opens a book with
 * (registerArgument).
 */
export type LabParagraphKind = ParagraphKind | 'index' | 'argument'

const KINDS = new Set<LabParagraphKind>(['heading', 'label', 'item', 'subtitle', 'byline', 'line'])

/** Paragraph text -> its kind. `null` records a contradiction: the same text registered as two kinds paints as prose. */
const kinds = new Map<string, LabParagraphKind | null>()

/** Paragraph text -> external links by word range [from, to). */
const links = new Map<string, Array<[number, number, string]> | null>()

export interface LabBookOpening {
  title: string; subtitle?: string; author?: string
  /** A reader's own book's dedication or epigraph, set between its title and its first chapter's heading. */
  front?: { kind: 'dedication' | 'epigraph'; lines: string[] }
}

/** A part or section title page a chapter opens under: its title and the lines set under it. */
export interface LabChapterDivider { title: string; lines?: string[] }

/** Chapter title -> the book's title opening shown above that chapter's heading. */
const openings = new Map<string, LabBookOpening>()

/** Chapter title -> the part and section title pages shown above that chapter's heading, outermost first. */
const dividers = new Map<string, LabChapterDivider[]>()

export function registerParagraphKinds(paragraphs: string[], list: ReadonlyArray<LabParagraphKind | null | undefined> | undefined): void {
  if (!list) return
  paragraphs.forEach((text, index) => {
    const kind = list[index]
    if (!text || !kind || !KINDS.has(kind)) return
    if (kinds.has(text) && kinds.get(text) !== kind) { kinds.set(text, null); return }
    kinds.set(text, kind)
  })
}

/**
 * The prose argument at the head of a chapter of a verse edition (Pope gives every book of the Odyssey one): set
 * apart from the verse as print editions set it, under a small "Argument" label (lab.css `.is-kind-argument`).
 * Found by the chapter's shape, never by its words (labEditionSwitch leadingPreface: a first paragraph not set in
 * verse lines in a chapter otherwise set in them); the caller registers it as the chapter loads. The text, its word
 * indexes and positions are untouched.
 */
export function registerArgument(text: string | undefined): void {
  if (!text || (kinds.has(text) && kinds.get(text) !== 'argument')) return
  kinds.set(text, 'argument')
}

/** The paragraphs that open a chapter as its title's own: its subtitle, its author and the author's post. */
export function titleCreditLines(paragraphs: readonly string[] | null | undefined): number {
  if (!paragraphs) return 0
  const end = paragraphs.findIndex(text => !['subtitle', 'byline'].includes(paragraphKind(text) ?? ''))
  return end < 0 ? paragraphs.length : end
}

export function paragraphKind(text: string | undefined): LabParagraphKind | null {
  if (!text) return null
  return kinds.get(text) ?? (isSeparatedList(text) ? 'index' : null)
}

/**
 * Whether a paragraph is set apart from running prose: ragged-right and never
 * hyphenated (a heading, label, subtitle, byline, line of verse or address, an
 * index line). A list item is book text like a paragraph: justified,
 * hyphenated, and its last line on a page it continues past filled (lab.css).
 */
export function paragraphSetRagged(text: string | undefined): boolean {
  const kind = paragraphKind(text)
  // An argument is prose like a paragraph: justified and hyphenated.
  return !!kind && kind !== 'item' && kind !== 'argument'
}

/** Separators between items of a keyword or index line. */
const LIST_SEPARATOR = /\s•\s/g

/**
 * A keyword or index paragraph, in any book: short items joined by " • "
 * ("explanatory knowledge • genetic knowledge • universality • …"), three
 * separators or more. Justified, its few long gaps open into rivers, so it is
 * set ragged-right with no added hyphens (the `index` kind, lab.css).
 */
export function isSeparatedList(text: string | undefined): boolean {
  return !!text && (text.match(LIST_SEPARATOR)?.length ?? 0) >= 3
}

const SMALL_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'nor', 'but', 'of', 'for', 'in', 'on', 'to', 'at', 'by', 'with', 'from', 'into', 'as', 'vs', 'is', 'its', 'de', 'la', 'le', 'du', 'des', 'et'])

/** A line of ornaments that parts two scenes or sections: "* * *", "***", "•", "⁂". */
export function isStarBreak(text: string | undefined): boolean {
  return !!text && text.length <= 40 && /^\s*(?:[*∗⁎]\s*){1,20}$|^[\s·•⁂❧☙✦✧❦~]{1,12}$/u.test(text) && /\S/.test(text)
}

/**
 * A paragraph set as a heading in a book that records no kinds (every
 * built-in edition): a short line with no closing punctuation whose words are
 * all capitals or title-cased ("WHAT BEFELL DON QUIXOTE", "The Division of
 * Labour", "Limits Of The Township", "JULIE"), or a section break ("* * *").
 * Deliberately narrow: a lower-case or punctuated line is never one, so verse,
 * dialogue and BSB poetry lines stay prose.
 */
export function looksLikeHeading(text: string | undefined): boolean {
  const plain = (text || '').replace(/(^|\s)_+|_+(\s|$)/g, '$1$2').replace(/\s+/g, ' ').trim()
  if (!plain || plain.length > 80) return false
  if (/^(\*\s*){3,}$|^[—–-]{3,}$|^[·•⁂❧✦✧\s]{1,9}$/u.test(plain) && /\S/.test(plain)) return true
  // Starts with a letter and ends with a letter or digit: never a quotation,
  // a bracketed stage direction or a numbered verse.
  if (!/^\p{Lu}/u.test(plain) || !/[\p{L}\p{N}]$/u.test(plain)) return false
  // A stage exit belongs to the speech before it.
  if (/^(exit|exeunt|exeant)\b/i.test(plain)) return false
  const words = plain.split(' ')
  if (words.length > 10) return false
  const lettered = words.filter(word => /\p{L}/u.test(word))
  if (lettered.every(word => word === word.toUpperCase()) && plain.replace(/[^\p{L}]/gu, '').length >= 2) return true
  // Title case needs two words: one capitalised word alone ("Selah", a
  // letter's signature) is as likely to close what came before.
  return lettered.length >= 2 && lettered.every((word, index) => /^[^\p{L}]*\p{Lu}/u.test(word)
    || (index > 0 && SMALL_WORDS.has(word.toLowerCase().replace(/[^\p{L}]/gu, ''))))
}

/**
 * Headings and labels belong to the text after them: a page never ends on
 * one. A reader's own book says which paragraphs they are; any other book's
 * heading lines are recognised by their shape (`looksLikeHeading`).
 */
export function paragraphKeepsWithNext(text: string | undefined): boolean {
  if (!text) return false
  if (kinds.has(text)) {
    const kind = kinds.get(text)
    return kind === 'heading' || kind === 'label' || kind === 'subtitle'
  }
  return looksLikeHeading(text)
}

/** One capitalised word alone that names what follows, where "MARY" or "NAPOLEON" signs what went before. */
const NAMES_A_PIECE = /^(?:APPENDIX|BALLAD|CAROL|CHORUS|CONCLUSION|EPILOGUE|EPITAPH|FODNOTER|FOOTNOTES|GLOSS|HYMN|INDLEDNING|INTRODUCTION|NOTES?|POSTSCRIPT|PREFACE|PROCLAMATION|PROLOGUE|SONET|SONG|SONNET|SUMMARY|TILLÆG)$/
/** A division named by its number stands as a heading even with nothing after it. */
const DIVISION = /^(?:Section|Book|Part|Volume|Bind|Bog|Del)\s+(?:\d+|[IVXLC]+|\p{Lu}\p{Ll}+)\b/u

/**
 * The section headings of a chapter that records no kinds (most built-in editions): lines shaped like one
 * (`looksLikeHeading`) that also stand like one, over text of their own. A letter's greeting and signature, a date
 * line, a list of names and a poetry line in the Bible stay as they are. Registered as headings, they are set as a
 * marked heading is, with room around them (Anders, 27 Dec 2026). Not for plays: their short lines are speech and entrances.
 */
export function sectionHeadings(paragraphs: readonly string[]): Array<LabParagraphKind | null> | undefined {
  const plain = paragraphs.map(text => (text || '').replace(/(^|\s)_+|_+(\s|$)/g, '$1$2').replace(/\s+/g, ' ').trim())
  const shaped = paragraphs.map(text => !isStarBreak(text) && looksLikeHeading(text))
  const capitals = plain.map((text, index) => shaped[index] && text === text.toUpperCase())
  const numbered = paragraphs.filter(text => /^[⁰¹²³⁴-⁹]/.test(text || '')).length > paragraphs.length / 3
  // A chapter with many lines of capitals is cut up by them ("ORTHOGRAPHICAL" in Ulysses' newspaper office, "ALEPH" in a psalm).
  const cutUp = capitals.filter(Boolean).length >= 5
  let any = false
  const kinds = plain.map((text, index): LabParagraphKind | null => {
    if (!shaped[index]) return null
    const words = text.split(' '), next = plain[index + 1]
    const heading = capitals[index]
      ? !/\b1[4-9]\d\d$/.test(text) && (words.length > 1 ? !/^(?:\p{Lu}\.\s*)+\S+$/u.test(text) : next !== undefined && (cutUp || NAMES_A_PIECE.test(text)))
      : DIVISION.test(text) || !numbered && next !== undefined && (next.length >= 45 || shaped[index + 1] || !!text.match(/\b(?:Song|Chant)\b/))
        && !/^(?:my\s+)?(?:dear|dearest|yours?|kære)\b/i.test(text) && !/^(?:\p{Lu}\.\s*)+\S+$/u.test(text) && !/^(?:re-)?enter\b/i.test(text)
    any ||= heading
    return heading ? 'heading' : null
  })
  return any ? kinds : undefined
}

/** A paragraph that is one bracketed stage direction (or the start of one): "[Enter Francisco…]", "_[Exit.]_". */
export function isStageDirection(text: string | undefined): boolean {
  if (!text) return false
  const plain = text.replace(/\s+/g, ' ').trim()
  // A bracketed quotation is a translation or a source (Montaigne has a thousand), not something done on a stage.
  if (/^_?\[\s*["“”‘«„]/.test(plain)) return false
  // Opens with a bracket and either closes at the paragraph's end or runs on to the next paragraph ("[Enter Claudius,").
  return /^_?\[/.test(plain) && (/\][\W_]*$/.test(plain) || !plain.includes(']'))
}

/**
 * Classes for the block a paragraph slice paints in. `from` is the slice's
 * first word: a list item continued from the previous page has no bullet.
 */
export function paragraphKindClass(text: string | undefined, from = 0): string {
  // A figure (labFigures.ts) is a block of its own: never justified, never hyphenated.
  if (isFigureToken(text)) return ' is-figure'
  // A break between scenes or sections ("* * *"), whatever a converter called it: centred, with room around it.
  if (isStarBreak(text)) return ' is-star-break'
  const kind = paragraphKind(text)
  if (!kind) {
    // A play's whole-paragraph stage direction ("[Enter Francisco…]"): italic, no first-line indent.
    if (isStageDirection(text)) return ' is-stage-direction'
    // A short line set like a heading in a book that records no kinds: never justified (looksLikeHeading).
    if (looksLikeHeading(text)) return ' is-loose-heading'
    return ''
  }
  return ` is-kind-${kind}${kind === 'heading' && isSubheading(text) ? ' is-kind-subheading' : ''}${from > 0 ? ' is-kind-resumed' : ''}`
}

/** A sub-section's number opening a heading: a lower-case roman numeral or letter ("i.", "ii)", "a)", "(b)"). */
const SUB_NUMBER = /^\s*(?:\(?[ivxlc]{1,6}[.)]|\(?[a-z]\)|\([a-z]\)|[a-h]\.)\s+\S/

/**
 * A heading under a section heading, numbered as one ("i. Antichrist and
 * armageddon" under "IV. Signs of the times"): set lighter than the section's
 * heading and in the author's own case (lab.css `.is-kind-subheading`), so its
 * "i." never reads as the section "I.".
 */
export function isSubheading(text: string | undefined): boolean {
  // Or one the book itself sets in italics ("_A. Feudal Socialism_").
  return !!text && (SUB_NUMBER.test(text) || /^\s*_[^_]+_\s*$/.test(text))
}

const SAFE_HREF = /^https?:\/\/[^\s<>"]+$/i

export function safeExternalHref(href: string | null | undefined): string | null {
  const value = (href || '').trim()
  if (!SAFE_HREF.test(value)) return null
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch { return null }
}

export function registerParagraphLinks(paragraphs: string[], list: ReadonlyArray<[number, number, number, string]> | undefined): void {
  if (!list) return
  const byParagraph = new Map<number, Array<[number, number, string]>>()
  for (const [paragraph, from, to, href] of list) {
    const safe = safeExternalHref(href)
    if (!safe || !(to > from) || !paragraphs[paragraph]) continue
    byParagraph.set(paragraph, [...(byParagraph.get(paragraph) ?? []), [from, to, safe]])
  }
  for (const [paragraph, ranges] of byParagraph) {
    const text = paragraphs[paragraph]
    const existing = links.get(text)
    if (existing !== undefined && JSON.stringify(existing) !== JSON.stringify(ranges)) { links.set(text, null); continue }
    links.set(text, ranges)
  }
}

const BARE_URL = /^([(“"‘']*)(https?:\/\/[^\s]+?)([.,;:!?)\]”’"']*)$/i

export interface LabWordLink {
  href: string
  /** What the word shows: its own text, or a bare address's domain. */
  label: string
  /** Text before and after the label (brackets, punctuation), outside the link. */
  lead: string
  trail: string
  /** The link's last word carries the arrow. */
  end: boolean
}

function hostLabel(href: string): string {
  try { return new URL(href).hostname.replace(/^www\./i, '') || href } catch { return href }
}

/** The link a painted word belongs to, if any. `text` is the paragraph; `word` the word's own text. */
export function wordLink(text: string | undefined, wordIndex: number, word: string): LabWordLink | null {
  const bare = BARE_URL.exec(word)
  if (bare) {
    const href = safeExternalHref(bare[2])
    if (href) return { href, label: hostLabel(href), lead: bare[1], trail: bare[3], end: true }
  }
  if (!text) return null
  const range = links.get(text)?.find(([from, to]) => wordIndex >= from && wordIndex < to)
  if (!range) return null
  return { href: range[2], label: word, lead: '', trail: '', end: wordIndex === range[1] - 1 }
}

/**
 * Register what a chapter records beside its paragraphs (kinds, links, figures), for
 * any book: a built-in edition's chapter JSON and a reader's own converted
 * EPUB carry the same fields. A chapter without them registers nothing.
 */
export function registerChapterStructure(chapter: Pick<Chapter, 'paragraphs' | 'kinds' | 'links' | 'figures'> & { number?: number } | null | undefined): void {
  if (!chapter) return
  registerParagraphKinds(chapter.paragraphs, chapter.kinds)
  registerParagraphLinks(chapter.paragraphs, chapter.links)
  registerFigures(chapter)
}

export function registerBookOpening(chapterTitle: string, opening: LabBookOpening): void {
  if (chapterTitle && opening.title) openings.set(chapterTitle, opening)
}

/** A chapter of the book registered last that does not open it: no other book's opening stands above its heading. */
export function forgetBookOpening(chapterTitle: string): void {
  if (chapterTitle) openings.delete(chapterTitle)
}

export function bookOpening(chapterTitle: string | undefined): LabBookOpening | null {
  return chapterTitle ? openings.get(chapterTitle) ?? null : null
}

/** A reader's own book (conversion rules 13): the part or section title pages a chapter opens under. */
export function registerChapterDividers(chapterTitle: string, list: readonly LabChapterDivider[] | undefined): void {
  if (chapterTitle && list?.length) dividers.set(chapterTitle, [...list])
}

/** A title no chapter of the book registered last opens a part under: no other book's dividers stand above it. */
export function forgetChapterDividers(chapterTitle: string): void {
  if (chapterTitle) dividers.delete(chapterTitle)
}

export function chapterDividers(chapterTitle: string | undefined): LabChapterDivider[] | null {
  return chapterTitle ? dividers.get(chapterTitle) ?? null : null
}

/** Test seam. */
export function resetParagraphStyles(): void {
  kinds.clear()
  links.clear()
  openings.clear()
  dividers.clear()
}
