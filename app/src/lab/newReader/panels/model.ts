/**
 * Pure models of the new reader's panels (slice S2): contents page numbers, roman front matter, edition labels and
 * difficulty dots, the search groups. No React, no storage: the components and the unit tests share them.
 */
import { labChapterWordWeights, labPageFolio, type LabBookPageWeight } from '../../labPrefs'
import type { NrDisplayPin } from '../nrDisplayPin'
import type { Section } from '../../../types'

/** Lower-case roman numerals for the front matter's pages (NEW-BEHAVIOUR.md N-04): 3 → "iii". */
export function nrRoman(value: number): string {
  let rest = Math.max(1, Math.floor(value))
  const table: Array<[number, string]> = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]
  let out = ''
  for (const [size, glyph] of table) while (rest >= size) { out += glyph; rest -= size }
  return out
}

/**
 * The first page of every chapter, book-wide (NEW-BEHAVIOUR.md N-04): first page of chapter c =
 * round(wordsBefore(c) / wordsPerPage) + 1, with production's own word weights (labChapterWordWeights), the same
 * arithmetic labBookPageEstimate() uses for the pages before the open chapter, so contents and folio agree.
 */
export function nrChapterFirstPages(chapters: readonly LabBookPageWeight[], wordsPerPage: number, bookWordCount?: number): Map<number, number> {
  const weights = labChapterWordWeights([...chapters], bookWordCount)
  const capacity = Math.max(1, Math.round(wordsPerPage || 300))
  const pages = new Map<number, number>()
  let before = 0
  for (const chapter of weights) {
    pages.set(chapter.number, Math.max(0, Math.round(before / capacity)) + 1)
    before += chapter.wordCount
  }
  return pages
}

/**
 * The page a mark stands on: its chapter's first page and the chapter's own pages, shared out by the words before it.
 * The pages are those up to the next chapter's first (`next`); the last chapter's come from `wordsPerPage`.
 */
export function nrPlacePage(input: { first: number; next?: number; wordsPerPage: number; paragraphs: readonly string[]; paragraphIndex: number; wordIndex: number }): number {
  const counts = input.paragraphs.map(paragraph => paragraph.split(/\s+/).length)
  const total = counts.reduce((sum, count) => sum + count, 0)
  const before = counts.slice(0, input.paragraphIndex).reduce((sum, count) => sum + count, 0) + Math.min(input.wordIndex, counts[input.paragraphIndex] ?? 0)
  const pages = Math.max(1, input.next != null ? input.next - input.first : Math.ceil(total / Math.max(1, input.wordsPerPage)))
  return input.first + Math.min(pages - 1, Math.floor(before / Math.max(1, total) * pages))
}

/** The page printed at the end of a chapter row: the display pin's when it holds one (STATE-PAGE.md § 2), else ours. */
export function nrChapterPageLabel(chapter: number, own: ReadonlyMap<number, number>, pin: NrDisplayPin | null): string {
  const pinned = pin?.chapterPages?.[String(chapter)]
  const page = typeof pinned === 'number' ? pinned : own.get(chapter)
  return page == null ? '' : labPageFolio(page)
}

/** Contents revisits the edition selector: page i on a single page, iii on a spread or sheet.
 * Books without that front matter retain their own fallback. Explicit display pins still lead (N-04). */
export function nrFrontPageLabel(which: 'title' | 'introduction', pin: NrDisplayPin | null, surface?: 'page' | 'spread' | 'sheet'): string {
  const pinned = pin?.frontPages?.[which]
  if (typeof pinned === 'number') return nrRoman(pinned)
  if (surface) return surface === 'page' ? 'i' : 'iii'
  return which === 'title' ? 'i' : 'ii'
}

/** The current row's percentage (the pin's `chapterPercent` on the state page). */
export function nrCurrentPercent(own: number | undefined, pin: NrDisplayPin | null): number {
  const pinned = pin?.chapterPercent
  const value = typeof pinned === 'number' ? pinned : own ?? 0
  return Math.max(0, Math.min(100, Math.round(value)))
}

/** Difficulty as dots, from production's three levels (DESIGN-RULES.md 15.3; D-059): Easy 2, Medium 3, Hard 4 of 5. */
export function nrDifficultyDots(level: 'Easy' | 'Medium' | 'Hard' | undefined | null): string | null {
  if (!level) return null
  const filled = level === 'Easy' ? 2 : level === 'Medium' ? 3 : 4
  return '●'.repeat(filled) + '○'.repeat(5 - filled)
}

/** A chapter title cut into number and name for a contents row ("Chapter 4 — The Counterpane" → 4, "The Counterpane"). */
export function nrRowParts(title: string, number: number): { number: string; name: string } {
  const at = title.search(/\s+[—–]\s+/)
  const unit = (at >= 0 ? title.slice(0, at) : title).trim()
  const name = at >= 0 ? title.slice(at).replace(/^\s+[—–]\s+/, '').trim() : ''
  const printed = /(\d+)\s*$/.exec(unit)?.[1]
  return { number: printed ?? String(number), name: name || unit }
}

/** What tells a chapter from the others of its book: the act, part or play it stands in, its number and its name. */
export interface NrChapterPlace { part: string | null; number: string; name: string }

/**
 * Every chapter's place (Anders's reader walk, 28 Dec 2026: Hamlet's contents had two rows "1 A Room in the Castle").
 * The part is the edition's own section, as today's reader groups them; without sections it is the words before the
 * dash when every chapter has them ("Book One (1805) — Chapter 4"). Names that would still be the same keep them.
 */
export function nrChapterPlaces(chapters: ReadonlyArray<{ number: number; title: string }>, sections?: readonly Section[]): Map<number, NrChapterPlace> {
  const part = new Map<number, string>()
  const walk = (list: readonly Section[]) => list.forEach(section => {
    for (const chapter of section.chapters ?? []) if (!part.has(chapter)) part.set(chapter, section.title)
    walk(section.sections ?? [])
  })
  walk(sections ?? [])
  const before = (title: string) => /^(.*?\D)\s+[—–]\s+\S/.exec(title)?.[1].trim() ?? null
  if (!part.size && chapters.length > 1 && chapters.every(chapter => before(chapter.title))) for (const chapter of chapters) part.set(chapter.number, before(chapter.title)!)
  const places = new Map(chapters.map(chapter => {
    const own = part.get(chapter.number) ?? null, parts = nrRowParts(chapter.title, chapter.number)
    return [chapter.number, { part: own, number: parts.number, name: own && parts.name.startsWith(own + ', ') ? parts.name.slice(own.length + 2) : parts.name }]
  }))
  const names = new Map<string, number>()
  for (const { part: own, name } of places.values()) names.set(own + '\n' + name, (names.get(own + '\n' + name) ?? 0) + 1)
  for (const chapter of chapters) {
    const place = places.get(chapter.number)!
    if (!place.part && before(chapter.title) && names.get(place.part + '\n' + place.name)! > 1) place.name = chapter.title
  }
  return places
}

/** The place in one line, for a row that stands alone: "Act 3 · A Room in the Castle". */
export function nrPlaceName(place: NrChapterPlace): string {
  return place.part && place.part !== place.name ? `${place.part} · ${place.name}` : place.name
}

/** A chapter's marks as its contents row counts them. */
export interface NrChapterMarks { highlights: number; notes: number }
export const NO_MARKS: NrChapterMarks = { highlights: 0, notes: 0 }

/** Count the reader's marks per chapter: a mark with a note (or a chapter note) is a note, any other a highlight. */
export function nrChapterMarks(marks: ReadonlyArray<{ chapterNumber: number; isNote: boolean }>): Map<number, NrChapterMarks> {
  const out = new Map<number, NrChapterMarks>()
  for (const mark of marks) {
    const row = out.get(mark.chapterNumber) ?? { highlights: 0, notes: 0 }
    if (mark.isNote) row.notes += 1
    else row.highlights += 1
    out.set(mark.chapterNumber, row)
  }
  return out
}

/** The chapters a contents panel lists, in reading order, with what the row prints. */
export interface NrContentsRow {
  chapter: number
  /** The act or part that begins with this row, printed over it. */
  opens: string | null
  number: string
  name: string
  read: boolean
  current: boolean
  /** The reader's saved marks in the chapter, counted after the title (owner ruling 10 Dec 2026): highlights without a
   * note, and notes (a highlight with a note, a point note, a chapter note). AI cards are not counted. */
  marks: NrChapterMarks
  page: string
}

export function nrContentsRows(input: {
  chapters: ReadonlyArray<{ number: number; title: string }>
  current: number
  finished: ReadonlySet<number>
  marks: ReadonlyMap<number, NrChapterMarks>
  pages: ReadonlyMap<number, number>
  pin: NrDisplayPin | null
  sections?: readonly Section[]
}): NrContentsRow[] {
  const places = nrChapterPlaces(input.chapters, input.sections)
  return input.chapters.map((chapter, index) => {
    const parts = places.get(chapter.number)!
    return {
      chapter: chapter.number,
      opens: parts.part !== (index ? places.get(input.chapters[index - 1].number)!.part : null) ? parts.part : null,
      number: parts.number,
      name: parts.name,
      read: input.finished.has(chapter.number) && chapter.number !== input.current,
      current: chapter.number === input.current,
      marks: input.marks.get(chapter.number) ?? NO_MARKS,
      page: nrChapterPageLabel(chapter.number, input.pages, input.pin),
    }
  })
}

/**
 * Where the list stands when contents opens (INTERACTION.md R-203): the current row is the sixth from the top on
 * desktop (phone: eighth), so the row five (seven) above it stands 12px under the list's top edge; fewer rows above:
 * not scrolled. Returns the index of the row that stands first.
 */
export function nrContentsFirstRow(currentIndex: number, phone: boolean): number {
  const above = phone ? 7 : 5
  return Math.max(0, currentIndex - above)
}

/** Search: the four title rows shown, the count of the rest (DESIGN-RULES.md 10.3; N-16). */
export const NR_SEARCH_TITLE_ROWS = 4
export const NR_SEARCH_PASSAGE_ROWS = 3

/** Characters a search excerpt may reach before and after its match (D-211). */
export const NR_EXCERPT_BEFORE = 69
export const NR_EXCERPT_AFTER = 55

/**
 * A passage's excerpt (NEW-BEHAVIOUR.md N-16; D-211): it starts with the first word that begins at most 69 characters
 * before the match and ends with the last word that ends at most 55 characters after it, with "…" at an end that is
 * not the paragraph's own.
 */
export function nrSearchExcerpt(text: string, query: string, find?: (text: string) => number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  const wanted = query.trim().toLocaleLowerCase()
  const at = !wanted ? -1 : find ? find(clean) : clean.toLocaleLowerCase().indexOf(wanted)
  if (at < 0) {
    const cut = clean.slice(0, NR_EXCERPT_BEFORE + NR_EXCERPT_AFTER)
    return cut.length < clean.length ? cut.replace(/\s+\S*$/, '') + '…' : clean
  }
  const words: Array<[number, number]> = []
  for (const match of clean.matchAll(/\S+/g)) words.push([match.index!, match.index! + match[0].length])
  const matchEnd = at + wanted.length
  const first = words.find(([start, end]) => start >= at - NR_EXCERPT_BEFORE || end > at) ?? words[0]
  let last = first
  for (const word of words) {
    if (word[0] < first[0]) continue
    if (word[1] <= matchEnd + NR_EXCERPT_AFTER || word[0] < matchEnd) last = word
    else break
  }
  return (first[0] > 0 ? '…' : '') + clean.slice(first[0], last[1]) + (last[1] < clean.length ? '…' : '')
}

/** How often each word occurs in a text, lower case (for the search suggestion). */
export function nrWordCounts(texts: Iterable<string>): Map<string, number> {
  const counts = new Map<string, number>()
  for (const text of texts) for (const match of text.toLocaleLowerCase().matchAll(/\p{L}[\p{L}’'-]*\p{L}|\p{L}/gu)) counts.set(match[0], (counts.get(match[0]) ?? 0) + 1)
  return counts
}

/**
 * A near word for a search with no result (R-133: "No matches for “whael”. · search for whale"; D-047): a word of the
 * chapters in memory within edit distance 1 of the query; the most frequent wins. No network call.
 */
export function nrSearchSuggestion(query: string, counts: ReadonlyMap<string, number>): string | null {
  const wanted = query.trim().toLocaleLowerCase()
  if (wanted.length < 3 || /\s/.test(wanted) || counts.has(wanted)) return null
  let best: string | null = null
  let bestCount = 0
  for (const [word, count] of counts) {
    if (Math.abs(word.length - wanted.length) > 1 || count <= bestCount) continue
    if (nrEditDistance(wanted, word, 2) <= 1) { best = word; bestCount = count }
  }
  return best
}

/** Damerau–Levenshtein (optimal string alignment), stopping once it passes `limit`. */
export function nrEditDistance(a: string, b: string, limit = Infinity): number {
  const rows = a.length + 1, cols = b.length + 1
  const d: number[][] = Array.from({ length: rows }, (_, i) => { const row = new Array<number>(cols).fill(0); row[0] = i; return row })
  for (let j = 0; j < cols; j++) d[0][j] = j
  for (let i = 1; i < rows; i++) {
    let rowMin = Infinity
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, d[i - 2][j - 2] + 1)
      d[i][j] = value
      rowMin = Math.min(rowMin, value)
    }
    if (rowMin >= limit) return limit
  }
  return d[a.length][b.length]
}
