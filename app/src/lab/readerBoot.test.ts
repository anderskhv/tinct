import fs from 'fs'
import path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHAPTER_SHARDED_EDITION_IDS } from '../data/editionShardRegistry'
import { editionShardPath } from '../data/editionUrls'
import { BOOKS } from '../data/bookRegistry'
import { readerBootPrimaryExceptions } from '../../scripts/readerBootScript'
import {
  readerBootMarginPreview,
  LAB_THEME_PAPER,
  READER_BOOT_DEFAULT_FACE_URL,
  readerBootDeepLink,
  readerBootEink,
  readerBootHandoff,
  readerBootPreloads,
  readerBootChapterPreloads,
  readerBootTheme,
  readerBootProfile,
  readerBootUsesDefaultFace,
} from './readerBoot'

// Characters that must be percent-encoded, so a builder that forgot to
// encode the version would produce a different URL from the loader.
const VERSION = 'b1 x/y'
const handoff = (bookId: string, primaryEditionKey: string, chapterNumber?: number) => JSON.stringify({
  kind: 'open-reader',
  resumeLatest: true,
  bookId,
  primaryEditionKey,
  savedPlace: chapterNumber === undefined ? undefined : { bookId, chapterNumber, page: 0, paragraphIndex: 0, wordIndex: 0 },
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('readerBootHandoff', () => {
  it('reads the book, edition and chapter the library hands over', () => {
    expect(readerBootHandoff(handoff('frankenstein', 'modern-en', 3))).toEqual({ bookId: 'frankenstein', primaryEditionKey: 'modern-en', chapterNumber: 3 })
    expect(readerBootHandoff(handoff('frankenstein', 'modern-en'))?.chapterNumber).toBe(1)
  })

  it('ignores anything that is not a well-formed open-reader handoff', () => {
    expect(readerBootHandoff(null)).toBeNull()
    expect(readerBootHandoff('{')).toBeNull()
    expect(readerBootHandoff(JSON.stringify({ kind: 'other', bookId: 'frankenstein', primaryEditionKey: 'modern-en' }))).toBeNull()
    expect(readerBootHandoff(handoff('../etc', 'modern-en', 1))).toBeNull()
    expect(readerBootHandoff(handoff('frankenstein', 'modern-en?x=1', 1))).toBeNull()
    expect(readerBootHandoff(handoff('frankenstein', 'modern-en', 0))?.chapterNumber).toBe(1)
    expect(readerBootHandoff(handoff('frankenstein', 'modern-en', 2.5))?.chapterNumber).toBe(1)
  })
})

/**
 * The preload is only worth anything if the loader asks for exactly the same
 * URLs; a differing byte is a second download. Run the real loader against a
 * fake network and compare what it fetched for the opening chapter.
 */
describe('readerBootPreloads matches the loader byte for byte', () => {
  function textRequests(requested: string[]): string[] {
    return [...new Set(requested.filter(url => /^\/data\/editions(-chapters)?\//.test(url) || url.startsWith('/api/edition-patches'))
      .filter(url => !/-(threads|lines)\.json/.test(url)))]
  }

  // The served form is chapter packs (v2, scripts/chapter-packs.ts): five chapters a pack here,
  // p0001 holding 1-5, p0006 6-10 and so on. `packed: false` serves the repository's v1 files.
  const PACK = 5
  const packOf = (number: number) => `p${String(Math.floor((number - 1) / PACK) * PACK + 1).padStart(4, '0')}.json`
  function fakeManifest(bookId: string, editionKey: string, packed: boolean) {
    const chapters = Array.from({ length: 30 }, (_, index) => ({ number: index + 1, title: `Chapter ${index + 1}`, ...(packed ? { pack: packOf(index + 1) } : { path: editionShardPath(index + 1) }), paragraphCount: 1 }))
    return { format: packed ? 'tinct-edition-chapters-v2' : 'tinct-edition-chapters-v1', bookId, editionKey, chapters }
  }

  function network(requested: string[], packed = true) {
    return vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      requested.push(url)
      const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200 })
      if (url.startsWith('/api/edition-patches')) return json([])
      const shard = url.match(/^\/data\/editions-chapters\/([a-z0-9-]+?)-((?:original|modern|bsb|kjv|web)-[a-z]{2})\/(manifest|ch(\d{4})|p(\d{4}))\.json/)
      if (shard) {
        const [, bookId, editionKey, file, number, first] = shard
        if (file === 'manifest') return json(fakeManifest(bookId, editionKey, packed))
        if (first && packed) {
          const chapters = Object.fromEntries(Array.from({ length: PACK }, (_, index) => Number(first) + index).filter(n => n <= 30)
            .map(n => [String(n), { number: n, title: `Chapter ${n}`, paragraphs: [`Paragraph of chapter ${n}.`] }]))
          return json({ format: 'tinct-edition-chapter-pack-v1', bookId, editionKey, chapters })
        }
        if (number && !packed) return json({ paragraphs: [`Paragraph of chapter ${Number(number)}.`] })
        return new Response('{}', { status: 404 })
      }
      if (/^\/data\/editions\/[a-z0-9-]+-(original|modern)-en\.json/.test(url)) {
        return json({ chapters: Array.from({ length: 6 }, (_, index) => ({ number: index + 1, title: `Chapter ${index + 1}`, paragraphs: [`Text ${index + 1}.`] })) })
      }
      return new Response('{}', { status: 404 })
    })
  }

  async function loaderRequests(bookId: string, primaryEditionKey: string, chapterNumber: number, packed = true): Promise<string[]> {
    vi.stubGlobal('__BUILD_VERSION__', VERSION)
    const requested: string[] = []
    vi.stubGlobal('fetch', network(requested, packed))
    const { loadLabBookSource } = await import('./labSource')
    // The reader's first load: reading first, no Compare.
    const source = await loadLabBookSource({ bookId, primaryEditionKey, chapterNumber, readingFirst: true })
    expect(source.chapterNumber).toBe(chapterNumber)
    return textRequests(requested)
  }

  const preloads = (bookId: string, key: string, chapter: number) => readerBootPreloads(
    readerBootHandoff(handoff(bookId, key, chapter))!,
    { version: VERSION, shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS },
  )
  /** Everything the boot script starts: the preloads, then the chapter files the manifest names. */
  const bootRequests = (bookId: string, key: string, chapter: number, packed = true) => {
    const options = { version: VERSION, shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS }
    const plan = readerBootHandoff(handoff(bookId, key, chapter))!
    return [...readerBootPreloads(plan, options), ...readerBootChapterPreloads(plan, fakeManifest(bookId, key, packed), options)]
  }

  it('a whole-book edition: the edition JSON and its patches', async () => {
    expect(CHAPTER_SHARDED_EDITION_IDS).not.toContain('the-awakening-modern-en')
    const expected = preloads('the-awakening', 'modern-en', 3)
    expect(expected).toHaveLength(2)
    expect((await loaderRequests('the-awakening', 'modern-en', 3)).sort()).toEqual([...expected].sort())
  })

  it('the new reader (switch on): no patches request, in the boot or the loader (speed pass, 10 Dec 2026)', async () => {
    vi.stubGlobal('document', { documentElement: { getAttribute: (name: string) => (name === 'data-new-reader' ? '1' : null) } })
    {
      const options = { version: VERSION, shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS, noPatches: true }
      const whole = readerBootPreloads(readerBootHandoff(handoff('the-awakening', 'modern-en', 3))!, options)
      expect(whole).toHaveLength(1)
      expect((await loaderRequests('the-awakening', 'modern-en', 3)).sort()).toEqual([...whole].sort())
      const plan = readerBootHandoff(handoff('moby-dick', 'modern-en', 12))!
      const sharded = [...readerBootPreloads(plan, options), ...readerBootChapterPreloads(plan, fakeManifest('moby-dick', 'modern-en', true), options)]
      const requested = await loaderRequests('moby-dick', 'modern-en', 12)
      expect(requested.some(url => url.includes('edition-patches'))).toBe(false)
      expect(requested.filter(url => !sharded.includes(url))).toHaveLength(0)
    }
  })

  it('a chapter-sharded edition: the manifest and patches, then the pack holding the chapter window', async () => {
    expect(CHAPTER_SHARDED_EDITION_IDS).toContain('moby-dick-modern-en')
    // Manifest and patches at once; the manifest names the file for chapters 12 and 11.
    expect(preloads('moby-dick', 'modern-en', 12)).toHaveLength(2)
    const expected = bootRequests('moby-dick', 'modern-en', 12)
    // Chapters 11 and 12 are both in p0011: one file, as the loader asks for it.
    expect(expected.filter(url => url.includes('/p0011.json'))).toHaveLength(1)
    expect(expected).toHaveLength(3)
    const requested = await loaderRequests('moby-dick', 'modern-en', 12)
    expect(expected.every(url => requested.includes(url))).toBe(true)
    // Chapter 13 is in the same pack: no other request.
    expect(requested.filter(url => !expected.includes(url))).toHaveLength(0)
  })

  it('a chapter window across two packs preloads both, and the loader asks for nothing else', async () => {
    const expected = bootRequests('moby-dick', 'modern-en', 6)
    expect(expected.filter(url => /\/p\d{4}\.json/.test(url)).map(url => url.match(/(p\d{4})\.json/)![1])).toEqual(['p0006', 'p0001'])
    const requested = await loaderRequests('moby-dick', 'modern-en', 6)
    expect(requested.sort()).toEqual([...expected].sort())
  })

  it('the repository\'s per-chapter files (dev server, older offline copies) preload as before', async () => {
    const expected = bootRequests('moby-dick', 'modern-en', 12, false)
    // Manifest, chapters 12 and 11, patches; chapter 13 is left to the loader.
    expect(expected).toHaveLength(4)
    const requested = await loaderRequests('moby-dick', 'modern-en', 12, false)
    expect(expected.every(url => requested.includes(url))).toBe(true)
    expect(requested.filter(url => !expected.includes(url))).toHaveLength(1)
  })

  it('never preloads past the last chapter (a 404 the loader would not make)', () => {
    const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../public/data/editions-chapters/moby-dick-modern-en/manifest.json'), 'utf8')) as { chapters: Array<{ number: number; path: string }> }
    const last = Math.max(...manifest.chapters.map(chapter => chapter.number))
    const published = new Set(manifest.chapters.map(chapter => chapter.path))
    const plan = readerBootHandoff(handoff('moby-dick', 'modern-en', last + 1))!
    const options = { version: VERSION, shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS }
    // The chapter files come from the manifest alone: past its end there is no file to name.
    const shards = readerBootChapterPreloads(plan, manifest, options)
    expect(shards).toHaveLength(1)
    for (const url of shards) expect(published.has(url.match(/(ch\d+\.json)/)![1])).toBe(true)
    expect(readerBootChapterPreloads(readerBootHandoff(handoff('moby-dick', 'modern-en', last + 2))!, manifest, options)).toEqual([])
  })

  it('a sharded first chapter has no chapter 0 to fetch', async () => {
    const expected = bootRequests('moby-dick', 'original-en', 1)
    expect(expected.some(url => url.includes('ch0000') || url.includes('p0000'))).toBe(false)
    const requested = await loaderRequests('moby-dick', 'original-en', 1)
    expect(expected.every(url => requested.includes(url))).toBe(true)
  })

  it('the Bible: its manifest and the pack holding the one chapter', async () => {
    expect(preloads('bible', 'bsb-en', 19)).toHaveLength(1)
    const expected = bootRequests('bible', 'bsb-en', 19)
    expect(expected).toHaveLength(2)
    expect(expected[1]).toContain('/p0016.json')
    expect((await loaderRequests('bible', 'bsb-en', 19)).sort()).toEqual([...expected].sort())
  })

  it('guesses nothing when the reader switched the chapter window off', () => {
    const plan = readerBootHandoff(handoff('moby-dick', 'modern-en', 12))!
    const options = { version: VERSION, shardedEditionIds: CHAPTER_SHARDED_EDITION_IDS, shardWindowDisabled: true }
    expect(readerBootPreloads(plan, options)).toEqual([])
  })

  it('every published chapter manifest names its chapters as the preload does', () => {
    const root = path.resolve(__dirname, '../../public/data/editions-chapters')
    for (const directory of fs.readdirSync(root)) {
      const file = path.join(root, directory, 'manifest.json')
      if (!fs.existsSync(file)) continue
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8')) as { chapters: Array<{ number: number; path: string }> }
      for (const chapter of manifest.chapters) expect(chapter.path, `${directory} ${chapter.number}`).toBe(editionShardPath(chapter.number))
    }
  })
})

describe('readerBootDeepLink', () => {
  const exceptions = readerBootPrimaryExceptions()

  it('opens what the app opens for every published book\'s chapter link, or guesses nothing', async () => {
    const { readerHandoffFromUrlParams } = await import('./labReaderHandoff')
    let resolved = 0
    for (const book of BOOKS) {
      for (const search of [`?book=${book.id}&chapter=2`, `?book=${book.id}&edition=original-en&chapter=1`]) {
        const boot = readerBootDeepLink(search, exceptions)
        if (!boot) continue
        const app = readerHandoffFromUrlParams(new URLSearchParams(search))
        expect(app, search).not.toBeNull()
        expect({ bookId: boot.bookId, primaryEditionKey: boot.primaryEditionKey, chapterNumber: boot.chapterNumber }, search)
          .toEqual({ bookId: app!.bookId, primaryEditionKey: app!.primaryEditionKey, chapterNumber: app!.savedPlace?.chapterNumber })
        resolved += 1
      }
    }
    for (const key of ['bsb-en', 'kjv-en', 'web-en', 'webc-en']) {
      const search = `?book=bible&edition=${key}&chapter=3`
      const boot = readerBootDeepLink(search, exceptions)
      const app = readerHandoffFromUrlParams(new URLSearchParams(search))
      expect(boot, search).toEqual({ bookId: 'bible', primaryEditionKey: app!.primaryEditionKey, chapterNumber: 3 })
    }
    // Nearly every book's default is Modern English; the table names the rest.
    expect(resolved).toBeGreaterThan(BOOKS.length)
    expect(exceptions.bible).toBe('bsb-en')
    expect(Object.keys(exceptions).length).toBeLessThan(BOOKS.length / 4)
  })

  it('leaves to the app what it cannot know exactly', () => {
    expect(readerBootDeepLink('?book=odyssey&chapter=3', exceptions)).toEqual({ bookId: 'odyssey', primaryEditionKey: 'original-en', chapterNumber: 3 })
    expect(readerBootDeepLink('?book=odyssey', exceptions)).toBeNull() // resumes the reader's own place
    expect(readerBootDeepLink('?book=odyssey&chapter=0', exceptions)).toBeNull()
    expect(readerBootDeepLink('?book=odyssey&chapter=x', exceptions)).toBeNull()
    expect(readerBootDeepLink('?book=odyssey&edition=modern-da&chapter=1', exceptions)).toBeNull()
    // No English original: a plain link preloads Modern English, a named edition is left to the app.
    expect(exceptions['master-and-margarita']).toBe('modern-en')
    expect(readerBootDeepLink('?book=master-and-margarita&chapter=2', exceptions)).toEqual({ bookId: 'master-and-margarita', primaryEditionKey: 'modern-en', chapterNumber: 2 })
    expect(readerBootDeepLink('?book=master-and-margarita&edition=original-en&chapter=1', exceptions)).toBeNull()
    // Pinocchio has no English original either (Tinct Modern English from the Italian, 10 Nov 2026).
    expect(exceptions['pinocchio']).toBe('modern-en')
    expect(readerBootDeepLink('?book=pinocchio&edition=original-en&chapter=1', exceptions)).toBeNull()
    expect(readerBootDeepLink('?book=odyssey&chapter=1&modern=1', exceptions)).toBeNull()
    expect(readerBootDeepLink('?heldBook=gilgamesh&book=gilgamesh&chapter=1', exceptions)).toBeNull()
    expect(readerBootDeepLink('?book=pd-abc&chapter=1', exceptions)).toBeNull()
    expect(readerBootDeepLink('?book=../x&chapter=1', exceptions)).toBeNull()
  })
})

describe('readerBootTheme', () => {
  const v2 = (phone: unknown, desktop: unknown) => JSON.stringify({ version: 2, shared: {}, phone: { theme: phone }, desktop: { theme: desktop } })

  it('resolves the stored theme when both layouts agree', () => {
    expect(readerBootTheme(v2('dark', 'dark'), false, false)).toBe('dark')
    expect(readerBootTheme(v2('book', 'book'), true, false)).toBe('book')
    expect(readerBootTheme(v2('system', 'dark'), true, false)).toBe('dark')
    expect(readerBootTheme(v2('system', 'system'), false, false)).toBe('light')
  })

  it('reads White, stored as Light on white paper, and nothing else as White', () => {
    const white = JSON.stringify({ version: 2, shared: {}, phone: { theme: 'light', paper: 'white' }, desktop: { theme: 'light', paper: 'white' } })
    expect(readerBootTheme(white, true, false)).toBe('white')
    expect(readerBootTheme(JSON.stringify({ version: 2, shared: {}, phone: { theme: 'light', paper: 'white' }, desktop: { theme: 'light' } }), false, false, 'desktop')).toBe('light')
    expect(readerBootTheme(JSON.stringify({ version: 2, shared: {}, phone: { theme: 'dark', paper: 'white' }, desktop: { theme: 'dark', paper: 'white' } }), false, false)).toBe('dark')
    expect(readerBootTheme(JSON.stringify({ theme: 'light', paper: 'white' }), true, false)).toBe('white')
  })

  // Light for a new reader, on a dark device too (Anders, 30 Nov 2026; was: follows the system).
  it('a new reader starts in Light, whatever the device', () => {
    expect(readerBootTheme(null, true, false)).toBe('light')
    expect(readerBootTheme(null, false, false)).toBe('light')
    expect(readerBootTheme(JSON.stringify({ fontSize: 1.2 }), true, false)).toBe('light')
  })

  it('a reader who chose System still follows the device', () => {
    expect(readerBootTheme(JSON.stringify({ theme: 'system' }), true, false)).toBe('dark')
    expect(readerBootTheme(JSON.stringify({ theme: 'system' }), false, false)).toBe('light')
  })

  it('reads the version 1 flat shape', () => {
    expect(readerBootTheme(JSON.stringify({ darkMode: true }), false, false)).toBe('dark')
    expect(readerBootTheme(JSON.stringify({ theme: 'book' }), true, false)).toBe('book')
  })

  it('with the layout known, takes that profile\'s theme (a dark phone and a light desktop no longer leave the first frame white)', () => {
    expect(readerBootTheme(v2('dark', 'light'), false, false, 'phone')).toBe('dark')
    expect(readerBootTheme(v2('dark', 'light'), false, false, 'desktop')).toBe('light')
    expect(readerBootTheme(v2('system', 'book'), true, false, 'phone')).toBe('dark')
    expect(readerBootTheme(v2('system', 'book'), true, false, 'desktop')).toBe('book')
    // Version 1 has one appearance: the profile changes nothing.
    expect(readerBootTheme(JSON.stringify({ theme: 'book' }), true, false, 'phone')).toBe('book')
    expect(readerBootTheme(v2('dark', 'light'), false, true, 'phone')).toBeNull()
  })

  it('picks the profile by the app\'s own surface rule', () => {
    expect(readerBootProfile({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', innerWidth: 980 })).toBe('phone')
    expect(readerBootProfile({ innerWidth: 390, maxTouchPoints: 5, screenWidth: 390 })).toBe('phone')
    expect(readerBootProfile({ innerWidth: 1440, maxTouchPoints: 0, screenWidth: 1440, matchMediaPhone: false })).toBe('desktop')
    expect(readerBootProfile({ innerWidth: 800, matchMediaPhone: true })).toBe('phone')
  })

  it('leaves the page alone when the answer depends on the layout, the prefs are unreadable, or on e-ink', () => {
    expect(readerBootTheme(v2('dark', 'light'), false, false)).toBeNull()
    expect(readerBootTheme('{', false, false)).toBeNull()
    expect(readerBootTheme(v2('dark', 'dark'), false, true)).toBeNull()
  })

  it('paints LabApp’s own paper colours', () => {
    expect(LAB_THEME_PAPER).toEqual({ light: '#ece7db', white: '#ffffff', book: '#e7dcc7', dark: '#171411' })
  })

  // The status bar of a home-screen app takes this colour, so it must be the
  // page's own paper, not a near match.
  it('matches the reader page’s paper in every theme', () => {
    const css = fs.readFileSync(path.join(__dirname, 'lab.css'), 'utf8')
    const paper = (selector: string) => css.match(new RegExp(`^${selector.replace(/\./g, '\\.')} \\{\\s*--lab-paper: (#[0-9a-f]{6});`, 'm'))?.[1]
    expect(paper('.lab')).toBe(LAB_THEME_PAPER.light)
    expect(paper('.lab.is-book-theme')).toBe(LAB_THEME_PAPER.book)
    expect(paper('.lab.is-white-theme')).toBe(LAB_THEME_PAPER.white)
    expect(paper('.lab.is-night')).toBe(LAB_THEME_PAPER.dark)
  })
})

describe('reading face and e-ink', () => {
  it('preloads Literata only for readers who read in it everywhere', () => {
    expect(readerBootUsesDefaultFace(null)).toBe(true)
    expect(readerBootUsesDefaultFace(JSON.stringify({ version: 2, shared: {}, phone: { fontFamily: null }, desktop: { fontFamily: 'literata' } }))).toBe(true)
    expect(readerBootUsesDefaultFace(JSON.stringify({ version: 2, shared: {}, phone: {}, desktop: { fontFamily: 'garamond' } }))).toBe(false)
    expect(readerBootUsesDefaultFace(JSON.stringify({ fontFamily: 'baskerville' }))).toBe(false)
  })

  it('names the regular Literata face of the font stylesheet', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../../public/fonts/tinct-fonts.css'), 'utf8')
    const face = css.match(/@font-face\s*{[^}]*}/g)!.find(block => block.includes(READER_BOOT_DEFAULT_FACE_URL))
    expect(face).toMatch(/font-family:\s*'Literata'/)
    expect(face).toMatch(/font-style:\s*normal/)
    expect(fs.existsSync(path.resolve(__dirname, '../../public', READER_BOOT_DEFAULT_FACE_URL.slice(1)))).toBe(true)
  })

  it('reads the e-ink profile as display-profile.js does', () => {
    expect(readerBootEink('', 'eink')).toBe(true)
    expect(readerBootEink('?eink=0', 'eink')).toBe(false)
    expect(readerBootEink('?eink=1', null)).toBe(true)
    expect(readerBootEink('', 'normal')).toBe(false)
  })

  // The Android app marks a known e-reader in its user agent (MainActivity.java); 30 Nov 2026.
  it('a known e-reader starts in e-ink until the reader chooses otherwise', () => {
    const boox = 'Mozilla/5.0 (Linux; Android 12; Go7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 TinctEink/1'
    expect(readerBootEink('', null, boox)).toBe(true)
    expect(readerBootEink('', 'normal', boox)).toBe(false)
    expect(readerBootEink('?eink=0', null, boox)).toBe(false)
    expect(readerBootEink('', null, 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36')).toBe(false)
  })
})

describe('readerBootMarginPreview (round 3)', () => {
  const placed = (key: string) => JSON.stringify({ books: { frankenstein: { bookId: 'frankenstein', primaryEditionKey: key } } })
  const urls = (key: string, id = 'frankenstein') => [`/data/editions/${id}-${key}.json?v=v1`, `/api/edition-patches?bookId=${id}&editionKey=${key}`]
  const at = (search: string, o: { sticky?: string; position?: string; prefs?: string } = {}, exceptions: Record<string, string> = {}) =>
    readerBootMarginPreview(search, key => ({ 'tinct:margin-preview': o.sticky, 'tinct-lab-position': o.position } as Record<string, string | undefined>)[key] ?? null, o.prefs ?? null, exceptions, 'v1')
  it('the edition the preview will read, only when the boot can be sure', () => {
    // The default is the original (Anders, 16 Dec 2026).
    expect(at('?book=frankenstein&margin=1')).toEqual(urls('original-en'))
    expect(at('?book=frankenstein', { sticky: '1' })).toEqual(urls('original-en'))
    expect(at('?book=frankenstein&margin=1', { position: placed('modern-en') })).toEqual(urls('modern-en'))
    expect(at('?book=frankenstein&margin=1', { prefs: JSON.stringify({ primaryEdition: 'original-en' }) })).toEqual(urls('original-en'))
    // Off: nothing.
    expect(at('?book=frankenstein')).toEqual([])
    expect(at('?book=frankenstein&margin=0', { sticky: '1' })).toEqual([])
    expect(at('?book=bible&margin=1', {}, readerBootPrimaryExceptions())).toEqual([])
    // A book whose default is not the original (no English original): the boot is not sure.
    expect(at('?book=master-and-margarita&margin=1', {}, readerBootPrimaryExceptions())).toEqual([])
    expect(at('?margin=1')).toEqual([])
    // In doubt: another chosen main edition, a book whose default is not the original, a place without a usable edition, unreadable storage.
    expect(at('?book=frankenstein&margin=1', { prefs: JSON.stringify({ version: 2, shared: { primaryEdition: 'modern-en' } }) })).toEqual([])
    expect(at('?book=x-book&margin=1', {}, { 'x-book': 'modern-en' })).toEqual([])
    expect(at('?book=frankenstein&margin=1', { position: placed('../x') })).toEqual([])
    expect(at('?book=frankenstein&margin=1', { position: JSON.stringify({ books: { frankenstein: {} } }) })).toEqual([])
    expect(at('?book=frankenstein&margin=1', { position: '{' })).toEqual([])
  })
})
