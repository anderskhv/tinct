// @vitest-environment jsdom

// Slice S3 (marking): the pure parts of the new reader's marking — margin-number order, which marks are notes, the
// marker's inks, Define's one word, the undo window, the hidden head of a paragraph run on from the page before, and the
// card the share sheet shows. docs/design/reader-redesign/build/TESTS.md, S3 row.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { numberMarks, placeNumbers } from './NrMarginNumbers'
import { nrLightPassage } from './NrMarginNotes'
import { isNoteMark, markAttributes, markSignature, wordAttributes } from './marks'
import { NR_COLORS, nrColorToken, parseRgba } from './inks'
import { isOneWord } from './NrSelectionBar'
import { NR_UNDO_MS } from './NrUndoLine'
import { paragraphPrefix } from './paragraphPrefix'
import { buildPassage } from '../../../share/shareLayout'
import { readerTextFor } from '../../../i18n/readerCopy'

describe('joined verses in the notes column', () => {
  it('lights the saved source words and their spaces, excluding neighbouring verses with the same word indices', () => {
    const host = document.createElement('div')
    const word = (paragraph: number, index: number) =>
      `<span data-testid="lab-word" data-nr-ai data-paragraph-index="${paragraph}" data-word-index="${index}">${paragraph}:${index}</span>`
    host.innerHTML = `<p data-testid="nr-paragraph" data-chapter="501" data-paragraph="0">
      ${word(0, 3)}
      <span class="lab-prose-join">${word(1, 0)}${word(1, 3)}<span data-nr-ai> </span>${word(1, 4)}</span>
      <span class="lab-prose-join">${word(2, 0)}${word(2, 1)}${word(2, 3)}</span>
      <span class="lab-prose-join">${word(3, 0)}</span>
    </p>`
    for (const el of host.querySelectorAll('[data-testid="lab-word"]')) {
      el.getClientRects = () => [new DOMRect(10, 20, 20, 20)] as unknown as DOMRectList
    }
    const saved = { kind: 'ai' as const, chapterNumber: 501, paragraphIndex: 1, fromWord: 3, endParagraphIndex: 2, toWord: 1 }
    document.body.append(host)
    try {
      nrLightPassage(saved, true)
      expect(Array.from(host.querySelectorAll('[data-nr-lit]'), el => el.textContent)).toEqual(['1:3', ' ', '1:4', '2:0'])
      nrLightPassage(saved, false)
      expect(host.querySelector('[data-nr-lit]')).toBeNull()
    } finally { host.remove() }
  })
})

describe('margin numbers (R-108)', () => {
  it('only measures a live column with a matching word, including a passage continued across pages', () => {
    const host = document.createElement('div')
    const mark = { id: 'm', number: 1, kind: 'note' as const, chapterNumber: 3, paragraphIndex: 2, fromWord: 8, endParagraphIndex: 3, toWord: 4 }
    const add = (chapter: number, paragraph: number, word: number, left: number, copy = false) => {
      const wrapper = document.createElement('div')
      if (copy) wrapper.className = 'nr-leaf-layer'
      wrapper.innerHTML = `<div data-testid="nr-text" data-chapter="${chapter}"><span data-testid="lab-word" data-paragraph-index="${paragraph}" data-word-index="${word}"></span></div>`
      host.append(wrapper)
      const column = wrapper.firstElementChild!
      column.firstElementChild!.getClientRects = () => [new DOMRect(left, 60, 20, 20)] as unknown as DOMRectList
      return vi.spyOn(column, 'getBoundingClientRect').mockReturnValue(new DOMRect(left, 20, 120, 400))
    }
    const skipped = [add(3, 2, 7, 80), add(3, 3, 4, 80), add(4, 3, 0, 80), add(3, 3, 0, 80, true)]
    expect(placeNumbers(host, [mark], 3)).toEqual([])
    const first = add(3, 2, 8, 80), second = add(3, 3, 0, 700)
    expect(placeNumbers(host, [mark], 3)).toMatchObject([
      { id: 'm', side: 'left', part: 0, left: 40, top: 65 },
      { id: 'm', side: 'right', part: 1, left: 836, top: 65 },
    ])
    for (const read of skipped) expect(read).not.toHaveBeenCalled()
    for (const read of [first, second]) expect(read).toHaveBeenCalledTimes(1)
  })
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
  it('keeps the undo line for four seconds', () => {
    expect(NR_UNDO_MS).toBe(4000)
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
