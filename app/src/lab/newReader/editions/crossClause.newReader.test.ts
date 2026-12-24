import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { projectHighlight } from '../../labHighlightProjection'
import type { LabHighlight } from '../../labHighlights'
import { createCrossEditionProjector } from '../../sharedReader/crossEditionMarks'
import { refineCrossEditionRange } from './crossClause'

const chapter = (edition: string, n: number) => (JSON.parse(readFileSync(resolve(__dirname, `../../../../public/data/editions-chapters/moby-dick-${edition}/ch${String(n).padStart(4, '0')}.json`), 'utf8')) as { paragraphs: string[] }).paragraphs
const words = (text: string) => text.split(/\s+/).filter(Boolean)
const text = (paragraphs: string[], range: { paragraphIndex: number; fromWord: number; toWord: number }) => words(paragraphs[range.paragraphIndex]).slice(range.fromWord, range.toWord).join(' ')

describe('a mark carried into another edition, in the new reader (read-through bugs 2 and 9, 10 Dec 2026)', () => {
  const original30 = chapter('original-en', 30), modern30 = chapter('modern-en', 30)
  const original1 = chapter('original-en', 1), modern1 = chapter('modern-en', 1)

  it('a mark on words both editions have keeps exactly those words (bug 2: it was widened to its clause)', () => {
    // "Khan of the plank, and a king of the", paragraph 1 of chapter 30.
    const original = { paragraphIndex: 1, fromWord: 44, endParagraphIndex: 1, toWord: 53 }
    expect(text(original30, original)).toBe('Khan of the plank, and a king of the')
    const moved = projectHighlight({ id: 'n', chapterNumber: 30, color: 'gold', ...original } as LabHighlight, original30, modern30, true)!
    expect(text(modern30, moved)).toBe('Khan of the plank, and a king of the')
    const refined = refineCrossEditionRange(original, moved, original30, modern30)
    expect(text(modern30, refined)).toBe('Khan of the plank, and a king of the')
  })

  it("production's whole-paragraph fallback is narrowed to the mark's clause (bug 9: the margin underlined the whole paragraph)", () => {
    const original = { paragraphIndex: 1, fromWord: 4, endParagraphIndex: 1, toWord: 10 }
    const moved = projectHighlight({ id: 'n', chapterNumber: 1, color: 'gold', ...original } as LabHighlight, original1, modern1, true)!
    // Production: the whole paragraph.
    expect(moved.fromWord).toBe(0)
    expect(moved.toWord).toBe(words(modern1[1]).length)
    const refined = refineCrossEditionRange(original, moved, original1, modern1)
    expect(refined.paragraphIndex).toBe(1)
    expect(refined.fromWord).toBe(0)
    expect(refined.toWord).toBeLessThan(words(modern1[1]).length)
    expect(text(modern1, refined).endsWith('surf.')).toBe(true)
  })

  it('the projector applies the refinement to cards and highlights alike, and only when given one', () => {
    const editions = [{ key: 'original-en', aligned: true }, { key: 'modern-en', aligned: true }]
    const mark = { id: 'n', bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 1, color: 'gold', paragraphIndex: 1, fromWord: 4, endParagraphIndex: 1, toWord: 10 } as LabHighlight
    const plain = createCrossEditionProjector('moby-dick', editions).highlight(mark, 'modern-en', original1, modern1)!
    expect(plain.toWord).toBe(words(modern1[1]).length)
    const narrowed = createCrossEditionProjector('moby-dick', editions, refineCrossEditionRange).highlight(mark, 'modern-en', original1, modern1)!
    expect(narrowed.toWord).toBeLessThan(words(modern1[1]).length)
    const card = { id: 'mc_c', bookId: 'moby-dick', chapterNumber: 1, startTimestamp: 0, endTimestamp: 0, messages: [], preview: '',
      card: { id: 'c', kind: 'explain', chapterNumber: 1, at: 0, u: 0, anchor: { editionKey: 'original-en', chapterNumber: 1, paragraphIndex: 1, fromWord: 4, endParagraphIndex: 1, toWord: 10 } } }
    const moved = createCrossEditionProjector('moby-dick', editions, refineCrossEditionRange).card(card, card.card.anchor, 'modern-en', original1, modern1)!
    expect(moved.card!.anchor).toMatchObject({ editionKey: 'modern-en', paragraphIndex: 1, fromWord: 0, toWord: narrowed.toWord })
  })

  it('a mark over several paragraphs keeps production\'s projection', () => {
    const original = { paragraphIndex: 1, fromWord: 4, endParagraphIndex: 2, toWord: 3 }
    const moved = { paragraphIndex: 1, fromWord: 0, endParagraphIndex: 2, toWord: 9 }
    expect(refineCrossEditionRange(original, moved, original1, modern1)).toBe(moved)
  })
})
