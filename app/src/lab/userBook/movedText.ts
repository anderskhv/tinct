/**
 * A passage of a reader's PDF found again after its text changed: a scan's text layer is replaced by the text read
 * from its page images (scanRecognition.ts), whose paragraphs, words and chapters are others. A place, highlight, note
 * or card made in the earlier text names paragraph and word numbers of that text; drawn under the same numbers in the
 * new one it stood on other words (28 Dec 2026). Here it is found by its own words. What was stored is never
 * rewritten by this, and a passage that cannot be found for certain is null: kept, not drawn somewhere else.
 */
import { pageOfTextPlace, textPlaceOfPage } from './pdfAnchors'
import { editionSource, type UserBookEdition } from './userEdition'

export interface TextRange { chapterNumber: number; paragraphIndex: number; fromWord: number; endParagraphIndex: number; toWord: number }
type Chapters = UserBookEdition['chapters']

/** The words of a book as one run of letters: spaces, punctuation, note numbers and accents differ between two readings of one page. */
interface Letters { text: string; at: number[]; words: Array<{ chapter: number; paragraph: number; word: number }>; paragraphs: Map<string, number> }
const LETTERS = new WeakMap<UserBookEdition, Letters>()

export const lettersOf = (word: string): string => {
  const plain = word.normalize('NFKD').toLowerCase()
  const letters = plain.replace(/[^\p{L}]+/gu, '')
  return letters || plain.replace(/[^\p{N}]+/gu, '')
}
const lettersOfText = (text: string) => text.split(/\s+/).map(lettersOf).join('')

function lettersOfEdition(edition: UserBookEdition): Letters {
  const known = LETTERS.get(edition)
  if (known) return known
  const parts: string[] = [], at: number[] = [], words: Letters['words'] = [], paragraphs = new Map<string, number>()
  let length = 0
  edition.chapters.forEach((chapter, c) => chapter.paragraphs.forEach((paragraph, p) => {
    paragraphs.set(`${c}:${p}`, words.length)
    paragraph.split(/\s+/).filter(Boolean).forEach((word, w) => {
      const letters = lettersOf(word)
      at.push(length); words.push({ chapter: c, paragraph: p, word: w }); parts.push(letters)
      length += letters.length
    })
  }))
  const made = { text: parts.join(''), at, words, paragraphs }
  LETTERS.set(edition, made)
  return made
}

/** The word that owns the letter at `index`. */
function wordAt(letters: Letters, index: number): number {
  let low = 0, high = letters.at.length - 1
  while (low < high) { const mid = (low + high + 1) >> 1; if (letters.at[mid] <= index) low = mid; else high = mid - 1 }
  return low
}
const letterOf = (letters: Letters, chapters: Chapters, chapterNumber: number, paragraph: number, word: number): number | null => {
  const chapter = chapters.findIndex(item => item.number === chapterNumber), first = letters.paragraphs.get(`${chapter}:${paragraph}`)
  if (first === undefined) return null
  const at = first + word
  return at < letters.words.length ? letters.at[at] : letters.text.length
}

function occurrences(text: string, query: string, limit = 50): number[] {
  const out: number[] = []
  for (let i = text.indexOf(query); i >= 0 && out.length < limit; i = text.indexOf(query, i + 1)) out.push(i)
  return out
}

/** Letters shared in order by two short strings, as a share of the longer (a bounded edit distance). */
function likeness(a: string, b: string): number {
  if (!a.length || !b.length) return 0
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return 1 - row[b.length] / Math.max(a.length, b.length)
}

const SEED = 12, ALIKE = 0.85, COMPARED = 400
/** Every stretch of `text` that reads as `query`, some letters read differently: [from, to]. */
function alike(text: string, query: string): Array<[number, number]> {
  if (query.length < SEED * 2) return []
  const starts: number[] = []
  for (let offset = 0; offset + SEED <= query.length; offset += Math.max(SEED / 2, Math.floor(query.length / 40)))
    for (const hit of occurrences(text, query.slice(offset, offset + SEED), 20)) starts.push(hit - offset)
  starts.sort((a, b) => a - b)
  const slack = Math.max(4, Math.round(query.length * 0.05)), found: Array<[number, number]> = []
  for (let i = 0; i < starts.length;) {
    let j = i
    while (j + 1 < starts.length && starts[j + 1] - starts[j] <= slack) j++
    const near = starts.slice(i, j + 1), from = Math.max(0, near[near.length >> 1]), to = Math.min(text.length, from + query.length)
    const head = query.slice(0, COMPARED)
    if (likeness(head, text.slice(from, from + head.length)) >= ALIKE && likeness(query.slice(-COMPARED), text.slice(Math.max(from, to - COMPARED), to)) >= ALIKE) found.push([from, to])
    i = j + 1
  }
  return found
}

/** The one of several stretches the passage is: the only one, or the one clearly nearest to where it is expected. */
function theOne(found: Array<[number, number]>, expected: number | null, reach: number): [number, number] | null {
  if (found.length === 1) return found[0]
  if (!found.length || expected === null) return null
  const near = [...found].sort((a, b) => Math.abs(a[0] - expected) - Math.abs(b[0] - expected))
  const first = Math.abs(near[0][0] - expected), second = Math.abs(near[1][0] - expected)
  return first <= reach && second >= first * 3 + 20 ? near[0] : null
}

const AROUND = [80, 40, 20]
/** Where the letters [from, to] of the earlier text stand in the new one, by the words around them. */
function byContext(before: Letters, now: Letters, from: number, to: number): [number, number] | null {
  for (const n of AROUND) for (const [left, right] of [[n, n], [n, 0], [0, n]]) {
    const start = Math.max(0, from - left), end = Math.min(before.text.length, to + right)
    if (end - start < 20) continue
    const query = before.text.slice(start, end), exact = occurrences(now.text, query)
    if (exact.length === 1) return [exact[0] + (from - start), exact[0] + (to - start)]
    if (exact.length) continue
    const close = alike(now.text, query)
    if (close.length === 1) return [close[0][0] + (from - start), close[0][1] - (end - to)]
  }
  return null
}

/** The PDF page a letter of the text stands on, or null for a text without pages. */
function pageAt(edition: UserBookEdition, letters: Letters, index: number): number | null {
  if (!letters.words.length) return null
  const at = letters.words[wordAt(letters, index)]
  return pageOfTextPlace(edition.chapters, { chapterNumber: edition.chapters[at.chapter].number, paragraphIndex: at.paragraph, wordIndex: at.word })?.page ?? null
}
/** Begins where a word begins and ends where one ends: "cat" is not in "education". */
function wholeWords(letters: Letters, from: number, to: number): boolean {
  const starts = (index: number) => index >= letters.text.length || letters.at[wordAt(letters, index)] === index
  return starts(from) && starts(to)
}

function rangeOf(edition: UserBookEdition, letters: Letters, [from, to]: [number, number], point = false): TextRange | null {
  if (!letters.words.length || to < from) return null
  let first = wordAt(letters, from)
  // A letter or two into a word is that word; nearer its end, the next one begins the passage.
  const width = (letters.at[first + 1] ?? letters.text.length) - letters.at[first]
  if (from - letters.at[first] > width / 2 && first + 1 < letters.words.length) first++
  const last = point ? first : Math.max(first, wordAt(letters, Math.max(from, to - 1)))
  const a = letters.words[first], z = letters.words[last]
  if (a.chapter !== z.chapter) return null
  return { chapterNumber: edition.chapters[a.chapter].number, paragraphIndex: a.paragraph, fromWord: a.word, endParagraphIndex: z.paragraph, toWord: point ? a.word : z.word + 1 }
}

/** The conversions a book's highlights and place were made in, by their rules, for the edition that replaced them (kept beside it: userBookStore.ts). */
const EARLIER = new WeakMap<UserBookEdition, Map<number, UserBookEdition>>()
export function knowEarlierText(edition: UserBookEdition, earlier: UserBookEdition | null | undefined): void {
  if (!earlier || earlier === edition || earlier.converter === edition.converter) return
  const known = EARLIER.get(edition)
  if (known?.get(earlier.converter) === earlier) return
  EARLIER.set(edition, new Map([...(known ?? []), [earlier.converter, earlier]]))
  MOVED.delete(edition)
}
/** Found once for each passage: a sync asks for every mark again. */
const MOVED = new WeakMap<UserBookEdition, Map<string, TextRange | null>>()
/** The rules of the earlier conversion whose numbers these are: the passage stands there. For a mark that does not say, or says wrongly, which text it was made in. */
export function converterOf(edition: UserBookEdition, range: TextRange, passage: string): number | null {
  if (passage) for (const [converter, earlier] of EARLIER.get(edition) ?? []) if (standsAt(earlier, range, passage)) return converter
  return null
}
const earlierText = (edition: UserBookEdition, converter: number) => EARLIER.get(edition)?.get(converter) ?? null

/** Only a PDF's text is replaced under a reader: an EPUB keeps the rules it was first converted with. */
export const textCanMove = (edition: UserBookEdition | null | undefined) => !!edition && editionSource(edition) !== 'epub'

/**
 * A passage made under `converter`, in `edition`: by its place in the earlier text when that is at hand, else by its
 * own words when they stand there once, or once near where the numbers point. `point`: a note in the blank margin,
 * beside one word and without a passage.
 */
export function movedRange(edition: UserBookEdition, made: TextRange & { converter: number }, passage: string, point = false): TextRange | null {
  let known = MOVED.get(edition)
  if (!known) MOVED.set(edition, known = new Map())
  const key = JSON.stringify([made.converter, made.chapterNumber, made.paragraphIndex, made.fromWord, made.endParagraphIndex, made.toWord, point, passage])
  if (!known.has(key)) known.set(key, findRange(edition, made, passage, point))
  return known.get(key)!
}
function findRange(edition: UserBookEdition, made: TextRange & { converter: number }, passage: string, point: boolean): TextRange | null {
  const now = lettersOfEdition(edition), earlier = earlierText(edition, made.converter)
  const query = lettersOfText(passage), long = query.length >= SEED * 2
  let near: [number, number] | null = null
  // The same page in both texts, or the next one: the same words pages away are another passage.
  let samePage = (_: number) => true
  // Its numbers are that text's only when its words stand there.
  if (earlier && standsAt(earlier, made, passage)) {
    const before = lettersOfEdition(earlier)
    const from = letterOf(before, earlier.chapters, made.chapterNumber, made.paragraphIndex, made.fromWord)
    const to = letterOf(before, earlier.chapters, made.chapterNumber, made.endParagraphIndex, point ? made.fromWord + 1 : made.toWord)
    const page = from === null ? null : pageAt(earlier, before, from)
    samePage = index => { const here = page === null ? null : pageAt(edition, now, index); return here === null || Math.abs(here - page!) <= 1 }
    if (from !== null && to !== null && to >= from) near = byContext(before, now, from, to)
    if (near && !samePage(near[0])) near = null
  }
  if (point || !query) return near ? rangeOf(edition, now, near, point) : null
  const exact = occurrences(now.text, query).map((from): [number, number] => [from, from + query.length])
    .filter(([from, to]) => (long || wholeWords(now, from, to)) && samePage(from))
  const found = exact.length ? exact : alike(now.text, query).filter(([from]) => samePage(from))
  // The words around it say where it is; its own words, found there, say where it ends.
  if (near) {
    const there = found.filter(([from]) => Math.abs(from - near![0]) <= 200)
    return rangeOf(edition, now, theOne(there, near[0], 200) ?? near)
  }
  // Without them the numbers are only a hint. A few words alone can stand anywhere: left for when the earlier text is at hand.
  if (!earlier && !long) return null
  const one = theOne(found, letterOf(now, edition.chapters, made.chapterNumber, made.paragraphIndex, made.fromWord), long ? 6000 : -1)
  return one ? rangeOf(edition, now, one) : null
}

/** Whether the words at a range are the passage kept with it (false: the numbers belong to another text). */
export function standsAt(edition: UserBookEdition, range: TextRange, passage: string): boolean {
  const query = lettersOfText(passage), letters = lettersOfEdition(edition)
  if (!query) return true
  const from = letterOf(letters, edition.chapters, range.chapterNumber, range.paragraphIndex, range.fromWord)
  const to = letterOf(letters, edition.chapters, range.chapterNumber, range.endParagraphIndex, range.toWord)
  if (from === null || to === null) return false
  const here = letters.text.slice(from, to)
  return here === query || likeness(here.slice(0, COMPARED), query.slice(0, COMPARED)) >= 0.6
}

/** A chapter's number in the new text: the chapter its first page is in, or null without the earlier text. */
export function movedChapter(edition: UserBookEdition, converter: number, chapterNumber: number): number | null {
  const earlier = earlierText(edition, converter)
  const at = earlier && pageOfTextPlace(earlier.chapters, { chapterNumber, paragraphIndex: 0, wordIndex: 0 })
  return at ? textPlaceOfPage(edition.chapters, at.page, at.frac)?.chapterNumber ?? null : null
}

/** A reading place of the earlier text in the new one: at the same words, else at the same height of the same PDF page. */
export function movedPlace(edition: UserBookEdition, earlier: UserBookEdition, place: { chapterNumber: number; paragraphIndex: number; wordIndex: number }): { chapterNumber: number; paragraphIndex: number; wordIndex: number } | null {
  const before = lettersOfEdition(earlier), now = lettersOfEdition(edition)
  const from = letterOf(before, earlier.chapters, place.chapterNumber, place.paragraphIndex, place.wordIndex)
  const to = letterOf(before, earlier.chapters, place.chapterNumber, place.paragraphIndex, place.wordIndex + 1)
  const at = from === null || to === null ? null : byContext(before, now, from, to)
  const range = at && rangeOf(edition, now, at, true)
  const page = pageOfTextPlace(earlier.chapters, place)
  const byPage = page ? textPlaceOfPage(edition.chapters, page.page, page.frac) : null
  if (!range) return byPage
  const found = { chapterNumber: range.chapterNumber, paragraphIndex: range.paragraphIndex, wordIndex: range.fromWord }
  // The same words printed again pages away (a refrain, a running quotation) are not the place.
  const foundPage = page ? pageOfTextPlace(edition.chapters, found) : null
  return page && foundPage && Math.abs(foundPage.page - page.page) > 1 ? byPage : found
}
