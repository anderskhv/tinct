import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetBookRetrievalCache } from './worker/lib/bookRetrieval'
import { editionLicence } from './data/editionLicences'
import { editionCredit, handleShareApi, handleSharePage, parseShareInput, publicPassageHref, type ShareEnv } from './worker/routes/share'
import { readShareFlags, shareFlags, type ShareRecord, type ShareRecordInput } from './worker/shareRecord'
import { getBook } from './data/bookRegistry'

// The drawing is shareLayout's (tested there); here, how many cards a share is.
const cards = vi.hoisted(() => ({ count: 1 }))
const render = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({ png: new Uint8Array([137, 80, 78, 71]), page: {}, cards: cards.count })))
const cardCount = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => cards.count))
vi.mock('./worker/lib/shareRender', () => ({ renderSharePng: render, shareCardCount: cardCount }))

const PARAGRAPHS = [
  'It was on a dreary night of November that I beheld the accomplishment of my toils.',
  'The different accidents of life are not so changeable as the feelings of human nature. I had worked hard for nearly two years.',
]

function fakeAssets() {
  return {
    fetch: async (request: Request) => {
      const path = new URL(request.url).pathname
      const match = path.match(/^\/data\/editions-chapters\/(frankenstein|medea)-original-en\/(manifest|ch0009)\.json$/)
      if (match?.[2] === 'manifest') return Response.json({ chapters: [{ number: 9, title: 'Chapter 5', path: 'ch0009.json' }] })
      if (match?.[2] === 'ch0009') return Response.json({ number: 9, title: 'Chapter 5', paragraphs: PARAGRAPHS })
      return new Response('not found', { status: 404 })
    },
  }
}

function fakeStore() {
  const rows = new Map<string, ShareRecord & { creatorId: string | null }>()
  return {
    rows,
    create: async (input: ShareRecordInput, creatorId: string | null) => {
      const record = { ...input, id: `abcde${'xyz'[rows.size]}q`, createdAt: 1, creatorId }
      rows.set(record.id, record)
      return record
    },
    get: async (id: string) => {
      const row = rows.get(id)
      if (!row) return null
      const { creatorId: _hidden, ...record } = row
      return record
    },
  }
}

function setup(options: { allow?: boolean; user?: { id: string; email: string } | null } = {}) {
  const store = fakeStore()
  const env = { ASSETS: fakeAssets(), SHARE_STORE: { getByName: () => store } } as unknown as ShareEnv
  const rateKeys: string[] = []
  const deps = {
    verifyUser: async () => options.user ?? null,
    checkRateLimit: async (key: string) => { rateKeys.push(key); return options.allow ?? true },
  }
  const ctx = { waitUntil: () => {} } as unknown as ExecutionContext
  return { store, env, deps, ctx, rateKeys }
}

const valid = {
  bookId: 'frankenstein', editionKey: 'original-en', chapterNumber: 9,
  paragraphIndex: 1, fromWord: 0, endParagraphIndex: 1, toWord: 16,
  look: 'paper', format: 'phone', context: true, tagline: true,
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://tinct.app/api/share', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...headers } })
}

afterEach(() => {
  resetBookRetrievalCache()
  render.mockClear()
  cardCount.mockClear()
  cards.count = 1
})

describe('share links', () => {
  it('creates a link for text that exists in the edition', async () => {
    const { env, deps, ctx, store, rateKeys } = setup({ user: { id: 'user-1', email: 'reader@example.com' } })
    const response = await handleShareApi(post(valid, { authorization: 'Bearer t' }), env, ctx, deps)
    expect(response.status).toBe(201)
    const data = await response.json() as { id: string; url: string; image: string }
    expect(data.url).toBe(`https://tinct.app/q/${data.id}`)
    expect(data.image).toBe(`https://tinct.app/q/${data.id}/image.png`)
    expect(JSON.stringify(data)).not.toContain('user-1')
    // The creator is kept privately, for analytics only.
    expect(store.rows.get(data.id)?.creatorId).toBe('user-1')
    expect(rateKeys).toEqual(['share-create:user:user-1'])
  })

  it('rate-limits signed-out link creation per caller', async () => {
    const { env, deps, ctx, rateKeys } = setup({ allow: false })
    const response = await handleShareApi(post(valid), env, ctx, deps)
    expect(response.status).toBe(429)
    expect(rateKeys).toEqual(['share-create:ip:203.0.113.9'])
  })

  it('refuses ranges, books and editions we do not have', async () => {
    const { env, deps, ctx, store } = setup()
    for (const body of [
      { ...valid, toWord: 999 },
      { ...valid, paragraphIndex: 5, endParagraphIndex: 5 },
      { ...valid, fromWord: 4, toWord: 4 },
      { ...valid, bookId: 'not-a-book' },
      { ...valid, editionKey: 'modern-en' },
      { ...valid, chapterNumber: 2 },
      { ...valid, look: 'neon' },
      { ...valid, format: 'tablet' },
    ]) {
      const response = await handleShareApi(post(body), env, ctx, deps)
      expect(response.status).toBe(400)
    }
    expect(store.rows.size).toBe(0)
    expect((await handleShareApi(new Request('https://tinct.app/api/share', { method: 'POST', body: 'nope' }), env, ctx, deps)).status).toBe(400)
  })

  it('serves the public record without the creator', async () => {
    const { env, deps, ctx } = setup({ user: { id: 'user-2', email: 'x@example.com' } })
    const { id } = await (await handleShareApi(post(valid, { authorization: 'Bearer t' }), env, ctx, deps)).json() as { id: string }
    const record = await (await handleShareApi(new Request(`https://tinct.app/api/share/${id}`), env, ctx, deps)).json()
    expect(record).toEqual({ id, bookId: 'frankenstein', editionKey: 'original-en', chapterNumber: 9, paragraphIndex: 1, fromWord: 0, endParagraphIndex: 1, toWord: 16 })
    expect((await handleShareApi(new Request('https://tinct.app/api/share/zzzzzzz'), env, ctx, deps)).status).toBe(404)
  })

  it('renders the preview without storing anything', async () => {
    const { env, deps, ctx, store } = setup()
    const params = new URLSearchParams(Object.entries(valid).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)]))
    const response = await handleShareApi(new Request(`https://tinct.app/api/share/preview?${params}`), env, ctx, deps)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
    expect(store.rows.size).toBe(0)
    expect(render).toHaveBeenCalledTimes(1)
    const [, , content, options] = render.mock.calls[0] as unknown as [unknown, unknown, Record<string, unknown>, { format: string; look: string; context: boolean; tagline: boolean }]
    expect(content).toMatchObject({ bookTitle: 'Frankenstein', chapterLabel: 'Chapter 5' })
    // The image carries no edition line.
    expect(content).not.toHaveProperty('credit')
    expect(options).toEqual({ format: 'phone', look: 'paper', context: true, tagline: true, align: 'justify', highlight: true })
    expect(response.headers.get('x-share-cards')).toBe('1')
  })

  it('serves each card of a series, saying how many there are', async () => {
    const { env, deps, ctx, store } = setup()
    cards.count = 3
    const params = new URLSearchParams(Object.entries({ ...valid, context: false }).map(([k, v]) => [k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)]))
    for (const [card, drawn] of [['', 1], ['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5', 1], ['0', 1], ['x', 1]] as const) {
      render.mockClear()
      const response = await handleShareApi(new Request(`https://tinct.app/api/share/preview?${params}${card ? `&card=${card}` : ''}`), env, ctx, deps)
      expect(response.status).toBe(200)
      // Readable cross-origin (the Android app): the count is exposed.
      expect(response.headers.get('x-share-cards')).toBe('3')
      expect(response.headers.get('access-control-expose-headers')).toBe('X-Share-Cards')
      expect(render.mock.calls[0][4]).toBe(drawn)
      expect(render.mock.calls[0][3]).toEqual({ format: 'phone', look: 'paper', context: false, tagline: true, align: 'justify', highlight: true })
    }
    expect(store.rows.size).toBe(0)
  })
})

describe('publicPassageHref', () => {
  it('names the public chapter or scene page, the book page for the first, and nothing for a book without pages', () => {
    expect(publicPassageHref('frankenstein', 9)).toBe('/read/frankenstein/chapter-9')
    expect(publicPassageHref('frankenstein', 1)).toBe('/read/frankenstein')
    expect(publicPassageHref('hamlet', 5)).toBe('/read/hamlet/act-1-scene-5')
    expect(publicPassageHref('hamlet', 1)).toBe('/read/hamlet')
    expect(publicPassageHref('no-such-book', 3)).toBeNull()
  })
})

describe('/q/{id}', () => {
  it('unfurls with the quote image and opens the passage, with no identity', async () => {
    const { env, deps, ctx } = setup({ user: { id: 'user-3', email: 'secret@example.com' } })
    const { id } = await (await handleShareApi(post(valid, { authorization: 'Bearer t' }), env, ctx, deps)).json() as { id: string }
    const response = await handleSharePage(new Request(`https://tinct.app/q/${id}`), env, ctx)
    expect(response?.status).toBe(200)
    const html = await response!.text()
    expect(html).toContain(`<meta property="og:image" content="https://tinct.app/q/${id}/og.png">`)
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">')
    expect(html).toContain('<meta property="og:title" content="“The different accidents of life are not so changeable as the feelings of human nature. I…”">')
    expect(html).toContain('<meta property="og:description" content="Frankenstein, Mary Shelley · Chapter 5">')
    expect(html).toContain(`data-reader="/reader?book=frankenstein&amp;edition=original-en&amp;chapter=9&amp;paragraph=1&amp;word=0&amp;share=${id}"`)
    // The link crawlers follow is the passage's public page, not /reader (robots-blocked; Anders, 10 Dec 2026).
    expect(html).toContain('<a href="/read/frankenstein/chapter-9">Frankenstein</a>')
    expect(html).not.toContain('<a href="/reader')
    expect(html).not.toContain('user-3')
    expect(html).not.toContain('secret@example.com')
    expect(html).toContain('width="1080" height="1350"')
    // The page names the edition, which the image no longer carries.
    expect(html).toContain('<p class="credit">Mary Shelley · Chapter 5 · Original (1831)</p>')
    expect(html).not.toContain('CC BY-SA')
  })

  it('names the edition and its licence where the text needs attribution (Wikisource, CC BY-SA)', async () => {
    const { env, deps, ctx } = setup()
    const { id } = await (await handleShareApi(post({ ...valid, bookId: 'medea' }), env, ctx, deps)).json() as { id: string }
    const html = await (await handleSharePage(new Request(`https://tinct.app/q/${id}`), env, ctx))!.text()
    expect(html).toContain('Euripides · Chapter 5 · tr. Arthur S. Way<br>Text: Wikisource contributors, <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>')
    expect(html).toContain('<meta property="og:description" content="Medea, Euripides · Chapter 5 · Text: Wikisource contributors, CC BY-SA 4.0">')
  })

  it('gives the quote card no fixed size on the link page (its height follows the text)', async () => {
    const { env, deps, ctx } = setup()
    const { id } = await (await handleShareApi(post({ ...valid, context: false }), env, ctx, deps)).json() as { id: string }
    const html = await (await handleSharePage(new Request(`https://tinct.app/q/${id}`), env, ctx))!.text()
    expect(html).toContain(`<img src="https://tinct.app/q/${id}/image.png" alt=`)
    expect(html).not.toMatch(/<img[^>]*height=/)
    expect(html).not.toContain('<blockquote>')
  })

  it('shows a quote set as a series in full as text, and previews its first card', async () => {
    const { env, deps, ctx } = setup()
    cards.count = 3
    const { id } = await (await handleShareApi(post({ ...valid, context: false, format: 'desktop' }), env, ctx, deps)).json() as { id: string }
    const html = await (await handleSharePage(new Request(`https://tinct.app/q/${id}`), env, ctx))!.text()
    expect(cardCount).toHaveBeenCalledTimes(1)
    expect((cardCount.mock.calls[0] as unknown[])[3]).toEqual({ format: 'desktop', look: 'paper', context: false, tagline: true, align: 'justify', highlight: true })
    expect(html).toContain('<blockquote><p>The different accidents of life are not so changeable as the feelings of human nature. I…</p></blockquote>')
    expect(html).not.toContain('/image.png')
    expect(html).toContain(`<meta property="og:image" content="https://tinct.app/q/${id}/og.png">`)
    // The link preview is drawn from the series' first card.
    await handleSharePage(new Request(`https://tinct.app/q/${id}/og.png`), env, ctx)
    expect((render.mock.calls[0] as unknown[])[3]).toEqual({ format: 'og', look: 'paper', context: false, tagline: true, align: 'justify', highlight: true, cardFormat: 'desktop' })
    // With surrounding text, a long highlight is a series of pages too: shown as text.
    cardCount.mockClear()
    const pages = await (await handleShareApi(post(valid), env, ctx, deps)).json() as { id: string }
    expect(await (await handleSharePage(new Request(`https://tinct.app/q/${pages.id}`), env, ctx))!.text()).toContain('<blockquote>')
    expect((cardCount.mock.calls[0] as unknown[])[3]).toMatchObject({ context: true })
    // One page: the image.
    cards.count = 1
    const page = await (await handleShareApi(post(valid), env, ctx, deps)).json() as { id: string }
    expect(await (await handleSharePage(new Request(`https://tinct.app/q/${page.id}`), env, ctx))!.text()).toContain('/image.png')
  })

  it('serves the link preview and the shared image', async () => {
    const { env, deps, ctx } = setup()
    const { id } = await (await handleShareApi(post({ ...valid, format: 'desktop' }), env, ctx, deps)).json() as { id: string }
    const og = await handleSharePage(new Request(`https://tinct.app/q/${id}/og.png`), env, ctx)
    expect(og?.headers.get('content-type')).toBe('image/png')
    expect((render.mock.calls[0] as unknown as unknown[])[3]).toMatchObject({ format: 'og' })
    const image = await handleSharePage(new Request(`https://tinct.app/q/${id}/image.png`), env, ctx)
    expect(image?.status).toBe(200)
    expect((render.mock.calls[1] as unknown as unknown[])[3]).toMatchObject({ format: 'desktop' })
  })

  it('answers 404 for unknown links and ignores other paths', async () => {
    const { env, ctx } = setup()
    const gone = (await handleSharePage(new Request('https://tinct.app/q/abcdefg'), env, ctx))!
    expect(gone.status).toBe(404)
    // The empty shelf, not a bare line of text (26 Dec 2026); a missing picture stays plain.
    expect(gone.headers.get('Content-Type')).toContain('text/html')
    expect(gone.headers.get('X-Robots-Tag')).toContain('noindex')
    expect(gone.headers.get('Content-Security-Policy')).toBeTruthy()
    expect(await gone.text()).toContain('<h1>This passage isn’t shared any more.</h1>')
    const picture = (await handleSharePage(new Request('https://tinct.app/q/abcdefg/image.png'), env, ctx))!
    expect([picture.status, picture.headers.get('Content-Type')]).toEqual([404, 'text/plain; charset=utf-8'])
    expect((await handleSharePage(new Request('https://tinct.app/q/../etc'), env, ctx))).toBeNull()
    expect(await handleSharePage(new Request('https://tinct.app/read/odyssey'), env, ctx)).toBeNull()
  })
})

describe('share input and credit', () => {
  it('stores the drawing flags in the existing tagline column, reading old rows as before', () => {
    // Rows written before the flags: 0 or 1, the highlight colour on and justified.
    expect(readShareFlags(0)).toEqual({ tagline: false, highlight: true, align: 'justify' })
    expect(readShareFlags(1)).toEqual({ tagline: true, highlight: true, align: 'justify' })
    for (const tagline of [false, true]) for (const highlight of [false, true]) for (const align of ['justify', 'left'] as const) {
      expect(readShareFlags(shareFlags({ tagline, highlight, align }))).toEqual({ tagline, highlight, align })
    }
    expect(shareFlags({ tagline: true, highlight: true, align: 'justify' })).toBe(1)
  })

  it('parses query-string and JSON shapes alike', () => {
    expect(parseShareInput({ ...valid, chapterNumber: '9', context: '0', tagline: '1' })).toMatchObject({ chapterNumber: 9, context: false, tagline: true })
    expect(parseShareInput({ ...valid, bookId: '../x' })).toBeNull()
    // The reader's alignment and the highlight colour: older clients send neither.
    expect(parseShareInput(valid)).toMatchObject({ align: 'justify', highlight: true })
    expect(parseShareInput({ ...valid, align: 'left', highlight: '0' })).toMatchObject({ align: 'left', highlight: false })
    expect(parseShareInput({ ...valid, align: 'center', highlight: '1' })).toMatchObject({ align: 'justify', highlight: true })
    expect(parseShareInput({ ...valid, look: 'book' })).toMatchObject({ look: 'book' })
    expect(parseShareInput({ ...valid, look: 'sepia' })).toBeNull()
  })

  it('credits translators, Tinct modern editions and originals', () => {
    const meditations = getBook('meditations')!
    expect(editionCredit(meditations.editions.find(e => e.key === 'original-en')!)).toBe('tr. George Long')
    expect(editionCredit(meditations.editions.find(e => e.key === 'modern-en')!)).toBe('Tinct Modern English')
    expect(editionCredit(getBook('frankenstein')!.editions.find(e => e.key === 'original-en')!)).toBe('Original (1831)')
  })

  it('lists every edition the registry marks as CC BY-SA, and only those', async () => {
    const { readFileSync } = await import('node:fs')
    const source = readFileSync(new URL('./data/bookRegistry.ts', import.meta.url), 'utf8')
    const marked: string[] = []
    for (const block of source.split(/\nexport const /).slice(1)) {
      const id = block.match(/\bid: '([a-z0-9-]+)'/)?.[1]
      if (!id || !/CC BY-SA/.test(block)) continue
      // The licence comment sits in an edition; Tinct's modern rendering shares it ("under the same licence").
      for (const edition of block.split(/\n    \{\n/).slice(1)) {
        const key = edition.match(/key: '([a-z0-9-]+)'/)?.[1]
        if (key && (/CC BY-SA/.test(edition) || (/same licence/.test(block) && /style: 'modern'/.test(edition) && /language: 'en'/.test(edition)))) marked.push(`${id}/${key}`)
      }
    }
    expect(marked.sort()).toEqual(['bacchae/modern-en', 'bacchae/original-en', 'medea/modern-en', 'medea/original-en'])
    for (const entry of marked) {
      const [book, key] = entry.split('/')
      expect(editionLicence(book, key)).toMatchObject({ licence: 'CC BY-SA 4.0' })
    }
    expect(editionLicence('frankenstein', 'original-en')).toBeNull()
    expect(editionLicence('bible', 'webc-en')).toBeNull()
  })
})
