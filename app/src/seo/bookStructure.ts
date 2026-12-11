/**
 * Structure facts and positions for the public reading pages (Anders, 19 Nov 2026, docs/seo-brief-2026-11-19.md
 * §2 and §4): "Chapter 26 of 38", "Book 3 of 24", the book page's pill ("6 parts + epilogue · 41 chapters").
 *
 * Everything is counted from the labels the pages already show (chapterLabels in chapterPages.tsx: the book's own
 * unit names, else "Chapter N"), never stated beyond them: a unit that is not in the labels is not in the facts.
 */

import type { EditionSource } from '../data/editionSources'

const WORD_NUMBERS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15,
}
const ROMAN = /^[IVXLC]+$/

/** One unit of a label: "Chapter 3" → { word: "Chapter", number: "3" }; "Epilogue" → { word: "Epilogue" }. */
export interface LabelUnit { text: string; word: string; number: string | null }

/** "Part 1, Chapter 3" → [Part 1, Chapter 3]. A unit's name may carry a year or a name ("Book One (1805)", "Book I: Miss Brooke"). */
export function labelUnits(label: string): LabelUnit[] {
  return label.split(', ').map(text => {
    const match = text.match(/^([A-Za-z.]+(?: [A-Za-z]+)?) (\d{1,4}|[IVXLC]{1,8}|[A-Z][a-z]+)(?=$|[ :(])/)
    const number = match && (/^\d+$/.test(match[2]) || ROMAN.test(match[2]) || WORD_NUMBERS[match[2].toLowerCase()]) ? match[2] : null
    return { text, word: number ? match![1] : text, number }
  })
}

/**
 * The units that place a chapter: a label's trailing names after its last numbered unit are dropped
 * ("Chapter 38, Conclusion" is Chapter 38).
 */
export function placingUnits(label: string): LabelUnit[] {
  const units = labelUnits(label)
  let last = units.length - 1
  while (last > 0 && !units[last].number && units.slice(0, last).some(unit => unit.number)) last -= 1
  return units.slice(0, last + 1)
}

/** Units whose label is an abbreviation, by the name a sentence uses: The Federalist's "No. 10" is one of its 85 essays. */
const UNIT_NAMES: Record<string, string> = { 'no.': 'essay' }

/** The words a structure is told in: a unit's plural and the "and" before the last count. */
export interface StructureWords { plural: (word: string, count: number) => string; and: string }
export const ENGLISH_STRUCTURE_WORDS: StructureWords = {
  plural: (word, count) => {
    const lower = UNIT_NAMES[word.toLowerCase()] ?? word.toLowerCase()
    return count === 1 ? lower : `${lower}s`
  },
  and: 'and',
}

/**
 * Each chapter's position within its own group: "Chapter 26" → { label, of: 38 } (38 chapters in the book);
 * "Part 2, Chapter 3" → of the chapters in Part 2. A unit without a number (Prologue, Epilogue) has no "of".
 */
export function chapterPositions(labels: ReadonlyMap<number, string>): Map<number, { label: string; of: number | null }> {
  const groups = new Map<string, number>()
  const keyOf = (label: string) => {
    const units = placingUnits(label)
    const last = units[units.length - 1]
    if (!last.number) return null
    return `${units.slice(0, -1).map(unit => unit.text).join(', ')}|${last.word}`
  }
  for (const label of labels.values()) {
    const key = keyOf(label)
    if (key) groups.set(key, (groups.get(key) ?? 0) + 1)
  }
  const out = new Map<number, { label: string; of: number | null }>()
  for (const [number, label] of labels) {
    const key = keyOf(label)
    const total = key ? groups.get(key)! : 0
    out.set(number, { label: placingUnits(label).map(unit => unit.text).join(', '), of: total > 1 ? total : null })
  }
  return out
}

export interface StructureFacts {
  /** The pill: "38 chapters", "6 parts + epilogue · 41 chapters", "24 books", "5 acts · 20 scenes". */
  pill: string
  /** For a sentence: "38 chapters", "4 letters and 24 chapters". */
  units: string
}

/**
 * The book's structure from its labels: the numbered top-level units (parts, books, acts) with any unnumbered
 * ones beside them (an epilogue), then the numbered leaf units (chapters, letters, scenes) with any unnumbered
 * ones (a prelude, a finale).
 */
export function structureFacts(labels: Iterable<string>, words: StructureWords = ENGLISH_STRUCTURE_WORDS): StructureFacts {
  const plural = words.plural
  const topNumbered = new Map<string, Set<string>>()
  const topExtra = new Map<string, number>()
  const leafNumbered = new Map<string, number>()
  const leafExtra: string[] = []
  const seenTop = new Set<string>()
  for (const label of labels) {
    const units = placingUnits(label)
    const leaf = units[units.length - 1]
    if (units.length > 1) {
      const top = units[0]
      if (!seenTop.has(top.text)) {
        seenTop.add(top.text)
        if (top.number) {
          const set = topNumbered.get(top.word) ?? new Set<string>()
          set.add(top.text)
          topNumbered.set(top.word, set)
        } else {
          // "First Epilogue (1813 - 20)" and "Second Epilogue" are two epilogues.
          const base = top.word.replace(/ \(\d{4}[^)]*\)$/, '').replace(/^(First|Second|Third|Første|Anden|Tredje) /, '')
          topExtra.set(base, (topExtra.get(base) ?? 0) + 1)
        }
      }
    }
    if (leaf.number) leafNumbered.set(leaf.word, (leafNumbered.get(leaf.word) ?? 0) + 1)
    else if (units.length === 1 && !leafExtra.includes(leaf.word.toLowerCase())) leafExtra.push(leaf.word.toLowerCase())
  }
  const top = [...topNumbered].map(([word, set]) => `${set.size} ${plural(word, set.size)}`)
  const topExtras = [...topExtra].map(([word, count]) => count === 1 ? word.toLowerCase() : `${count} ${plural(word, count)}`)
  const leaves = [...leafNumbered].map(([word, count]) => `${count} ${plural(word, count)}`)
  const head = [top.join(' · '), ...topExtras].filter(Boolean).join(' + ')
  const tail = [leaves.join(' · '), ...leafExtra].filter(Boolean).join(' + ')
  return {
    pill: [head, tail].filter(Boolean).join(' · '),
    units: leaves.length > 1 ? `${leaves.slice(0, -1).join(', ')} ${words.and} ${leaves[leaves.length - 1]}` : (leaves[0] ?? ''),
  }
}

/**
 * Typographer's quotes for the Modern English text: "…" → “…”, '…' → ‘…’, apostrophes → ’. Straight quotes
 * only; text that already has curly ones is unchanged.
 */
export function curlyQuotes(text: string): string {
  return text
    // Elisions take the apostrophe, not an opening quote: 'tis, 'twas, 'em.
    .replace(/(^|[\s([{—–\-/_])'(?=(?:tis|twas|twere|em|til|cause|neath|tween)\b)/gi, '$1’')
    // An opening quote follows a space, a bracket or a dash and comes before a word; "killed if—" closes.
    .replace(/(^|[\s([{—–\-/_])"(?=\S)/g, '$1“')
    .replace(/"/g, '”')
    .replace(/(^|[\s([{—–\-/_])'(?=\S)/g, '$1‘')
    .replace(/'/g, '’')
}

/** The longest page title a search result shows whole (SEO, 1 Dec 2026): a longer title takes a shorter form. */
export const MAX_TITLE_CHARS = 60

/**
 * The first title that fits MAX_TITLE_CHARS, longest first. When none does, the `clip` part is cut at a word and
 * marked "…" so the title fits ("The Story of King Arthur and His Knights… — Ch. 12 | Tinct").
 */
export function fitTitle(candidates: readonly string[], clip?: { head: string; tail: string }): string {
  const fits = candidates.find(candidate => candidate.length <= MAX_TITLE_CHARS)
  if (fits) return fits
  if (!clip) return candidates[candidates.length - 1]
  const room = MAX_TITLE_CHARS - clip.tail.length - 1
  const cut = clip.head.slice(0, room + 1).replace(/[\s,;:—–-]*\S*$/, '').replace(/[\s,;:—–-]+$/, '')
  return `${cut || clip.head.slice(0, room)}…${clip.tail}`
}

/**
 * The book page's title: it is the first chapter, so it answers "read {book} online". A long book title takes a
 * shorter form (fitTitle).
 */
export function bookPageTitle(book: { title: string }, play = false): string {
  const t = book.title
  return fitTitle(play
    ? [`Read ${t} online free, scene by scene in modern English | Tinct`, `Read ${t} free, scene by scene in modern English | Tinct`, `${t} in modern English, scene by scene | Tinct`, `${t} in modern English | Tinct`, `${t} | Tinct`]
    : [`Read ${t} online free, in modern English | Tinct`, `Read ${t} free in modern English | Tinct`, `${t} in modern English | Tinct`, `${t} | Tinct`],
  { head: t, tail: ' | Tinct' })
}

/** Whose text the Modern English sits beside, for the book page's description. */
export function besidePhrase(source: EditionSource | null): string {
  if (source?.kind === 'translation') return `${source.translator}'s translation`
  if (source?.kind === 'english-original') return `${source.author}'s original`
  return 'the original'
}

/**
 * "Jane Eyre has 38 chapters. Read the full text free online in modern English, with Charlotte Brontë's original one
 * tap away. No sign-up, no ads." (wording from Anders's Google Ads brief, 10 Dec 2026).
 */
export function bookPageDescription(book: { title: string }, units: string, source: EditionSource | null): string {
  return `${book.title}${units ? ` has ${units}` : ''}. Read the full text free online in modern English, with ${besidePhrase(source)} one tap away. No sign-up, no ads.`
}

// ===== Titles, headings and descriptions of the chapter and scene pages (Anders, 10 Dec 2026) =====
// A page is labelled by what a search for it types: the book, its own unit and number, and the chapter's heading where
// the edition has one. Nothing is written here: a heading is the edition's own, cut short where it must be.

/**
 * The name a page title uses for a book where a search types another than the registry's title: "Odyssey Book 8",
 * "Federalist No. 47", "Divine Comedy, Inferno Canto 27".
 */
const TITLE_BOOK_NAMES: Record<string, string> = { odyssey: 'Odyssey', iliad: 'Iliad', 'federalist-papers': 'Federalist', 'divine-comedy': 'Divine Comedy' }
/**
 * Books whose unit already joins two parts, which the title keeps together after a comma: "Divine Comedy, Inferno
 * Canto 27: {heading} | Tinct" (Anders, 10 Dec 2026), not "Divine Comedy Inferno, Canto 27".
 */
const JOINED_UNIT_BOOKS = new Set(['divine-comedy'])
export const titleBookName = (book: { id: string; title: string }) => TITLE_BOOK_NAMES[book.id] ?? book.title

/** A unit as a search types it: "Book One (1805), Chapter 2" → "Book 1, Chapter 2". Years in brackets and number words only. */
export function titleUnit(label: string): string {
  return label.split(', ').map(part => part
    .replace(/ \(\d{4}(?:\s*[-–]\s*\d{2,4})?\)$/, '')
    .replace(/^([A-Za-z.]+) ([A-Z][a-z]+)$/, (whole, word: string, number: string) => WORD_NUMBERS[number.toLowerCase()] ? `${word} ${WORD_NUMBERS[number.toLowerCase()]}` : whole)).join(', ')
}

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'the', 'to', 'with'])
const ROMAN_NUMERAL = /^(?=[MDCLXVI]{2,}$)M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/
/**
 * A heading the edition sets in capitals, in title case (Anders, 10 Dec 2026): "THE ATTACK BY STRATAGEM" → "The Attack
 * by Stratagem". The edition's own words, in its order; only their case changes. Small words stay lower case except
 * first, last, or after a colon or dash; Roman numerals stay capitals. A heading with any lower-case letter is the
 * edition's own casing and is returned as it is.
 */
export function headingCase(heading: string): string {
  if (/[a-z]/.test(heading) || !/[A-Z]{2}/.test(heading)) return heading
  const words = heading.split(/(\s+)/)
  const last = words.length - 1 - [...words].reverse().findIndex(word => /\S/.test(word))
  let lead = true
  return words.map((word, at) => {
    if (!/\S/.test(word)) return word
    const bare = word.replace(/[^A-Za-z]/g, '')
    const opens = lead
    lead = /[:—–-]$/.test(word) || /^[—–-]$/.test(word)
    if (ROMAN_NUMERAL.test(bare)) return word
    const lower = word.toLowerCase()
    if (!opens && at !== last && SMALL_WORDS.has(bare.toLowerCase())) return lower
    // Each part of a hyphenated word, and the first letter after an opening bracket or quote.
    return lower.replace(/(^|[-(“"‘'])([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase())
  }).join('')
}

const HEADING_PARTS = /\s*—\s*/
const TRAILING_SMALL_WORDS = /(?:[\s,;:(—–-]+(?:a|an|and|as|at|by|for|from|in|of|on|or|the|to|with))+$/i
/**
 * A heading cut to `room` characters: its leading parts where it is a list ("Banquet in the house of Alcinous—the
 * games" → "Banquet in the house of Alcinous"), else whole words with "…" ("The Particular Structure…"). Null when
 * fewer than `least` characters of it fit.
 */
export function clipHeading(heading: string, room: number, least = 16): string | null {
  if (heading.length <= room) return heading
  const parts = heading.split(HEADING_PARTS)
  if (parts.length > 1 && parts[0].length <= room) {
    // Whole parts, as many as fit, joined as the edition joins them.
    let end = parts[0].length
    for (let at = 1; at < parts.length; at += 1) {
      const next = heading.indexOf(parts[at], end) + parts[at].length
      if (next > room) break
      end = next
    }
    return heading.slice(0, end)
  }
  if (room < least + 1) return null
  const cut = heading.slice(0, room - 1).replace(/\s+\S*$/, '').replace(TRAILING_SMALL_WORDS, '').replace(/[\s,;:.(—–-]+$/, '')
  return cut.length >= least && cut.length < heading.length ? `${cut}…` : null
}

/**
 * A chapter or scene page's <title>, within MAX_TITLE_CHARS:
 *   with a heading   "Odyssey Book 8: Banquet in the house of Alcinous | Tinct" (the heading is cut, never the unit)
 *   a play's scene   "Hamlet Act 1, Scene 5 in modern English | Tinct"
 *   no heading       "Jane Eyre, Chapter 5 in modern English | Tinct"
 * `unit` is the page's own ("Book 8", "No. 47", "Part 1, Chapter 3"); `heading` is the edition's chapter heading, or a
 * famous passage of the chapter (famousPassages.ts), which is used only whole.
 */
export function readingPageTitle(input: { book: { id: string; title: string }; unit: string | null; heading?: string | null; whole?: boolean; scene?: boolean }): string {
  const name = titleBookName(input.book)
  const tail = ' | Tinct'
  // A chapter with no unit of its own (a dedication, a chorus) is named by its heading: "Antigone, Parodos in modern
  // English | Tinct", "The Prince, Dedication: To Lorenzo de' Medici | Tinct".
  if (!input.unit) {
    const at = name || input.book.title
    const room = MAX_TITLE_CHARS - at.length - 2 - tail.length
    // The heading is all that names such a page, so its first words stand where no more fits ("Dedication…").
    const heading = input.heading ? clipHeading(input.heading, room) ?? clipHeading(input.heading, room, 1) : null
    if (!heading) return fitTitle([`${at} in modern English${tail}`, `${at}${tail}`])
    const whole = `${at}, ${heading} in modern English${tail}`
    return heading === input.heading && whole.length <= MAX_TITLE_CHARS ? whole : `${at}, ${heading}${tail}`
  }
  const joined = JOINED_UNIT_BOOKS.has(input.book.id)
  const unit = name && !joined ? titleUnit(input.unit) : titleUnit(input.unit).replace(', ', ' ')
  const lead = !name ? unit : joined ? `${name}, ${unit}` : `${name} ${unit}`
  if (input.heading) {
    const room = MAX_TITLE_CHARS - lead.length - 2 - tail.length
    const heading = input.whole ? (input.heading.length <= room ? input.heading : null) : clipHeading(input.heading, room)
    if (heading) return `${lead}: ${heading}${tail}`
  }
  const at = name && !input.scene && !joined ? `${name}, ${unit}` : lead
  return fitTitle([`${at} in modern English${tail}`, `${at}${tail}`], { head: name || unit, tail: name ? `${input.scene ? ' ' : ', '}${unit}${tail}` : tail })
}

/** A page's visible heading: "The Odyssey, Book 8: Banquet in the house of Alcinous—the games" (nothing cut). */
export const readingPageHeading = (bookTitle: string, unit: string | null, heading: string | null) => `${bookTitle}, ${[unit, heading].filter(Boolean).join(': ')}`

/** The longest description made from a chapter's own text. */
export const TEXT_DESCRIPTION_CHARS = 150
/**
 * A page's meta description: the start of its Modern English text, as the page shows it, cut at a word within
 * TEXT_DESCRIPTION_CHARS ("…" where it is cut). `paragraphs` are plain text, in order.
 */
export function textDescription(paragraphs: Iterable<string>, max = TEXT_DESCRIPTION_CHARS): string {
  let text = ''
  for (const paragraph of paragraphs) {
    const plain = paragraph.replace(/\s+/g, ' ').trim()
    if (!plain) continue
    text += (text ? ' ' : '') + plain
    if (text.length > max) break
  }
  if (text.length <= max) return text
  const cut = text.slice(0, max).replace(/\s+\S*$/, '').replace(/[\s,;:(—–-]+$/, '')
  return `${cut || text.slice(0, max - 1)}…`
}
