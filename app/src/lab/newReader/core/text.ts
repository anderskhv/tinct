/**
 * The new reader's text builders for core reading: the edition name, the chapter's parts in the head and the pill,
 * and the foot line. Pure functions; the words come from READER_COPY (i18n/readerCopy.ts) through `t`.
 */
import type { ReaderText } from '../../../i18n/readerCopy'
import { romanValue } from '../../../../public/lab/chapter-title.js'
import type { NrDisplayPin } from '../nrDisplayPin'
import { isAiEdition } from '../../../data/aiEditions'

export interface NrEditionLike { key: string; label: string; style?: string; year?: number | null; language?: string; translator?: string | null }

/**
 * A translator's surname from a record's name: "Isabel Florence Hapgood" → "Hapgood", "R. H. M. (Robert Harvey Monro)
 * Elwes" → "Elwes", "Roger, Sir L'Estrange" → "L'Estrange"; of several ("Henry Wace, C. A. Buchheim", "A and B"), the
 * first one's.
 */
function translatorSurname(name: string): string {
  const people = name.replace(/\([^)]*\)/g, ' ').split(/\s*(?:;|&|\band\b)\s*/)[0]
  // The Worker joins several translators with ", "; a lone comma part of one word is Gutenberg's "Surname, Forename".
  const parts = people.split(/\s*,\s*/).filter(Boolean)
  const person = parts.length > 1 && parts.every(part => part.split(/\s+/).length > 1) ? parts[0] : parts.join(' ')
  const words = person.split(/\s+/).filter(word => word && !/^(jr|sr|ed|sir|dr)\.?$/i.test(word))
  return words[words.length - 1] ?? ''
}

/**
 * One format for an edition's name, style · year, from the registry label (DESIGN-RULES.md 15.6, 15.6a):
 * "Original (1851)" → "original · 1851", "Butler (Prose, 1900)" → "Butler · 1900", "Original Text" → "original".
 * Tinct's Modern English is "Modern English · AI". A common word is stored in lower case for running sentences ("made
 * in the original · 1851"); a name keeps the label's letters as spelled ("Cotton/Hazlitt · 1877", "McKechnie · 1914",
 * "L’Estrange · 1882"), and a label (nrEditionLabel) only makes the first letter upper case. Bug fix, 16 Dec 2026: the
 * whole name was lower-cased and then capitalised, so the pills read "Cotton/hazlitt" and "Mckechnie".
 *
 * The first word names the edition only where it is a name or "Original": a label that opens with a word for an
 * unnamed translation ("Authorized translation (1920)", "Translation") is drawn "Translation", and one that opens
 * with an article (a title, "The Wind in the Willows (1908)") is drawn by its style ("Original · 1908").
 *
 * A book added through Add to Tinct (`pd-…`) carries its credit in the record (16 Dec 2026). A corrected record has the
 * curated form ("Hapgood (1887)"), drawn as above. An older record has `label: 'Translated by <name>'` and a `year` that
 * is the work's own first publication, not the translation's (Jowett's Gorgias says -353): it is drawn as the
 * translator's surname alone ("Hapgood"), never "translated", and never with that year. An older "Original" record
 * with no year in its label takes the record's `year`, the work's first publication, as the curated originals do.
 */
/** A first word that names no one: an unnamed translation, or an article opening a title. */
const UNNAMED_TRANSLATION = /^(authori[sz]ed|translation|translated|anonymous|unattributed)$/i
const ARTICLE = /^(the|a|an|il|lo|la|le|les|el|der|die|das)$/i
const COMMON = /^(original|translation|verse|prose|modern|moderne)$/i

/**
 * Tinct's AI modernisation in another language by its name alone, as the header names Modern English: "Moderne dansk"
 * from the registry's "Moderne Dansk" (Danish writes a language's name in lower case); another language's label as
 * spelled, without a parenthesis.
 */
export function nrModernEditionName(edition: NrEditionLike): string {
  const label = edition.label.replace(/\s*\([^)]*\)\s*$/, '').trim()
  return edition.language === 'da' || edition.key.endsWith('-da') ? label.charAt(0) + label.slice(1).toLocaleLowerCase('da') : label
}

export function nrEditionName(edition: NrEditionLike | null | undefined, t?: ReaderText): string {
  if (!edition) return ''
  if (edition.key === 'modern-en') return t ? t('nr.editionModern') : 'Modern English · AI'
  // Moderne dansk is an AI modernisation too, marked as Modern English is (Anders, 30 Dec 2026).
  if (isAiEdition(edition)) return `${nrModernEditionName(edition)} · AI`
  const label = edition.label.trim()
  const translated = /^translated by\s+(.+)$/i.exec(label)
  const surname = translated ? translatorSurname(edition.translator?.trim() || translated[1]) : ''
  const first = label.split(/[\s(,]+/)[0] || ''
  const word = surname || (UNNAMED_TRANSLATION.test(first) ? 'Translation' : ARTICLE.test(first) ? edition.style || '' : first) || edition.style || ''
  // A common word ("original", "translation") is lower case in running sentences ("made in the original · 1851"); a
  // name keeps its letters as spelled ("made in the Cotton/Hazlitt · 1877"). Labels upper-case the first letter.
  const style = COMMON.test(word) ? word.toLowerCase() : word
  const years = label.match(/\b(\d{3,4})\b/g)
  const recordYear = !translated && /^original$/i.test(label) && typeof edition.year === 'number' && Number.isInteger(edition.year) && edition.year >= 1000 && edition.year <= 2100
    ? String(edition.year) : null
  const year = years ? years[years.length - 1] : recordYear
  return year ? `${style} · ${year}` : style
}

/**
 * An edition's name as a label, in sentence case: the title page's pills, Compare's page labels, the edition rows of
 * the settings ("Original · 1851", "Butler · 1900", "Modern English · AI", "Moderne dansk · AI"). Owner ruling 10 Dec 2026: no all caps; these
 * were the lower-case name drawn in small capitals.
 */
export function nrEditionLabel(edition: NrEditionLike | null | undefined, t?: ReaderText): string {
  if (edition?.key === 'original-en' && /^Original \(English\)$/i.test(edition.label)) return 'Original · English'
  const name = nrEditionName(edition, t)
  const label = name.charAt(0).toLocaleUpperCase() + name.slice(1)
  return edition?.key === 'original-da' ? label + ' · Dansk' : label
}

/**
 * The header's edition part, in sentence case (owner ruling 9 Dec 2026, owner round 1; DESIGN-RULES.md 9.1):
 * "Original · 1851", "Butler · 1900", and Tinct's Modern English as "Modern English" (Moderne dansk as "Moderne dansk").
 * The panels keep nrEditionName.
 */
export function nrHeaderEditionName(edition: NrEditionLike | null | undefined, t?: ReaderText): string {
  if (!edition) return ''
  if (edition.key === 'modern-en') return t ? t('nr.header.editionModern') : 'Modern English'
  if (isAiEdition(edition)) return nrModernEditionName(edition)
  return nrEditionLabel(edition, t)
}

/** Translate structural labels only. The edition supplies the actual chapter name. */
export function localizedUnit(title: string, language: string): string {
  if (language !== 'da') return title
  return title.replace(/(^| · )(Chapter|Book|Part|Letter|Act|Scene)(?=\s+(?:\d+|[IVXLCDM]+)\b)/gi,
    (_, prefix, word: string) => prefix + ({ chapter: 'Kapitel', book: 'Bog', part: 'Del', letter: 'Brev', act: 'Akt', scene: 'Scene' } as Record<string, string>)[word.toLowerCase()])
}

const NUMBERED = 'chapter|book|part|volume|act|scene|canto|letter|section|fitt|tablet|stave|episode|psalm|essay|sonnet|ode|fable'
  + '|kapitel|bog|del|bind|akt|brev|sang|afsnit|tavle|episode|sonet|kapittel|bok|avsnitt|buch|teil|band|szene|chapitre|livre|partie|tome|scène|capítulo|capitulo|capitolo|libro|parte'
const ORDINALS = ['første|first', 'anden|andet|second', 'tredje|third', 'fjerde|fourth', 'femte|fifth', 'sjette|sixth', 'syvende|seventh', 'ottende|eighth', 'niende|ninth', 'tiende|tenth', 'ellevte|eleventh', 'tolvte|twelfth']
const ONLY_NUMBER = new RegExp(`^(?:(?:${NUMBERED})\\.?\\s+)?(\\d{1,4}|[ivxlc]+)\\.?$`, 'i')
const ONLY_ORDINAL = new RegExp(`^(\\p{L}+)\\s+(?:${NUMBERED})\\.?$`, 'iu')

/**
 * Whether a title says no more than its chapter's number: "Section 4", "Tavle IV", "Fjerde Bog" or a bare "IV" as
 * chapter 4. A number line over it said the same twice (Anders, 28 Dec 2026: The Manual's "CHAPTER 4." over
 * "Section 4."). "Letter 4" as chapter 8, "May 4" and "Inferno, Canto 4" say something of their own.
 */
export function repeatsNumber(title: string, number: number | string): boolean {
  const own = /^\d+$/.test(String(number)) ? Number(number) : romanValue(String(number))
  const written = ONLY_NUMBER.exec(title.trim())?.[1]
  const ordinal = ONLY_ORDINAL.exec(title.trim())?.[1].toLowerCase()
  const value = written ? (/^\d/.test(written) ? Number(written) : romanValue(written))
    : ordinal ? ORDINALS.findIndex(words => words.split('|').includes(ordinal)) + 1 : null
  return !!value && value === own
}

/** "Chapter 1 — Loomings" → { unit: "Chapter 1", name: "Loomings" }; numbered chapters also use a full stop as separator. */
export function chapterParts(title: string): { unit: string; name: string | null; number: string | null } {
  // Some editions put a sentence-length argument after "Chapter 1.".
  // Split only that prefix, never punctuation in the title itself.
  const numbered = /^((?:Chapter|Kapitel)\s+(\d+))\.\s+(.+)$/i.exec(title.trim())
  if (numbered && repeatsNumber(numbered[3], numbered[2])) return { unit: numbered[3].replace(/\.$/, ''), number: null, name: null }
  if (numbered) return { unit: numbered[1], number: numbered[2], name: numbered[3] }
  const at = title.search(/\s+[—–]\s+/)
  const unit = (at >= 0 ? title.slice(0, at) : title).trim()
  const name = at >= 0 ? title.slice(at).replace(/^\s+[—–]\s+/, '').trim() : null
  const number = /^\s*(?:chapter|kapitel)\s+(\d+)\s*$/i.exec(unit)?.[1] ?? null
  if (name && number && repeatsNumber(name, number)) return { unit: name.replace(/\.$/, ''), number: null, name: null }
  return { unit, name: name || null, number }
}

/** A chapter name that is a long argument (The Odyssey's books), not a title: longer than this many characters
 * (STATES.md F339, F340: production's `is-long-title` threshold, LabChapterHeading.tsx). */
export const ARGUMENT_CHARS = 64

/**
 * The unit's label for the top bar and the pill: "Book 17" alone when its name is an argument (rule 16.3), and a
 * play's scene or act by its unit alone, "Act 1, Scene 1", as F177 draws it (rule 7.1a, read as the frame reads it:
 * Q-S7-44, 9 Dec 2026).
 */
export function headerChapterLabel(title: string): string {
  const parts = chapterParts(title)
  if (parts.name && /^\s*(?:act|scene)\b/i.test(parts.unit)) return parts.unit
  // The title alone where a number line would say the same again (chapterParts).
  return !parts.name || parts.name.length > ARGUMENT_CHARS ? parts.unit : title
}

/** The right-hand running head: the chapter's name, or its unit when the name is an argument (rule 16.3). */
export function runningHeadName(title: string): string {
  const parts = chapterParts(title)
  return parts.name && parts.name.length <= ARGUMENT_CHARS ? parts.name : parts.unit
}

/** A head line ends with a full stop, as printed heads do ("CHAPTER 1.", "Loomings."), unless it has its own stop. */
function stopped(text: string): string {
  return /[.!?…:;]$/.test(text) ? text : `${text}.`
}

/** The two lines of the chapter head: "Chapter 1." (drawn in capitals) and "Loomings." in italic. */
export function chapterHeadLines(title: string): { unit: string; name: string | null } {
  const { unit, name } = chapterParts(title)
  return { unit: stopped(unit), name: name ? stopped(name) : null }
}

/**
 * The phone's chapter pill (DESIGN-RULES.md 7.1, 7.1a): number then name, "1 · Loomings". Name only: the name as the
 * edition titles it, the part before " — " where it holds one ("Epilogue"). Number only: "Chapter 1".
 */
export function phonePillLabel(title: string): { number: string | null; name: string } {
  const { unit, name, number } = chapterParts(title)
  if (number && name) return { number, name }
  if (number) return { number: null, name: unit }
  return { number: null, name: unit }
}

/** The unit word of a phone foot (designer default, NEW-BEHAVIOUR.md N-10). */
export function footUnit(chapterTitle: string): 'scene' | 'act' | 'letter' | 'chapter' {
  if (/\bscene\b/i.test(chapterTitle)) return 'scene'
  if (/^\s*act\b/i.test(chapterTitle)) return 'act'
  if (/^\s*letter\b/i.test(chapterTitle)) return 'letter'
  return 'chapter'
}

export interface NrFootNumbers {
  mode: 'chapter' | 'book'
  /** Page in the chapter (from 1) and pages in the chapter. */
  page: number
  pages: number
  chapterPercent: number
  /** Page in the book and pages in the book (book mode). */
  bookPage: number
  bookPages: number
  bookPercent: number
  chapterTitle: string
}

/** Numbers the display pin holds win over the reader's own (STATE-PAGE.md § 2). */
export function pinnedFoot(numbers: NrFootNumbers, pin: NrDisplayPin | null): NrFootNumbers {
  if (!pin) return numbers
  return {
    ...numbers,
    page: numbers.mode === 'chapter' && pin.page != null ? pin.page : numbers.page,
    pages: numbers.mode === 'chapter' && pin.pages != null ? pin.pages : numbers.pages,
    bookPage: numbers.mode === 'book' && pin.page != null ? pin.page : numbers.bookPage,
    bookPages: numbers.mode === 'book' && pin.pages != null ? pin.pages : numbers.bookPages,
    chapterPercent: pin.chapterPercent ?? numbers.chapterPercent,
    bookPercent: pin.bookPercent ?? numbers.bookPercent,
  }
}

/** The desktop foot under the book: production's "14% of chapter" / "0% of book" (rule 5.8). */
export function desktopFootText(numbers: NrFootNumbers, t: ReaderText): string {
  return numbers.mode === 'book'
    ? t('foot.bookPercent', { percent: numbers.bookPercent })
    : t('foot.chapterPercent', { percent: numbers.chapterPercent })
}

/** The phone foot (rule 7.3): "page 3 of 20 · 11% of chapter", "page 3 of 1,314 · 0% of book". */
export function phoneFootText(numbers: NrFootNumbers, t: ReaderText, formatNumber: (value: number) => string): string {
  if (numbers.mode === 'book') {
    return t('nr.footBook', { page: formatNumber(numbers.bookPage), total: formatNumber(numbers.bookPages), percent: numbers.bookPercent })
  }
  const unit = footUnit(numbers.chapterTitle)
  const key = unit === 'scene' ? 'nr.footScene' : unit === 'act' ? 'nr.footAct' : unit === 'letter' ? 'nr.footLetter' : 'nr.footChapter'
  return t(key, { page: formatNumber(numbers.page), total: formatNumber(numbers.pages), percent: numbers.chapterPercent })
}
