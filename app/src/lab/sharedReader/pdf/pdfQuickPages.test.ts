// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { PdfQuickPages } from './pdfQuickPages'
import type { PdfOriginalDocument } from './PdfOriginalSurface'

let drawn: number[], cleaned: number[], hold: Array<() => void>
const file = (slow = false) => ({ numPages: 40, destroy: async () => {}, getPage: async (n: number) => ({
  getViewport: ({ scale }: { scale: number }) => ({ width: 600 * scale, height: 900 * scale, scale, transform: [] }),
  render: () => { drawn.push(n); return { promise: slow ? new Promise<void>(go => { hold.push(go) }) : Promise.resolve() } },
  getTextContent: async () => ({ items: [] }), cleanup: () => { cleaned.push(n) } }) }) as PdfOriginalDocument
const rest = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  drawn = []; cleaned = []; hold = []
  vi.useFakeTimers()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D)
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

it('draws the pages ahead small once the reader rests, in the direction they read', async () => {
  const pages = new PdfQuickPages(file())
  pages.turn(10)
  await rest(400)
  expect(drawn).toEqual([])
  await rest(200)
  expect(drawn).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 9])
  // What the far ones were opened to is given back at once; their small pictures stay.
  expect(cleaned).toEqual([16, 17, 18, 19, 20, 21, 22])
  await rest(1000)
  pages.turn(9); await rest(600)
  expect(drawn.slice(14)).toEqual([8, 7, 6, 5, 4, 3, 2, 1])
  const show = vi.fn()
  pages.watch(12, show)
  expect(show).toHaveBeenCalledTimes(1)
  pages.destroy()
})

it('while the reader flips, full pages wait and the next ones are drawn small, one at a time', async () => {
  const pages = new PdfQuickPages(file(true)), full = vi.fn(), show = vi.fn()
  pages.turn(1); await rest(100)
  pages.turn(2)
  void pages.settled().then(full)
  pages.watch(3, show)
  await rest(100)
  expect(drawn).toEqual([3])
  pages.turn(3); await rest(0)
  hold[0](); await rest(0)
  expect(show).toHaveBeenCalledTimes(1)
  expect(drawn).toEqual([3, 4])
  expect(full).not.toHaveBeenCalled()
  expect(pages.working).toBe(true)
  await rest(230)
  expect(full).toHaveBeenCalledTimes(1)
  pages.destroy()
})

it('gives back the pages left behind, and lets a waiting page go when it is closed', async () => {
  const pages = new PdfQuickPages(file())
  pages.turn(3); await rest(600)
  expect(cleaned).toEqual([9, 10, 11, 12, 13, 14, 15])
  pages.turn(30); await rest(300)
  expect(cleaned.slice(7).sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7, 8])
  const go = vi.fn()
  pages.turn(31)
  void pages.settled().then(go)
  pages.destroy(); await rest(0)
  expect(go).toHaveBeenCalled()
  expect(pages.working).toBe(false)
})

it('stops drawing ahead when there is no room for another picture, and keeps nothing waiting', async () => {
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
  const pages = new PdfQuickPages(file())
  pages.turn(10); await rest(1500)
  expect(drawn).toEqual([])
  expect(pages.working).toBe(false)
  pages.destroy()
})
