// @vitest-environment jsdom

// Slice S3 (marking): the pure parts of the new reader's marking — margin-number order, which marks are notes, the
// marker's inks, Define's one word, the undo window, the hidden head of a paragraph run on from the page before, and the
// card the share sheet shows. docs/design/reader-redesign/build/TESTS.md, S3 row.
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { numberMarks } from './NrMarginNumbers'
import { isNoteMark, markAttributes, markSignature, wordAttributes } from './marks'
import { NR_COLORS, nrColorToken, parseRgba } from './inks'
import { isOneWord } from './NrSelectionBar'
import { NR_UNDO_MS } from './NrUndoLine'
import { paragraphPrefix } from './paragraphPrefix'
import { buildPassage } from '../../../share/shareLayout'
import { readerTextFor } from '../../../i18n/readerCopy'

describe('margin numbers (R-108)', () => {
  it('count from 1 in reading order, yours and the AI’s in one sequence', () => {
    const numbered = numberMarks([
      { id: 'c', paragraphIndex: 3, fromWord: 4 },
      { id: 'a', paragraphIndex: 1, fromWord: 9 },
      { id: 'b', paragraphIndex: 1, fromWord: 20 },
      { id: 'd', paragraphIndex: 3, fromWord: 4 },
    ])
    expect(numbered.map(item => `${item.id}${item.number}`)).toEqual(['a1', 'b2', 'c3', 'd4'])
  })
})

describe('notes and highlights (rule 11.3, R-117)', () => {
  it('draws a mark with note text as a note, a bare highlight with the marker', () => {
    expect(isNoteMark({ note: 'Needles point north' })).toBe(true)
    expect(isNoteMark({ note: '   ' })).toBe(false)
    expect(isNoteMark({})).toBe(false)
    expect(isNoteMark({ note: 'kept', inked: true })).toBe(false)
  })
  it('names the mark for the checks and keeps the stored colour name', () => {
    expect(markAttributes({ id: 'm1', color: 'gold', note: '' })).toEqual({ 'data-testid': 'nr-mark', 'data-anchor-id': 'm1', 'data-kind': 'highlight', 'data-color': 'gold' })
    expect(markAttributes({ id: 'm2', color: 'gold', note: 'x' })['data-kind']).toBe('note')
    expect(wordAttributes({ id: 'm2', color: 'gold', note: 'x' }, 'm2')).toEqual({ 'data-nr-note': '', 'data-nr-open': '' })
    expect(wordAttributes({ id: 'm3', color: 'sky' }, null)).toBeNull()
    expect(markSignature({ id: 'm2', color: 'gold', note: 'x' }, 'm2')).toBe('no')
  })
})

describe('the marker (rule 11.4)', () => {
  it('has five colours, soft ochre first, under production’s stored names', () => {
    expect(NR_COLORS).toEqual(['gold', 'rose', 'sage', 'sky', 'lavender'])
    expect(nrColorToken('gold')).toBe('ochre')
    expect(nrColorToken('warm')).toBe('ochre')
    expect(nrColorToken('lavender')).toBe('lavender')
  })
  it('reads an ink from its token', () => {
    expect(parseRgba('rgba(206,156,58,.40)')).toEqual({ rgb: '206,156,58', a: 0.4 })
    expect(parseRgba('rgb(1, 2, 3)')).toEqual({ rgb: '1,2,3', a: 1 })
  })
  it('names soft ochre in both languages', () => {
    expect(readerTextFor('en')('nr.color.gold')).toBe('Soft ochre')
    expect(readerTextFor('da')('nr.color.gold')).toBe('Blød okker')
  })
})

describe('More (R-092) and undo (R-111)', () => {
  it('offers Define for one word only', () => {
    expect(isOneWord('hypos')).toBe(true)
    expect(isOneWord(' Ishmael. ')).toBe(true)
    expect(isOneWord('Call me Ishmael')).toBe(false)
  })
  it('keeps the undo line for production’s 6 seconds', () => {
    expect(NR_UNDO_MS).toBe(6000)
  })
})

describe('a paragraph run on from the page before', () => {
  it('carries the words before the page, hidden, so character offsets count from the paragraph’s start', () => {
    const html = renderToStaticMarkup(<>{paragraphPrefix('Call me Ishmael. Some years ago', 3)}</>)
    expect(html).toBe('<span hidden="" aria-hidden="true" data-nr-prefix="">Call me Ishmael. </span>')
    expect(paragraphPrefix('Call me', 0)).toBeNull()
  })
})

describe('the share sheet’s card (F099)', () => {
  it('shows the sentence before as surrounding text, then the passage', () => {
    const paragraphs = ['There is nothing surprising in this. If they but knew it, they would feel the same.', 'There now is your insular city.']
    const passage = buildPassage(paragraphs, { paragraphIndex: 1, fromWord: 0, endParagraphIndex: 1, toWord: 6 }, true)
    const tokens = passage.flatMap(paragraph => paragraph.tokens)
    expect(tokens.filter(token => !token.hl).map(token => token.text).join(' ')).toBe('…If they but knew it, they would feel the same.')
    expect(tokens.filter(token => token.hl).map(token => token.text).join(' ')).toBe('There now is your insular city.')
  })
})
