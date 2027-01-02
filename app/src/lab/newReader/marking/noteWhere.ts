/**
 * The first line of a note's page (NrNotePage.tsx): "Your note · Genesis 2:1–3" in the Bible, whose text carries its
 * verse numbers; "Your note · Chapter 1" in any other book, a reader's own included. Pure.
 */
import { isLabVerseMarker, labVerseMarkerDisplay, tokenizeHearingWords } from '../../labHearing'

export interface NoteRange { paragraphIndex: number; fromWord: number; endParagraphIndex: number; toWord: number }

/** The verses a note's passage lies in ("1–3", "4"), or '' where the text has no verse numbers. */
export function noteVerses(paragraphs: readonly string[], range: NoteRange): string {
  let verse = '', first = '', last = ''
  const lastParagraph = Math.min(range.endParagraphIndex, paragraphs.length - 1)
  for (let p = 0; p <= lastParagraph; p++) {
    const words = tokenizeHearingWords(paragraphs[p] ?? '')
    // A note on no words (a spot on the paper) names the verse its line starts in.
    const point = range.paragraphIndex === range.endParagraphIndex && range.fromWord === range.toWord
    const end = p < range.endParagraphIndex ? words.length : Math.min(words.length, point ? range.toWord + 1 : range.toWord)
    for (let w = 0; w < end; w++) {
      const text = words[w].text
      if (isLabVerseMarker(text)) verse = labVerseMarkerDisplay(text)
      if (!verse || p < range.paragraphIndex || (p === range.paragraphIndex && w < range.fromWord)) continue
      if (!first) first = verse
      last = verse
    }
  }
  if (!first) return ''
  return first === last ? first : `${first}–${last}`
}

export function noteWhere(yours: string, chapterLabel: string, paragraphs: readonly string[] | undefined, range: NoteRange): string {
  const verses = paragraphs ? noteVerses(paragraphs, range) : ''
  const place = chapterLabel.trim() ? `${chapterLabel.trim()}${verses ? `:${verses}` : ''}` : ''
  return place ? `${yours} · ${place}` : yours
}
