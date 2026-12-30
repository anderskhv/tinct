import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { JUST_FINISHED_KEY, leaveFinishedBook, noteJustFinished } from './lab/justFinished'
import {
  JUST_FINISHED_KEY as LIBRARY_KEY, JUST_FINISHED_MAX_AGE_MS, readJustFinished, forgetJustFinished, stagedTable, finishedLine, scrollFor, addFinishedOn, coversPending, coversReady, LIFT_SCALE,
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
    expect(page).toContain('leaveFinishedBook(source.bookId, libraryIsDestination, onLibrary)')
    expect(page).toContain('onLeave={toLibrary}')
    expect(page).not.toMatch(/onClick=\{onLibrary\}/)
    // Free mode leaves for its own home, not the library (LabApp nrLeave): no note there.
    const app = readFileSync(resolve(__dirname, 'lab/LabApp.tsx'), 'utf8')
    expect(app.match(/onLibrary=\{nrLeave\} libraryIsDestination=\{!FREE_MODE\}/g)).toHaveLength(2)
    expect(app).toMatch(/const nrLeave = \(\) => \{\n\s+if \(FREE_MODE\) \{[^\n]*FREE_MODE_HOME/)
  })

  it('leaving for the library leaves the note; leaving elsewhere (free mode) leaves none and clears an old one', () => {
    const s = store(), order: string[] = []
    leaveFinishedBook('moby-dick', true, () => order.push(readJustFinished(s, 1500)?.bookId ?? 'none'), 1000, s)
    expect(order).toEqual(['moby-dick'])
    leaveFinishedBook('candide', false, () => order.push(readJustFinished(s, 1500)?.bookId ?? 'none'), 1000, s)
    expect(order).toEqual(['moby-dick', 'none'])
    expect(s.getItem(JUST_FINISHED_KEY)).toBeNull()
    expect(() => leaveFinishedBook('x', false, () => {}, 1, { removeItem() { throw new Error('blocked') } } as unknown as Storage)).not.toThrow()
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

describe('every Finished card shows its day (Anders, 29 Dec 2026)', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  // A card just big enough for addFinishedOn: what it holds and what it appends.
  const fakeCard = () => {
    const children: Array<{ className: string; textContent: string }> = []
    return { children, append: (node: { className: string; textContent: string }) => { children.push(node) },
      querySelector: (selector: string) => children.find(node => selector === '.' + node.className) ?? null }
  }
  const stubDocument = () => vi.stubGlobal('document', { createElement: () => ({ className: '', textContent: '' }) })

  it('adds "Finished <day>" once, and nothing without a known day', () => {
    stubDocument()
    const card = fakeCard()
    const at = new Date(new Date().getFullYear(), 0, 4).getTime()
    const line = addFinishedOn(card as unknown as Element, at)
    expect(card.children.map(node => [node.className, node.textContent])).toEqual([['finished-on', 'Finished 4 January']])
    expect(addFinishedOn(card as unknown as Element, at)).toBe(line)
    expect(card.children).toHaveLength(1)
    const undated = fakeCard()
    expect(addFinishedOn(undated as unknown as Element, null as unknown as number)).toBeNull()
    expect(addFinishedOn(undated as unknown as Element, 0)).toBeNull()
    expect(undated.children).toHaveLength(0)
    expect(addFinishedOn(null as unknown as Element, at)).toBeNull()
  })

  it('My shelf dates every Finished card from the table\'s own finishedAt: Tinct\'s books, unlisted ones and own books', () => {
    const app = readFileSync(resolve(__dirname, '../public/lab/library_2/app.js'), 'utf8')
    const finishedCard = app.slice(app.indexOf('function finishedCard(row){'), app.indexOf('function readingRowCard('))
    expect(finishedCard.match(/addFinishedOn\(card,row\.finishedAt\)/g)).toHaveLength(2)
    expect(finishedCard).toContain('return {book,finishedAt:row.finishedAt}')
    expect(app).toContain("if(kind==='finished')addFinishedOn(card,item.finishedAt)")
  })
})

describe('the landing waits for the covers on screen (30 Dec 2026)', () => {
  const at = (top: number) => () => ({ top, bottom: top + 200, left: 20, right: 140 })
  const img = (top: number, complete: boolean) => ({ tagName: 'IMG', complete, getBoundingClientRect: at(top) })
  const canvas = (top: number, painted: boolean) => ({ tagName: 'CANVAS', hasAttribute: (name: string) => name === 'data-painted' && painted, getBoundingClientRect: at(top) })
  type Cover = ReturnType<typeof img> | ReturnType<typeof canvas>
  const card = (...covers: Cover[]) => ({ querySelectorAll: (selector: string) => selector === 'canvas.cover[data-book], img.cover' ? covers : [] })
  const view = { innerHeight: 844, innerWidth: 390 }

  it('names only covers on screen that are not in yet: an unpainted Tinct cover, an own book\'s image still loading', () => {
    const unpainted = canvas(300, false), painted = canvas(100, true), loading = img(500, false), loaded = img(600, true)
    const below = canvas(1200, false), above = img(-400, false)
    const cards = [card(unpainted, painted), card(loading), card(loaded), card(below), card(above)]
    expect(coversPending(cards as unknown as Element[], view)).toEqual([unpainted, loading])
    expect(coversPending([card(painted, loaded)] as unknown as Element[], view)).toEqual([])
    expect(coversPending([{}] as unknown as Element[], view)).toEqual([])
  })

  it('asks for the cards every frame, so a redraw\'s new covers are waited for too', async () => {
    vi.stubGlobal('innerHeight', 844); vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('requestAnimationFrame', (step: (now: number) => void) => setTimeout(() => step(performance.now()), 0))
    try {
      // The first cards, then a redraw's (still unpainted), then the redraw's painted.
      const shown = [[card(canvas(300, false))], [card(canvas(300, false))], [card(canvas(300, false))], [card(canvas(300, true))]]
      let asked = 0
      await coversReady(() => shown[Math.min(asked++, shown.length - 1)] as unknown as Element[], 5000)
      expect(asked).toBe(4)
      // Never longer than its limit, even with no frames at all (a tab in the background).
      vi.stubGlobal('requestAnimationFrame', () => 0)
      const began = Date.now()
      await coversReady(() => [card(canvas(300, false))] as unknown as Element[], 60)
      expect(Date.now() - began).toBeLessThan(1000)
    } finally { vi.unstubAllGlobals() }
  })

  it('lifts and lands inside the book\'s own place: it shrinks, it never travels', () => {
    expect(LIFT_SCALE).toBeLessThan(1)
    expect(LIFT_SCALE).toBeGreaterThan(0.8)
    const landing = readFileSync(resolve(__dirname, '../public/lab/library_2/shelf-landing.js'), 'utf8')
    const play = landing.slice(landing.indexOf('export async function playLanding('), landing.indexOf('/**\n * The still version'))
    expect(play).not.toMatch(/translate/)
    expect(play.indexOf('coversReady(')).toBeLessThan(play.indexOf('wait(HOLD_MS)'))
  })
})
