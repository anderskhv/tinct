/**
 * Slice S6's rules (build/DATA.md § 3, § 5, § 9, § 11; INTERACTION.md R-154): the difficulty dots, the opening line's
 * cut, the roman folios and the front matter's leaves, the quiet lines' priority and The End's figures.
 */
import { describe, expect, it } from 'vitest'
import { difficultyDots, difficultyFilled, endDate, endFigures, frontPhonePage, frontSpread, frontSpreadCount, openingLine, pickNotice, romanFolio } from './frontMatter'
import { displaySubtitle } from '../displayTitles'
import { NR_COPY_S6 } from '../../../i18n/newReaderCopy/s6'
import type { LabHighlight } from '../../labHighlights'

describe('difficulty (DATA.md § 3)', () => {
  it('maps production\'s three levels to dots of five', () => {
    expect(difficultyFilled('Easy')).toBe(2)
    expect(difficultyFilled('Medium')).toBe(3)
    expect(difficultyFilled('Hard')).toBe(4)
    expect(difficultyDots(2)).toBe('●●○○○')
    expect(difficultyDots(4)).toBe('●●●●○')
  })
  it('has no line for an edition with no rating', () => {
    expect(difficultyFilled(undefined)).toBeNull()
  })
})

describe('the opening line (rule 15.3)', () => {
  const modern = 'Call me Ishmael. Some years ago — never mind exactly how long — with little or no money in my purse and nothing in particular to interest me on shore, I thought I would sail about.'
  it('cuts at the last whole word within 100 characters, then "…", in quotation marks', () => {
    const line = openingLine([modern])!
    expect(line).toBe('“Call me Ishmael. Some years ago — never mind exactly how long — with little or no money in my purse…”')
    expect(line.length - 3).toBeLessThanOrEqual(100)
  })
  it('is not cut at a sentence end and keeps a short text whole', () => {
    expect(openingLine(['It was a dark night.'])).toBe('“It was a dark night.”')
    expect(openingLine(['_To Mrs. Saville, England._', 'St. Petersburgh, *December* 11th.'])).toBe('“To Mrs. Saville, England. St. Petersburgh, December 11th.”')
  })
  it('is absent until chapter 1 is loaded', () => {
    expect(openingLine(null)).toBeNull()
    expect(openingLine([])).toBeNull()
  })
})

describe('title and subtitle (DATA.md § 9)', () => {
  it('Moby-Dick has its subtitle; a book with none has no subtitle line', () => {
    expect(displaySubtitle('moby-dick')).toBe('or, The Whale')
    expect(displaySubtitle('pride-and-prejudice')).toBeNull()
  })
})

describe('the front matter\'s leaves', () => {
  it('prints roman folios', () => {
    expect(['i', 'ii', 'iii', 'iv', 'ix', 'x', 'xiv'].map((_, i) => romanFolio([1, 2, 3, 4, 9, 10, 14][i]))).toEqual(['i', 'ii', 'iii', 'iv', 'ix', 'x', 'xiv'])
  })
  it('sets the introduction two columns a spread after the title page (iii), with the running head (owner ruling, item 11)', () => {
    expect(frontSpread(0)).toEqual({ left: { column: 0, folio: 'iv', runningHead: true }, right: { column: 1, folio: 'v', runningHead: true } })
    expect(frontSpread(1)).toEqual({ left: { column: 2, folio: 'vi', runningHead: true }, right: { column: 3, folio: 'vii', runningHead: true } })
    // A layout with no landing spread (the margin reader, Compare): the title page is the first leaf, iii.
    expect(frontSpread(0, true)).toEqual({ left: { column: 0, folio: 'iii', runningHead: false }, right: { column: 1, folio: 'iv', runningHead: true } })
    expect(frontPhonePage(0).folio).toBe('i')
    expect(frontPhonePage(3).folio).toBe('iv')
  })
  it('counts the introduction\'s spreads, two columns each', () => {
    expect(frontSpreadCount(0)).toBe(1)
    expect(frontSpreadCount(1)).toBe(1)
    expect(frontSpreadCount(4)).toBe(2)
    expect(frontSpreadCount(5)).toBe(3)
  })
})

describe('one quiet line at a time (R-154)', () => {
  it('keeps the highest by the designer\'s order', () => {
    const line = (kind: Parameters<typeof pickNotice>[0][number] extends infer T ? T extends { kind: infer K } ? K : never : never) => ({ kind })
    expect(pickNotice([line('welcome-back'), line('further-place'), null, false])?.kind).toBe('further-place')
    expect(pickNotice([line('back-to-reading'), line('late-place')])?.kind).toBe('late-place')
    expect(pickNotice([line('last-position'), line('back-to-reading')])?.kind).toBe('last-position')
    expect(pickNotice([])).toBeNull()
  })
})

describe('The End\'s figures (DATA.md § 5)', () => {
  const mark = (bookId: string, note?: string, kind?: 'chapter'): LabHighlight => ({ id: `${bookId}-${Math.random()}`, bookId, chapterNumber: 1, paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 1, color: 'gold', ...(note ? { note } : {}), ...(kind ? { kind } : {}) })
  const marks = [
    ...Array.from({ length: 41 }, () => mark('moby-dick')),
    ...Array.from({ length: 11 }, () => mark('moby-dick', 'a note')),
    mark('moby-dick', undefined, 'chapter'),
    mark('frankenstein'),
  ]
  const ledger = [
    { day: '2026-11-14', bookId: 'moby-dick', read: 7200, listen: 16200 },
    { day: '2026-12-07', bookId: 'moby-dick', read: 7200, listen: 16200 },
  ]
  it('reproduces the frame\'s figures from the fixture', () => {
    expect(endFigures({ bookId: 'moby-dick', privateBook: false, chapters: 136, ledger, marks })).toEqual({
      begun: '2026-11-14', finished: '2026-12-07', readOn: null, chapters: 136, highlights: 41, notes: 12, hours: 9,
    })
    expect(endDate('2026-11-14', 'en')).toBe('14 November')
    expect(endDate('2026-12-07', 'en')).toBe('7 December')
    expect(endDate('2026-11-14', 'en', true)).toBe('14 November 2026')
    expect(endDate('2026-11-14', 'da')).toBe('14. november')
  })
  it('drops what is unknown: no ledger, one day, the tally\'s first day, an own book, under an hour', () => {
    expect(endFigures({ bookId: 'moby-dick', privateBook: false, chapters: 3, ledger: null, marks: [] }))
      .toEqual({ begun: null, finished: null, readOn: null, chapters: 3, highlights: 0, notes: 0, hours: 0 })
    expect(endFigures({ bookId: 'moby-dick', privateBook: false, chapters: 3, ledger: [ledger[1]], marks: [] }).readOn).toBe('2026-12-07')
    const early = endFigures({ bookId: 'moby-dick', privateBook: false, chapters: 3, ledger: [{ ...ledger[0], day: '2026-09-30' }, ledger[1]], marks: [] })
    expect(early.begun).toBeNull()
    expect(early.finished).toBe('2026-12-07')
    const own = endFigures({ bookId: 'userbook-ab', privateBook: true, chapters: 3, ledger: [{ day: '2026-12-07', bookId: 'private', read: 10, listen: 9000 }], marks: [] })
    expect([own.begun, own.finished, own.readOn, own.hours]).toEqual([null, null, null, 0])
    expect(endFigures({ bookId: 'moby-dick', privateBook: false, chapters: 3, ledger: [{ ...ledger[0], listen: 3599 }, ledger[1]].map(row => ({ ...row, listen: 1000 })), marks: [] }).hours).toBe(0)
  })
  it('has singular forms', () => {
    expect(NR_COPY_S6['nr.end.chapter'].en).toBe('1 chapter')
    expect(NR_COPY_S6['nr.end.highlight'].en).toBe('1 highlight')
    expect(NR_COPY_S6['nr.end.note'].en).toBe('1 note')
    expect(NR_COPY_S6['nr.end.hour'].en).toBe('1 hour listened')
  })
})
