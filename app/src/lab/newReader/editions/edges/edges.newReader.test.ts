import { describe, expect, it } from 'vitest'
import { nrIsTablet, nrPaneFor, nrSinglePane } from './pane'
import { edgeChapterLabel, edgeChapterParts, edgeHeadLines, partLength, romanUnit } from './heads'
import { letterAddressLines } from './letters'
import { opensPart, partOf } from './NrPartTitle'

const desktop = { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/145', platform: 'Linux x86_64', maxTouchPoints: 0, screenShortSide: 900 }
const touchTablet = { ...desktop, maxTouchPoints: 1, screenShortSide: 1024 }
const ipad = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', platform: 'MacIntel', maxTouchPoints: 5, screenShortSide: 1024 }
const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari', platform: 'iPhone', maxTouchPoints: 5, screenShortSide: 390 }

describe('the pane a window asks for (N-05, N-62; F032–F035)', () => {
  it('reads one page in a desktop window 1100 px wide or narrower, and the chosen layout above it', () => {
    expect(nrPaneFor(desktop, { width: 1100, height: 760 }, false)).toBe('one')
    expect(nrPaneFor(desktop, { width: 1101, height: 760 }, false)).toBeNull()
    expect(nrPaneFor(desktop, { width: 1440, height: 900 }, false)).toBeNull()
  })
  it('reads a tablet upright as one tall page and lying flat as the scaled spread', () => {
    expect(nrPaneFor(ipad, { width: 1024, height: 1366 })).toBe('tall')
    expect(nrPaneFor(ipad, { width: 1366, height: 1024 })).toBe('flat')
    expect(nrPaneFor(touchTablet, { width: 1024, height: 1366 }, true)).toBe('tall')
    expect(nrPaneFor(touchTablet, { width: 1366, height: 1024 }, true)).toBe('flat')
  })
  it('never treats a phone or a touch laptop with a hovering pointer as a tablet', () => {
    expect(nrIsTablet(iphone, true)).toBe(false)
    expect(nrIsTablet(touchTablet, false)).toBe(false)
  })
  it('gives a phone held sideways no pane: it reads the margin reader, not one page (F026, F027)', () => {
    expect(nrPaneFor(iphone, { width: 844, height: 390 }, true)).toBeNull()
  })
  it('turns one page at a time only in the one and tall panes', () => {
    expect(nrSinglePane('one')).toBe(true)
    expect(nrSinglePane('tall')).toBe(true)
    expect(nrSinglePane('flat')).toBe(false)
    expect(nrSinglePane(null)).toBe(false)
  })
})

describe('edge chapter heads (rule 16.3, 7.1; F341, F342)', () => {
  it('gives a chapter titled by number prefix or by name alone its unit line', () => {
    expect(edgeHeadLines('I. Fyodor Pavlovitch Karamazov', 1, 'The Brothers Karamazov'))
      .toEqual({ book: 'The Brothers Karamazov', unit: 'Chapter I.', name: 'Fyodor Pavlovitch Karamazov.' })
    expect(edgeHeadLines('A Case of Identity', 3, 'The Adventures of Sherlock Holmes'))
      .toEqual({ book: 'The Adventures of Sherlock Holmes', unit: 'Chapter 3.', name: 'A Case of Identity.' })
  })
  it('leaves every title with a unit or a name after " — " to the ordinary head', () => {
    for (const title of ['Chapter 1 — Loomings', 'Chapter 1', 'Book 17 — Telemachus', 'Letter 1', 'Act 1, Scene 1 — Elsinore', '12']) {
      expect(edgeChapterParts(title, 1)).toBeNull()
      expect(edgeHeadLines(title, 1, 'X')).toBeNull()
    }
  })
  it('labels the bar with the number first, and with the part for a chapter in a part', () => {
    expect(edgeChapterLabel('A Case of Identity', 3)).toBe('Chapter 3 — A Case of Identity')
    expect(edgeChapterLabel('I. Fyodor Pavlovitch Karamazov', 1, 'Book 1 — The History Of A Family')).toBe('Book I · Chapter I')
    expect(edgeChapterLabel('Chapter 1 — Loomings', 1)).toBe('Chapter 1 — Loomings')
    expect(romanUnit('Book 14')).toBe('Book XIV')
  })
})

describe('a part and its length (N-60; F342)', () => {
  const sections = [{ title: 'Book 1 — The History Of A Family', chapters: [1, 2, 3, 4, 5] }, { title: 'Book 2 — An Unfortunate Gathering', chapters: [6, 7] }]
  it('finds the part of a chapter and whether the chapter opens it', () => {
    expect(partOf(sections, 6)?.title).toBe('Book 2 — An Unfortunate Gathering')
    expect(opensPart(partOf(sections, 6), 6)).toBe(true)
    expect(opensPart(partOf(sections, 7), 7)).toBe(false)
    expect(partOf(undefined, 1)).toBeNull()
  })
  it('says "about 1 hour" only in the form the package words, else the chapter count', () => {
    const t = ((key: string, values?: Record<string, unknown>) => `${key}:${JSON.stringify(values)}`) as never
    expect(partLength(5, 12346, t)).toBe('nr.part.lengthHour:{"n":5,"h":1}')
    expect(partLength(5, 3000, t)).toBe('nr.part.length:{"n":5}')
    expect(partLength(5, null, t)).toBe('nr.part.length:{"n":5}')
  })
})

describe('a play\'s act and scene titles keep their own unit (owner round, 16 Dec 2026)', () => {
  it('are not given a "Chapter N." unit', () => {
    for (const title of ['First Act.', 'Act the First', 'Act I', 'Scene II', 'Third Scene', 'Prologue', 'Epilogue', ]) {
      expect(edgeChapterParts(title, 4)).toBeNull()
      expect(edgeHeadLines(title, 4, 'Faust')).toBeNull()
    }
  })
  it('still gives a prose chapter named by its words a unit', () => {
    expect(edgeChapterParts('A Scene at the Inn', 4)).toEqual({ number: '4', name: 'A Scene at the Inn' })
    expect(edgeChapterParts('A Case of Identity', 4)).toEqual({ number: '4', name: 'A Case of Identity' })
  })
})

describe('a letter’s address and date lines (F345)', () => {
  const letter = ['_To Mrs. Saville, England._', 'St. Petersburgh, Dec. 11th, 17—.', 'You will rejoice to hear that no disaster has accompanied the commencement of an enterprise.']
  it('counts at most two short leading lines that end in a full stop, in a chapter titled "Letter"', () => {
    expect(letterAddressLines('Letter 1', letter)).toBe(2)
    expect(letterAddressLines('Chapter 1', letter)).toBe(0)
    expect(letterAddressLines('Letter 2', [letter[2], letter[0]])).toBe(0)
  })
})
