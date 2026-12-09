import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from './worker'
import manifest from './data/editionAvailability.json'
import { HOLD_READER_LINE, REMOVED_BOOK_IDS, TEMPORARY_EDITION_HOLDS, editionHold, isBookRemoved, isBookTemporarilyHeld } from './data/editionAvailability'
import { REMOVED_BOOK_DESTINATION, removedBookForPage } from './worker/lib/removedBooks'
import { createLifecycleDeps } from './worker/lifecycle/runtime'
import { isShareableBookId } from './readingTime/privateBook'

/**
 * The Social Contract and Discourse on Inequality left the library (Anders, 9 Dec 2026): their only English text is
 * G. D. H. Cole's 1913 translation, still in copyright. Every old link goes to the library, their text is gone, and
 * nothing of the reader's is touched.
 */
const REMOVED = ['discourse-on-inequality', 'social-contract']

function makeEnv() {
  const assets = vi.fn(async (request: Request) => {
    const url = new URL(request.url)
    if (url.pathname.endsWith('.json')) return new Response(JSON.stringify({ text: 'book text' }), { headers: { 'Content-Type': 'application/json' } })
    if (url.pathname.startsWith('/read/') || url.pathname === '/app.html' || url.pathname === '/lab/library_2/') {
      return new Response('<!doctype html><html><head><title>t</title></head><body>book text</body></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    }
    return new Response('Not found', { status: 404 })
  })
  const kvGet = vi.fn(async () => null)
  const kvPut = vi.fn(async () => undefined)
  const r2Get = vi.fn(async () => null)
  return {
    spies: { assets, kvGet, kvPut, r2Get },
    env: {
      ASSETS: { fetch: assets },
      RATE_LIMIT: { get: kvGet, put: kvPut, delete: vi.fn(), list: vi.fn() },
      AUDIO_BUCKET: { get: r2Get, head: vi.fn(async () => null), put: vi.fn(), list: vi.fn(async () => ({ objects: [] })) },
    },
  }
}
const ctx = { waitUntil: vi.fn(), passThroughOnException() {} } as unknown as ExecutionContext
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })
const fetchPath = (path: string, init?: RequestInit, cookie?: string) => {
  const { env, spies } = makeEnv()
  const headers = new Headers(init?.headers)
  if (cookie) headers.set('Cookie', cookie)
  return { spies, response: worker.fetch(new Request('https://tinct.app' + path, { ...init, headers }), env as never, ctx) }
}

let outbound: ReturnType<typeof vi.fn>
beforeEach(() => {
  outbound = vi.fn(async () => new Response('{}', { status: 503 }))
  vi.stubGlobal('fetch', outbound)
  vi.stubGlobal('caches', { default: { match: async () => undefined, put: async () => undefined } })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the list', () => {
  it('names exactly the two Rousseau books; Symposium and Second Treatise are not removed', () => {
    expect([...REMOVED_BOOK_IDS].sort()).toEqual(REMOVED)
    for (const id of REMOVED) {
      expect(isBookRemoved(id)).toBe(true)
      // Still out of every discovery filter, whatever happens to the hold list.
      expect(isBookTemporarilyHeld(id)).toBe(true)
      // Every edition is held, so no edition-level path (defaults, audio, narration, offline) offers it.
      for (const key of ['original-en', 'modern-en', 'original-fr', 'modern-da', 'anything']) expect(editionHold(id, key)).toBeTruthy()
      // No internal reason is kept for it: nothing can print one.
      expect(Object.keys(TEMPORARY_EDITION_HOLDS).some(identity => identity.startsWith(id + '/'))).toBe(false)
      expect((manifest.wholeBookReasons as Record<string, string>)[id]).toBeUndefined()
    }
    for (const id of ['symposium', 'second-treatise', 'leviathan', 'odyssey', '', null, undefined]) expect(isBookRemoved(id)).toBe(false)
    expect(editionHold('odyssey', 'modern-en')).toBeUndefined()
  })
  it('friends never see them as a book someone is reading', () => {
    for (const id of REMOVED) expect(isShareableBookId(id)).toBe(false)
    expect(isShareableBookId('odyssey')).toBe(true)
  })
  it('the neutral hold line names no reason, no person and no rights', () => {
    expect(HOLD_READER_LINE).not.toMatch(/Anders|Rights|Cole|copyright|translation/i)
  })
})

describe('old links go to the library', () => {
  const pages = (id: string) => [
    `/read/${id}`,
    `/read/${id}/`,
    `/read/${id}?edition=modern-en&chapter=2&paragraph=3`,
    `/read/${id}/chapter-2`,
    `/read/${id}/chapter-2.html`,
    `/read/${id}/summary`,
    `/read/${id}/book`,
    `/${id}`,
    `/reader?book=${id}`,
    `/reader?book=${id}&chapter=2&edition=modern-en`,
    `/reader?heldBook=${id}&heldEdition=original-en&chapter=1`,
    `/library?book=${id}`,
    `/library?book=${id}&view=book-detail`,
    `/?book=${id}`,
    `/app?book=${id}`,
  ]
  for (const id of REMOVED) {
    for (const path of pages(id)) {
      it(`${path}: 302 to the library, noindex, no-store, nothing served or stored`, async () => {
        for (const cookie of [undefined, 'tinct_auth=1']) {
          const { response, spies } = fetchPath(path, undefined, cookie)
          const result = await response
          expect(result.status).toBe(302)
          expect(result.headers.get('Location')).toBe(REMOVED_BOOK_DESTINATION)
          expect(result.headers.get('Cache-Control')).toBe('no-store')
          expect(result.headers.get('X-Robots-Tag')).toContain('noindex')
          expect(await result.text()).toBe('')
          expect(spies.assets).not.toHaveBeenCalled()
          expect(spies.kvGet).not.toHaveBeenCalled()
          expect(spies.kvPut).not.toHaveBeenCalled()
        }
      })
    }
  }
  it('HEAD is answered the same way', async () => {
    const result = await fetchPath('/read/social-contract', { method: 'HEAD' }).response
    expect(result.status).toBe(302)
  })
  it('the destination is the library, with its one-line notice', () => {
    expect(REMOVED_BOOK_DESTINATION).toBe('/library?notice=book-left')
  })
  it('other books, held ones included, are untouched by the gate', () => {
    for (const path of ['/read/odyssey', '/read/symposium', '/read/second-treatise', '/reader?book=odyssey', '/library?book=symposium', '/odyssey', '/social-contracts', '/read/', '/library']) {
      expect(removedBookForPage(new URL('https://tinct.app' + path)), path).toBeNull()
    }
  })
})

describe('their text is gone', () => {
  const data = (id: string) => [
    `/data/editions/${id}-modern-en.json?v=1`,
    `/data/editions/${id}-original-en.json`,
    `/data/editions-chapters/${id}-modern-en/manifest.json`,
    `/data/characters/${id}.v1.json`,
    `/data/onboarding/${id}.json`,
    `/data/onboarding/${id}.da.json`,
    `/lab/library_2/intro-data/${id}.json`,
    `/lab/prefaces/${id}.json`,
    `/seo/chapter-packs/${id}/0.txt`,
    `/api/audio-manifest?path=${id}/modern-en/ch1/manifest.json`,
  ]
  for (const id of REMOVED) {
    for (const path of data(id)) {
      it(`${path}: 410`, async () => {
        const { response, spies } = fetchPath(path)
        const result = await response
        expect(result.status).toBe(410)
        expect(result.headers.get('Cache-Control')).toBe('no-store')
        expect(JSON.parse(await result.text())).toEqual({ error: 'book_removed' })
        expect(spies.assets).not.toHaveBeenCalled()
      })
    }
  }
  it('another book\'s text is served as before', async () => {
    const result = await fetchPath('/data/editions/odyssey-modern-en.json?v=1').response
    expect(result.status).toBe(200)
  })
})

describe('no AI, narration, recap or share request names them', () => {
  const requests: Array<[string, string, RequestInit?]> = [
    ['Ask', '/api/chat', post({ messages: [{ role: 'user', content: 'What is the general will?' }], book: { bookId: 'social-contract', editionKey: 'modern-en' } })],
    ['Explain', '/api/lab-chat', post({ messages: [{ role: 'user', content: 'Explain' }], companion: { intent: 'explain', context: { bookId: 'discourse-on-inequality', editionKey: 'modern-en', chapterNumber: 1 } } })],
    ['recap', '/api/lab-recap', post({ bookId: 'social-contract', editionKey: 'modern-en', chapterNumber: 2, paragraphIndex: 0, completed: true })],
    ['Catch me up', '/api/lab-catch-up', post({ bookId: 'social-contract', editionKey: 'modern-en', unitId: 'u1' })],
    ['chapter notes', '/api/lab-chapter-notes', post({ bookId: 'discourse-on-inequality', editionKey: 'modern-en', chapterNumber: 2, kind: 'primer' })],
    ['narration ensure', '/api/narration/ensure', post({ bookId: 'social-contract', editionKey: 'modern-en', chapter: 1, paragraphs: [0] })],
    ['narration chapter', '/api/narration/chapter?bookId=social-contract&editionKey=modern-en&chapter=1&voice=f'],
    ['share', '/api/share', post({ bookId: 'social-contract', editionKey: 'modern-en', chapterNumber: 1, paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 3, look: 'paper', format: 'square' })],
    ['recap preparation', '/api/recap-preparation', post({ kind: 'presence', request: { bookId: 'social-contract' } })],
  ]
  for (const [name, path, init] of requests) {
    it(`${name}: 410, nothing sent to a provider`, async () => {
      const result = await fetchPath(path, init).response
      expect(result.status).toBe(410)
      expect(outbound).not.toHaveBeenCalled()
    })
  }
  it('never refuses reading-position sync, so saved places stay as they are', async () => {
    const result = await fetchPath('/api/lab-position', post({ books: { 'social-contract': { bookId: 'social-contract', chapterNumber: 3 } } })).response
    expect(result.status).not.toBe(410)
  })
})

describe('emails', () => {
  it('the lifecycle catalogue leaves them out: no keep-reading, no month summary, no next book', async () => {
    const books = [{ id: 'odyssey', title: 'The Odyssey' }, { id: 'social-contract', title: 'The Social Contract' }, { id: 'discourse-on-inequality', title: 'Discourse on Inequality' }]
    const env = { ASSETS: { fetch: vi.fn(async () => new Response(JSON.stringify({ books }), { headers: { 'Content-Type': 'application/json' } })) } }
    const catalogue = await createLifecycleDeps(env as never).catalogue()
    expect([...catalogue.keys()]).toEqual(['odyssey'])
  })
})
