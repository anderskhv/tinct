/**
 * A Bible place carried between editions by verse (production read-through, 10 Dec 2026, bug 4).
 *
 * Bible editions divide a chapter differently: the Berean Standard sets a Psalm one line of verse to a paragraph (Psalm
 * 23 has 20), the King James and the World English run its verses together (2). A place is a paragraph and a word, so
 * the same numbers name another verse, or nothing, in another edition: 9:3 is verse 4 in the Berean Standard and does
 * not exist in the King James. The verse is what the editions share. A place is carried as its verse and how far into
 * that verse it is, and lands at the same share of the same verse in the other edition.
 *
 * Pure: the reader passes the two texts (each paragraph as the edition stores it, its verse numbers in the text).
 */
import { isLabVerseMarker, labVerseMarkerDisplay, tokenizeHearingWords } from './labHearing'

export interface VersePlace {
  paragraphIndex: number
  wordIndex: number
}

const wordCount = (paragraph: string | undefined) => (paragraph ? tokenizeHearingWords(paragraph).length : 0)

/** Whether a place names a word that exists in this text (a wordless paragraph has its place at word 0). */
export function placeInText(paragraphs: readonly string[], place: VersePlace): boolean {
  const { paragraphIndex, wordIndex } = place
  if (!Number.isInteger(paragraphIndex) || !Number.isInteger(wordIndex) || paragraphIndex < 0 || wordIndex < 0) return false
  if (paragraphIndex >= paragraphs.length) return false
  const count = wordCount(paragraphs[paragraphIndex])
  return wordIndex < Math.max(1, count)
}

/** The nearest place that exists: the last paragraph for one past the end, the paragraph's last word for one past it. */
export function clampPlace(paragraphs: readonly string[], place: VersePlace): VersePlace {
  if (!paragraphs.length) return { paragraphIndex: 0, wordIndex: 0 }
  const paragraphIndex = Math.max(0, Math.min(Number.isFinite(place.paragraphIndex) ? Math.floor(place.paragraphIndex) : 0, paragraphs.length - 1))
  const last = Math.max(0, wordCount(paragraphs[paragraphIndex]) - 1)
  const wordIndex = Math.max(0, Math.min(Number.isFinite(place.wordIndex) ? Math.floor(place.wordIndex) : 0, last))
  return { paragraphIndex, wordIndex }
}

interface Flat {
  /** Every word in reading order: its paragraph and word. */
  words: VersePlace[]
  /** Each verse marker: its verse and the index of its word in `words`. */
  markers: { verse: string; at: number }[]
}

function flatten(paragraphs: readonly string[]): Flat {
  const words: VersePlace[] = []
  const markers: Flat['markers'] = []
  paragraphs.forEach((paragraph, paragraphIndex) => {
    tokenizeHearingWords(paragraph).forEach((word, wordIndex) => {
      if (isLabVerseMarker(word.text)) markers.push({ verse: labVerseMarkerDisplay(word.text), at: words.length })
      words.push({ paragraphIndex, wordIndex })
    })
  })
  return { words, markers }
}

const verseNumber = (verse: string) => {
  const n = parseInt(verse, 10)
  return Number.isFinite(n) ? n : NaN
}

/**
 * The place in `target` that is in the same verse as `place` is in `source`, as far into it (by its share of the
 * verse's words). Null when `place` is not in `source`, or either text carries no verse numbers. A verse the target
 * lacks lands on the nearest verse before it that it has (else its first verse). Text before a chapter's first verse
 * number (none in today's editions) is the start of the chapter.
 */
export function mapPlaceByVerse(source: readonly string[], target: readonly string[], place: VersePlace): VersePlace | null {
  if (!placeInText(source, place)) return null
  const from = flatten(source)
  const to = flatten(target)
  if (!from.markers.length || !to.markers.length) return null
  const index = from.words.findIndex(word => word.paragraphIndex === place.paragraphIndex && word.wordIndex === place.wordIndex)
  // A wordless paragraph has no word of its own: it belongs with the word before it.
  const next = from.words.findIndex(word => word.paragraphIndex > place.paragraphIndex)
  const at = index >= 0 ? index : (next >= 0 ? next : from.words.length) - 1
  let marker = -1
  for (let i = 0; i < from.markers.length && from.markers[i].at <= at; i += 1) marker = i
  if (marker < 0) return { paragraphIndex: 0, wordIndex: 0 }
  const verse = from.markers[marker].verse
  const sourceStart = from.markers[marker].at
  const sourceEnd = from.markers[marker + 1]?.at ?? from.words.length
  let landing = to.markers.findIndex(item => item.verse === verse)
  if (landing < 0) {
    const wanted = verseNumber(verse)
    landing = 0
    to.markers.forEach((item, i) => { if (verseNumber(item.verse) <= wanted) landing = i })
  }
  const targetStart = to.markers[landing].at
  const targetEnd = to.markers[landing + 1]?.at ?? to.words.length
  const sourceLength = Math.max(1, sourceEnd - sourceStart)
  const targetLength = Math.max(1, targetEnd - targetStart)
  const into = Math.max(0, at - sourceStart)
  const offset = sourceLength > 1 ? Math.round(into * (targetLength - 1) / (sourceLength - 1)) : 0
  return { ...to.words[targetStart + Math.max(0, Math.min(targetLength - 1, offset))] }
}

/**
 * Where to open a place the text lacks when no other edition can say which verse it was: a paragraph past the end at
 * the nearest place that exists (the chapter's last words, not its top); a word past its paragraph's end stays as it
 * is, in its own paragraph, as the reader has always shown it.
 */
export function nearestPlace(paragraphs: readonly string[], place: VersePlace): VersePlace {
  return place.paragraphIndex >= 0 && place.paragraphIndex < paragraphs.length && place.wordIndex >= 0
    ? { paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex }
    : clampPlace(paragraphs, place)
}

/**
 * A place that does not exist in the edition read (one synced before edition changes carried places by verse: 9:3 in
 * a two-paragraph King James Psalm), at its nearest verse: read in the first of `others` (the same chapter in the
 * book's other editions) where it does exist, then carried by verse; else nearestPlace.
 */
export function repairPlaceByVerse(paragraphs: readonly string[], place: VersePlace, others: readonly (readonly string[])[]): VersePlace {
  if (placeInText(paragraphs, place)) return { paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex }
  for (const other of others) {
    if (!placeInText(other, place)) continue
    const mapped = mapPlaceByVerse(other, paragraphs, place)
    if (mapped) return mapped
  }
  return nearestPlace(paragraphs, place)
}

/**
 * Whether a place may be saved for the chapter on screen: always outside the Bible; in the Bible only a place that
 * names a word of the text on screen (either column of Compare: the phone reads the compare edition there).
 */
export function biblePlaceWritable(book: { bookId?: string; paragraphs: readonly string[]; compareParagraphs?: readonly string[] }, at: VersePlace): boolean {
  if ((book.bookId || 'bible') !== 'bible' || !book.paragraphs.length) return true
  return placeInText(book.paragraphs, at) || (!!book.compareParagraphs?.length && placeInText(book.compareParagraphs, at))
}
