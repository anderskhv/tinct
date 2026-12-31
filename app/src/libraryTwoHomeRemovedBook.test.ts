// The home page's shortcut to the reader (public/lab/library_2/boot.js) does not continue a book the reader has taken
// off My shelf since reading it (Anders, 30 Dec 2026: "if you remove it from your shelf, you have removed it
// everywhere"): the library shows instead, and the book opened from there starts as a new book.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../public/lab/library_2/boot.js', import.meta.url), 'utf8')
const now = Date.now(), hour = 60 * 60 * 1000

function home(shelf: Record<string, { saved: boolean; at: number }> | null) {
  const read = now - hour
  const records = new Map<string, string>([
    ['sb-test-auth-token', JSON.stringify({ user: { id: 'reader-a' } })],
    ['tinct-lab-position', JSON.stringify({ owner: 'reader-a', lastSettledBookId: 'frankenstein', lastSettledAt: read,
      books: { frankenstein: { bookId: 'frankenstein', updatedAt: read, chapterNumber: 5, paragraphIndex: 3, wordIndex: 2 } } })],
  ])
  if (shelf) records.set('tinct:library-2-saved:reader-a', JSON.stringify({ items: shelf, pending: {} }))
  const localStorage = { get length() { return records.size }, key: (i: number) => [...records.keys()][i] ?? null, getItem: (key: string) => records.get(key) ?? null, setItem: vi.fn() }
  const sessionStorage = { getItem: () => null, setItem: vi.fn() }
  const replace = vi.fn()
  const document = { cookie: '', documentElement: { style: { visibility: '', setProperty: vi.fn() }, classList: { add: vi.fn() }, dataset: {} as Record<string, string> },
    head: { append: vi.fn() }, createElement: () => ({}) }
  runInNewContext(source, { window: {}, location: { pathname: '/', search: '', replace },
    localStorage, sessionStorage, document, URLSearchParams, Date: class extends Date { static now() { return now } },
    innerWidth: 1440, innerHeight: 900, fetch: vi.fn(async () => ({ ok: true, json: async () => [] })) })
  // Nothing saved is touched from here.
  expect(localStorage.setItem).not.toHaveBeenCalled()
  return { replace, document }
}

it('continues the book read last while it is on the shelf (as before)', () => {
  expect(home(null).replace).toHaveBeenCalledExactlyOnceWith('/reader')
  expect(home({ frankenstein: { saved: true, at: now - 1000 } }).replace).toHaveBeenCalledExactlyOnceWith('/reader')
})

it('stays in the library when that book was taken off the shelf since it was read', () => {
  const result = home({ frankenstein: { saved: false, at: now - 1000 } })
  expect(result.replace).not.toHaveBeenCalled()
  expect(result.document.documentElement.style.visibility).toBe('')
})

it.each([
  ['removed before it was last read', now - 2 * hour],
  ['removed at an unknown time', 0],
  ['removed at a time ahead of this clock', now + hour],
])('continues it when it was %s', (_name, at) => {
  expect(home({ frankenstein: { saved: false, at } }).replace).toHaveBeenCalledExactlyOnceWith('/reader')
})
