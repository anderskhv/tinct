import { expect, it } from 'vitest'
import { pdfReadingEdition } from './pdfReadingEdition'
import { CURRENT_CONVERTER, USER_EDITION_FORMAT, type UserBookEdition } from './userEdition'

const source = (): UserBookEdition => ({
  format: USER_EDITION_FORMAT, converter: CURRENT_CONVERTER.pdf, source: 'pdf',
  title: 'Paper', author: 'A. Writer', language: 'en', droppedImages: 0,
  chapters: [{
    number: 1, title: 'Paper', paragraphs: ['A college', 'A first line', 'The second line', '—Another Poet, “Verse”', 'Prose.'],
    kinds: ['byline', 'line', 'line', 'line', null], pages: [1, 1, 1, 1, 1], pageBreaks: [[4, 1, 2]],
  }],
})

it('sets a signed verse credit apart without shifting page, paragraph or word references', () => {
  const stored = source()
  const reading = pdfReadingEdition(stored)
  expect(reading.chapters[0]).toEqual({ ...stored.chapters[0], kinds: ['byline', 'line', 'line', 'byline', null] })
  expect(stored.chapters[0].kinds?.[3]).toBe('line')
  expect(pdfReadingEdition(reading)).toBe(reading)
})

it('does not style dialogue within a poem or change an EPUB', () => {
  const stored = source()
  expect(pdfReadingEdition({ ...stored, source: 'epub' }).chapters).toBe(stored.chapters)
  stored.chapters[0].kinds![4] = 'line'
  expect(pdfReadingEdition(stored)).toBe(stored)
})

it('recognizes a short opening couplet with one quotation and an author and work credit', () => {
  const stored = source()
  const chapter = stored.chapters[0]
  delete chapter.kinds
  chapter.paragraphs = ['“The leaves are falling,', 'The sky is grey.”', '— Anne Example, Winter', 'An essay begins.']
  const result = pdfReadingEdition(stored).chapters[0]
  expect(result.kinds).toEqual(['line', 'line', 'byline', null])
  expect(result.paragraphs).toBe(chapter.paragraphs)
  expect(chapter.kinds).toBeUndefined()
})

it.each([
  ['“Have you seen her?”', '“Not today.”', '— Anne Example, Winter'],
  ['“Have you seen her', 'on the train?”', '— Anne Example'],
  ['“Have you seen her', 'on the train?”', '— Anne Example, she said.'],
  ['“Have you seen her', 'on the train?”', 'She shook her head.'],
])('leaves quoted dialogue as prose (%s)', (...paragraphs) => {
  const stored = source()
  delete stored.chapters[0].kinds
  stored.chapters[0].paragraphs = paragraphs
  expect(pdfReadingEdition(stored)).toBe(stored)
})

it('takes the author’s post under the name for the title’s in conversions before 9, and nothing else', () => {
  const opens = (first: string, over: Partial<UserBookEdition> = {}) => {
    const stored = { ...source(), converter: 8, ...over } as UserBookEdition
    stored.chapters[0].paragraphs[0] = first
    stored.chapters[0].kinds![0] = null
    const read = pdfReadingEdition(stored).chapters[0]
    expect(read.paragraphs).toBe(stored.chapters[0].paragraphs)
    expect(stored.chapters[0].kinds?.[0]).toBeNull()
    return read.kinds?.[0]
  }
  expect(opens('President, Example Capital')).toBe('byline')
  expect(opens('Department of History, Example University')).toBe('byline')
  expect(opens('The moon was rising')).toBeNull()
  expect(opens('He sang the old song.')).toBeNull()
  expect(opens('President, Example Capital', { converter: CURRENT_CONVERTER.pdf })).toBeNull()
  expect(opens('President, Example Capital', { author: '' })).toBeNull()
})
