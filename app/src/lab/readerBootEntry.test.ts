import { JSDOM } from 'jsdom'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildReaderBootScript } from '../../scripts/readerBootScript'
import { CHAPTER_SHARDED_EDITION_IDS } from '../data/editionShardRegistry'
import { LAB_PHONE_QUERY, READER_BOOT_DEFAULT_FACE_URL, readerBootHandoff, readerBootPreloads } from './readerBoot'

// The shipped artifact, not the module: the script the build puts in <head>.
let script = ''
let fileName = ''
beforeAll(() => {
  const built = buildReaderBootScript('v-test')
  script = built.source
  fileName = built.fileName
})

// esbuild cannot run inside a jsdom test environment, so the page is a
// separate JSDOM window that evaluates the built script like a browser would.
let dom: JSDOM
let window: JSDOM['window']
let document: Document
let sessionStorage: Storage
let localStorage: Storage
function page(path = '/reader') {
  dom = new JSDOM('<!doctype html><html lang="en" data-theme="light"><head></head><body></body></html>', { url: `https://tinct.test${path}`, runScripts: 'outside-only' })
  window = dom.window
  document = window.document
  sessionStorage = window.sessionStorage
  localStorage = window.localStorage
}
function runBootScript() {
  window.eval(script)
}

const preloads = () => [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"]')]
const HANDOFF = JSON.stringify({ kind: 'open-reader', resumeLatest: true, bookId: 'moby-dick', primaryEditionKey: 'modern-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 12, page: 0, paragraphIndex: 3, wordIndex: 0 } })

beforeEach(() => page())

describe('reader boot script', () => {
  it('is a small content-hashed classic script, never an index-* bundle', () => {
    expect(fileName).toMatch(/^assets\/reader-boot-[0-9a-f]{10}\.js$/)
    expect(script).not.toMatch(/\bimport\b|\bexport\b/)
    // Owner-scoped resume adds under 1 KB; keep the synchronous head script bounded. The inlined
    // catalogue tables (sharded editions, books with no English original) grow with each book: main was
    // at 8,488 when Pinocchio (no English original, three sharded editions) took it to 8,581 (10 Nov 2026).
    // The eight young-reader books (22 sharded editions) took it to 9,267 (20 Nov 2026).
    // Chapter packs (2 Dec 2026): the boot reads the manifest, then preloads the pack it names (+about 430).
    // The new reader's book opening (9 Dec 2026, owner round 1 item 11): the head script writes the opening's own
    // script into the page when the library has handed one over (+about 160; the opening itself is a separate file).
    // The new reader's first-page bundles, asked for beside the app bundle when the switch is on, and no patches for the new
    // reader only (speed pass, 10 Dec 2026: +about 460).
    // An iPhone Duo opened flat paints the open book's paper, not the phone's (25 Dec 2026: +about 100).
    expect(script.length).toBeLessThan(10900)
    // Content-tagged book text (11 Dec 2026) inlines the build's edition-versions address: the built script, with real
    // file names in it, stays under the same budget (paid for by a smaller shard-registry encoding).
    expect(buildReaderBootScript('v-test', process.cwd(), {}, '/assets/reader-opening-0123456789.js', '/assets/edition-versions-0123456789.json').source.length).toBeLessThan(10900)
  })

  it('asks for the new reader\'s first-page bundles the build names only when the switch is on', () => {
    const meta = '<meta name="tinct-new-reader-preload" content="/assets/nr-core-A.js /assets/edges-B.css https://evil.test/x.js">'
    const modules = () => [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"], link[rel="preload"][as="style"]')].map(link => [link.rel, link.getAttribute('href'), link.crossOrigin])
    page('/reader?sharedReader=1&newReader=1')
    document.head.innerHTML = meta
    runBootScript()
    expect(modules()).toEqual([['modulepreload', '/assets/nr-core-A.js', ''], ['preload', '/assets/edges-B.css', '']])
    page('/reader?sharedReader=1&newReader=0')
    document.head.innerHTML = meta
    runBootScript()
    expect(modules()).toEqual([])
  })

  it('the new reader\'s boot asks for the opening text without patches; the old reader\'s keeps them', () => {
    page('/reader?sharedReader=1&newReader=1')
    sessionStorage.setItem('tinct:lab-reader-handoff', HANDOFF)
    runBootScript()
    const on = preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href'))
    expect(on).toEqual(readerBootPreloads(readerBootHandoff(HANDOFF)!, { version: 'v-test', shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS, noPatches: true }))
    expect(on.some(href => href?.includes('edition-patches'))).toBe(false)
    page('/reader?sharedReader=1&newReader=0')
    sessionStorage.setItem('tinct:lab-reader-handoff', HANDOFF)
    runBootScript()
    expect(preloads().filter(link => link.as === 'fetch').some(link => link.getAttribute('href')?.includes('edition-patches'))).toBe(true)
  })

    it('preloads the handoff’s opening text and leaves the handoff for the app', () => {
    sessionStorage.setItem('tinct:lab-reader-handoff', HANDOFF)
    runBootScript()
    const expected = readerBootPreloads(readerBootHandoff(HANDOFF)!, { version: 'v-test', shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS })
    const fetches = preloads().filter(link => link.as === 'fetch')
    expect(fetches.map(link => link.getAttribute('href'))).toEqual(expected)
    // Reused by fetch() only with the same mode and credentials.
    for (const link of fetches) expect(link.crossOrigin).toBe('anonymous')
    expect(sessionStorage.getItem('tinct:lab-reader-handoff')).toBe(HANDOFF)
  })

  it('the compact boot table preserves every registered shard identity', () => {
    for (const id of CHAPTER_SHARDED_EDITION_IDS) {
      const match = id.match(/^(.*)-((?:original|modern|verse|kjv|web|webc|bsb)-[a-z]+)$/)!
      page()
      const handoff = { kind: 'open-reader', bookId: match[1], primaryEditionKey: match[2], savedPlace: { chapterNumber: 1 } }
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
      runBootScript()
      const expected = readerBootPreloads(readerBootHandoff(JSON.stringify(handoff))!, { version: 'v-test', shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS })
      expect(preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href')), id).toEqual(expected)
      dom.window.close()
    }
  })

  it('preloads a chapter deep link’s opening text, as the app will open it', () => {
    page('/reader?book=odyssey&chapter=3')
    runBootScript()
    const expected = readerBootPreloads({ bookId: 'odyssey', primaryEditionKey: 'original-en', chapterNumber: 3 }, { version: 'v-test', shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS })
    expect(preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href'))).toEqual(expected)
    page('/reader?book=bible&chapter=1')
    runBootScript()
    expect(preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href'))).toEqual(
      readerBootPreloads({ bookId: 'bible', primaryEditionKey: 'bsb-en', chapterNumber: 1 }, { version: 'v-test', shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS }),
    )
  })

  it('preloads the margin preview’s whole edition and its patches (round 3), not for the book reader', () => {
    page('/reader?book=war-and-peace&margin=1')
    runBootScript()
    expect(preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href'))).toEqual([
      '/data/editions/war-and-peace-original-en.json?v=v-test', '/api/edition-patches?bookId=war-and-peace&editionKey=original-en',
    ])
    // The new reader asks for no patches (live corrections retired; speed pass, 10 Dec 2026). The old reader keeps them.
    page('/reader?book=war-and-peace&margin=1&sharedReader=1&newReader=1')
    runBootScript()
    expect(preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href'))).toEqual([
      '/data/editions/war-and-peace-original-en.json?v=v-test',
    ])
    page('/reader?book=war-and-peace')
    runBootScript()
    expect(preloads().filter(link => link.as === 'fetch')).toEqual([])
    page('/reader?book=war-and-peace&margin=0')
    localStorage.setItem('tinct:margin-preview', '1')
    runBootScript()
    expect(preloads().filter(link => link.as === 'fetch')).toEqual([])
  })

  it('a library handoff wins over the address', () => {
    page('/reader?book=odyssey&chapter=3')
    sessionStorage.setItem('tinct:lab-reader-handoff', HANDOFF)
    runBootScript()
    const expected = readerBootPreloads(readerBootHandoff(HANDOFF)!, { version: 'v-test', shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS })
    expect(preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href'))).toEqual(expected)
  })

  it('starts a saved chapter before the app executes without writing position or overriding a link', () => {
    const saved = JSON.stringify({ owner: 'reader-a', lastSettledBookId: 'bible', books: { bible: { bookId: 'bible', primaryEditionKey: 'webc-en', chapterNumber: 42 } } })
    const seed = (owner = 'reader-a') => {
      localStorage.setItem('tinct-lab-position', saved)
      localStorage.setItem('sb-test-auth-token', JSON.stringify({ access_token: 'synthetic', expires_at: Date.now() / 1000 + 3600, user: { id: owner } }))
    }
    seed(); runBootScript()
    expect(preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href'))).toEqual(readerBootPreloads({ bookId: 'bible', primaryEditionKey: 'webc-en', chapterNumber: 42 }, { version: 'v-test', shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS }))
    expect(localStorage.getItem('tinct-lab-position')).toBe(saved)
    expect(sessionStorage.length).toBe(0)
    page(); seed('reader-b'); runBootScript()
    expect(preloads().filter(link => link.as === 'fetch')).toHaveLength(0)
    for (const path of ['/reader?book=bible', '/reader?userBook=private', '/reader?heldBook=odyssey']) {
      page(path); seed(); runBootScript()
      expect(preloads().filter(link => link.as === 'fetch')).toHaveLength(0)
    }
    page(); seed(); localStorage.removeItem('sb-test-auth-token'); runBootScript()
    expect(preloads().filter(link => link.as === 'fetch')).toHaveLength(0)
  })

  it('preloads the default reading face', () => {
    runBootScript()
    const font = preloads().find(link => link.as === 'font')
    expect(font?.getAttribute('href')).toBe(READER_BOOT_DEFAULT_FACE_URL)
    expect(font?.type).toBe('font/woff2')
  })

  it('paints the stored paper before the app runs', () => {
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ version: 2, shared: {}, phone: { theme: 'dark' }, desktop: { theme: 'dark' } }))
    runBootScript()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(document.documentElement.style.backgroundColor).toBe('rgb(23, 20, 17)')
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  // Anders, 17 Dec 2026: settings follow the device, layout the window (labChrome.labAppearanceDevice).
  it('paints a computer\'s desktop paper in a window narrow enough for the phone layout, with the new reader on', () => {
    const narrowMouse = (query: string) => ({ matches: query === '(hover: hover)' || query === LAB_PHONE_QUERY })
    const prefs = JSON.stringify({ version: 2, shared: {}, phone: { theme: 'dark' }, desktop: { theme: 'book' } })
    page('/reader?sharedReader=1&newReader=1')
    Object.assign(window, { matchMedia: narrowMouse })
    localStorage.setItem('tinct-lab-prefs', prefs)
    runBootScript()
    expect(document.documentElement.getAttribute('data-theme')).toBe('book')
    // The old reader keeps the layout's profile.
    page('/reader?sharedReader=1&newReader=0')
    Object.assign(window, { matchMedia: narrowMouse })
    localStorage.setItem('tinct-lab-prefs', prefs)
    runBootScript()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    // A finger (no hover) keeps the layout's profile with the new reader too.
    page('/reader?sharedReader=1&newReader=1')
    Object.assign(window, { matchMedia: (query: string) => ({ matches: query === LAB_PHONE_QUERY }) })
    localStorage.setItem('tinct-lab-prefs', prefs)
    runBootScript()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('does nothing outside the reader, or with unusable storage', () => {
    sessionStorage.setItem('tinct:lab-reader-handoff', HANDOFF)
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'dark' }))
    const handoff = sessionStorage.getItem('tinct:lab-reader-handoff')!
    const prefs = localStorage.getItem('tinct-lab-prefs')!
    page('/admin/metrics')
    sessionStorage.setItem('tinct:lab-reader-handoff', handoff)
    localStorage.setItem('tinct-lab-prefs', prefs)
    runBootScript()
    expect(preloads()).toHaveLength(0)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')

    page()
    sessionStorage.setItem('tinct:lab-reader-handoff', '{not json')
    localStorage.setItem('tinct-lab-prefs', '{not json')
    expect(() => runBootScript()).not.toThrow()
    expect(preloads()).toHaveLength(0)
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('starts the signed-in cloud position read with a still-valid stored token, and only then', async () => {
    const calls: Array<{ url: string; auth: string | null }> = []
    const install = () => {
      ;(window as unknown as { fetch: unknown }).fetch = async (url: string, init?: { headers?: Record<string, string> }) => {
        calls.push({ url, auth: init?.headers?.Authorization ?? null })
        return { ok: true, json: async () => ({ books: {} }) }
      }
    }
    const now = Math.floor(Date.now() / 1000)
    install()
    localStorage.setItem('sb-abc123-auth-token', JSON.stringify({ access_token: 'tok', expires_at: now + 3600 }))
    runBootScript()
    expect(calls).toEqual([{ url: '/api/lab-position', auth: 'Bearer tok' }])
    const slot = (window as unknown as Record<string, { token: string; body: Promise<unknown> }>).__tinctPositionPrefetch
    expect(slot.token).toBe('tok')
    expect(await slot.body).toEqual({ books: {} })

    // An expiring token is left to the app's own refresh; a guest has none.
    for (const stored of [JSON.stringify({ access_token: 'old', expires_at: now + 30 }), null]) {
      page(); install(); calls.length = 0
      if (stored) localStorage.setItem('sb-abc123-auth-token', stored)
      runBootScript()
      expect(calls).toEqual([])
      expect((window as unknown as Record<string, unknown>).__tinctPositionPrefetch).toBeUndefined()
    }
  })
})

describe('reader boot script with content-tagged book text (11 Dec 2026)', () => {
  const MAP_URL = '/assets/edition-versions-0123456789.json'
  const MAP = { format: 'tinct-edition-versions-v1', files: {
    'editions/candide-original-en.json': 'aaaaaaaaaa',
    'editions-chapters/moby-dick-modern-en/manifest.json': 'bbbbbbbbbb',
  } }
  const MANIFEST = { chapters: [{ number: 11, pack: 'p0010.json' }, { number: 12, pack: 'p0012.json' }], fileVersions: { 'p0010.json': 'cccccccccc', 'p0012.json': 'dddddddddd' } }
  let tagged = ''
  beforeAll(() => { tagged = buildReaderBootScript('v-test', process.cwd(), {}, '/lab/reader-opening.js', MAP_URL).source })
  const fetched: string[] = []
  function install() {
    fetched.length = 0
    ;(window as unknown as { fetch: unknown }).fetch = (url: string) => {
      fetched.push(url)
      const body = url === MAP_URL ? MAP : url.includes('/manifest.json') ? MANIFEST : {}
      return Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
    }
  }
  const hrefs = () => preloads().filter(link => link.as === 'fetch').map(link => link.getAttribute('href'))

  it('asks for each file under the tag the build gives its content, and hands the map request to the app', async () => {
    page('/reader?book=candide&chapter=3&sharedReader=1&newReader=1')
    install()
    window.eval(tagged)
    expect(fetched).toEqual([MAP_URL])
    const slot = (window as unknown as Record<string, Promise<unknown>>).__tinctEV
    expect(await slot).toEqual(MAP)
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(hrefs()).toEqual(['/data/editions/candide-original-en.json?v=aaaaaaaaaa'])
  })

  it('reads a chapter manifest under its tag, then its packs under the tags the manifest records', async () => {
    page('/reader?sharedReader=1&newReader=1')
    sessionStorage.setItem('tinct:lab-reader-handoff', HANDOFF)
    install()
    window.eval(tagged)
    await vi.waitFor(() => expect(hrefs()).toEqual([
      '/data/editions-chapters/moby-dick-modern-en/manifest.json?v=bbbbbbbbbb',
      '/data/editions-chapters/moby-dick-modern-en/p0012.json?v=dddddddddd',
      '/data/editions-chapters/moby-dick-modern-en/p0010.json?v=cccccccccc',
    ]))
  })

  it('keeps the build version for a file the map does not name, or with no map', async () => {
    page('/reader?book=war-and-peace&margin=1&sharedReader=1&newReader=1')
    install()
    window.eval(tagged)
    await vi.waitFor(() => expect(hrefs()).toEqual(['/data/editions/war-and-peace-original-en.json?v=v-test']))
    page('/reader?book=candide&chapter=3&sharedReader=1&newReader=1')
    ;(window as unknown as { fetch: unknown }).fetch = () => Promise.reject(new TypeError('offline'))
    window.eval(tagged)
    await vi.waitFor(() => expect(hrefs()).toEqual(['/data/editions/candide-original-en.json?v=v-test']))
  })
})
