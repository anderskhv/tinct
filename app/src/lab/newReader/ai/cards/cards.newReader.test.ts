import { describe, expect, it } from 'vitest'
import { nrNumberPlace, nrPagePlace, nrPassageTip } from './placement'
import { nrAnswerParts, nrDefinePos, nrDefineSenses, nrPassageCardWidth } from './NrPassageCard'
import { nrCardPlacement } from '../seam'

const line = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom })
const block = line(770, 167, 1302, 752)

describe('nrPagePlace (rule 5.6, M-14)', () => {
  it('keeps the field above the keyboard even when the keyboard covers the passage', () => {
    const passage = line(100, 873, 310, 899)
    const input = { first: passage, last: passage, pointAt: 160, block: line(95, 56, 715, 986), head: 62, foot: 383, width: 400, height: 196 }
    const placed = nrPagePlace({ ...input, openedSide: 'above' })
    expect(placed.top + input.height).toBe(input.foot)
    const panned = nrPagePlace({ ...input, head: 925, foot: 1246, openedSide: 'below' })
    expect(panned.top).toBe(925)
  })
  it('keeps the right edge and close button on a narrow spread without detaching the arrow', () => {
    const placed = nrPassageTip(514, 460, line(522, 113, 882, 651), line(522, 465, 824, 487), null, 960)
    expect(placed.left + 460).toBe(948)
    expect(placed.left + placed.arrow + 6).toBe(673)
  })
  it('leaves room to read and scroll the answer even when the selection fills a page', () => {
    const page = { first: line(140, 113, 496, 135), last: line(80, 665, 402, 687), pointAt: 140,
      block: line(80, 113, 496, 709), head: 62, foot: 760, width: 400, height: 450 }
    const low = nrPagePlace(page)
    expect(low.side).toBe('below')
    expect(low.max).toBe(220)
    expect(low.top + low.max).toBe(page.foot)
    const high = nrPagePlace({ ...page, first: line(140, 176, 496, 198) })
    expect(high.side).toBe('above')
    expect(high.top).toBe(page.head)
    expect(high.max).toBe(220)
    const short = nrPagePlace({ ...page, height: 108 })
    expect(short.top + 108).toBe(page.foot)
  })
  it('keeps a growing answer on its opening side and clears the selected lines when there is space', () => {
    const page = { first: line(800, 175, 1150, 197), last: line(800, 425, 1150, 447), pointAt: 800,
      block, head: 62, foot: 760, width: 400, height: 580 }
    const place = nrPagePlace(page)
    expect(place.side).toBe('below')
    expect(place.top).toBe(459)
    expect(place.top + place.max).toBe(page.foot)
    const resized = nrPagePlace({ ...page, head: 62, foot: 233, openedSide: place.side })
    expect(resized.side).toBe(place.side)
    expect(resized.top).toBe(page.head)
    expect(resized.top + resized.max).toBe(233)
  })
  it('aims at the short last line of a wrapped selection without shifting a card whose arrow already reaches it', () => {
    const page = line(138, 128, 670, 752)
    const wrapped = nrPassageTip(251, 400, page, line(138, 160, 188, 188))
    expect(wrapped.left + wrapped.arrow + 6).toBe(163)
    expect(wrapped.left).toBeGreaterThanOrEqual(130)
    expect(nrPassageTip(251, 400, page, line(138, 160, 315, 188)).left).toBe(251)
    expect(nrPassageTip(251, 400, page, line(138, 160, 188, 188), 300)).toEqual({ left: 251, arrow: 43 })
  })
  it('puts the card 12px under the last line when it fits, its right edge within 8px of the block (F055)', () => {
    const place = nrPagePlace({ first: line(961, 304, 1111, 322.25), last: line(961, 304, 1111, 322.25), pointAt: 1006, block, foot: block.bottom, width: 430, height: 295 })
    expect(place.side).toBe('below')
    expect(place.top).toBeCloseTo(334.25)
    expect(place.left).toBe(880)
    expect(place.arrow).toBeCloseTo(1006 - 880 - 6)
  })
  it('opens over the first line when it would pass the page foot, and never covers its passage (F088)', () => {
    const place = nrPagePlace({ first: line(400, 665.25, 600, 691.25), last: line(400, 665.25, 600, 691.25), pointAt: 593, block: line(138, 167, 670, 752), foot: 752, width: 400, height: 126.25 })
    expect(place.side).toBe('above')
    expect(place.top + 126.25 + 12).toBeCloseTo(665.25)
    expect(place.left).toBe(278)
  })
  it('keeps the card inside the block on the left too', () => {
    const place = nrPagePlace({ first: line(140, 300, 200, 326), last: line(140, 300, 200, 326), pointAt: 140, block: line(138, 167, 670, 752), foot: 752, width: 440, height: 100 })
    expect(place.left).toBe(130)
  })
  it('stands 39.25px before a passage, its arrow 94px in (F094, F095)', () => {
    const place = nrPagePlace({ first: line(826, 665, 1000, 691), last: line(826, 665, 1000, 691), pointAt: 826, ahead: 60.75, block, foot: 752, width: 440, height: 112.5 })
    expect(place.left).toBeCloseTo(786.75)
    expect(place.arrow).toBeCloseTo(94)
  })
  it('a chapter end opens over its link (R-103)', () => {
    const place = nrPagePlace({ first: line(372, 483, 436, 501), last: line(372, 483, 436, 501), pointAt: 404, block: line(138, 167, 670, 752), foot: 752, width: 440, height: 254.5, prefer: 'above' })
    expect(place.side).toBe('above')
    expect(place.top).toBeCloseTo(483 - 12 - 254.5)
  })
})

describe('nrNumberPlace (the phone held sideways, R-045)', () => {
  it('comes out of the ringed number beside its passage, 300 wide (F027: 384, 171)', () => {
    const words = line(121, 140, 224, 163)
    const place = nrNumberPlace({ first: words, last: words, number: line(659, 139, 681, 161), foot: 390 - 12, width: 300, height: 110.7 })
    expect(place.side).toBe('below')
    expect(place.left).toBe(384)
    expect(place.top).toBe(171)
    expect(place.arrow).toBe(270)
    expect(place.left).toBeGreaterThan(words.right)
  })
  it('opens over the passage when it would pass the window foot', () => {
    const words = line(121, 300, 224, 323)
    const place = nrNumberPlace({ first: words, last: words, number: line(659, 299, 681, 321), foot: 378, width: 300, height: 110 })
    expect(place.side).toBe('above')
    expect(place.top + 110 + 8).toBe(300)
  })
  it('is every card\'s width held sideways', () => {
    expect(nrPassageCardWidth('explain', true, 'sideways')).toBe(300)
    expect(nrPassageCardWidth('ask', true, 'sideways')).toBe(300)
  })
})

describe('the passage cards', () => {
  it('reads an Evaluate answer: verdict in the paragraph, the sources as lines (F095)', () => {
    const parts = nrAnswerParts('**Partly.** Studies find more.\n\nSources:\n- White and others, *Scientific Reports*, 2019\n- [Blue Mind](https://example.org), 2014')
    expect(parts.paragraphs).toEqual(['**Partly.** Studies find more.'])
    expect(parts.sources).toEqual(['White and others, *Scientific Reports*, 2019', 'Blue Mind, 2014'])
  })
  it('puts the sense that fits the passage first and leaves it out of the others (R-118)', () => {
    const lookup = JSON.stringify({ kind: 'definition', definition: 'Noun. A fanciful idea or notion. Here, daydreams: being lost in thought.' })
    const senses = nrDefineSenses(lookup, ['daydreams: being lost in thought.', 'a fanciful idea or notion.'])
    expect(senses.here).toBe('daydreams: being lost in thought.')
    expect(senses.others).toEqual(['a fanciful idea or notion.'])
  })
  it('takes the part of speech off the sense, for beside the headword (Anders, 1 Jan 2027)', () => {
    const book = JSON.stringify({ kind: 'definition', definition: 'Noun. An aromatic resin or gum.' })
    expect(nrDefinePos(book, 'Noun. An aromatic resin or gum.')).toEqual({ pos: 'Noun', sense: 'An aromatic resin or gum.' })
    const here = JSON.stringify({ kind: 'definition', definition: 'Verb (archaic): To hasten. Here, he runs.' })
    expect(nrDefinePos(here, 'he runs.')).toEqual({ pos: 'Verb (archaic)', sense: 'he runs.' })
    // Only the prompt's own form is taken: a lower-case opening, a person, or plain text stay as they are.
    expect(nrDefinePos(JSON.stringify({ kind: 'definition', definition: 'noun. a thing.' }), 'noun. a thing.')).toEqual({ pos: '', sense: 'noun. a thing.' })
    expect(nrDefinePos(JSON.stringify({ kind: 'definition', definition: 'Noun.' }), 'Noun.')).toEqual({ pos: '', sense: 'Noun.' })
    expect(nrDefinePos(JSON.stringify({ kind: 'place', name: 'Havilah', description: 'A land.' }), null)).toEqual({ pos: '', sense: null })
  })
  it('sizes each card as the frames draw it', () => {
    expect(nrPassageCardWidth('explain', true)).toBe(400)
    expect(nrPassageCardWidth('define', true)).toBe(420)
    expect(nrPassageCardWidth('ask', false)).toBe(420)
    expect(nrPassageCardWidth('ask', true)).toBe(440)
    expect(nrPassageCardWidth('evaluate', false)).toBe(440)
    expect(nrPassageCardWidth('evaluate', true)).toBe(460)
  })
  it('places a card by layout (R-101–R-104)', () => {
    expect(nrCardPlacement('spread')).toBe('page')
    expect(nrCardPlacement('sideways')).toBe('column')
    expect(nrCardPlacement('margin')).toBe('column')
    expect(nrCardPlacement('phone')).toBe('sheet')
  })
})
