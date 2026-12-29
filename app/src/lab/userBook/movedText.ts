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

const NEARBY = 20_000
/**
 * Printed once in the earlier text too: of two, the one left in the new text may be the other. One read a little
 * differently is looked for in the pages around the letter `at` (one further off is on another page), or everywhere.
 */
const once = (before: Letters, query: string, at?: number) => occurrences(before.text, query, 2).length < 2
  && alike(at === undefined ? before.text : before.text.slice(Math.max(0, at - NEARBY), at + NEARBY), query).length < 2

const AROUND = [80, 40, 20], BESIDE = 8
/** Where the letters [from, to] of the earlier text stand in the new one, by the words around them. `sure`: the words before and after both stand there, so what is between them is the same print, however it was read. */
function byContext(before: Letters, now: Letters, from: number, to: number): { at: [number, number]; sure: boolean } | null {
  const only = (query: string) => { const found = occurrences(now.text, query, 2); return found.length === 1 && once(before, query, from) ? found[0] : null }
  const room = (to - from) * 2 + SEED
  for (const n of AROUND) {
    const left = from < n ? null : only(before.text.slice(from - n, from)), right = to + n > before.text.length ? null : only(before.text.slice(to, to + n))
    if (left !== null && right !== null && right >= left + n && right - left - n <= room) return { at: [left + n, right], sure: true }
    // One side is found; the few letters on the other side (all there are, at a book's first words) stand close by.
    const start = before.text.slice(Math.max(0, from - SEED), from), end = before.text.slice(to, to + SEED)
    if (right !== null && start.length > 1) { const at = now.text.slice(0, right).lastIndexOf(start); if (at >= 0 && right - at - start.length <= room) return { at: [at + start.length, right], sure: true } }
    if (left !== null && end.length > 1) { const at = now.text.indexOf(end, left + n); if (at >= 0 && at - left - n <= room) return { at: [left + n, at], sure: true } }
  }
  for (const n of AROUND) for (const [left, right] of [[n, n], [n, 0], [0, n]]) {
    const start = Math.max(0, from - left), end = Math.min(before.text.length, to + right)
    if (end - start < 20) continue
    const query = before.text.slice(start, end), exact = occurrences(now.text, query)
    if (exact.length === 1 && once(before, query, from)) return { at: [exact[0] + (from - start), exact[0] + (to - start)], sure: left > 0 && right > 0 }
    if (exact.length) continue
    const close = alike(now.text, query)
    if (close.length === 1 && once(before, query, from)) return { at: [close[0][0] + (from - start), close[0][1] - (end - to)], sure: false }
  }
  return null
}

/** The PDF page a letter of the text stands on, or null for a text without pages. */
function pageAt(edition: UserBookEdition, letters: Letters, index: number): number | null {
  if (!letters.words.length) return null
  const at = letters.words[wordAt(letters, index)]
  return pageOfTextPlace(edition.chapters, { chapterNumber: edition.chapters[at.chapter].number, paragraphIndex: at.paragraph, wordIndex: at.word })?.page ?? null
}
/** The word as it stands between two letters of the text: itself, else the one read a letter or two differently. */
function wordBetween(letters: Letters, [from, to]: [number, number], word: string): Array<[number, number]> {
  if (!word || !letters.words.length) return []
  const there: Array<[number, number]> = []
  for (let i = wordAt(letters, from); i < letters.at.length && letters.at[i] < to; i++) if (letters.at[i] >= from) there.push([letters.at[i], letters.at[i + 1] ?? letters.text.length])
  const same = there.filter(([a, z]) => letters.text.slice(a, z) === word)
  return same.length ? same : there.filter(([a, z]) => likeness(letters.text.slice(a, z), word) >= 0.6)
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
/** Long enough to be known by its own words: "the" stands under any numbers in any text. */
export const longPassage = (passage: string) => lettersOfText(passage).length >= SEED * 2
/** The rules of the earlier conversion whose numbers these are: the passage stands there. For a mark that does not say, or says wrongly, which text it was made in. */
export function converterOf(edition: UserBookEdition, range: TextRange, passage: string): number | null {
  if (longPassage(passage)) for (const [converter, earlier] of EARLIER.get(edition) ?? []) if (standsAt(earlier, range, passage)) return converter
  return null
}
const earlierText = (edition: UserBookEdition, converter: number) => EARLIER.get(edition)?.get(converter) ?? null

/** Only a PDF's text is replaced under a reader: an EPUB keeps the rules it was first converted with. */
export const textCanMove = (edition: UserBookEdition | null | undefined) => !!edition && editionSource(edition) !== 'epub'

/**
 * A passage made under `converter`, in `edition`. Both texts must be at hand: words that stand once in the new text
 * may have stood twice in the earlier one, and the ones the reader marked be the ones that are gone. Between the words
 * that stood before and after it, or, where those are not found, as the only such words in both. `point`: a note in
 * the blank margin, beside one word and without a passage.
 */
export function movedRange(edition: UserBookEdition, made: TextRange & { converter: number }, passage: string, point = false): TextRange | null {
  let known = MOVED.get(edition)
  if (!known) MOVED.set(edition, known = new Map())
  const key = JSON.stringify([made.converter, made.chapterNumber, made.paragraphIndex, made.fromWord, made.endParagraphIndex, made.toWord, point, passage])
  if (!known.has(key)) known.set(key, findRange(edition, made, passage, point))
  return known.get(key)!
}
function findRange(edition: UserBookEdition, made: TextRange & { converter: number }, passage: string, point: boolean): TextRange | null {
  // Numbers that name this text and do not stand in it say nothing: any earlier text tells whether the words stood twice.
  const earlier = earlierText(edition, made.converter) ?? (made.converter === edition.converter ? [...(EARLIER.get(edition)?.values() ?? [])].pop() : undefined)
  if (!earlier) return null
  const now = lettersOfEdition(edition), before = lettersOfEdition(earlier)
  const query = lettersOfText(passage), long = longPassage(passage)
  // Its numbers are that text's only when its words stand there.
  const known = standsAt(earlier, made, passage)
  const from = known ? letterOf(before, earlier.chapters, made.chapterNumber, made.paragraphIndex, made.fromWord) : null
  const to = known ? letterOf(before, earlier.chapters, made.chapterNumber, made.endParagraphIndex, point ? made.fromWord + 1 : made.toWord) : null
  // The same page in both texts, or the next one: the same words pages away are another passage.
  const page = from !== null ? pageAt(earlier, before, from) : null
  const samePage = (index: number) => { const here = page === null ? null : pageAt(edition, now, index); return here === null || Math.abs(here - page!) <= 1 }
  const found = !query ? [] : occurrences(now.text, query).map((at): [number, number] => [at, at + query.length])
    .filter(([a, z]) => (long || wholeWords(now, a, z)) && samePage(a))
  const own = found.length || !query ? found : alike(now.text, query).filter(([a]) => samePage(a))
  const near = from !== null && to !== null && to >= from ? byContext(before, now, from, to) : null
  // A few words are known only by the letters right before and right after them: a common one stands on every line.
  const beside = (one: string, other: string) => !one || likeness(one, other) >= 0.6
  const between = ([a, z]: [number, number]) => beside(before.text.slice(Math.max(0, from! - BESIDE), from!), now.text.slice(Math.max(0, a - BESIDE), a))
    && beside(before.text.slice(to!, to! + BESIDE), now.text.slice(z, z + BESIDE))
  const within = ([from, to]: [number, number], [a, z]: [number, number]) => (Math.min(to, z) - Math.max(from, a)) * 2 >= to - from
  if (near && samePage(near.at[0])) {
    const settled = (at: [number, number]) => near.sure || long || between(at)
    if (point) {
      const there = wordBetween(now, near.at, before.text.slice(from!, to!)).filter(settled)
      return there.length === 1 ? rangeOf(edition, now, there[0], true) : null
    }
    if (!query) return settled(near.at) ? rangeOf(edition, now, near.at) : null
    // The words around it say where it is, and it must read as itself there, a letter or two aside: a mark is never
    // drawn on words that are not its own, though the print may be the same.
    const there = own.filter(at => within(at, near.at) && settled(at))
    if (there.length) return there.length === 1 ? rangeOf(edition, now, there[0]) : null
    const range = settled(near.at) ? rangeOf(edition, now, near.at) : null
    if (range && standsAt(edition, range, passage)) return range
    // Its place is known, and it is not there: the same words elsewhere are others.
    if (near.sure) return null
  }
  return long && own.length === 1 && once(before, query, from ?? undefined) ? rangeOf(edition, now, own[0]) : null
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

const OPENING = [80, 40, SEED * 2]
const titleOf = (title: string | undefined) => (title ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
/**
 * The one chapter that is this chapter: it has the title, which no other has in either text, on the same page or the
 * next; or it begins with the words this one begins with (its first paragraph may have become the title). A chapter
 * whose beginning now stands inside another is not that one (28 Dec 2026: the note on chapter 2 became chapter 1's).
 */
function sameChapter(edition: UserBookEdition, earlier: UserBookEdition, index: number): number | null {
  const before = lettersOfEdition(earlier), now = lettersOfEdition(edition), chapter = earlier.chapters[index]
  const title = titleOf(chapter.title), titled = (chapters: Chapters) => chapters.flatMap((item, i) => titleOf(item.title) === title ? [i] : [])
  const here = titled(edition.chapters), page = chapter.pages?.[0], there = edition.chapters[here[0]]?.pages?.[0]
  if (title && here.length === 1 && titled(earlier.chapters).length === 1 && page !== undefined && there !== undefined && Math.abs(there - page) <= 1) return here[0]
  const letterAt = (letters: Letters, chapters: Chapters, c: number, paragraph: number) => letterOf(letters, chapters, chapters[c].number, paragraph, 0)
  const end = index + 1 < earlier.chapters.length ? letterAt(before, earlier.chapters, index + 1, 0) : before.text.length
  for (let paragraph = 0; paragraph < Math.min(2, chapter.paragraphs.length); paragraph++) {
    const start = letterAt(before, earlier.chapters, index, paragraph)
    if (start === null || end === null) continue
    for (const n of OPENING) {
      const query = before.text.slice(start, Math.min(start + n, end))
      if (query.length < SEED * 2 || !once(before, query, start)) continue
      const exact = occurrences(now.text, query, 2), found = exact.length ? exact : alike(now.text, query).map(([a]) => a)
      if (found.length !== 1) continue
      const word = now.words[wordAt(now, found[0])], from = letterAt(now, edition.chapters, word.chapter, 0)
      // A letter or two aside: the first one may have been read differently.
      return from !== null && Math.abs(found[0] - from) <= 2 ? word.chapter : null
    }
  }
  return null
}
const CHAPTERS = new WeakMap<UserBookEdition, WeakMap<UserBookEdition, Array<number | null>>>()
/** A chapter's number in the new text, or null: not known for certain, as without the earlier text. */
export function movedChapter(edition: UserBookEdition, converter: number, chapterNumber: number): number | null {
  const earlier = earlierText(edition, converter), index = earlier?.chapters.findIndex(item => item.number === chapterNumber) ?? -1
  if (!earlier || index < 0) return null
  let known = CHAPTERS.get(edition)
  if (!known) CHAPTERS.set(edition, known = new WeakMap())
  if (!known.has(earlier)) known.set(earlier, earlier.chapters.map((_, i) => sameChapter(edition, earlier, i)))
  const all = known.get(earlier)!, found = all[index]
  return found !== null && all.filter(item => item === found).length === 1 ? edition.chapters[found].number : null
}

/** A reading place of the earlier text in the new one: at the same words, else at the same height of the same PDF page. */
export function movedPlace(edition: UserBookEdition, earlier: UserBookEdition, place: { chapterNumber: number; paragraphIndex: number; wordIndex: number }): { chapterNumber: number; paragraphIndex: number; wordIndex: number } | null {
  const before = lettersOfEdition(earlier), now = lettersOfEdition(edition)
  const from = letterOf(before, earlier.chapters, place.chapterNumber, place.paragraphIndex, place.wordIndex)
  const to = letterOf(before, earlier.chapters, place.chapterNumber, place.paragraphIndex, place.wordIndex + 1)
  const at = from === null || to === null ? null : byContext(before, now, from, to)
  // At its own word between the words around it, else where it stood.
  const range = at && rangeOf(edition, now, wordBetween(now, at.at, before.text.slice(from!, to!))[0] ?? at.at, true)
  const page = pageOfTextPlace(earlier.chapters, place)
  const byPage = page ? textPlaceOfPage(edition.chapters, page.page, page.frac) : null
  if (!range) return byPage
  const found = { chapterNumber: range.chapterNumber, paragraphIndex: range.paragraphIndex, wordIndex: range.fromWord }
  // The same words printed again pages away (a refrain, a running quotation) are not the place.
  const foundPage = page ? pageOfTextPlace(edition.chapters, found) : null
  return page && foundPage && Math.abs(foundPage.page - page.page) > 1 ? byPage : found
}
