// Home on a phone goes to the reader when the reader's own book was read last (Anders, 30 Dec 2026;
// src/lab/phoneOwnStart.ts decides there which book opens). Desktop keeps the home shortcut as it was.
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../public/lab/library_2/boot.js', import.meta.url), 'utf8')
const now = Date.now(), day = 24 * 60 * 60 * 1000, HEX = 'b'.repeat(24)

function boot(options: { publicAge?: number | null; ownAge?: number | null; ownKind?: 'place' | 'pos:pdf' | 'pos:epub'; user?: string | null; width?: number; hiddenAge?: number; path?: string } = {}) {
  const records = new Map<string, string>()
  const user = options.user === undefined ? 'reader-a' : options.user
  if (user) records.set('sb-test-auth-token', JSON.stringify({ user: { id: user } }))
  if (options.publicAge !== null) {
    const at = now - (options.publicAge ?? 5 * day)
    records.set('tinct-lab-position', JSON.stringify({ owner: 'reader-a', lastSettledBookId: 'hamlet', lastSettledAt: at,
      books: { hamlet: { bookId: 'hamlet', updatedAt: at, chapterNumber: 3, paragraphIndex: 8, wordIndex: 12 } } }))
  }
  if (options.ownAge !== null) {
    const at = now - (options.ownAge ?? 60_000), kind = options.ownKind ?? 'place'
    records.set(`tinct-addbook:${kind}:${HEX}`, JSON.stringify(kind === 'place' ? { chapterNumber: 2, paragraphIndex: 1, wordIndex: 0, updatedAt: at } : { page: 3, frac: 0.2, at }))
  }
  if (options.hiddenAge !== undefined) records.set(`tinct-addbook:table-hidden:${HEX}`, String(now - options.hiddenAge))
  const localStorage = { get length() { return records.size }, key: (i: number) => [...records.keys()][i] ?? null, getItem: (key: string) => records.get(key) ?? null, setItem: vi.fn() }
  const sessionStorage = { getItem: () => null, setItem: vi.fn() }
  const replace = vi.fn(), url = new URL(options.path ?? '/', 'https://tinct.app')
  const document = { cookie: '', documentElement: { style: { visibility: '', setProperty: vi.fn() }, classList: { add: vi.fn() }, dataset: {} as Record<string, string> },
    head: { append: vi.fn() }, createElement: () => ({}) }
  const fetch = vi.fn(async () => ({ ok: true, json: async () => [] }))
  runInNewContext(source, { window: {}, location: { pathname: url.pathname, search: url.search, replace },
    localStorage, sessionStorage, document, URLSearchParams, Date: class extends Date { static now() { return now } },
    innerWidth: options.width ?? 393, innerHeight: 734, fetch })
  expect(localStorage.setItem).not.toHaveBeenCalled()
  return { replace, sessionStorage, document }
}

it.each(['place', 'pos:pdf', 'pos:epub'] as const)('a phone whose own book (%s) was read after the registered book goes to the reader', ownKind => {
  const result = boot({ ownKind })
  expect(result.replace).toHaveBeenCalledExactlyOnceWith('/reader')
  // The own book's id never goes into the URL or the session's origin marker from here.
  expect(result.sessionStorage.setItem).not.toHaveBeenCalled()
})
it('a phone with an own book and no registered book goes to the reader too', () => {
  expect(boot({ publicAge: null }).replace).toHaveBeenCalledExactlyOnceWith('/reader')
})
it('forwards only the explicit preview switches', () => {
  expect(boot({ path: '/?newReader=1&sharedReader=1&voiceTrial=full' }).replace).toHaveBeenCalledExactlyOnceWith('/reader?newReader=1&sharedReader=1')
})
it.each([
  ['the registered book read later (and too long ago for the shortcut)', { publicAge: 4 * day, ownAge: 5 * day }],
  ['an own place older than three days', { publicAge: null, ownAge: 3 * day + 1 }],
  ['signed out', { user: null }],
  ['a desktop window', { width: 1440 }],
  ['an own book taken off Currently reading since', { hiddenAge: 1000 }],
  ['no own place', { ownAge: null }],
  ['an explicit library link', { path: '/?view=library' }],
])('stays in the library: %s', (_name, options) => {
  const result = boot(options)
  expect(result.replace).not.toHaveBeenCalled()
  expect(result.document.documentElement.style.visibility).toBe('')
})
