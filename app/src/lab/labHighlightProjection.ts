import { tokenizeWithEmphasis } from './labEmphasis'
import { isLabVerseMarker, labVerseMarkerDisplay } from './labHearing'
import { buildHighlightRange, type LabHighlight, type LabHighlightRange } from './labHighlights'

type Word = { text: string; p: number; w: number }
const wordsOf = (paragraphs: string[]): Word[] => paragraphs.flatMap((paragraph, p) => tokenizeWithEmphasis(paragraph).map((word, w) => ({ text: word.text, p, w })))

/** A note on no words: made on blank paper or in a margin (newReader/marking/paperNote.ts), held by its line's first word. */
const isPoint = (mark: LabHighlight) => mark.paragraphIndex === mark.endParagraphIndex && mark.fromWord === mark.toWord

/** The word at the same share of `to` as `index` is of `from`: the first word stays the first. */
const atShare = <T,>(from: readonly unknown[], index: number, to: readonly T[]): T => to[Math.min(to.length - 1, Math.round(index * to.length / Math.max(1, from.length)))]

/**
 * A note pinned to the paper (Anders, 1 Jan 2027: "notes need to copy over like highlights, etc.. between versions"):
 * its word is carried to the same place in its verse, else in its aligned paragraph, else to the same word where the
 * other text has it once. The note keeps its spot on the page (spreadPoint) and stays a note on no words.
 */
function projectPoint(mark: LabHighlight, source: string[], target: string[], alignedParagraphs: boolean): LabHighlight | null {
  const sourceWords = wordsOf(source)
  const inParagraph = sourceWords.filter(word => word.p === mark.paragraphIndex)
  const start = inParagraph.find(word => word.w >= mark.fromWord) ?? inParagraph[inParagraph.length - 1]
  if (!start) return null
  const at = (word: Word) => ({ ...mark, paragraphIndex: word.p, fromWord: word.w, endParagraphIndex: word.p, toWord: word.w })
  const targetWords = wordsOf(target)
  const verseOf = (words: Word[]) => {
    const spans = new Map<string, Word[]>()
    let verse: string | null = null
    for (const word of words) {
      if (isLabVerseMarker(word.text)) verse = labVerseMarkerDisplay(word.text)
      if (verse) spans.set(verse, [...(spans.get(verse) ?? []), word])
    }
    return spans
  }
  const sourceVerse = [...verseOf(sourceWords)].find(([, words]) => words.includes(start))
  if (sourceVerse) {
    const targetVerse = verseOf(targetWords).get(sourceVerse[0])
    return targetVerse?.length ? at(atShare(sourceVerse[1], sourceVerse[1].indexOf(start), targetVerse)) : null
  }
  if (alignedParagraphs && source.length === target.length) {
    const paragraph = targetWords.filter(word => word.p === start.p)
    if (paragraph.length) return at(atShare(inParagraph, inParagraph.indexOf(start), paragraph))
  }
  const word = projectHighlight({ ...mark, paragraphIndex: start.p, endParagraphIndex: start.p, fromWord: start.w, toWord: start.w + 1 }, source, target, false)
  return word ? { ...mark, paragraphIndex: word.paragraphIndex, fromWord: word.fromWord, endParagraphIndex: word.paragraphIndex, toWord: word.fromWord } : null
}

/** A verse is the stable passage unit across Bible editions, not a word offset. */
export function projectHighlight(mark: LabHighlight, source: string[], target: string[], alignedParagraphs = false): LabHighlight | null {
  if (isPoint(mark)) return projectPoint(mark, source, target, alignedParagraphs)
  const sourceWords = source.flatMap((paragraph, p) => tokenizeWithEmphasis(paragraph).map((word, w) => ({ text: word.text, p, w })))
  const selected = sourceWords.filter(word => (word.p > mark.paragraphIndex || word.p === mark.paragraphIndex && word.w >= mark.fromWord)
    && (word.p < mark.endParagraphIndex || word.p === mark.endParagraphIndex && word.w < mark.toWord))
  if (!selected.length) return null
  const selectedSet = new Set(selected)
  let verse: string | null = null
  const verses = new Set<string>()
  for (const word of sourceWords) {
    if (isLabVerseMarker(word.text)) verse = labVerseMarkerDisplay(word.text)
    if (selectedSet.has(word) && verse) verses.add(verse)
  }
  const targetWords = target.flatMap((paragraph, p) => tokenizeWithEmphasis(paragraph).map((word, w) => ({ text: word.text, p, w })))
  // Exact wording preserves partial selections where the translation shares it.
  const quote = selected.map(word => word.text).join(' ')
  const joined = targetWords.map(word => word.text).join(' ')
  const offsets = new Map<number, number>()
  let offset = 0
  targetWords.forEach((word, index) => { offsets.set(offset, index); offset += word.text.length + 1 })
  const candidates: typeof targetWords[] = []
  let found = joined.indexOf(quote)
  while (found >= 0 && candidates.length < 2) {
    const start = offsets.get(found)
    const end = found + quote.length
    if (start != null && (end === joined.length || joined[end] === ' ')) candidates.push(targetWords.slice(start, start + selected.length))
    found = joined.indexOf(quote, found + 1)
  }
  let match = candidates.length === 1 ? candidates[0] : null
  if (!match && verses.size) {
    verse = null
    match = targetWords.filter(word => {
      if (isLabVerseMarker(word.text)) verse = labVerseMarkerDisplay(word.text)
      return verse != null && verses.has(verse)
    })
    // Missing verse markers must not silently produce an unrelated partial mark.
    if (![...verses].every(v => match!.some(word => isLabVerseMarker(word.text) && labVerseMarkerDisplay(word.text) === v))) return null
  }
  if (!match?.length && alignedParagraphs && source.length === target.length) {
    // Without word alignment, use the corresponding passage, never guessed word offsets.
    match = targetWords.filter(word => word.p >= mark.paragraphIndex && word.p <= mark.endParagraphIndex)
  }
  if (!match?.length) return null
  const first = match[0], last = match[match.length - 1]
  return { ...mark, paragraphIndex: first.p, fromWord: first.w, endParagraphIndex: last.p, toWord: last.w + 1 }
}
export function highlightPassage(mark: LabHighlight, paragraphs: string[]): LabHighlightRange | null {
  return buildHighlightRange(paragraphs, { paragraphIndex: mark.paragraphIndex, wordIndex: mark.fromWord }, { paragraphIndex: mark.endParagraphIndex, wordIndex: mark.toWord - 1 })
}
