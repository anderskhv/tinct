// @vitest-environment jsdom
// Reading starts at once on Android: the book downloads in the background (Anders, 30 Nov 2026).
import { beforeEach, expect, it, vi } from 'vitest'
import { BOOKS } from '../data/bookRegistry'
import { PRE_READER_CATALOGUE } from '../preReader/catalogue'

const plugin = vi.hoisted(() => ({ snapshot: vi.fn(), refresh: vi.fn(), download: vi.fn(), cancel: vi.fn(), addListener: vi.fn() }))
vi.mock('./nativePlatform', () => ({ isNativeCapacitor: () => true }))
vi.mock('@capacitor/core', () => ({ registerPlugin: () => plugin }))

function snapshot(ready: string[]) {
  const book = { ...BOOKS.find(b => b.id === 'frankenstein')!, id: 'later-book', editions: BOOKS.find(b => b.id === 'frankenstein')!.editions.filter(e => e.language === 'en') }
  const view = { ...PRE_READER_CATALOGUE.booksById.get('frankenstein')!, id: 'later-book' }
  return { schema: 1 as const, books: [{ id: 'later-book', book, view, revision: 'a'.repeat(64), bytes: 200 }], catalogue: { books: [view], houses: [] }, ready }
}

beforeEach(() => { vi.resetModules(); for (const fn of Object.values(plugin)) fn.mockReset() })

it('opens a book that is not downloaded without waiting, and starts its download', async () => {
  plugin.snapshot.mockResolvedValue(snapshot([]))
  let finish: (value: unknown) => void = () => {}
  plugin.download.mockReturnValue(new Promise(resolve => { finish = resolve }))
  const { openNativeBook } = await import('./nativeBooks')
  await openNativeBook('later-book', ['original-en'])
  expect(plugin.download).toHaveBeenCalledWith({ bookId: 'later-book' })
  // Opening again while it downloads starts nothing new.
  await openNativeBook('later-book', ['original-en'])
  expect(plugin.download).toHaveBeenCalledTimes(1)
  finish(snapshot(['later-book']))
})

it('does not download a book that is already on the device', async () => {
  plugin.snapshot.mockResolvedValue(snapshot(['later-book']))
  const { openNativeBook } = await import('./nativeBooks')
  await openNativeBook('later-book', ['original-en'])
  expect(plugin.download).not.toHaveBeenCalled()
})

it('a failed background download does not fail the reading', async () => {
  plugin.snapshot.mockResolvedValue(snapshot([]))
  plugin.download.mockRejectedValue(new Error('offline'))
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { openNativeBook } = await import('./nativeBooks')
  await expect(openNativeBook('later-book')).resolves.toBeUndefined()
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(warn).toHaveBeenCalled()
  warn.mockRestore()
})

it('the library only registers the book; nothing downloads before reading starts', async () => {
  plugin.snapshot.mockResolvedValue(snapshot([]))
  const { knowNativeBook } = await import('./nativeBooks')
  await knowNativeBook('later-book')
  expect(plugin.download).not.toHaveBeenCalled()
})

it('ensureNativeBook still waits for the download (offline downloads, native acceptance)', async () => {
  plugin.snapshot.mockResolvedValue(snapshot([]))
  plugin.download.mockResolvedValue(snapshot(['later-book']))
  const { ensureNativeBook } = await import('./nativeBooks')
  await ensureNativeBook('later-book')
  expect(plugin.download).toHaveBeenCalledTimes(1)
})

it("Book settings' offline row reads the app's own download: idle, downloading with progress, saved", async () => {
  plugin.snapshot.mockResolvedValue(snapshot([]))
  let onProgress: (value: { bookId: string; bytes: number; total: number }) => void = () => {}
  plugin.addListener.mockImplementation(async (_event: string, handler: typeof onProgress) => { onProgress = handler; return { remove: async () => {} } })
  let finish: (value: unknown) => void = () => {}
  plugin.download.mockReturnValue(new Promise(resolve => { finish = resolve }))
  const { nativeBookOfflineState, watchNativeBooks, downloadNativeBook, initializeNativeBooks } = await import('./nativeBooks')
  await initializeNativeBooks()
  const seen = vi.fn()
  const stop = watchNativeBooks(seen)
  expect(nativeBookOfflineState('later-book', ['original-en'])).toEqual({ kind: 'idle' })
  const done = downloadNativeBook('later-book')
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(nativeBookOfflineState('later-book', ['original-en'])).toEqual({ kind: 'saving', done: 0, total: 0 })
  onProgress({ bookId: 'later-book', bytes: 50, total: 200 })
  expect(nativeBookOfflineState('later-book', ['original-en'])).toEqual({ kind: 'saving', done: 50, total: 200 })
  finish(snapshot(['later-book']))
  await done
  expect(nativeBookOfflineState('later-book', ['original-en'])).toEqual({ kind: 'saved' })
  expect(seen).toHaveBeenCalled()
  stop()
})
