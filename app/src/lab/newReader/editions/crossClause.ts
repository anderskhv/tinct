/**
 * A mark made in another edition, narrowed to its clause (DESIGN-RULES.md 15.9; STATES.md F296, F297). Production
 * carries a highlight across editions word for word when the words are the same, else onto the whole matching
 * paragraph (crossEditionMarks.ts). The new reader narrows that paragraph to the clause in the same place: clauses
 * end at ". ! ? ; :", and the editions are paragraph-aligned, so the mark's clauses in its own paragraph stand at the
 * same positions in the other one ("Nothing will content them but the extremest limit of the land" → "Nothing will
 * satisfy them but the very outermost edge of the land"). When the clauses do not line up in number, the mark keeps
 * production's paragraph. Pure; the switch off never calls it (LabApp passes `refine` only with the new reader on).
 */
import { tokenizeHearingWords } from '../../labHearing'

/** The word index each clause starts at, and the paragraph's word count. */
export function clauseStarts(paragraph: string): { starts: number[]; words: number } {
  const words = tokenizeHearingWords(paragraph)
  const starts = [0]
  words.forEach((word, index) => {
    if (index < words.length - 1 && /[.!?;:]["”’)\]]*$/.test(word.text)) starts.push(index + 1)
  })
  return { starts, words: words.length }
}

function clauseAt(starts: readonly number[], word: number): number {
  let found = 0
  starts.forEach((start, index) => { if (start <= word) found = index })
  return found
}

/**
 * The range in `target` for a range [fromWord, toWord) of one paragraph of `source`, by clause; null when the two
 * paragraphs do not have the same number of clauses.
 */
export function narrowByClause(source: string, target: string, fromWord: number, toWord: number): { fromWord: number; toWord: number } | null {
  const a = clauseStarts(source), b = clauseStarts(target)
  if (a.starts.length !== b.starts.length || !b.words) return null
  const first = clauseAt(a.starts, fromWord), last = clauseAt(a.starts, Math.max(fromWord, toWord - 1))
  const end = last + 1 < b.starts.length ? b.starts[last + 1] : b.words
  return { fromWord: b.starts[first], toWord: end }
}

/** A passage as the cross-edition projection names it (crossEditionMarks.ts). */
export interface CrossRange { paragraphIndex: number; fromWord: number; endParagraphIndex: number; toWord: number }

/**
 * The new reader's refinement of a mark or card carried into another edition (crossEditionMarks.ts `refine`, every
 * layout: spread, margin reader, phone). Production lays it on the same words when the other edition has them, and
 * only otherwise on the whole matching paragraph. That paragraph, and only that, is narrowed to the mark's clause:
 * a mark already on its own words keeps them (read-through, 10 Dec 2026, bug 2: a note on "Khan of the plank, and a
 * king of the" was widened to "For Ahab was a Khan … great lord of Leviathans."). Pure.
 */
export function refineCrossEditionRange(original: CrossRange, moved: CrossRange, source: readonly string[], target: readonly string[]): CrossRange {
  if (original.paragraphIndex !== original.endParagraphIndex || moved.paragraphIndex !== moved.endParagraphIndex) return moved
  const paragraph = target[moved.paragraphIndex]
  if (paragraph === undefined) return moved
  // The paragraph fallback covers its paragraph whole: anything less is the mark's own words.
  if (moved.fromWord !== 0 || moved.toWord < tokenizeHearingWords(paragraph).length) return moved
  const narrowed = narrowByClause(source[original.paragraphIndex] ?? '', paragraph, original.fromWord, original.toWord)
  return narrowed ? { ...moved, ...narrowed } : moved
}
