// Readable links for books readers added (Anders, 9 Dec 2026): /read/<slug>, made once from the
// catalogue title, stored with the book's catalogue record in R2, never changed; /read/<id> 301s there.
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import worker from './worker'
import { INDEX_KEY, backfillPublicBookSlugs, handleAdminPublicBookSlugs, metaKey, type PublicCatalogueEntry, type StoredMeta } from './worker/routes/publicBooks'
import { REGISTRY_SLUGS, bookReadPath, reservePublicBookSlug, resolvePublicBookSlug, slugKey } from './worker/lib/publicBookSlugs'
import { ALL_BOOKS } from './data/bookRegistry'
import {
  authorSurnameSlug, choosePublicBookSlug, planPublicBookSlugs, publicBookSlug, publicBookSlugCandidates, slugWords, usablePublicBookSlug,
} from '../public/lab/public-books.js'

/** An R2 stand-in with etags, conditional puts and listing, like R2's. */
function fakeBucket() {
  const objects = new Map<string, { text: string; etag: string }>()
  let version = 0
  const view = (key: string) => {
    const o = objects.get(key)!
    return { key, etag: o.etag, size: o.text.length, body: new Response(o.text).body, text: async () => o.text }
  }
  const writes: string[] = []
  const bucket = {
    async put(key: string, value: string, opts: { onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string } } = {}) {
      const current = objects.get(key)
      if (opts.onlyIf?.etagMatches !== undefined && current?.etag !== opts.onlyIf.etagMatches) return null
      if (opts.onlyIf?.etagDoesNotMatch === '*' && current) return null
      objects.set(key, { text: String(value), etag: `e${++version}` })
      writes.push(key)
      return view(key)
    },
    async get(key: string) { return objects.has(key) ? view(key) : null },
    async head(key: string) { return objects.has(key) ? view(key) : null },
    async delete(key: string) { objects.delete(key); writes.push(`delete ${key}`) },
    async list(opts: { prefix?: string } = {}) {
      return { objects: [...objects.keys()].filter(key => key.startsWith(opts.prefix ?? '')).sort().map(view), truncated: false, delimitedPrefixes: [] }
    },
  }
  return { bucket: bucket as unknown as R2Bucket, objects, writes }
}

const entry = (id: string, title: string, author: string, catalogueIndex: number, slug?: string) => ({
  id, title, author, catalogueIndex, public: { addedAt: `2026-10-${String(10 + catalogueIndex - 100_000).padStart(2, '0')}T00:00:00.000Z` }, ...(slug ? { slug } : {}),
}) as unknown as PublicCatalogueEntry

/** Added books stored as the import stores them: a record per book and the index. */
async function store(r2: ReturnType<typeof fakeBucket>, entries: PublicCatalogueEntry[]) {
  for (const e of entries) {
    const meta = { version: 1, book: { id: e.id, title: e.title, author: e.author, editions: [] }, entry: e, editionKey: 'original-en', sha256: '', classification: {}, verification: { checked: 0, removed: 0, renamed: 0 } }
    await r2.bucket.put(metaKey(e.id), JSON.stringify(meta))
  }
  await r2.bucket.put(INDEX_KEY, JSON.stringify({ version: 1, books: entries }))
}
const metaOf = (r2: ReturnType<typeof fakeBucket>, id: string) => JSON.parse(r2.objects.get(metaKey(id))!.text) as StoredMeta
const indexOf = (r2: ReturnType<typeof fakeBucket>) => JSON.parse(r2.objects.get(INDEX_KEY)!.text) as { books: PublicCatalogueEntry[] }
const snapshot = (r2: ReturnType<typeof fakeBucket>) => JSON.stringify([...r2.objects.entries()])

const CALVIN = entry('pd-ws-en-q371558-5zoa54', 'Institutes of the Christian Religion', 'John Calvin', 100_001)

describe('slug making', () => {
  it('lowercase, ASCII-folded words joined by hyphens, like the registry\'s /read/pride-and-prejudice', () => {
    expect(publicBookSlug('Institutes of the Christian Religion')).toBe('institutes-of-the-christian-religion')
    expect(publicBookSlug('Les Misérables')).toBe('les-miserables')
    expect(publicBookSlug('A Doll\'s House')).toBe('a-dolls-house')
    expect(publicBookSlug('A Room of One’s Own')).toBe('a-room-of-ones-own')
    expect(publicBookSlug('Ørsted & Æsir Straße til Łódź')).toBe('orsted-and-aesir-strasse-til-lodz')
    expect(publicBookSlug('The three musketeers')).toBe('the-three-musketeers')
    expect(publicBookSlug('Thoughts on the Education of Daughters')).toBe('thoughts-on-the-education-of-daughters')
    expect(slugWords('  --Ἰλιάς-- ')).toBe('')
  })

  it('the main title only: the subtitle goes at a colon, semicolon, bracket, spaced dash or joiner', () => {
    expect(publicBookSlug('A Christmas Carol in Prose; Being a Ghost Story of Christmas')).toBe('a-christmas-carol')
    expect(publicBookSlug('Concerning Christian Liberty; with Letter of Martin Luther to Pope Leo X.')).toBe('concerning-christian-liberty')
    expect(publicBookSlug('Minor Dialogues, Together With the Dialogue on Clemency')).toBe('minor-dialogues')
    expect(publicBookSlug('Three Men in a Boat (to Say Nothing of the Dog)')).toBe('three-men-in-a-boat')
    expect(publicBookSlug('Shakespeare\'s Sonnets (1923) Yale')).toBe('shakespeares-sonnets')
    expect(publicBookSlug('Frankenstein, or the Modern Prometheus')).toBe('frankenstein')
    expect(publicBookSlug('Ivanhoe: A Romance')).toBe('ivanhoe')
    expect(publicBookSlug('Essays of Michel de Montaigne — Complete')).toBe('essays-of-michel-de-montaigne')
    // "Being" and "or" inside a main title are not joiners.
    expect(publicBookSlug('The Importance of Being Earnest')).toBe('the-importance-of-being-earnest')
    expect(publicBookSlug('War and Peace')).toBe('war-and-peace')
  })

  it('keeps a volume the title names', () => {
    expect(publicBookSlug('Clarissa Harlowe; or the history of a young lady — Volume 1')).toBe('clarissa-harlowe-volume-1')
    expect(publicBookSlug('The History of England, Vol. III: From Charles II')).toBe('the-history-of-england-volume-iii')
    expect(publicBookSlug('Henry IV, Part 2')).toBe('henry-iv-part-2')
  })

  it('at most about six words and 40 characters, cut between words at a phrase break, never ending on a small word', () => {
    expect(publicBookSlug('Seneca\'s Morals of a Happy Life, Benefits, Anger and Clemency')).toBe('senecas-morals')
    const long = publicBookSlug('An Inquiry into the Nature and Causes of the Wealth of Nations')
    expect(long).toBe('an-inquiry-into-the-nature')
    for (const title of ['Seneca\'s Morals of a Happy Life, Benefits, Anger and Clemency', 'An Inquiry into the Nature and Causes of the Wealth of Nations', 'Supercalifragilisticexpialidociousness Unabridged Extraordinarily']) {
      const slug = publicBookSlug(title)
      expect(slug.length).toBeLessThanOrEqual(40)
      expect(slug.split('-').length).toBeLessThanOrEqual(6)
      expect(slug).not.toMatch(/-(?:of|the|a|and|in|to)$|-$/)
    }
    // A title that ends with its author's name keeps it.
    expect(publicBookSlug('The Complete Works of William Shakespeare', 'William Shakespeare')).toBe('the-complete-works-of-william-shakespeare')
    expect(publicBookSlug('The Complete Works of William Shakespeare')).toBe('the-complete-works')
  })

  it('the surname is the first credited author\'s last name', () => {
    expect(authorSurnameSlug('John Calvin')).toBe('calvin')
    expect(authorSurnameSlug('Alexandre Dumas, Auguste Maquet')).toBe('dumas')
    expect(authorSurnameSlug('Benedictus de Spinoza')).toBe('spinoza')
    expect(authorSurnameSlug('Gabriel García Márquez')).toBe('marquez')
    expect(authorSurnameSlug('')).toBe('')
  })

  it('candidates: the title, then title and surname, then a short suffix; a title with no letters starts from the surname', () => {
    expect(publicBookSlugCandidates({ id: 'pd-pg-1342', title: 'Pride and Prejudice', author: 'Jane Austen' }).slice(0, 4))
      .toEqual(['pride-and-prejudice', 'pride-and-prejudice-austen', 'pride-and-prejudice-austen-2', 'pride-and-prejudice-austen-3'])
    expect(publicBookSlugCandidates({ id: 'pd-pg-1', title: 'Ἰλιάς', author: 'Homer' }).slice(0, 2)).toEqual(['homer', 'homer-2'])
    expect(publicBookSlugCandidates({ id: 'pd-pg-1', title: '', author: '' })[0]).toBe('pg-1')
    // A title that already ends with the surname is not doubled.
    expect(publicBookSlugCandidates({ id: 'pd-pg-2', title: 'The Essays of Montaigne', author: 'Michel de Montaigne' }).slice(0, 2)).toEqual(['the-essays-of-montaigne', 'the-essays-of-montaigne-2'])
  })

  it('a slug is never a book id or a reserved /read/ word', () => {
    expect(usablePublicBookSlug('pd-pg-1342')).toBe(false)
    expect(usablePublicBookSlug('shelf')).toBe(false)
    expect(usablePublicBookSlug('Les-Miserables')).toBe(false)
    expect(usablePublicBookSlug('les--miserables')).toBe(false)
    expect(usablePublicBookSlug('les-miserables')).toBe(true)
    expect(choosePublicBookSlug({ id: 'pd-pg-9', title: 'PD PG 1342', author: 'Ann Example' }, () => true)).toBe('book-pd-pg-1342')
  })
})

describe('collisions', () => {
  it('every registry slug is taken: an added Pride and Prejudice takes the surname', () => {
    for (const book of ALL_BOOKS) expect(REGISTRY_SLUGS.has(book.id)).toBe(true)
    expect(REGISTRY_SLUGS.has('pride-and-prejudice')).toBe(true)
    const plan = planPublicBookSlugs([entry('pd-pg-1342', 'Pride and Prejudice', 'Jane Austen', 100_000)], [...REGISTRY_SLUGS].map(slug => [slug, '']))
    expect(plan).toEqual([{ id: 'pd-pg-1342', title: 'Pride and Prejudice', slug: 'pride-and-prejudice-austen', status: 'new' }])
  })

  it('another added book: the earlier book keeps the title; the same author again takes a suffix', () => {
    const plan = planPublicBookSlugs([
      entry('pd-pg-3', 'Ethics', 'Benedictus de Spinoza', 100_003),
      entry('pd-pg-1', 'Ethics', 'Aristotle', 100_001),
      entry('pd-pg-2', 'Ethics', 'Benedictus de Spinoza', 100_002),
    ], [])
    expect(plan.map(row => [row.id, row.slug])).toEqual([['pd-pg-1', 'ethics'], ['pd-pg-2', 'ethics-spinoza'], ['pd-pg-3', 'ethics-spinoza-2']])
  })

  it('a book with a slug keeps it, and its slug is taken for the others', () => {
    const plan = planPublicBookSlugs([entry('pd-pg-2', 'Ghosts', 'Henrik Ibsen', 100_002, 'ghosts'), entry('pd-pg-1', 'Ghosts', 'Edith Wharton', 100_001)], [])
    expect(plan).toEqual([
      { id: 'pd-pg-1', title: 'Ghosts', slug: 'ghosts-wharton', status: 'new' },
      { id: 'pd-pg-2', title: 'Ghosts', slug: 'ghosts', status: 'kept' },
    ])
  })

  it('reserving is atomic per slug: a taken pointer moves to the next candidate, the book\'s own pointer is taken again', async () => {
    const r2 = fakeBucket()
    expect(await reservePublicBookSlug(r2.bucket, { id: 'pd-pg-1', title: 'Ethics', author: 'Aristotle' })).toBe('ethics')
    expect(await reservePublicBookSlug(r2.bucket, { id: 'pd-pg-2', title: 'Ethics', author: 'Spinoza' })).toBe('ethics-spinoza')
    expect(await reservePublicBookSlug(r2.bucket, { id: 'pd-pg-1', title: 'Ethics', author: 'Aristotle' })).toBe('ethics')
    expect(await reservePublicBookSlug(r2.bucket, { id: 'pd-pg-3', title: 'The Odyssey', author: 'Homer' })).toBe('the-odyssey')
    expect(await reservePublicBookSlug(r2.bucket, { id: 'pd-pg-4', title: 'Odyssey', author: 'Homer' })).toBe('odyssey-homer')
    expect(await resolvePublicBookSlug(r2.bucket, 'ethics-spinoza')).toBe('pd-pg-2')
    expect(await resolvePublicBookSlug(r2.bucket, 'odyssey')).toBeNull()
  })
})

describe('the backfill', () => {
  const books = () => [CALVIN, entry('pd-pg-1342', 'Pride and Prejudice', 'Jane Austen', 100_000), entry('pd-pg-2542', 'A Doll\'s House', 'Henrik Ibsen', 100_002)]

  it('dry run: answers what a run would do and writes nothing', async () => {
    const r2 = fakeBucket()
    await store(r2, books())
    const before = snapshot(r2)
    const result = await backfillPublicBookSlugs(r2.bucket, { apply: false })
    expect(result).toEqual({ apply: false, books: [
      { id: 'pd-pg-1342', title: 'Pride and Prejudice', slug: 'pride-and-prejudice-austen', status: 'new' },
      { id: CALVIN.id, title: 'Institutes of the Christian Religion', slug: 'institutes-of-the-christian-religion', status: 'new' },
      { id: 'pd-pg-2542', title: 'A Doll\'s House', slug: 'a-dolls-house', status: 'new' },
    ] })
    expect(snapshot(r2)).toBe(before)
  })

  it('apply: the slug goes into each record, the index and a pointer; the dry run predicted it', async () => {
    const r2 = fakeBucket()
    await store(r2, books())
    const planned = await backfillPublicBookSlugs(r2.bucket, { apply: false })
    const applied = await backfillPublicBookSlugs(r2.bucket, { apply: true })
    expect(applied.books.map(row => [row.id, row.slug, row.status])).toEqual(planned.books.map(row => [row.id, row.slug, 'assigned']))
    expect(metaOf(r2, CALVIN.id).entry.slug).toBe('institutes-of-the-christian-religion')
    expect(indexOf(r2).books.find(book => book.id === CALVIN.id)?.slug).toBe('institutes-of-the-christian-religion')
    expect(await resolvePublicBookSlug(r2.bucket, 'institutes-of-the-christian-religion')).toBe(CALVIN.id)
    // The rest of the record is untouched.
    expect(metaOf(r2, CALVIN.id).entry.title).toBe('Institutes of the Christian Religion')
  })

  it('is safe to run twice: the second run keeps every slug and writes nothing', async () => {
    const r2 = fakeBucket()
    await store(r2, books())
    await backfillPublicBookSlugs(r2.bucket, { apply: true })
    const before = snapshot(r2)
    const again = await backfillPublicBookSlugs(r2.bucket, { apply: true })
    expect(again.books.every(row => row.status === 'kept')).toBe(true)
    expect(snapshot(r2)).toBe(before)
  })

  it('a run cut short (pointer written, record not) takes the book\'s own pointer again', async () => {
    const r2 = fakeBucket()
    await store(r2, [CALVIN])
    await r2.bucket.put(slugKey('institutes-of-the-christian-religion'), JSON.stringify({ bookId: CALVIN.id }))
    expect((await backfillPublicBookSlugs(r2.bucket, { apply: false })).books[0].slug).toBe('institutes-of-the-christian-religion')
    expect((await backfillPublicBookSlugs(r2.bucket, { apply: true })).books[0]).toMatchObject({ slug: 'institutes-of-the-christian-religion', status: 'assigned' })
  })

  it('never changes a slug once set, even when the title has changed since', async () => {
    const r2 = fakeBucket()
    await store(r2, [CALVIN])
    await backfillPublicBookSlugs(r2.bucket, { apply: true })
    const meta = metaOf(r2, CALVIN.id)
    meta.entry.title = 'Institutes of Christian Religion (Beveridge)'
    await r2.bucket.put(metaKey(CALVIN.id), JSON.stringify(meta))
    await r2.bucket.put(INDEX_KEY, JSON.stringify({ version: 1, books: [meta.entry] }))
    const again = await backfillPublicBookSlugs(r2.bucket, { apply: true })
    expect(again.books[0]).toMatchObject({ slug: 'institutes-of-the-christian-religion', status: 'kept' })
    expect(metaOf(r2, CALVIN.id).entry.slug).toBe('institutes-of-the-christian-religion')
  })

  it('the admin route: site admins only, POST only, a dry run unless apply is true', async () => {
    const r2 = fakeBucket()
    await store(r2, [CALVIN])
    const env = { AUDIO_BUCKET: r2.bucket, ASSETS: { fetch: async () => new Response('') } }
    const call = (init: RequestInit, admin: boolean) => handleAdminPublicBookSlugs(new Request('https://tinct.app/api/admin/public-book-slugs', init), env, async () => admin)
    expect((await call({ method: 'POST', body: '{"apply":true}' }, false)).status).toBe(403)
    expect((await call({ method: 'GET' }, true)).status).toBe(405)
    const dry = await (await call({ method: 'POST', body: '{}' }, true)).json() as { apply: boolean }
    expect(dry.apply).toBe(false)
    expect(metaOf(r2, CALVIN.id).entry.slug).toBeUndefined()
    const done = await (await call({ method: 'POST', body: '{"apply":true}' }, true)).json() as { apply: boolean; books: Array<{ slug: string }> }
    expect(done).toMatchObject({ apply: true, books: [{ slug: 'institutes-of-the-christian-religion', status: 'assigned' }] })
  })
})

describe('/read/<slug> and /read/<id>', () => {
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  const notFound = '<!doctype html><html><head><title>Page not found — Tinct</title></head><body>not found</body></html>'
  async function env() {
    const r2 = fakeBucket()
    await store(r2, [CALVIN, entry('pd-pg-1672', 'Gorgias', 'Plato', 100_002)])
    // Gorgias was added before slugs and not backfilled yet.
    await backfillPublicBookSlugs(r2.bucket, { apply: true })
    const meta = metaOf(r2, 'pd-pg-1672')
    delete meta.entry.slug
    await r2.bucket.put(metaKey('pd-pg-1672'), JSON.stringify(meta))
    await r2.bucket.delete(slugKey('gorgias'))
    const assets = async (request: Request) => new URL(request.url).pathname === '/404.html'
      ? new Response(notFound, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
      : new Response('Not found', { status: 404 })
    return { r2, env: { AUDIO_BUCKET: r2.bucket, ASSETS: { fetch: assets } } }
  }
  const get = async (e: Awaited<ReturnType<typeof env>>, path: string, cookie = '') =>
    worker.fetch(new Request(`https://tinct.app${path}`, { headers: cookie ? { Cookie: cookie } : {} }), e.env as never, ctx)

  it('/read/<slug> opens the book where /read/<id> did: the library, or the reader with a chapter; noindex', async () => {
    const e = await env()
    for (const cookie of ['', 'tinct_auth=1']) {
      for (const path of ['/read/institutes-of-the-christian-religion', '/read/institutes-of-the-christian-religion/']) {
        const resp = await get(e, path, cookie)
        expect(resp.status).toBe(302)
        expect(resp.headers.get('Location')).toBe(`/library?book=${CALVIN.id}`)
        expect(resp.headers.get('X-Robots-Tag')).toBe('noindex')
      }
    }
    const chapter = await get(e, '/read/institutes-of-the-christian-religion?chapter=3&edition=original-en')
    expect(chapter.status).toBe(302)
    expect(chapter.headers.get('Location')).toBe(`/reader?book=${CALVIN.id}&edition=original-en&chapter=3`)
  })

  it('/read/<id> answers 301 to /read/<slug>, keeping the query; noindex', async () => {
    const e = await env()
    for (const path of [`/read/${CALVIN.id}`, `/read/${CALVIN.id}/`]) {
      const resp = await get(e, path)
      expect(resp.status).toBe(301)
      expect(resp.headers.get('Location')).toBe('/read/institutes-of-the-christian-religion')
      expect(resp.headers.get('X-Robots-Tag')).toBe('noindex')
    }
    const withQuery = await get(e, `/read/${CALVIN.id}?chapter=2&utm_source=x`, 'tinct_auth=1')
    expect(withQuery.status).toBe(301)
    expect(withQuery.headers.get('Location')).toBe('/read/institutes-of-the-christian-religion?chapter=2&utm_source=x')
  })

  it('a book without a slug yet opens by its id as before; an unknown slug is the 404; a registry book is never redirected', async () => {
    const e = await env()
    const old = await get(e, '/read/pd-pg-1672')
    expect(old.status).toBe(302)
    expect(old.headers.get('Location')).toBe('/library?book=pd-pg-1672')
    expect((await get(e, '/read/no-such-book-anywhere')).status).toBe(404)
    // A pointer can never take a registry book's address.
    await e.r2.bucket.put(slugKey('odyssey'), JSON.stringify({ bookId: CALVIN.id }))
    const odyssey = await get(e, '/read/odyssey', 'tinct_auth=1')
    expect(odyssey.headers.get('Location')).toBe('/library?book=odyssey')
  })

  it('a slug a registry book took later is not used: the added book keeps its id link', async () => {
    const e = await env()
    const meta = metaOf(e.r2, CALVIN.id)
    meta.entry.slug = 'odyssey'
    await e.r2.bucket.put(metaKey(CALVIN.id), JSON.stringify(meta))
    const resp = await get(e, `/read/${CALVIN.id}`)
    expect(resp.status).toBe(302)
    expect(resp.headers.get('Location')).toBe(`/library?book=${CALVIN.id}`)
    expect(bookReadPath({ id: CALVIN.id, slug: 'odyssey' })).toBe(`/read/${CALVIN.id}`)
    expect(bookReadPath({ id: CALVIN.id, slug: 'institutes-of-the-christian-religion' })).toBe('/read/institutes-of-the-christian-religion')
    expect(bookReadPath({ id: 'frankenstein' })).toBe('/read/frankenstein')
  })
})

describe('no search indexing for added books (SEO allowlist, docs/cmo-memory.md)', () => {
  const PUBLIC = resolve(__dirname, '../public')
  it('the sitemap and llms*.txt list no added book, by id or by slug', () => {
    const files = ['sitemap.xml', 'llms.txt', 'llms-full.txt'].map(name => readFileSync(join(PUBLIC, name), 'utf8'))
    for (const text of files) {
      expect(text).not.toMatch(/\/read\/pd-/)
      expect(text).not.toContain('/read/institutes-of-the-christian-religion')
    }
  })
  it('their generators never read the added books', () => {
    const scripts = resolve(__dirname, '../scripts')
    const generators = ['generate-sitemap.cjs', ...readdirSync(join(scripts, 'seo')).filter(name => /llms/.test(name)).map(name => join('seo', name))]
    expect(generators.length).toBeGreaterThan(1)
    for (const name of generators) expect(readFileSync(join(scripts, name), 'utf8')).not.toMatch(/public-books|api\/public-books|pd-/)
  })
})

describe('the backfill script', () => {
  it('dry-runs from a saved index with no network, and refuses --apply without an admin token', () => {
    const dir = mkdtempSync(join(tmpdir(), 'slugs-'))
    const file = join(dir, 'index.json')
    writeFileSync(file, JSON.stringify({ books: [CALVIN, entry('pd-pg-1342', 'Pride and Prejudice', 'Jane Austen', 100_000), entry('pd-pg-2', 'Ghosts', 'Henrik Ibsen', 100_002, 'ghosts')] }))
    const script = resolve(__dirname, '../scripts/backfill-public-book-slugs.mjs')
    const out = execFileSync(process.execPath, [script, '--index', file], { encoding: 'utf8', env: { ...process.env, TINCT_ADMIN_TOKEN: '' } })
    expect(out).toContain('Dry run (index file')
    expect(out).toMatch(/new\s+pd-pg-1342\s+\/read\/pride-and-prejudice-austen/)
    expect(out).toMatch(/new\s+pd-ws-en-q371558-5zoa54\s+\/read\/institutes-of-the-christian-religion/)
    expect(out).toMatch(/kept\s+pd-pg-2\s+\/read\/ghosts/)
    expect(out).toContain('Would assign 2, kept 1.')
    let refused = ''
    try { execFileSync(process.execPath, [script, '--apply'], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, TINCT_ADMIN_TOKEN: '' } }) } catch (error) { refused = String((error as { stderr?: string }).stderr) }
    expect(refused).toContain('--apply needs TINCT_ADMIN_TOKEN')
  })
})
