import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { JUST_FINISHED_KEY, noteJustFinished } from './lab/justFinished'
import {
  JUST_FINISHED_KEY as LIBRARY_KEY, JUST_FINISHED_MAX_AGE_MS, readJustFinished, forgetJustFinished, stagedTable, finishedLine, scrollFor,
} from '../public/lab/library_2/shelf-landing.js'

// Anders, 29 Dec 2026: after Finis, "Back to the library" shows the book land among Finished on My shelf, once.
// scripts/check-shelf-landing.mjs drives it in a browser.

class MemoryStore {
  map = new Map<string, string>()
  getItem(key: string) { return this.map.get(key) ?? null }
  setItem(key: string, value: string) { this.map.set(key, value) }
  removeItem(key: string) { this.map.delete(key) }
}
const store = () => new MemoryStore() as unknown as Storage
const row = (bookId: string, extra: Record<string, unknown> = {}) => ({ bookId, title: bookId, ...extra })

describe('the just-finished note', () => {
  it('is written by the reader under the key the library reads', () => {
    expect(JUST_FINISHED_KEY).toBe(LIBRARY_KEY)
    const s = store()
    noteJustFinished('moby-dick', 1000, s)
    expect(readJustFinished(s, 2000)).toEqual({ bookId: 'moby-dick', at: 1000 })
  })

  it('lapses, survives reading, and is gone once forgotten', () => {
    const s = store()
    noteJustFinished('moby-dick', 1000, s)
    expect(readJustFinished(s, 1000 + JUST_FINISHED_MAX_AGE_MS + 1)).toBeNull()
    expect(readJustFinished(s, 1500)).not.toBeNull()
    forgetJustFinished(s)
    expect(readJustFinished(s, 1500)).toBeNull()
  })

  it('ignores anything malformed or blocked storage', () => {
    const s = store()
    s.setItem(JUST_FINISHED_KEY, '{not json')
    expect(readJustFinished(s)).toBeNull()
    s.setItem(JUST_FINISHED_KEY, JSON.stringify({ v: 1, bookId: '', at: 1 }))
    expect(readJustFinished(s, 2)).toBeNull()
    expect(readJustFinished(null)).toBeNull()
    expect(() => noteJustFinished('x', 1, { setItem() { throw new Error('blocked') } } as unknown as Storage)).not.toThrow()
  })

  it('is written when the reader leaves the closing pages for the library, and only there', () => {
    const page = readFileSync(resolve(__dirname, 'lab/newReader/opening/NrEndPage.tsx'), 'utf8')
    expect(page).toContain('noteJustFinished(source.bookId); onLibrary()')
    expect(page).toContain('onLeave={toLibrary}')
    expect(page).not.toMatch(/onClick=\{onLibrary\}/)
  })
})

describe('the first picture', () => {
  const table = { mode: 'returning', reading: [row('a'), row('b')], finished: [row('moby-dick', { finishedAt: 5 }), row('old', { finishedAt: 1 })] }

  it('puts the finished book back where it stood, and is only a copy', () => {
    const staged = stagedTable(table, 'moby-dick', 1)!
    expect(staged.reading.map(r => r.bookId)).toEqual(['a', 'moby-dick', 'b'])
    expect(staged.finished.map(r => r.bookId)).toEqual(['old'])
    expect(table.reading.map(r => r.bookId)).toEqual(['a', 'b'])
    expect(table.finished.map(r => r.bookId)).toEqual(['moby-dick', 'old'])
  })

  it('stands first when its place is unknown or out of range', () => {
    expect(stagedTable(table, 'moby-dick', null as unknown as number)!.reading[0].bookId).toBe('moby-dick')
    expect(stagedTable(table, 'moby-dick', 99)!.reading.map(r => r.bookId)).toEqual(['a', 'b', 'moby-dick'])
  })

  it('is never drawn for a book the account does not list as finished', () => {
    expect(stagedTable(table, 'a')).toBeNull()
    expect(stagedTable({ reading: [], finished: [] }, 'moby-dick')).toBeNull()
  })
})

describe('the quiet date and the page following the book', () => {
  it('names the day, with the year only when it is not this year', () => {
    const now = new Date(2026, 11, 29, 12)
    expect(finishedLine(new Date(2026, 11, 29, 9).getTime(), now)).toBe('Finished 29 December')
    expect(finishedLine(new Date(2025, 2, 3).getTime(), now)).toBe('Finished 3 March 2025')
    expect(finishedLine(null as unknown as number, now)).toBe('')
  })

  it('scrolls only when the book is out of view, and no further than it takes', () => {
    const view = { scrollY: 0, innerHeight: 844, maxScroll: 2000, top: 84, bottom: 24 }
    expect(scrollFor({ top: 300, bottom: 500 }, { top: 250 }, view)).toBeNull()
    expect(scrollFor({ top: 1200, bottom: 1400 }, { top: 1150 }, view)).toBe(1400 - (844 - 24))
    expect(scrollFor({ top: 3000, bottom: 3200 }, null, view)).toBe(2000)
    expect(scrollFor({ top: -400, bottom: -200 }, { top: -450 }, { ...view, scrollY: 1000 })).toBe(1000 - 450 - 84)
  })
})
