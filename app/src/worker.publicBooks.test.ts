// @vitest-environment jsdom
// jsdom only for the browser half of an import (the reader's converter); the Worker code under test uses no DOM.
import { describe, expect, it } from 'vitest'
import { crc32, deflateRawSync, gzipSync } from 'node:zlib'
import { epubToEdition } from './lab/userBook/epubEdition'
import {
  DOWNLOAD_TIMEOUT_MS,
  IMPORTS_PER_DAY,
  INDEX_KEY,
  MAX_EPUB_BYTES,
  botChallenge,
  downloadEpub,
  handlePublicBooks,
  handlePublicEditionData,
  parseChapters,
  publicCollection,
  runPublicCoverJobs,
  upsertIndexEntry,
  type PublicBooksDeps,
} from './worker/routes/publicBooks'
import { findWorkInStream, objectEnd, resetCatalogueLookupCache } from './worker/lib/publicBookCatalogue'
import { classifyByRules, classifyWork, eraOf, HOUSES, SHELVES } from './worker/lib/publicBookClassify'
import { documentLetters, epubSourceLetters, letters, verifyEditionAgainstSource } from './worker/lib/epubSource'
import { COVER_CLAIM_MS, XAI_IMAGE_MODEL, XAI_IMAGE_OPTIONS, coverContentType, coverPrompt, processCoverJobs, spineToneFromPixels } from './worker/lib/publicBookCovers'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { LIBRARY_HOUSES, LIBRARY_SHELVES } from './data/libraryTaxonomy'
import { allowedSourceUrl, displayTitle, gutenbergMirrorUrl, importEditions, importableWork, personName, publishedYear, type CatalogueWork } from '../public/lab/public-books.js'
import { WIKISOURCE_CONCURRENCY, setWikisourceSleepForTest } from './worker/lib/wikisourceEpub'

const USER = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'

/** A deflated EPUB (every entry but mimetype compressed) with real paragraphs. */
function zipFiles(files: Array<[string, string]>): Uint8Array {
  const enc = new TextEncoder(), locals: Buffer[] = [], centrals: Buffer[] = []
  let offset = 0
  for (const [name, content] of files) {
    const raw = enc.encode(content), nameB = enc.encode(name)
    const method = name === 'mimetype' ? 0 : 8
    const data = method ? deflateRawSync(raw) : Buffer.from(raw)
    const crc = crc32(raw) >>> 0
    const local = Buffer.alloc(30 + nameB.length)
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x800, 6); local.writeUInt16LE(method, 8)
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameB.length, 26)
    Buffer.from(nameB).copy(local, 30)
    const central = Buffer.alloc(46 + nameB.length)
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x800, 8); central.writeUInt16LE(method, 10)
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(nameB.length, 28)
    central.writeUInt32LE(offset, 42); Buffer.from(nameB).copy(central, 46)
    locals.push(local, data); centrals.push(central)
    offset += local.length + data.length
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16)
  return new Uint8Array(Buffer.concat([...locals, cd, end]))
}

const PARAGRAPHS = [
  ['It was a bright cold day in the old town, and the clocks were striking.', 'Mr. Gray walked to the river with his hat pulled low against the wind.', 'He had not seen his sister in eleven years, and he meant to change that tonight.'],
  ['The house on the hill stood dark; only one window held a lamp.', 'Margaret opened the door before he could knock, as if she had been waiting.', '“You came,” she said, and for a while neither of them said anything more.'],
]
function bookEpub(titles: [string, string] = ['Chapter One', 'Chapter Two']): Uint8Array {
  const doc = (title: string, paras: string[]) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h2>${title}</h2>${paras.map(p => `<p>${p.replace('Gray', '<i>Gray</i>').replace(/“|”/g, m => (m === '“' ? '&#8220;' : '&#8221;'))}</p>`).join('')}</body></html>`
  return zipFiles([
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
    ['OEBPS/content.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">x</dc:identifier><dc:title>The River House</dc:title><dc:creator>Ann Example</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="c2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>'],
    ['OEBPS/nav.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="c1.xhtml">${titles[0]}</a></li><li><a href="c2.xhtml">${titles[1]}</a></li></ol></nav></body></html>`],
    ['OEBPS/c1.xhtml', doc(titles[0], PARAGRAPHS[0])],
    ['OEBPS/c2.xhtml', doc(titles[1], PARAGRAPHS[1])],
  ])
}

const WORK: CatalogueWork = {
  id: 'pg:99999', title: 'The River House', language: ['en'], popularity: 10,
  authors: [{ name: 'Ann Example', birthYear: 1820, deathYear: 1890 }],
  subjects: ['Brothers and sisters -- Fiction', 'England -- Fiction'], bookshelves: ['Category: Novels', 'Category: British Literature'],
  firstPublishedYear: 1871,
  editions: [{ source: 'Gutenberg', sourceUrl: 'https://www.gutenberg.org/ebooks/99999', epubUrl: 'https://www.gutenberg.org/ebooks/99999.epub3.images', licence: 'PD' }],
}

/** An R2 stand-in with etags and conditional puts (onlyIf), like R2's. */
function fakeBucket() {
  const objects = new Map<string, { bytes: Uint8Array; etag: string; customMetadata: Record<string, string>; httpMetadata: R2HTTPMetadata }>()
  let version = 0
  const view = (key: string) => {
    const o = objects.get(key)!
    return { key, size: o.bytes.byteLength, etag: o.etag, uploaded: new Date(), customMetadata: o.customMetadata, httpMetadata: o.httpMetadata, body: new Response(o.bytes.slice()).body, arrayBuffer: async () => o.bytes.slice().buffer }
  }
  const bucket = {
    async put(key: string, value: string | Uint8Array, opts: R2PutOptions & { onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string } } = {}) {
      const current = objects.get(key)
      const cond = opts.onlyIf as { etagMatches?: string; etagDoesNotMatch?: string } | undefined
      if (cond?.etagMatches !== undefined && current?.etag !== cond.etagMatches) return null
      if (cond?.etagDoesNotMatch === '*' && current) return null
      const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value)
      objects.set(key, { bytes, etag: `e${++version}`, customMetadata: { ...(opts.customMetadata as Record<string, string> ?? {}) }, httpMetadata: (opts.httpMetadata ?? {}) as R2HTTPMetadata })
      return view(key)
    },
    async get(key: string) { return objects.has(key) ? view(key) : null },
    async head(key: string) { return objects.has(key) ? view(key) : null },
    async delete(keys: string | string[]) { for (const key of ([] as string[]).concat(keys)) objects.delete(key) },
    async list(opts: R2ListOptions = {}) {
      const keys = [...objects.keys()].filter(key => key.startsWith(opts.prefix ?? '')).sort().slice(0, opts.limit ?? 1000)
      return { objects: keys.map(view), truncated: false, delimitedPrefixes: [] }
    },
  }
  return { bucket: bucket as unknown as R2Bucket, objects }
}

function catalogueAssets(works: CatalogueWork[]) {
  const gz = gzipSync(Buffer.from(JSON.stringify({ version: 1, builtAt: 'x', works })))
  const requests: string[] = []
  return {
    requests,
    assets: { fetch: async (request: Request) => { requests.push(new URL(request.url).pathname); return new Response(new Uint8Array(gz)) } },
  }
}

function setup(options: { works?: CatalogueWork[]; epub?: Uint8Array; source?: typeof fetch; daily?: number; chooser?: PublicBooksDeps['chooser']; premium?: (userId: string) => boolean | null } = {}) {
  resetCatalogueLookupCache()
  const r2 = fakeBucket()
  const { assets, requests } = catalogueAssets(options.works ?? [WORK])
  const env = { AUDIO_BUCKET: r2.bucket, ASSETS: assets }
  const counts = new Map<string, number>()
  const locks = new Set<string>()
  const downloads: string[] = []
  const epub = options.epub ?? bookEpub()
  const deps: PublicBooksDeps = {
    verifyUser: async request => {
      const auth = request.headers.get('authorization')
      return auth === 'Bearer a' ? { id: USER } : auth === 'Bearer b' ? { id: OTHER } : null
    },
    checkRateLimit: async () => true,
    countDaily: async (key, limit) => { const n = (counts.get(key) ?? 0) + 1; counts.set(key, n); return n <= (options.daily ?? limit) },
    uncountDaily: async key => { counts.set(key, Math.max(0, (counts.get(key) ?? 0) - 1)) },
    acquireLock: async bookId => { if (locks.has(bookId)) return false; locks.add(bookId); return true },
    releaseLock: async bookId => { locks.delete(bookId) },
    premiumAccess: async userId => (options.premium ? options.premium(userId) : true),
    fetchSource: options.source ?? (async (url: string | URL | Request) => { downloads.push(String(url)); return new Response(epub, { headers: { 'content-length': String(epub.byteLength) } }) }) as typeof fetch,
    chooser: options.chooser ?? null,
  }
  const call = (path: string, init: RequestInit & { token?: string } = {}) => {
    const headers = new Headers(init.headers)
    if (init.token) headers.set('Authorization', `Bearer ${init.token}`)
    return handlePublicBooks(new Request(`https://tinct.app${path}`, { ...init, headers }), env, deps)
  }
  const prepare = (workId: string, token = 'a') => call('/api/public-books/import', { method: 'POST', token, body: JSON.stringify({ workId }) })
  /** The browser half: download the staged EPUB, convert it with the reader's converter, send the chapters. */
  const convertAndCommit = async (bookId: string, edit?: (chapters: Array<{ number: number; title: string; paragraphs: string[] }>) => void, token = 'a') => {
    const source = await call(`/api/public-books/import/${bookId}/source`, { token })
    expect(source.status).toBe(200)
    // As src/libraryAdd.ts converts: titles as the file writes them, for the Worker to check.
    const edition = await epubToEdition(new Uint8Array(await source.arrayBuffer()), { sourceTitles: true })
    edit?.(edition.chapters)
    return call(`/api/public-books/import/${bookId}/commit`, { method: 'POST', token, body: JSON.stringify({ chapters: edition.chapters }) })
  }
  return { r2, env, deps, call, prepare, convertAndCommit, counts, locks, downloads, requests }
}

describe('/api/public-books import', () => {
  it('imports a catalogue work: download, the reader converter, verification, then a shared book', async () => {
    const t = setup()
    const first = await t.prepare('pg:99999')
    expect(first.status).toBe(200)
    expect(await first.json()).toEqual({ status: 'convert', bookId: 'pd-pg-99999', source: '/api/public-books/import/pd-pg-99999/source' })
    expect(t.downloads).toEqual(['https://www.gutenberg.org/ebooks/99999.epub3.images'])
    const committed = await t.convertAndCommit('pd-pg-99999')
    expect(committed.status).toBe(201)
    const body = await committed.json() as { status: string; book: { id: string; title: string; author: string; editions: Array<{ key: string }> }; entry: { shelfIds: string[]; houseIds: string[]; public: { workId: string; sourceName: string }; readingStructure: { chapters: unknown[] } } }
    expect(body.status).toBe('imported')
    // Title and author are the catalogue's, not whatever the browser or the file says.
    expect(body.book).toMatchObject({ id: 'pd-pg-99999', title: 'The River House', author: 'Ann Example', editions: [{ key: 'original-en' }] })
    expect(body.entry.shelfIds).toEqual(['english-novels'])
    expect(body.entry.houseIds).toEqual(['novel'])
    expect(body.entry.public).toMatchObject({ workId: 'pg:99999', sourceName: 'Project Gutenberg' })
    expect(body.entry.readingStructure.chapters).toHaveLength(2)
    // Readable like any edition, listed in the index, staging gone, nobody's id stored.
    const edition = await handlePublicEditionData(new Request('https://tinct.app/data/editions/pd-pg-99999-original-en.json?v=1'), t.env)
    expect(edition?.status).toBe(200)
    const data = await edition!.json() as { chapters: Array<{ title: string; paragraphs: string[] }> }
    // Published in house style: "Chapter One" in the file reads "Chapter 1" (public/lab/chapter-title.js).
    expect(data.chapters.map(c => c.title)).toEqual(['Chapter 1', 'Chapter 2'])
    expect(data.chapters[0].paragraphs[1]).toBe('Mr. _Gray_ walked to the river with his hat pulled low against the wind.')
    const index = await (await t.call('/api/public-books')).json() as { books: Array<{ id: string }> }
    expect(index.books.map(b => b.id)).toEqual(['pd-pg-99999'])
    expect([...t.r2.objects.keys()].some(key => key.includes('staging'))).toBe(false)
    for (const [, object] of t.r2.objects) expect(new TextDecoder().decode(object.bytes)).not.toContain(USER)
    const one = await (await t.call('/api/public-books/pd-pg-99999')).json() as { book: { id: string } }
    expect(one.book.id).toBe('pd-pg-99999')
  })

  it('is idempotent: the same work again is the existing book, with no download and no quota', async () => {
    const t = setup()
    await t.prepare('pg:99999')
    await t.convertAndCommit('pd-pg-99999')
    const before = t.counts.get(`public-book-day:${OTHER}`) ?? 0
    const again = await t.prepare('pg:99999', 'b')
    expect(again.status).toBe(200)
    expect(await again.json()).toMatchObject({ status: 'exists', bookId: 'pd-pg-99999', book: { id: 'pd-pg-99999' } })
    expect(t.downloads).toHaveLength(1)
    expect(t.counts.get(`public-book-day:${OTHER}`) ?? 0).toBe(before)
    // A late commit for the same work answers with the book too.
    const late = await t.call('/api/public-books/import/pd-pg-99999/commit', { method: 'POST', token: 'b', body: '{}' })
    expect(await late.json()).toMatchObject({ status: 'exists' })
  })

  it('lets one import of a work run at a time (lock) and reuses a staged download', async () => {
    const t = setup()
    await t.prepare('pg:99999')
    t.locks.add('pd-pg-other')
    // Staged already: the second caller converts the same file, no second download.
    expect(await (await t.prepare('pg:99999', 'b')).json()).toMatchObject({ status: 'convert' })
    expect(t.downloads).toHaveLength(1)
    const t2 = setup()
    t2.locks.add('pd-pg-99999')
    const locked = await t2.prepare('pg:99999')
    expect(locked.status).toBe(409)
    expect(await locked.json()).toEqual({ error: 'in_progress' })
    expect(t2.downloads).toHaveLength(0)
  })

  it('limits imports per account per day', async () => {
    const works = Array.from({ length: IMPORTS_PER_DAY + 1 }, (_, i) => ({ ...WORK, id: `pg:${1000 + i}` }))
    const t = setup({ works })
    for (let i = 0; i < IMPORTS_PER_DAY; i++) expect((await t.prepare(`pg:${1000 + i}`)).status).toBe(200)
    const over = await t.prepare(`pg:${1000 + IMPORTS_PER_DAY}`)
    expect(over.status).toBe(429)
    expect(await over.json()).toMatchObject({ error: 'daily_limit' })
    // Another account still can.
    expect((await t.prepare(`pg:${1000 + IMPORTS_PER_DAY}`, 'b')).status).toBe(200)
  })

  it('needs a signed-in account for every import step; reading added books needs none', async () => {
    const t = setup()
    expect((await t.call('/api/public-books/import', { method: 'POST', body: '{"workId":"pg:99999"}' })).status).toBe(401)
    expect((await t.call('/api/public-books/import/pd-pg-99999/source')).status).toBe(401)
    expect((await t.call('/api/public-books/import/pd-pg-99999/commit', { method: 'POST', body: '{}' })).status).toBe(401)
    expect((await t.call('/api/public-books')).status).toBe(200)
    expect((await t.call('/api/public-books/pd-pg-1')).status).toBe(404)
  })

  it('is Premium only: a free account past its trial gets 402 at every step, before any count or download; Premium and trial add', async () => {
    // USER: Premium or in trial; OTHER: free past trial (lib/aiAllowance.ts hasPremiumAccess decides in the Worker).
    const t = setup({ premium: id => id === USER })
    expect((await t.prepare('pg:99999', 'b')).status).toBe(402)
    expect(await (await t.prepare('pg:99999', 'b')).json()).toEqual({ error: 'premium_required' })
    expect((await t.call('/api/public-books/import/pd-pg-99999/source', { token: 'b' })).status).toBe(402)
    expect((await t.call('/api/public-books/import/pd-pg-99999/commit', { method: 'POST', token: 'b', body: '{}' })).status).toBe(402)
    expect(t.downloads).toEqual([])
    expect([...t.counts.keys()]).toEqual([])
    expect(t.locks.size).toBe(0)
    expect(await (await t.call('/api/public-books/import/access', { token: 'b' })).json()).toEqual({ canAdd: false })
    expect(await (await t.call('/api/public-books/import/access', { token: 'a' })).json()).toEqual({ canAdd: true })
    expect((await t.call('/api/public-books/import/access')).status).toBe(401)
    // Premium (or trial) adds as before; the book it added stays readable for everyone, free accounts included.
    expect((await t.prepare('pg:99999', 'a')).status).toBe(200)
    expect((await t.convertAndCommit('pd-pg-99999')).status).toBe(201)
    expect((await t.call('/api/public-books/pd-pg-99999', { token: 'b' })).status).toBe(200)
    expect((await handlePublicEditionData(new Request('https://tinct.app/data/editions/pd-pg-99999-original-en.json'), t.env))?.status).toBe(200)
  })

  it('answers 503, never an import, when the account cannot be checked', async () => {
    const t = setup({ premium: () => null })
    expect((await t.prepare('pg:99999')).status).toBe(503)
    expect((await t.call('/api/public-books/import/access', { token: 'a' })).status).toBe(503)
    expect(t.downloads).toEqual([])
  })

  it('refuses works it cannot import: unknown, wrong language, no EPUB, a library off the allowlist', async () => {
    const works: CatalogueWork[] = [
      { ...WORK, id: 'pg:2', language: ['de'] },
      { ...WORK, id: 'pg:3', editions: [{ source: 'Gutenberg', epubUrl: null }] },
      { ...WORK, id: 'pg:4', editions: [{ source: 'Gutenberg', epubUrl: 'https://evil.example/book.epub' }] },
      { ...WORK, id: 'dbnl:x', editions: [{ source: 'DBNL', epubUrl: 'https://www.dbnl.org/x.epub' }] },
      { ...WORK, id: 'pg:5', editions: [{ source: 'Gutenberg', epubUrl: 'http://www.gutenberg.org/ebooks/5.epub' }] },
    ]
    const t = setup({ works })
    expect((await t.prepare('pg:1')).status).toBe(404)
    for (const id of ['pg:2', 'pg:3', 'pg:4', 'dbnl:x', 'pg:5']) expect((await t.prepare(id)).status, id).toBe(422)
    expect((await t.call('/api/public-books/import', { method: 'POST', token: 'a', body: '{"workId":"not a work"}' })).status).toBe(400)
    expect(t.downloads).toEqual([])
  })
})

describe('downloadEpub', () => {
  const epub = bookEpub()
  it('follows redirects only within the allowlist', async () => {
    const seen: string[] = []
    const fetchImpl = (async (url: string) => {
      seen.push(url)
      if (url.endsWith('.images')) return new Response(null, { status: 302, headers: { location: '/cache/epub/1/pg1-images-3.epub' } })
      return new Response(epub)
    }) as unknown as typeof fetch
    expect((await downloadEpub('Gutenberg', 'https://www.gutenberg.org/ebooks/1.epub3.images', fetchImpl)).byteLength).toBe(epub.byteLength)
    expect(seen).toEqual(['https://www.gutenberg.org/ebooks/1.epub3.images', 'https://www.gutenberg.org/cache/epub/1/pg1-images-3.epub'])
    const offList = (async () => new Response(null, { status: 302, headers: { location: 'https://evil.example/x.epub' } })) as unknown as typeof fetch
    await expect(downloadEpub('Gutenberg', 'https://www.gutenberg.org/ebooks/1.epub', offList)).rejects.toMatchObject({ code: 'source_not_allowed' })
    const loop = (async () => new Response(null, { status: 302, headers: { location: 'https://www.gutenberg.org/again' } })) as unknown as typeof fetch
    await expect(downloadEpub('Gutenberg', 'https://www.gutenberg.org/ebooks/1.epub', loop)).rejects.toMatchObject({ code: 'source_unavailable' })
  })

  it('retries a throttled or failing library once, and refuses an excluded library', async () => {
    let calls = 0
    const flaky = (async () => (++calls === 1 ? new Response('busy', { status: 429 }) : new Response(epub))) as unknown as typeof fetch
    expect((await downloadEpub('Gutenberg', 'https://www.gutenberg.org/a.epub', flaky)).byteLength).toBe(epub.byteLength)
    expect(calls).toBe(2)
    await expect(downloadEpub('TextGrid', 'https://textgridlab.org/1.0/aggregator/epub/textgrid:x.0', flaky)).rejects.toMatchObject({ code: 'source_not_allowed' })
  })

  it('refuses files over the size limit (declared or streamed), non-EPUBs and failed or hung sources', async () => {
    const declared = (async () => new Response('x', { headers: { 'content-length': String(MAX_EPUB_BYTES + 1) } })) as unknown as typeof fetch
    await expect(downloadEpub('Gutenberg', 'https://www.gutenberg.org/a.epub', declared)).rejects.toMatchObject({ code: 'source_too_large', status: 413 })
    const streamed = (async () => new Response(new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(4 * 1024 * 1024)) } }))) as unknown as typeof fetch
    await expect(downloadEpub('Gutenberg', 'https://www.gutenberg.org/a.epub', streamed)).rejects.toMatchObject({ code: 'source_too_large' })
    const html = (async () => new Response('<html>Not found</html>')) as unknown as typeof fetch
    await expect(downloadEpub('Gutenberg', 'https://www.gutenberg.org/a.epub', html)).rejects.toMatchObject({ code: 'not_epub' })
    const down = (async () => new Response('', { status: 503 })) as unknown as typeof fetch
    await expect(downloadEpub('Gutenberg', 'https://www.gutenberg.org/a.epub', down)).rejects.toMatchObject({ code: 'source_unavailable' })
    let signal: AbortSignal | undefined
    const hung = (async (_url: string, init: RequestInit) => { signal = init.signal ?? undefined; throw new DOMException('timed out', 'TimeoutError') }) as unknown as typeof fetch
    await expect(downloadEpub('Gutenberg', 'https://www.gutenberg.org/a.epub', hung)).rejects.toMatchObject({ code: 'source_unavailable' })
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(DOWNLOAD_TIMEOUT_MS).toBeLessThanOrEqual(60_000)
  })
})

describe('chapter titles of an added book', () => {
  it('are checked as the EPUB writes them, then published in house style: never ALL CAPS, never Roman numerals', async () => {
    const t = setup({ epub: bookEpub(['CHAPTER I—M. MYRIEL', 'CHAPTER V—MONSEIGNEUR BIENVENU MADE HIS CASSOCKS LAST TOO LONG']) })
    await t.prepare('pg:99999')
    const committed = await t.convertAndCommit('pd-pg-99999')
    expect(committed.status).toBe(201)
    const body = await committed.json() as { entry: { readingStructure: { chapters: Array<{ title: string }> } } }
    const titles = ['Chapter 1 — M. Myriel', 'Chapter 5 — Monseigneur Bienvenu Made His Cassocks Last Too Long']
    expect(body.entry.readingStructure.chapters.map(c => c.title)).toEqual(titles)
    const data = await (await handlePublicEditionData(new Request('https://tinct.app/data/editions/pd-pg-99999-original-en.json'), t.env))!.json() as { chapters: Array<{ title: string }> }
    // Not renamed "Section N": the check saw the file's own words.
    expect(data.chapters.map(c => c.title)).toEqual(titles)
  })

  it('are read together, and the printed contents is not published, even from an older converter', async () => {
    // Shaped like Seneca's Minor Dialogues (Gutenberg 64576): a printed CONTENTS, then headings sharing boilerplate.
    const heading = (ordinal: string, to: string, name: string) => `THE ${ordinal} BOOK OF THE DIALOGUES OF L. ANNAEUS SENECA, ADDRESSED TO ${to}. ${name}`
    const docs: Array<[string, string[]]> = [
      ['CONTENTS.', ['PAGE', 'Of Providence 1', 'Of Anger. I. 48', '" II. 76', 'Of Consolation. To Marcia 162']],
      [heading('FIRST', 'LUCILIUS', '“WHY, WHEN A PROVIDENCE EXISTS, ANY MISFORTUNES BEFALL GOOD MEN;” OR, “OF PROVIDENCE”'), PARAGRAPHS[0]],
      [heading('THIRD', 'NOVATUS', 'OF ANGER. Book I.'), PARAGRAPHS[1]],
      [heading('FOURTH', 'NOVATUS', 'OF ANGER. Book II.'), ['My first book, Novatus, had a more abundant subject: for carriages roll easily down hill.']],
      [heading('SIXTH', 'MARCIA', 'OF CONSOLATION.'), ['Did I not know, Marcia, that you have as little of a woman’s weakness of mind as of her other vices.']],
    ]
    const page = (title: string, paras: string[]) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>t</title></head><body><h2>${title}</h2>${paras.map(p => `<p>${p}</p>`).join('')}</body></html>`
    const epub = zipFiles([
      ['mimetype', 'application/epub+zip'],
      ['META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
      ['OEBPS/content.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">x</dc:identifier><dc:title>Minor Dialogues</dc:title><dc:creator>Seneca</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${docs.map((_, i) => `<item id="c${i}" href="c${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${docs.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>`],
      ['OEBPS/nav.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>${docs.map(([title], i) => `<li><a href="c${i}.xhtml">${title}</a></li>`).join('')}</ol></nav></body></html>`],
      ...docs.map(([title, paras], i): [string, string] => [`OEBPS/c${i}.xhtml`, page(title, paras)]),
    ])
    const t = setup({ epub })
    await t.prepare('pg:99999')
    // An older converter sent the printed contents as a chapter of its own.
    const committed = await t.convertAndCommit('pd-pg-99999', chapters => {
      if (!chapters.some(c => c.title === 'CONTENTS.')) chapters.unshift({ number: 0, title: 'CONTENTS.', paragraphs: docs[0][1] })
      chapters.forEach((c, i) => { c.number = i + 1 })
    })
    expect(committed.status).toBe(201)
    const data = await (await handlePublicEditionData(new Request('https://tinct.app/data/editions/pd-pg-99999-original-en.json'), t.env))!.json() as { chapters: Array<{ number: number; title: string; paragraphs: string[] }> }
    // One "Of Consolation" needs no addressee to tell it apart.
    expect(data.chapters.map(c => c.title)).toEqual(['Of Providence', 'Of Anger, Book 1', 'Of Anger, Book 2', 'Of Consolation'])
    expect(data.chapters.map(c => c.number)).toEqual([1, 2, 3, 4])
    expect(JSON.stringify(data)).not.toMatch(/Of Providence 1|PAGE/)
  })
})

describe('verification against the downloaded EPUB', () => {
  it('publishes only text the EPUB contains: an inserted paragraph is dropped, a rewritten book is refused', async () => {
    const t = setup()
    await t.prepare('pg:99999')
    const spam = await t.convertAndCommit('pd-pg-99999', chapters => { chapters[0].paragraphs.splice(1, 0, 'Buy cheap watches at example dot com today, best prices.'); chapters[1].title = 'Visit our shop' })
    expect(spam.status).toBe(201)
    const data = await (await handlePublicEditionData(new Request('https://tinct.app/data/editions/pd-pg-99999-original-en.json'), t.env))!.json() as { chapters: Array<{ title: string; paragraphs: string[] }> }
    expect(JSON.stringify(data)).not.toMatch(/watches|shop/)
    expect(data.chapters[1].title).toBe('Section 2')

    const t2 = setup()
    await t2.prepare('pg:99999')
    const rewritten = await t2.convertAndCommit('pd-pg-99999', chapters => { for (const c of chapters) c.paragraphs = c.paragraphs.map(() => 'Entirely different words that are not in the book at all.') })
    expect(rewritten.status).toBe(422)
    expect(await rewritten.json()).toEqual({ error: 'edition_mismatch' })
    expect(await t2.r2.bucket.head('public-books/pd-pg-99999/meta.json')).toBeNull()
  })

  it('compares letters only, so emphasis marks, entities and note numbers do not matter', async () => {
    expect(letters('Mr. _Gray_ walked—to the “river”, 1 2 3.')).toBe('mrgraywalkedtotheriver')
    expect(documentLetters('<head><title>t</title></head><p>Caf&eacute; &#8220;No&#x00EB;l&#8221;<sup>1</sup></p><script>evil()</script>')).toBe('cafenoel')
    const source = await epubSourceLetters(bookEpub())
    const ok = verifyEditionAgainstSource([{ number: 1, title: 'Chapter One', paragraphs: PARAGRAPHS[0] }], source)
    expect(ok).toMatchObject({ removedParagraphs: 0, renamedChapters: 0 })
  })

  it('rejects malformed or oversized chapter uploads', () => {
    expect(parseChapters({ chapters: [] })).toBeNull()
    expect(parseChapters({ chapters: [{ title: 'x', paragraphs: [1] }] })).toBeNull()
    expect(parseChapters({ chapters: [{ title: 'x', paragraphs: ['a'.repeat(60_001)] }] })).toBeNull()
    expect(parseChapters({ chapters: [{ title: '<b>x</b>', paragraphs: ['<img src=x>y'] }] })).toEqual([{ number: 1, title: 'bx/b', paragraphs: ['img src=xy'] }])
  })

  it('publishes a chapter’s own writer only when the source names them, and marks a collection', () => {
    const parsed = parseChapters({ chapters: [
      { title: 'Chapter One', paragraphs: PARAGRAPHS[0], author: ' <i>Jo</i>   Smith ' },
      { title: 'Chapter Two', paragraphs: ['x'], author: 42 },
    ] })!
    expect(parsed[0].author).toBe('iJo/i Smith')
    expect(parsed[1]).not.toHaveProperty('author')
    const source = letters(`${PARAGRAPHS[0].join(' ')} by Ann Lee`)
    const checked = verifyEditionAgainstSource([
      { number: 1, title: 'Chapter One', paragraphs: PARAGRAPHS[0], author: 'Ann Lee' },
      { number: 2, title: 'Chapter One', paragraphs: PARAGRAPHS[0], author: 'Someone Invented' },
    ], source)!
    expect(checked.chapters.map(chapter => chapter.author)).toEqual(['Ann Lee', undefined])
    expect(publicCollection({ authors: [{ name: 'Sam Kuypers' }] }, checked.chapters)).toBe(true)
    expect(publicCollection({ authors: [{ name: 'Sam Kuypers' }] }, [{ number: 1, title: 'x', paragraphs: [] }])).toBe(false)
    expect(publicCollection({ authors: [{ name: 'Karl Marx' }, { name: 'Friedrich Engels' }] }, [])).toBe(false)
    expect(publicCollection({ authors: [{ name: 'A B' }, { name: 'C D' }, { name: 'E F' }] }, [])).toBe(true)
    expect(publicCollection({ authors: [{ name: 'Various' }] }, [])).toBe(true)
  })
})

describe('catalogue lookup', () => {
  it('finds one work in the gzip stream without matching a longer id', async () => {
    const works = [{ ...WORK, id: 'pg:10', title: 'Ten {with braces} "and quotes"' }, { ...WORK, id: 'pg:1', title: 'One' }]
    const gz = gzipSync(Buffer.from(JSON.stringify({ version: 1, works })))
    const stream = () => new Response(new Uint8Array(gz)).body!
    expect((await findWorkInStream(stream(), 'pg:1'))?.title).toBe('One')
    expect((await findWorkInStream(stream(), 'pg:10'))?.title).toBe('Ten {with braces} "and quotes"')
    expect(await findWorkInStream(stream(), 'pg:2')).toBeNull()
    expect(objectEnd('{"a":"}"}', 0)).toBe(9)
  })
})

describe('classification rules', () => {
  const work = (patch: Partial<CatalogueWork>): CatalogueWork => ({ ...WORK, subjects: [], bookshelves: [], ...patch })
  it('places works on existing shelves from subjects, bookshelves, language and era', () => {
    expect(classifyByRules(work({ subjects: ['Detective and mystery stories'] }))).toMatchObject({ form: 'novel', shelfIds: ['detective-fiction'], houseIds: ['novel'], confidence: 'rule' })
    expect(classifyByRules(work({ subjects: ['Horror tales'] })).shelfIds).toEqual(['gothic-novels'])
    expect(classifyByRules(work({ subjects: ['Sea stories'] })).shelfIds).toEqual(['adventure'])
    expect(classifyByRules(work({ subjects: ['Fairy tales -- Germany'] }))).toMatchObject({ form: 'short-stories', shelfIds: ['folk-and-fairy-tales'], houseIds: ['novel'] })
    expect(classifyByRules(work({ subjects: ['Folklore -- Arab countries'], bookshelves: ['Short Stories'] }))).toMatchObject({ form: 'short-stories', shelfIds: ['folk-and-fairy-tales'] })
    expect(classifyByRules(work({ subjects: ['American fiction -- 19th century'] })).shelfIds).toEqual(['american-novels'])
    expect(classifyByRules(work({ subjects: ['Fiction'], firstPublishedYear: 1922 })).shelfIds).toEqual(['modernist-novels'])
    expect(classifyByRules(work({ subjects: ['Russia -- Fiction'] })).shelfIds).toEqual(['russian-novels'])
    expect(classifyByRules(work({ subjects: ['Greek drama (Tragedy)'], firstPublishedYear: -430 }))).toMatchObject({ form: 'drama', shelfIds: ['greek-tragedy'], era: 'antiquity' })
    expect(classifyByRules(work({ subjects: ['Comedies'], authors: [{ name: 'William Shakespeare' }], firstPublishedYear: 1600 })).shelfIds).toEqual(['shakespeare-comedy'])
    expect(classifyByRules(work({ subjects: ['Epic poetry, Greek'], firstPublishedYear: -700 })).shelfIds).toEqual(['ancient-epics'])
    expect(classifyByRules(work({ subjects: ['Philosophy, Ancient'], authors: [{ name: 'Plato' }], firstPublishedYear: -380 })).shelfIds).toEqual(['plato'])
    expect(classifyByRules(work({ subjects: ['Ethics'], firstPublishedYear: 1785 })).shelfIds).toEqual(['modern-philosophy'])
    expect(classifyByRules(work({ subjects: ['Political science'], bookshelves: ['Category: Politics'] })).houseIds).toEqual(['politics'])
    expect(classifyByRules(work({ subjects: ['United States. Constitution'] })).shelfIds).toEqual(['founding-docs'])
    expect(classifyByRules(work({ subjects: ['Bible -- Commentaries'] })).shelfIds).toEqual(['bible-and-devotion'])
    expect(classifyByRules(work({ subjects: ['Military art and science'] })).shelfIds).toEqual(['strategy'])
    expect(classifyByRules(work({ subjects: ['Greece -- History'], firstPublishedYear: -400 })).shelfIds).toEqual(['ancient-history'])
  })

  it('marks a work with no signal as low confidence, and only then asks the chooser (mocked: no AI in tests)', async () => {
    const bare = work({ firstPublishedYear: null, authors: [{ name: 'X' }] })
    expect(classifyByRules(bare)).toMatchObject({ confidence: 'low', shelfIds: ['english-novels'] })
    const asked: string[] = []
    const chooser = async (input: { title: string }) => { asked.push(input.title); return 'stoics' }
    expect(await classifyWork(bare, chooser)).toMatchObject({ confidence: 'ai', shelfIds: ['stoics'], houseIds: ['philosophy'], form: 'philosophy' })
    expect(await classifyWork(work({ subjects: ['Detective and mystery stories'] }), chooser)).toMatchObject({ confidence: 'rule' })
    expect(asked).toHaveLength(1)
    expect(await classifyWork(bare, async () => 'not-a-shelf')).toMatchObject({ confidence: 'low' })
    expect(await classifyWork(bare, async () => { throw new Error('down') })).toMatchObject({ confidence: 'low' })
  })

  it('uses the library taxonomy exactly (houses, shelves, eras)', () => {
    for (const [id, shelf] of Object.entries(SHELVES)) {
      expect(LIBRARY_SHELVES[id], id).toEqual({ title: shelf.title, sub: shelf.sub, hue: shelf.hue })
      expect(LIBRARY_HOUSES.find(house => house.id === shelf.house)?.shelves, id).toContain(id)
    }
    for (const [id, house] of Object.entries(HOUSES)) expect(LIBRARY_HOUSES.find(h => h.id === id)).toMatchObject({ title: house.title, sub: house.sub, hue: house.hue })
    expect([eraOf(-1), eraOf(800), eraOf(1600), eraOf(1850), eraOf(1920), eraOf(null)]).toEqual(['antiquity', 'medieval', 'early-modern', 'modern', 'contemporary', null])
  })
})

describe('index and covers', () => {
  it('never loses an entry when two imports update the index at once', async () => {
    const { bucket } = fakeBucket()
    const entry = (id: string) => ({ id } as unknown as Parameters<typeof upsertIndexEntry>[1])
    await Promise.all([upsertIndexEntry(bucket, entry('pd-pg-1')), upsertIndexEntry(bucket, entry('pd-pg-2')), upsertIndexEntry(bucket, entry('pd-pg-3'))])
    const index = JSON.parse(new TextDecoder().decode(new Uint8Array(await (await bucket.get(INDEX_KEY))!.arrayBuffer()))) as { books: Array<{ id: string }> }
    expect(index.books.map(b => b.id).sort()).toEqual(['pd-pg-1', 'pd-pg-2', 'pd-pg-3'])
  })

  it('queues painted covers only behind the switch, and stores the image bytes, not a provider URL (mocked xAI)', async () => {
    const t = setup()
    await t.prepare('pg:99999')
    await t.convertAndCommit('pd-pg-99999')
    expect([...t.r2.objects.keys()].some(key => key.includes('cover-jobs'))).toBe(false)
    expect(await runPublicCoverJobs(t.env, { limit: 5 })).toBeNull()

    const t2 = setup()
    const env = { ...t2.env, PUBLIC_BOOK_PAINTED_COVERS: '1', XAI_API_KEY: 'test-key' }
    const calls: Array<{ url: string; body: { prompt: string; response_format: string } }> = []
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
    const coverFetch = async (url: string, init: RequestInit) => { calls.push({ url, body: JSON.parse(String(init.body)) }); return Response.json({ data: [{ b64_json: Buffer.from(jpeg).toString('base64') }] }) }
    const background: Promise<unknown>[] = []
    const deps = { ...t2.deps, coverFetch, waitUntil: (p: Promise<unknown>) => { background.push(p) } }
    await handlePublicBooks(new Request('https://tinct.app/api/public-books/import', { method: 'POST', headers: { Authorization: 'Bearer a' }, body: '{"workId":"pg:99999"}' }), env, deps)
    const source = await handlePublicBooks(new Request('https://tinct.app/api/public-books/import/pd-pg-99999/source', { headers: { Authorization: 'Bearer a' } }), env, deps)
    const edition = await epubToEdition(new Uint8Array(await source.arrayBuffer()))
    await handlePublicBooks(new Request('https://tinct.app/api/public-books/import/pd-pg-99999/commit', { method: 'POST', headers: { Authorization: 'Bearer a' }, body: JSON.stringify({ chapters: edition.chapters }) }), env, deps)
    expect(t2.r2.objects.has('public-books/cover-jobs/pd-pg-99999.json')).toBe(true)
    // The import's own run (after its response) paints it; a cron run at the same moment does not paint it again.
    const cron = runPublicCoverJobs(env, { limit: 5, fetchImpl: coverFetch })
    expect(await Promise.all([...background, cron])).toEqual([{ painted: 1, failed: 0, queued: [] }, { painted: 0, failed: 0, queued: [] }])
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe('https://api.x.ai/v1/images/generations')
    expect(calls[0].body.response_format).toBe('b64_json')
    expect(calls[0].body.prompt).toContain("exact title 'THE RIVER HOUSE'")
    expect([...t2.r2.objects.get('public-books/pd-pg-99999/cover')!.bytes]).toEqual([...jpeg])
    const meta = await (await handlePublicBooks(new Request('https://tinct.app/api/public-books/pd-pg-99999'), env, deps)).json() as { entry: { art: { src: string } } }
    expect(meta.entry.art.src).toBe('/api/public-books/pd-pg-99999/cover')
    expect(coverPrompt({ title: 'Iliad', author: 'Homer', year: -750 })).toContain('750 BC')
  })
})

describe('painted covers: backfill, claims, spines and switches', () => {
  type Entry = Parameters<typeof upsertIndexEntry>[1]
  const entry = (id: string, patch: Record<string, unknown> = {}) => ({ id, title: `Book ${id}`, author: 'A. Writer', year: 1862, art: null, cover: { kind: 'generated', background: '#33241c', accent: '#e9dfc4' }, ...patch }) as unknown as Entry
  async function seeded(ids: string[], patches: Record<string, Record<string, unknown>> = {}) {
    const r2 = fakeBucket()
    for (const id of ids) {
      const e = entry(id, patches[id])
      await upsertIndexEntry(r2.bucket, e)
      await r2.bucket.put(`public-books/${id}/meta.json`, JSON.stringify({ version: 1, book: { id, title: e.title, author: e.author, coverColor: '#33241c', editions: [] }, entry: e, editionKey: 'original-en' }))
    }
    const env = { AUDIO_BUCKET: r2.bucket, ASSETS: { fetch: async () => new Response('') }, PUBLIC_BOOK_PAINTED_COVERS: '1' as string | undefined, XAI_API_KEY: 'test-key' as string | undefined }
    return { r2, env }
  }
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
  function painter() {
    const prompts: string[] = []
    const bodies: Array<Record<string, unknown>> = []
    const fetchImpl = async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>
      bodies.push(body); prompts.push(String(body.prompt))
      await new Promise(resolve => setTimeout(resolve, 5))
      return Response.json({ data: [{ b64_json: Buffer.from(jpeg).toString('base64') }] })
    }
    return { prompts, bodies, fetchImpl }
  }
  const jobKeys = (objects: Map<string, unknown>) => [...objects.keys()].filter(key => key.startsWith('public-books/cover-jobs/')).sort()
  const readEntry = async (bucket: R2Bucket, id: string) => (JSON.parse(new TextDecoder().decode(new Uint8Array(await (await bucket.get(INDEX_KEY))!.arrayBuffer()))) as { books: Array<{ id: string; art: { src: string } | null; cover: { background: string; spine?: string } }> }).books.find(b => b.id === id)!
  const spineTone = async () => '#262420'
  const failing = async () => new Response('busy', { status: 503 })

  it('backfills books added while the switch was off: idempotent, within the per-run limit, skipping painted, queued and given-up books', async () => {
    const ids = ['pd-pg-1', 'pd-pg-2', 'pd-pg-3', 'pd-pg-4', 'pd-pg-5', 'pd-pg-6', 'pd-pg-7', 'pd-pg-8']
    const { r2, env } = await seeded(ids, { 'pd-pg-2': { art: { src: '/api/public-books/pd-pg-2/cover', srcSet: '' } } })
    await r2.bucket.put('public-books/cover-jobs/pd-pg-3.json', JSON.stringify({ bookId: 'pd-pg-3', title: 'x', author: '', year: null, queuedAt: 'then', attempts: 0, claimedUntil: Date.now() + 60_000 }))
    await r2.bucket.put('public-books/pd-pg-5/cover-gave-up', 'then')
    // A registry book in the index is never a candidate.
    await upsertIndexEntry(r2.bucket, entry('frankenstein'))
    const first = await runPublicCoverJobs(env, { limit: 3, backfill: true, budgetMs: 0, fetchImpl: failing, spineTone })
    expect(first!.queued).toEqual(['pd-pg-1', 'pd-pg-4', 'pd-pg-6'])
    // The job already queued for pd-pg-3 is the same job, never reset.
    expect(JSON.parse(new TextDecoder().decode(r2.objects.get('public-books/cover-jobs/pd-pg-3.json')!.bytes)).queuedAt).toBe('then')
    const second = await runPublicCoverJobs(env, { limit: 3, backfill: true, budgetMs: 0, fetchImpl: failing, spineTone })
    expect(second!.queued).toEqual(['pd-pg-7', 'pd-pg-8'])
    const third = await runPublicCoverJobs(env, { limit: 3, backfill: true, budgetMs: 0, fetchImpl: failing, spineTone })
    expect(third!.queued).toEqual([])
    expect(jobKeys(r2.objects)).toEqual(['pd-pg-1', 'pd-pg-3', 'pd-pg-4', 'pd-pg-6', 'pd-pg-7', 'pd-pg-8'].map(id => `public-books/cover-jobs/${id}.json`))
  })

  it('is off without the switch or the key', async () => {
    const { env } = await seeded(['pd-pg-1'])
    expect(await runPublicCoverJobs({ ...env, PUBLIC_BOOK_PAINTED_COVERS: undefined }, { limit: 5, backfill: true })).toBeNull()
    expect(await runPublicCoverJobs({ ...env, XAI_API_KEY: undefined }, { limit: 5, backfill: true })).toBeNull()
  })

  it('paints each book once, with the current model, and saves the spine tone with the book record', async () => {
    const { r2, env } = await seeded(['pd-pg-1', 'pd-pg-2'], { 'pd-pg-2': { art: { src: '/x', srcSet: '' } } })
    const { prompts, bodies, fetchImpl } = painter()
    expect(await runPublicCoverJobs(env, { limit: 5, backfill: true, fetchImpl, spineTone })).toEqual({ painted: 1, failed: 0, queued: ['pd-pg-1'] })
    expect(await runPublicCoverJobs(env, { limit: 5, backfill: true, fetchImpl, spineTone })).toEqual({ painted: 0, failed: 0, queued: [] })
    expect(prompts).toHaveLength(1)
    expect(bodies[0]).toMatchObject({ model: 'grok-imagine-image-2.0', response_format: 'b64_json', aspect_ratio: '2:3', resolution: '1k', n: 1 })
    const painted = await readEntry(r2.bucket, 'pd-pg-1')
    expect(painted.art!.src).toBe('/api/public-books/pd-pg-1/cover')
    expect(painted.cover).toMatchObject({ spine: '#262420', background: '#262420' })
    const meta = JSON.parse(new TextDecoder().decode(r2.objects.get('public-books/pd-pg-1/meta.json')!.bytes))
    expect(meta.book.coverColor).toBe('#262420')
    expect(meta.entry.cover.spine).toBe('#262420')
    expect(jobKeys(r2.objects)).toEqual([])
  })

  it('never paints one book twice: concurrent runs claim the job, a claimed job is left alone, a stored painting ends the job', async () => {
    const { r2, env } = await seeded(['pd-pg-1'])
    const { prompts, fetchImpl } = painter()
    await runPublicCoverJobs(env, { limit: 5, backfill: true, fetchImpl: failing, spineTone })
    expect(jobKeys(r2.objects)).toEqual(['public-books/cover-jobs/pd-pg-1.json'])
    const results = await Promise.all([1, 2, 3].map(() => runPublicCoverJobs(env, { limit: 5, backfill: true, fetchImpl, spineTone })))
    expect(results.reduce((sum, r) => sum + r!.painted, 0)).toBe(1)
    expect(prompts).toHaveLength(1)

    // Another runner holds the job: nothing is painted until its claim lapses.
    const t = await seeded(['pd-pg-9'])
    let clock = 1_000_000
    await t.r2.bucket.put('public-books/cover-jobs/pd-pg-9.json', JSON.stringify({ bookId: 'pd-pg-9', title: 'x', author: '', year: null, queuedAt: 'then', attempts: 0, claimedUntil: clock + 1000 }))
    const second = painter()
    expect(await runPublicCoverJobs(t.env, { limit: 5, fetchImpl: second.fetchImpl, spineTone, now: () => clock })).toMatchObject({ painted: 0 })
    clock += COVER_CLAIM_MS
    expect(await runPublicCoverJobs(t.env, { limit: 5, fetchImpl: second.fetchImpl, spineTone, now: () => clock })).toMatchObject({ painted: 1 })
    expect(second.prompts).toHaveLength(1)

    // A job for a book whose painting is already stored is dropped without a request.
    const t3 = await seeded(['pd-pg-7'])
    await t3.r2.bucket.put('public-books/pd-pg-7/cover', jpeg)
    await t3.r2.bucket.put('public-books/cover-jobs/pd-pg-7.json', JSON.stringify({ bookId: 'pd-pg-7', title: 'x', author: '', year: null, queuedAt: 'then', attempts: 0 }))
    const third = painter()
    expect(await processCoverJobs(t3.r2.bucket, { apiKey: 'k', limit: 5, fetchImpl: third.fetchImpl, onPainted: async () => {} })).toEqual({ painted: 0, failed: 0 })
    expect(third.prompts).toHaveLength(0)
    expect(jobKeys(t3.r2.objects)).toEqual([])
  })

  it('links a stored painting that was never linked, without painting again', async () => {
    const { r2, env } = await seeded(['pd-pg-4'])
    await r2.bucket.put('public-books/pd-pg-4/cover', jpeg)
    const { prompts, fetchImpl } = painter()
    // Its edge cannot be read here: the spine falls back to a dark neutral, never the import's random tone.
    expect(await runPublicCoverJobs(env, { limit: 5, backfill: true, fetchImpl, spineTone: async () => null })).toEqual({ painted: 0, failed: 0, queued: [] })
    expect(prompts).toHaveLength(0)
    const linked = await readEntry(r2.bucket, 'pd-pg-4')
    expect(linked.art!.src).toBe('/api/public-books/pd-pg-4/cover')
    expect(linked.cover).toMatchObject({ spine: '#26241f', background: '#26241f' })
  })

  it('gives up after three failed attempts, and the backfill does not queue the book again', async () => {
    const { r2, env } = await seeded(['pd-pg-5'])
    for (let i = 0; i < 3; i++) await runPublicCoverJobs(env, { limit: 5, backfill: true, fetchImpl: failing, spineTone })
    expect(r2.objects.has('public-books/pd-pg-5/cover-gave-up')).toBe(true)
    expect(jobKeys(r2.objects)).toEqual([])
    expect((await runPublicCoverJobs(env, { limit: 5, backfill: true, fetchImpl: failing, spineTone }))!.queued).toEqual([])
  })

  it('stops starting paintings when the time budget is spent', async () => {
    const { env } = await seeded(['pd-pg-1', 'pd-pg-2'])
    let clock = 0
    const calls: string[] = []
    const fetchImpl = async () => { calls.push('x'); clock += 20_000; return Response.json({ data: [{ b64_json: Buffer.from(jpeg).toString('base64') }] }) }
    expect(await runPublicCoverJobs(env, { limit: 5, backfill: true, budgetMs: 15_000, fetchImpl, spineTone, now: () => clock })).toMatchObject({ painted: 1, queued: ['pd-pg-1', 'pd-pg-2'] })
    expect(calls).toHaveLength(1)
  })

  it('chooses a dark spine tone from the painting’s left edge', () => {
    const pixels = (rgb: [number, number, number], alpha = 255) => new Uint8Array(Array.from({ length: 16 }, () => [...rgb, alpha]).flat())
    const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
    const lightness = (hex: string) => { const n = channels(hex).map(v => v / 255); return (Math.max(...n) + Math.min(...n)) / 2 }
    // Les Misérables' painted edge (near-black, warm) stays a near-black warm tone.
    const lesMis = spineToneFromPixels(pixels([22, 20, 17]))!
    expect(lightness(lesMis)).toBeGreaterThanOrEqual(0.09)
    expect(lightness(lesMis)).toBeLessThanOrEqual(0.27)
    expect(channels(lesMis)[0]).toBeGreaterThanOrEqual(channels(lesMis)[2])
    // A bright red edge becomes a deep red, never a bright one.
    const red = spineToneFromPixels(pixels([220, 40, 30]))!
    expect(lightness(red)).toBeLessThanOrEqual(0.27)
    const [r, g, b] = channels(red)
    expect(r).toBeGreaterThan(g)
    expect(r).toBeGreaterThan(b)
    // A pale sky edge becomes a dark blue.
    const sky = spineToneFromPixels(pixels([170, 200, 235]))!
    expect(lightness(sky)).toBeLessThanOrEqual(0.27)
    expect(channels(sky)[2]).toBeGreaterThan(channels(sky)[0])
    expect(spineToneFromPixels(pixels([0, 0, 0], 0))).toBeNull()
    expect(spineToneFromPixels(new Uint8Array())).toBeNull()
  })

  it('asks for the current model in the series shape and accepts JPEG, PNG and WebP', () => {
    expect(XAI_IMAGE_MODEL).toBe('grok-imagine-image-2.0')
    expect(XAI_IMAGE_OPTIONS).toEqual({ aspect_ratio: '2:3', resolution: '1k' })
    expect(coverContentType(jpeg)).toBe('image/jpeg')
    expect(coverContentType(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe('image/png')
    expect(coverContentType(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('image/webp')
  })

  it('switches: Modern English and painted covers on in wrangler.jsonc, AI classification left off; Modern English for everyone, Add to Tinct is for signed-in readers', async () => {
    // jsdom gives import.meta.url no file scheme here; vitest runs from app/.
    const source = readFileSync(resolve(process.cwd(), 'wrangler.jsonc'), 'utf8')
    const config = JSON.parse(source.split('\n').filter(line => !/^\s*\/\//.test(line)).join('\n')) as { vars: Record<string, string>; triggers: { crons: string[] } }
    expect(config.vars.PUBLIC_BOOK_MODERN_EDITIONS).toBe('1')
    expect(config.vars.PUBLIC_BOOK_PAINTED_COVERS).toBe('1')
    expect(config.vars.PUBLIC_BOOK_AI_CLASSIFY).toBeUndefined()
    expect(config.triggers.crons).toContain('*/10 * * * *')
    const client = await import('../public/lab/public-books.js')
    expect(client.MODERN_EDITIONS_FOR_EVERYONE).toBe(true)
    expect('ADD_TO_TINCT_FOR_EVERYONE' in client).toBe(false) // a signed-in gate, not a switch
    const store = (internal: boolean) => ({ getItem: (key: string) => (internal && key === 'tinct:internal' ? '1' : null), setItem: () => {}, removeItem: () => {} })
    expect(client.modernEditionsEnabled(store(false))).toBe(true)
    expect(client.modernEditionsEnabled(store(true))).toBe(true)
    expect(client.addToTinctEnabled(store(false), false)).toBe(false)
    // Signed-in readers get Add to Tinct; Modern English is for every device (Anders, 2026-10-08).
    expect(client.addToTinctEnabled(store(false), true)).toBe(true)
  })
})

// ===== QA 2026-10-08: sources, the bot check, sizes, languages, metadata =====

describe('where an added book is downloaded from (QA 2026-10-08)', () => {
  const VANITY_WS: CatalogueWork = {
    ...WORK, id: 'pg:599', title: 'Vanity Fair', firstPublishedYear: 1848,
    editions: [{ source: 'Wikisource', sourceUrl: 'https://en.wikisource.org/wiki/Vanity_Fair_(Thackeray)', epubUrl: 'https://ws-export.wmcloud.org/?format=epub&lang=en&page=Vanity_Fair_%28Thackeray%29', licence: 'CC BY-SA 4.0' }],
  }
  const LUCILIUS: CatalogueWork = {
    ...WORK, id: 'ws:en:Q97452599', title: 'Moral letters to Lucilius', authors: [{ name: 'Seneca', deathYear: 65 }], firstPublishedYear: 1917,
    editions: [{ source: 'Wikisource', sourceUrl: 'https://en.wikisource.org/wiki/Moral_letters_to_Lucilius', epubUrl: 'https://ws-export.wmcloud.org/?format=epub&lang=en&page=Moral_letters_to_Lucilius', licence: 'CC BY-SA 4.0' }],
  }
  const BLEAK_FR: CatalogueWork = {
    ...WORK, id: 'pg:1023', title: 'Bleak-House',
    editions: [{ source: 'Wikisource', sourceUrl: 'https://fr.wikisource.org/wiki/Bleak-House', epubUrl: 'https://ws-export.wmcloud.org/?format=epub&lang=fr&page=Bleak-House', licence: 'CC BY-SA 4.0' }],
  }
  const WS_FR_ONLY: CatalogueWork = { ...BLEAK_FR, id: 'ws:fr:Q1', title: 'Le Rouge et le Noir' }
  /** ws-export's answer to the Worker, as QA saw it. */
  const ANUBIS = '<!doctype html><html lang="en"><head><title>Making sure you&#39;re not a bot!</title></head><body><h1>Making sure you&#39;re not a bot!</h1><p>Protected by Anubis From Techaro.</p></body></html>'

  /** The Wikisource API: a contents page linking its letters (and furniture to leave out), then each letter. Anything else: the bot check. */
  function wikisource(calls: string[], options: { throttleFirst?: boolean } = {}) {
    let throttled = !options.throttleFirst
    return (async (input: string | URL | Request) => {
      const url = new URL(String(input))
      calls.push(url.hostname === 'en.wikisource.org' ? `api:${url.searchParams.get('page')}` : String(input))
      if (url.hostname !== 'en.wikisource.org') return new Response(ANUBIS, { headers: { 'content-type': 'text/html' } })
      if (!throttled) { throttled = true; return new Response('You are making too many requests', { status: 429, headers: { 'retry-after': '1' } }) }
      const page = url.searchParams.get('page')!
      const header = (section: string) => `<div class="ws-header wst-header ws-noexport noprint"><div class="headertemplate"><a href="/wiki/Moral_letters_to_Lucilius/Letter_0">Previous</a><div class="header-section-text">${section}</div></div></div><div class="ws-noexport" id="ws-data"><span id="ws-title">Moral letters</span></div>`
      const text = page === 'Moral letters to Lucilius'
        ? `<div class="mw-parser-output">${header('')}<ul><li><a href="/wiki/Moral_letters_to_Lucilius/Letter_1" title="x">Letter 1</a></li><li><a href="/wiki/Moral_letters_to_Lucilius/Letter_2">Letter 2</a></li><li><a href="/wiki/Author:Seneca">Seneca</a></li></ul></div>`
        : page.endsWith('Letter 1')
          ? `<div class="mw-parser-output">${header('Letter 1. On saving time')}<span class="pagenum ws-pagenum" id="27">27</span><p>${PARAGRAPHS[0][0]}<sup class="reference"><a href="#cite_note-1">[1]</a></sup></p><p>${PARAGRAPHS[0][1]}</p><p>${PARAGRAPHS[0][2]}</p><figure><img src="//upload.wikimedia.org/x.png"/></figure></div>`
          : `<div class="mw-parser-output">${header('Letter 2. On discursiveness in reading')}<p>${PARAGRAPHS[1][0]}</p><p>${PARAGRAPHS[1][1]}</p><p>${PARAGRAPHS[1][2]}</p><style>.x{color:red}</style></div>`
      return Response.json({ parse: { title: page, text } })
    }) as unknown as typeof fetch
  }

  it('a Gutenberg work the catalogue lists under Wikisource (Vanity Fair, pg:599) downloads from Gutenberg and credits it', async () => {
    const t = setup({ works: [VANITY_WS] })
    expect((await t.prepare('pg:599')).status).toBe(200)
    expect(t.downloads).toEqual(['https://www.gutenberg.org/ebooks/599.epub3.images'])
    const body = await (await t.convertAndCommit('pd-pg-599')).json() as { entry: { public: { source: string; sourceName: string; sourceUrl: string; licence: string }; summary: string } }
    expect(body.entry.public).toMatchObject({ source: 'Gutenberg', sourceName: 'Project Gutenberg', sourceUrl: 'https://www.gutenberg.org/ebooks/599', licence: 'Public domain' })
    expect(body.entry.summary).toBe('Public-domain text from Project Gutenberg.')
  })

  it('a Wikisource-only work is built from the wiki\'s own API, never from ws-export, and credits Wikisource under its licence', async () => {
    const calls: string[] = []
    const t = setup({ works: [LUCILIUS], source: wikisource(calls) })
    const first = await t.prepare('ws:en:Q97452599')
    expect(first.status).toBe(200)
    const { bookId } = await first.json() as { bookId: string }
    expect(calls).toEqual(['api:Moral letters to Lucilius', 'api:Moral letters to Lucilius/Letter 1', 'api:Moral letters to Lucilius/Letter 2'])
    const done = await t.convertAndCommit(bookId)
    expect(done.status).toBe(201)
    const body = await done.json() as { entry: { public: { source: string; licence: string }; summary: string } }
    expect(body.entry.public).toMatchObject({ source: 'Wikisource', licence: 'CC BY-SA 4.0' })
    expect(body.entry.summary).toBe('Text from Wikisource, CC BY-SA 4.0.')
    const edition = await (await handlePublicEditionData(new Request(`https://tinct.app/data/editions/${bookId}-original-en.json`), t.env))!.json() as { chapters: Array<{ title: string; paragraphs: string[] }> }
    expect(edition.chapters.map(chapter => chapter.title)).toEqual(['Letter 1. On saving time', 'Letter 2. On discursiveness in reading'])
    // Wikisource's furniture (header, page numbers, note markers, pictures, styles) is not the book.
    expect(edition.chapters[1].paragraphs).toEqual(PARAGRAPHS[1])
    expect(JSON.stringify(edition)).not.toMatch(/Previous|\b27\b|\[1\]|color:red|Moral letters/)
  })

  it('waits as Wikimedia asks when its API answers 429 (Retry-After), then reads on', async () => {
    const waits: number[] = []
    setWikisourceSleepForTest(async ms => { waits.push(ms) })
    try {
      const calls: string[] = []
      const t = setup({ works: [LUCILIUS], source: wikisource(calls, { throttleFirst: true }) })
      expect((await t.prepare('ws:en:Q97452599')).status).toBe(200)
      expect(waits[0]).toBe(1000)
      expect(calls[0]).toBe(calls[1])
      expect(WIKISOURCE_CONCURRENCY).toBeLessThanOrEqual(3)
    } finally { setWikisourceSleepForTest(null) }
  })

  it('a bot check instead of the book is told apart (source_blocked), never taken for an EPUB', async () => {
    const challenge = (async () => new Response(ANUBIS, { headers: { 'content-type': 'text/html' } })) as unknown as typeof fetch
    await expect(downloadEpub('Gutenberg', 'https://www.gutenberg.org/ebooks/1.epub3.images', challenge)).rejects.toMatchObject({ code: 'source_blocked', status: 503 })
    expect(botChallenge(new TextEncoder().encode(ANUBIS))).toBe(true)
    expect(botChallenge(new TextEncoder().encode('<html>Not found</html>'))).toBe(false)
    const t = setup({ source: challenge })
    const answer = await t.prepare('pg:99999')
    expect(answer.status).toBe(503)
    expect(await answer.json()).toEqual({ error: 'source_blocked' })
  })

  it('an EPUB too large with its pictures is taken without them (Gutenberg\'s no-images file); too large without them is source_too_large', async () => {
    const epub = bookEpub()
    const seen: string[] = []
    const big = (async (url: string) => { seen.push(url); return url.endsWith('.images') ? new Response('x', { headers: { 'content-length': String(MAX_EPUB_BYTES + 1) } }) : new Response(epub) }) as unknown as typeof fetch
    const t = setup({ source: big })
    expect((await t.prepare('pg:99999')).status).toBe(200)
    expect(seen).toEqual(['https://www.gutenberg.org/ebooks/99999.epub3.images', 'https://www.gutenberg.org/ebooks/99999.epub.noimages'])
    expect((await t.convertAndCommit('pd-pg-99999')).status).toBe(201)
    const huge = (async () => new Response('x', { headers: { 'content-length': String(MAX_EPUB_BYTES + 1) } })) as unknown as typeof fetch
    const refused = await setup({ source: huge }).prepare('pg:99999')
    expect(refused.status).toBe(413)
    expect(await refused.json()).toEqual({ error: 'source_too_large' })
  })

  it('a Wikisource page in another language is never imported as English: a Gutenberg work uses Gutenberg, a Wikisource-only one is not offered', async () => {
    expect(importEditions(BLEAK_FR).map(edition => edition.source)).toEqual(['Gutenberg'])
    expect(importableWork(BLEAK_FR)).toBe(true)
    expect(importEditions(WS_FR_ONLY)).toEqual([])
    expect(importableWork(WS_FR_ONLY)).toBe(false)
    const t = setup({ works: [WS_FR_ONLY] })
    expect((await t.prepare('ws:fr:Q1')).status).toBe(422)
    expect(t.downloads).toEqual([])
  })

  it('the catalogue build picks Gutenberg\'s EPUB first and never a wrong-language Wikisource download', async () => {
    const { slimWork } = await import('../../addbooks/web/scripts/catalog.mjs') as { slimWork: (work: unknown) => CatalogueWork }
    const gutenberg = { source: 'Gutenberg', sourceUrl: 'https://www.gutenberg.org/ebooks/1023', epubUrl: 'https://www.gutenberg.org/ebooks/1023.epub3.images' }
    expect(slimWork({ ...BLEAK_FR, editions: [...BLEAK_FR.editions, gutenberg] }).editions[0]).toMatchObject({ source: 'Gutenberg', epubUrl: gutenberg.epubUrl })
    expect(slimWork({ ...VANITY_WS, editions: [...VANITY_WS.editions, { ...gutenberg, epubUrl: 'https://www.gutenberg.org/ebooks/599.epub3.images' }] }).editions[0].source).toBe('Gutenberg')
    expect(slimWork(WS_FR_ONLY).editions[0]).toMatchObject({ source: 'Wikisource', epubUrl: null })
    expect(slimWork(LUCILIUS).editions[0].epubUrl).toBe(LUCILIUS.editions[0].epubUrl)
  })
})

describe('an added book\'s metadata (QA 2026-10-08)', () => {
  it('title case for a sentence-case English title; the library\'s own capitals kept', () => {
    expect(displayTitle('The three musketeers', ['en'])).toBe('The Three Musketeers')
    expect(displayTitle('The man in the iron mask', ['en'])).toBe('The Man in the Iron Mask')
    expect(displayTitle('A journey to Paris', ['en'])).toBe('A journey to Paris')
    expect(displayTitle("A Doll's House", ['en'])).toBe("A Doll's House")
    expect(displayTitle('Clarissa Harlowe; or the history of a young lady — Volume 1', ['en'])).toBe('Clarissa Harlowe; or the history of a young lady — Volume 1')
    expect(displayTitle('Les trois mousquetaires', ['fr'])).toBe('Les trois mousquetaires')
  })

  it('names without Gutenberg\'s spelled-out initials', () => {
    expect(personName('R. Farquharson (Robert Farquharson) Sharp')).toBe('Robert Farquharson Sharp')
    expect(personName('R. H. M. (Robert Harvey Monro) Elwes')).toBe('Robert Harvey Monro Elwes')
    expect(personName('C. J. (Charles James) Hogarth')).toBe('Charles James Hogarth')
    expect(personName('Alphonse (de) Lamartine')).toBe('Alphonse (de) Lamartine')
    expect(personName('Constance Garnett')).toBe('Constance Garnett')
  })

  it('a year only when it can be the first publication: none after the author died, never an estimate', () => {
    expect(publishedYear({ firstPublishedYear: 1923, authors: [{ name: 'Henrik Ibsen', deathYear: 1906 }] })).toBeNull()
    expect(publishedYear({ firstPublishedYear: 1848, authors: [{ name: 'Thackeray', deathYear: 1863 }] })).toBe(1848)
    expect(publishedYear({ authors: [{ name: 'Alexandre Dumas', deathYear: 1870 }] })).toBeNull()
  })

  it('A Doll\'s House and The Three Musketeers as added: no wrong year, a title-cased title, the translator\'s full name', async () => {
    const DOLL: CatalogueWork = { ...WORK, id: 'pg:2542', title: "A Doll's House", firstPublishedYear: 1923, authors: [{ name: 'Henrik Ibsen', birthYear: 1828, deathYear: 1906 }], translators: [{ name: 'R. Farquharson (Robert Farquharson) Sharp' }], editions: [{ source: 'Gutenberg', sourceUrl: 'https://www.gutenberg.org/ebooks/2542', epubUrl: 'https://www.gutenberg.org/ebooks/2542.epub3.images', licence: 'PD' }] }
    const MUSKETEERS: CatalogueWork = { ...WORK, id: 'pg:1257', title: 'The three musketeers', firstPublishedYear: undefined, authors: [{ name: 'Alexandre Dumas', birthYear: 1802, deathYear: 1870 }, { name: 'Auguste Maquet', birthYear: 1813, deathYear: 1888 }], editions: [{ source: 'Gutenberg', sourceUrl: 'https://www.gutenberg.org/ebooks/1257', epubUrl: 'https://www.gutenberg.org/ebooks/1257.epub3.images', licence: 'PD' }] }
    const t = setup({ works: [DOLL, MUSKETEERS] })
    await t.prepare('pg:2542')
    const doll = await (await t.convertAndCommit('pd-pg-2542')).json() as { book: { year?: number; editions: Array<{ translator?: string; year?: number; label: string }> }; entry: { displayYear: string; year: number | null } }
    expect(doll.book.year).toBeUndefined()
    expect(doll.entry).toMatchObject({ displayYear: '', year: null })
    expect(doll.book.editions[0]).toMatchObject({ translator: 'Robert Farquharson Sharp', label: 'Translated by Robert Farquharson Sharp' })
    expect(doll.book.editions[0].year).toBeUndefined()
    await t.prepare('pg:1257')
    const musketeers = await (await t.convertAndCommit('pd-pg-1257')).json() as { book: { title: string; year?: number }; entry: { title: string; displayYear: string; era: string } }
    expect(musketeers.book.title).toBe('The Three Musketeers')
    expect(musketeers.entry.title).toBe('The Three Musketeers')
    expect(musketeers.book.year).toBeUndefined()
    expect(musketeers.entry.displayYear).toBe('')
    // The estimate from the author's dates still places the book in its era (shelves), unshown.
    expect(musketeers.entry.era).toBe('modern')
  })
})

// ===== 2026-11-26: www.gutenberg.org down for maintenance (every URL 503) =====

describe('when Project Gutenberg is down (2026-11-26)', () => {
  const epub = bookEpub()
  /** www.gutenberg.org answers `primary`; the PGLAF mirror answers `mirror` (both per URL). */
  function libraries(primary: (url: string) => Response | Promise<Response>, mirror: (url: string) => Response | Promise<Response> = () => new Response(epub)) {
    const seen: string[] = []
    const fetchImpl = (async (input: string | URL | Request) => {
      const url = String(input)
      seen.push(url)
      return new URL(url).hostname === 'gutenberg.pglaf.org' ? mirror(url) : primary(url)
    }) as unknown as typeof fetch
    return { seen, fetchImpl }
  }
  const down = () => new Response('<!doctype html><title>Temporarily Down for Maintenance</title>', { status: 503, headers: { 'content-type': 'text/html' } })

  it('maps Gutenberg links to the same file on PGLAF\'s official mirror, which Add may download from', () => {
    expect(gutenbergMirrorUrl('https://www.gutenberg.org/ebooks/1722.epub3.images')).toBe('https://gutenberg.pglaf.org/cache/epub/1722/pg1722-images-3.epub')
    expect(gutenbergMirrorUrl('https://www.gutenberg.org/ebooks/1342.epub.noimages')).toBe('https://gutenberg.pglaf.org/cache/epub/1342/pg1342.epub')
    expect(gutenbergMirrorUrl('https://www.gutenberg.org/ebooks/1342.epub.images')).toBe('https://gutenberg.pglaf.org/cache/epub/1342/pg1342-images.epub')
    expect(gutenbergMirrorUrl('https://www.gutenberg.org/cache/epub/1/pg1-images-3.epub')).toBe('https://gutenberg.pglaf.org/cache/epub/1/pg1-images-3.epub')
    // No verified mirror file, another host, plain http or a query: no mirror.
    expect(gutenbergMirrorUrl('https://www.gutenberg.org/ebooks/1342.epub3.noimages')).toBeNull()
    expect(gutenbergMirrorUrl('https://standardebooks.org/ebooks/x.epub')).toBeNull()
    expect(gutenbergMirrorUrl('http://www.gutenberg.org/ebooks/1.epub3.images')).toBeNull()
    expect(gutenbergMirrorUrl('https://www.gutenberg.org/ebooks/1.epub3.images?x=1')).toBeNull()
    expect(gutenbergMirrorUrl('https://www.gutenberg.org/cache/epub/1/pg2.epub')).toBeNull()
    expect(allowedSourceUrl('Gutenberg', 'https://gutenberg.pglaf.org/cache/epub/1722/pg1722-images-3.epub')).toBe(true)
    expect(allowedSourceUrl('Standard Ebooks', 'https://gutenberg.pglaf.org/cache/epub/1722/pg1722-images-3.epub')).toBe(false)
  })

  it('a 503 from www.gutenberg.org is retried once, then the book comes from the mirror', async () => {
    const { seen, fetchImpl } = libraries(down)
    const t = setup({ source: fetchImpl })
    const answer = await t.prepare('pg:99999')
    expect(answer.status).toBe(200)
    expect(seen).toEqual([
      'https://www.gutenberg.org/ebooks/99999.epub3.images',
      'https://www.gutenberg.org/ebooks/99999.epub3.images',
      'https://gutenberg.pglaf.org/cache/epub/99999/pg99999-images-3.epub',
    ])
    expect(t.counts.get(`public-book-day:${USER}`)).toBe(1)
    const done = await t.convertAndCommit('pd-pg-99999')
    expect(done.status).toBe(201)
    // Credited to Project Gutenberg, as any Gutenberg download.
    expect((await done.json() as { entry: { public: { sourceName: string } } }).entry.public.sourceName).toBe('Project Gutenberg')
  })

  it('a timeout or a 429 from www.gutenberg.org also tries the mirror', async () => {
    const hung = libraries(() => { throw new DOMException('timed out', 'TimeoutError') })
    expect((await setup({ source: hung.fetchImpl }).prepare('pg:99999')).status).toBe(200)
    expect(hung.seen[hung.seen.length - 1]).toBe('https://gutenberg.pglaf.org/cache/epub/99999/pg99999-images-3.epub')
    const throttled = libraries(() => new Response('slow down', { status: 429 }))
    expect((await setup({ source: throttled.fetchImpl }).prepare('pg:99999')).status).toBe(200)
    expect(throttled.seen[throttled.seen.length - 1]).toBe('https://gutenberg.pglaf.org/cache/epub/99999/pg99999-images-3.epub')
  })

  it('the mirror\'s file is held to the same limits: too large with pictures falls to the no-images file, from the mirror too', async () => {
    const big = () => new Response('x', { headers: { 'content-length': String(MAX_EPUB_BYTES + 1) } })
    const { seen, fetchImpl } = libraries(down, url => url.endsWith('-images-3.epub') ? big() : new Response(epub))
    expect((await setup({ source: fetchImpl }).prepare('pg:99999')).status).toBe(200)
    expect(seen.filter(url => url.includes('pglaf'))).toEqual(['https://gutenberg.pglaf.org/cache/epub/99999/pg99999-images-3.epub', 'https://gutenberg.pglaf.org/cache/epub/99999/pg99999.epub'])
    const html = libraries(down, () => new Response('<html>Not found</html>'))
    const refused = await setup({ source: html.fetchImpl }).prepare('pg:99999')
    expect(refused.status).toBe(422)
    expect(await refused.json()).toEqual({ error: 'not_epub' })
  })

  it('both down: 503 source_down naming the library, and nothing counted against the day or left locked', async () => {
    const { seen, fetchImpl } = libraries(down, down)
    const t = setup({ source: fetchImpl })
    const answer = await t.prepare('pg:99999')
    expect(answer.status).toBe(503)
    expect(await answer.json()).toEqual({ error: 'source_down', source: 'Project Gutenberg' })
    expect(seen.filter(url => url.includes('pglaf'))).toHaveLength(2) // the mirror's one retry
    expect(t.counts.get(`public-book-day:${USER}`)).toBe(0)
    expect(t.counts.get('public-book-day:all')).toBe(0)
    expect(t.locks.size).toBe(0)
    // A mirror without the file while Gutenberg is down is still "down", not "cannot be added".
    const missing = libraries(down, () => new Response('Not found', { status: 404 }))
    expect(await (await setup({ source: missing.fetchImpl }).prepare('pg:99999')).json()).toEqual({ error: 'source_down', source: 'Project Gutenberg' })
  })

  it('a 404 from www.gutenberg.org is not an outage: no mirror request, the existing source_unavailable, and the count given back', async () => {
    const { seen, fetchImpl } = libraries(() => new Response('Not found', { status: 404 }))
    const t = setup({ source: fetchImpl })
    const answer = await t.prepare('pg:99999')
    expect(answer.status).toBe(502)
    expect(await answer.json()).toEqual({ error: 'source_unavailable' })
    expect(seen.some(url => url.includes('pglaf'))).toBe(false)
    expect(t.counts.get(`public-book-day:${USER}`)).toBe(0)
    expect(t.locks.size).toBe(0)
  })

  it('failed downloads never use up the daily allowance, while the limit itself still refuses before any download', async () => {
    // (A 404 fails at once; the outage path's refund is checked above, without its retry waits.)
    const { fetchImpl } = libraries(() => new Response('Not found', { status: 404 }))
    const t = setup({ source: fetchImpl, daily: 2 })
    for (let i = 0; i < 3; i++) expect((await t.prepare('pg:99999')).status).toBe(502)
    // The file is back: the full allowance is still there.
    t.deps.fetchSource = (async () => new Response(epub)) as unknown as typeof fetch
    expect((await t.prepare('pg:99999')).status).toBe(200)
    // At the limit, refused before anything is downloaded.
    const works = [{ ...WORK, id: 'pg:1' }, { ...WORK, id: 'pg:2' }, { ...WORK, id: 'pg:3' }]
    const full = setup({ works, daily: 2 })
    expect((await full.prepare('pg:1')).status).toBe(200)
    expect((await full.prepare('pg:2')).status).toBe(200)
    const over = await full.prepare('pg:3')
    expect(over.status).toBe(429)
    expect(full.downloads).toHaveLength(2)
  })

  it('a refused lock or a full global day gives the account\'s count back', async () => {
    const t = setup()
    t.locks.add('pd-pg-99999')
    expect((await t.prepare('pg:99999')).status).toBe(409)
    expect(t.counts.get(`public-book-day:${USER}`)).toBe(0)
    expect(t.counts.get('public-book-day:all')).toBe(0)
    const g = setup()
    g.counts.set('public-book-day:all', 1_000_000)
    expect((await g.prepare('pg:99999')).status).toBe(429)
    expect(g.counts.get(`public-book-day:${USER}`)).toBe(0)
    expect(g.downloads).toEqual([])
  })
})

describe('readable links for added books (Anders, 9 Dec 2026)', () => {
  const pointer = (t: ReturnType<typeof setup>, slug: string) => {
    const object = t.r2.objects.get(`public-books/slugs/${slug}.json`)
    return object ? JSON.parse(new TextDecoder().decode(object.bytes)) as { bookId: string } : null
  }

  it('an import makes the slug from the catalogue title and stores it with the book\'s catalogue record', async () => {
    const t = setup()
    await t.prepare('pg:99999')
    const committed = await (await t.convertAndCommit('pd-pg-99999')).json() as { entry: { slug?: string } }
    expect(committed.entry.slug).toBe('the-river-house')
    const one = await (await t.call('/api/public-books/pd-pg-99999')).json() as { entry: { slug?: string } }
    expect(one.entry.slug).toBe('the-river-house')
    const index = await (await t.call('/api/public-books')).json() as { books: Array<{ id: string; slug?: string }> }
    expect(index.books).toEqual([expect.objectContaining({ id: 'pd-pg-99999', slug: 'the-river-house' })])
    expect(pointer(t, 'the-river-house')).toEqual({ bookId: 'pd-pg-99999' })
  })

  it('a second book with the same title takes the author\'s surname; the first keeps the plain title', async () => {
    const other: CatalogueWork = { ...WORK, id: 'pg:88888', authors: [{ name: 'Bea Writer', birthYear: 1830, deathYear: 1900 }], editions: [{ ...WORK.editions[0], epubUrl: 'https://www.gutenberg.org/ebooks/88888.epub3.images', sourceUrl: 'https://www.gutenberg.org/ebooks/88888' }] }
    const t = setup({ works: [WORK, other] })
    await t.prepare('pg:99999')
    await t.convertAndCommit('pd-pg-99999')
    await t.prepare('pg:88888')
    const second = await (await t.convertAndCommit('pd-pg-88888')).json() as { entry: { slug?: string } }
    expect(second.entry.slug).toBe('the-river-house-writer')
    expect(pointer(t, 'the-river-house')).toEqual({ bookId: 'pd-pg-99999' })
    expect(pointer(t, 'the-river-house-writer')).toEqual({ bookId: 'pd-pg-88888' })
  })

  it('the slug never changes once set, even when the catalogue title does', async () => {
    const t = setup()
    await t.prepare('pg:99999')
    await t.convertAndCommit('pd-pg-99999')
    // The catalogue renames the work; adding it again is the existing book, slug and all.
    const renamed = setup({ works: [{ ...WORK, title: 'A House by the River' }] })
    for (const [key, value] of t.r2.objects) renamed.r2.objects.set(key, value)
    const again = await (await renamed.prepare('pg:99999')).json() as { status: string; entry: { slug?: string } }
    expect(again).toMatchObject({ status: 'exists', entry: { slug: 'the-river-house' } })
  })
})
