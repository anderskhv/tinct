import { describe, expect, it } from 'vitest'
import { danishSlug, nudanskBookForSlug, nudanskBookPath } from './nudanskLinks'
import { nudanskBooks } from './modernEnglishPage'
import { handleSeoAndStaticRequest } from '../worker/routes/seo'

describe('a link that opens one book in Danish', () => {
  it('writes a Danish title as a web address', () => {
    expect(danishSlug('Kriton')).toBe('kriton')
    expect(danishSlug('Sokrates’ forsvarstale')).toBe('sokrates-forsvarstale')
    expect(danishSlug('Ødipus i Kolonos')).toBe('oedipus-i-kolonos')
    expect(danishSlug('Vinden i piletræerne')).toBe('vinden-i-piletraeerne')
    expect(danishSlug('Tusind og én nat')).toBe('tusind-og-en-nat')
    expect(danishSlug('Håndbogen')).toBe('haandbogen')
    expect(danishSlug('Dr. Jekyll og Mr. Hyde')).toBe('dr-jekyll-og-mr-hyde')
  })

  it('gives every book on /nudansk its own address, from the title the page shows', () => {
    const list = nudanskBooks()
    const paths = list.map(book => nudanskBookPath(book.id))
    expect(new Set(paths).size).toBe(list.length)
    for (const book of list) {
      const path = nudanskBookPath(book.id)!
      expect(path, book.id).toBe('/nudansk/' + danishSlug(book.title))
      expect(path, book.id).toMatch(/^\/nudansk\/[a-z0-9]+(?:-[a-z0-9]+)*$/)
      expect(nudanskBookForSlug(path.slice('/nudansk/'.length)), book.id).toBe(book.id)
    }
    expect(nudanskBookPath('crito')).toBe('/nudansk/kriton')
    expect(nudanskBookPath('hamlet')).toBe('/nudansk/hamlet')
  })

  it('opens a book by its other Danish titles, its English title and its id too', () => {
    expect(nudanskBookForSlug('kunsten-at-foere-krig')).toBe('the-art-of-war')
    expect(nudanskBookForSlug('krigskunsten')).toBe('the-art-of-war')
    expect(nudanskBookForSlug('the-art-of-war')).toBe('the-art-of-war')
    expect(nudanskBookForSlug('crito')).toBe('crito')
  })

  it('reads the address as people type it', () => {
    expect(nudanskBookForSlug('Kriton')).toBe('crito')
    expect(nudanskBookForSlug('vinden%20i%20piletr%C3%A6erne')).toBe('wind-in-the-willows')
    expect(nudanskBookForSlug('Ødipus i Kolonos')).toBe('oedipus-at-colonus')
  })

  it('opens nothing for a book that is not offered in Danish, or an unknown name', () => {
    expect(nudanskBookPath('pride-and-prejudice')).toBeNull()
    expect(nudanskBookForSlug('stolthed-og-fordom')).toBeNull()
    expect(nudanskBookForSlug('no-such-book')).toBeNull()
    expect(nudanskBookForSlug('')).toBeNull()
  })
})

describe('the Worker answers /nudansk/<title>', () => {
  // The Danish packs as the build writes them (danishPages.generated.json names the pack of each page): every page
  // of a pack after its marker. Here each pack holds a stand-in for every page it could hold.
  // English pages first, then the Danish ones (da-page), as a pack carries them.
  const pages = [0, ...Array.from({ length: 400 }, (_, index) => index + 1)]
  const pack = (book: string) => pages.map(page => `<!--tinct:chapter-page ${page}-->\n<!doctype html><html lang="en"><body>${book} page ${page}.</body></html>\n`).join('')
    + pages.map(page => `<!--tinct:da-page ${page}-->\n<!doctype html><html lang="da"><head><title>${book} ${page}</title></head><body>${book} side ${page}.</body></html>\n`).join('')
  const env = {
    ASSETS: {
      fetch: async (request: Request) => {
        const match = new URL(request.url).pathname.match(/^\/seo\/(?:chapter|da)-packs\/([a-z0-9-]+)\/\d+\.txt$/)
        return match ? new Response(pack(match[1])) : new Response('nf', { status: 404 })
      },
    },
  }
  const ctx = { waitUntil: () => {} } as unknown as ExecutionContext
  const get = (path: string, method = 'GET') => handleSeoAndStaticRequest(new Request(`https://tinct.app${path}`, { method }), env as never, ctx)

  it('serves a book\'s Danish page at its Danish title (1 Dec 2026), the address its /nudansk card names', async () => {
    for (const [path, bookId] of [['/nudansk/kriton', 'crito'], ['/nudansk/vinden-i-piletraeerne', 'wind-in-the-willows'], ['/nudansk/hamlet', 'hamlet']]) {
      const response = await get(path)
      expect(response.status, path).toBe(200)
      expect(response.headers.get('X-Robots-Tag'), path).toBeNull()
      const html = await response.text()
      expect(html, path).toContain(`${bookId} side 0.`)
      expect(html, path).not.toContain('page 0.')
      expect(nudanskBookPath(bookId), path).toBe(path)
    }
    const head = await get('/nudansk/kriton', 'HEAD')
    expect(head.status).toBe(200)
    expect(await head.text()).toBe('')
  })

  it('sends every other name of the book, a capital, .html or a trailing slash, to that address for good', async () => {
    for (const [path, target] of [['/nudansk/kriton/', '/nudansk/kriton'], ['/nudansk/Kriton', '/nudansk/kriton'], ['/nudansk/crito', '/nudansk/kriton'],
      ['/nudansk/kunsten-at-foere-krig', '/nudansk/krigskunsten'], ['/nudansk/kriton.html', '/nudansk/kriton'], ['/nudansk/Kriton/Kapitel-2', '/nudansk/kriton/kapitel-2'],
      ['/nudansk/hamlet/akt-1-scene-2/', '/nudansk/hamlet/akt-1-scene-2']]) {
      const response = await get(path)
      expect(response.status, path).toBe(301)
      expect(response.headers.get('Location'), path).toBe(target)
    }
    expect((await get('/nudansk/crito?ref=x')).headers.get('Location')).toBe('/nudansk/kriton?ref=x')
  })

  it('serves chapters and scenes, noindex where the English chapter pages are', async () => {
    const crito = await get('/nudansk/kriton/kapitel-2')
    expect(crito.status).toBe(200)
    expect(await crito.text()).toContain('crito side 2.')
    // Crito's English chapter pages are not on the allowlist: its Danish ones are not indexed either.
    expect(crito.headers.get('X-Robots-Tag')).toBe('noindex, follow')
    const frankenstein = await get('/nudansk/frankenstein/kapitel-5')
    expect(frankenstein.status).toBe(200)
    expect(frankenstein.headers.get('X-Robots-Tag')).toBeNull()
    const scene = await get('/nudansk/hamlet/akt-3-scene-1')
    expect(scene.status).toBe(200)
    expect(await scene.text()).toContain('hamlet side 8.')
    expect(scene.headers.get('X-Robots-Tag')).toBeNull()
    for (const path of ['/nudansk/kriton/kapitel-99', '/nudansk/kriton/kapitel-0', '/nudansk/hamlet/kapitel-2', '/nudansk/kriton/akt-1-scene-1', '/nudansk/kriton/2']) {
      expect((await get(path)).status, path).toBe(404)
    }
    // The packs themselves are never served.
    expect((await get('/seo/da-packs/hamlet/0.txt')).status).toBe(404)
    expect((await get('/seo/chapter-packs/crito/0.txt')).status).toBe(404)
  })

  it('sends a name that is no Danish book to the page', async () => {
    for (const path of ['/nudansk/no-such-book', '/nudansk/stolthed-og-fordom', '/nudansk/%E0%A4%A', '/nudansk/kriton/kapitel-2/x']) {
      const response = await get(path)
      expect(response.status, path).toBe(302)
      expect(response.headers.get('Location'), path).toBe('/nudansk')
    }
  })

  it('keeps the free-mode address the card cover uses', () => {
    const card = nudanskBooks().find(book => book.id === 'crito')!
    expect(card.href).toBe('/reader?book=crito&mode=free&ref=nudansk')
  })
})
