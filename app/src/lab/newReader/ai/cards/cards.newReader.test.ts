import { describe, expect, it } from 'vitest'
import { nrNumberPlace, nrPagePlace, nrPassageTip, nrWholePlace } from './placement'
import { nrAnswerParts, nrDefineSenses, nrPassageCardWidth } from './NrPassageCard'
import { nrCardPlacement } from '../seam'

const line = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom })
const block = line(770, 167, 1302, 752)

describe('nrPagePlace (rule 5.6, M-14)', () => {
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

describe('nrWholePlace (a person\'s card shows all its text)', () => {
  const at = (top: number, left = 415) => ({ first: line(left, top, left + 86, top + 26), last: line(left, top, left + 86, top + 26) })
  const spread = line(60, 76, 1043, 590)
  const room = { head: 76, foot: 578, floor: 628, width: 440, height: 330, spread }
  it('stands under its line, or over it, as the other cards do', () => {
    expect(nrWholePlace({ ...room, ...at(200) })).toMatchObject({ side: 'below', top: 238 })
    expect(nrWholePlace({ ...room, ...at(470) })).toMatchObject({ side: 'above', top: 128 })
  })
  it('goes past the book\'s foot before it cuts its text (Anders, 25 Dec 2026)', () => {
    const place = nrWholePlace({ ...room, ...at(258) })
    expect(place).toMatchObject({ side: 'below', top: 296 })
    expect(place.top + room.height).toBeLessThanOrEqual(room.floor)
  })
  it('stands whole on the facing page when neither side holds it, never over its line', () => {
    const left = nrWholePlace({ ...room, ...at(330) }), right = nrWholePlace({ ...room, ...at(330, 700) })
    for (const place of [left, right]) {
      expect(place.side).toBe('beside')
      expect(place.top).toBeGreaterThanOrEqual(room.head)
      expect(place.top + room.height).toBeLessThanOrEqual(room.floor)
    }
    expect((left as { left: number }).left).toBeGreaterThan(551)
    expect((right as { left: number }).left + room.width).toBeLessThan(552)
  })
  it('scrolls only where nothing holds it, on the side with more room', () => {
    expect(nrWholePlace({ ...room, ...at(200), spread: null, height: 500 })).toMatchObject({ side: 'below', max: 390 })
    expect(nrWholePlace({ ...room, ...at(500), spread: null, height: 500 })).toMatchObject({ side: 'above', top: 76, max: 412 })
  })
  it('keeps the side it stands on while that side holds it', () => {
    expect(nrWholePlace({ ...room, ...at(258), kept: 'below', height: 100 }).side).toBe('below')
    expect(nrWholePlace({ ...room, ...at(470), kept: 'above', height: 60 }).side).toBe('above')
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
