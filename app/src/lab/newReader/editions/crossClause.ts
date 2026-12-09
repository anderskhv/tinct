/**
 * A mark made in another edition, narrowed to its clause (DESIGN-RULES.md 15.9; STATES.md F296, F297). Production
 * carries a highlight across editions word for word when the words are the same, else onto the whole matching
 * paragraph (crossEditionMarks.ts). The new reader narrows that paragraph to the clause in the same place: clauses
 * end at ". ! ? ; :", and the editions are paragraph-aligned, so the mark's clauses in its own paragraph stand at the
 * same positions in the other one ("Nothing will content them but the extremest limit of the land" → "Nothing will
 * satisfy them but the very outermost edge of the land"). When the clauses do not line up in number, the mark keeps
 * production's paragraph. Pure; the switch off never calls it.
 */
import { useEffect, useMemo, useState } from 'react'
import type { LabHighlight } from '../../labHighlights'
import { tokenizeHearingWords } from '../../labHearing'
import { loadEditionWindow } from '../../../data/editionLoader'
import type { EditionKey } from '../../../types'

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

/**
 * The new reader's cross-edition marks on its pages: each mark production placed on a whole paragraph is narrowed to
 * its clause, once the edition it was made in has this chapter (the loader's cache, which production's own
 * projection has just filled).
 */
export function useNrClauseMarks(bookId: string, stored: readonly LabHighlight[], moved: readonly LabHighlight[], targetParagraphs: readonly string[]): LabHighlight[] {
  // The editions the marks were made in, as one string, so a render that changes nothing loads nothing.
  const wanted = [...new Set(moved.map(mark => stored.find(item => item.id === mark.id)?.editionKey).filter((key): key is string => !!key))].sort().join('|')
  const chapter = moved[0]?.chapterNumber
  const [sources, setSources] = useState<Map<string, string[]>>(() => new Map())
  useEffect(() => {
    if (chapter == null || !wanted) return
    let live = true
    for (const key of wanted.split('|')) {
      const id = `${key}:${chapter}`
      void loadEditionWindow(bookId, key as EditionKey, chapter).then(data => {
        const paragraphs = data.chapters.find(item => item.number === chapter)?.paragraphs
        if (live && paragraphs) setSources(current => current.has(id) ? current : new Map(current).set(id, paragraphs))
      }).catch(() => {})
    }
    return () => { live = false }
  }, [bookId, chapter, wanted])
  return useMemo(() => moved.map(mark => {
    const original = stored.find(item => item.id === mark.id)
    const source = original?.editionKey ? sources.get(`${original.editionKey}:${mark.chapterNumber}`) : undefined
    if (!original || !source || original.paragraphIndex !== original.endParagraphIndex || mark.paragraphIndex !== mark.endParagraphIndex) return mark
    const narrowed = narrowByClause(source[original.paragraphIndex] ?? '', targetParagraphs[mark.paragraphIndex] ?? '', original.fromWord, original.toWord)
    return narrowed ? { ...mark, ...narrowed } : mark
  }), [moved, stored, sources, targetParagraphs])
}
