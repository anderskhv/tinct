import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { BOOKS, getBook } from './data/bookRegistry'
import notes from './data/editionNotes.generated.json'
import chapterPagesManifest from './data/chapterPages.generated.json'
import { handleSeoAndStaticRequest, HOME_H1, HOME_TITLE } from './worker/routes/seo'
import { renderChapterPages, renderShelfHubs } from './seo/chapterPages'
import { withoutRestrictedCards } from './worker/lib/regionGate'
import { renderScenePages } from './seo/scenePages'
import { renderModernEnglishPage } from './seo/modernEnglishPage'
import { renderShakespearePage, shakespeareDemo, shakespearePlays, shakespearePoems, type EditionFile, type VerseLineFile } from './seo/shakespearePage'

// Structured data on the public pages (SEO audit, 1 Dec 2026): every JSON-LD block parses, and says only what the page
// shows. The pages come from the same renderers and files the build uses; when a build is present (dist/), every page
// in it is parsed too (scripts/check-chapter-pages.mjs does the same on CI's build, through the Worker).

type Node = Record<string, unknown> & { '@type'?: string }
const read = (file: string) => readFileSync(file, 'utf8')
const json = <T>(file: string): T => JSON.parse(read(file)) as T

/** Every JSON-LD block of a page, parsed (a block that does not parse throws, naming the page). */
function blocks(html: string, where: string): unknown[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => {
    try { return JSON.parse(match[1]) } catch (error) { throw new Error(`${where}: JSON-LD does not parse: ${(error as Error).message}`) }
  })
}
/** The typed nodes of a page's blocks: each block's @graph, or the block. */
const nodes = (html: string, where: string): Node[] => blocks(html, where).flatMap(block => ((block as { '@graph'?: Node[] })['@graph'] ?? [block]) as Node[])
const typed = (html: string, where: string, type: string) => nodes(html, where).filter(node => node['@type'] === type)
const crumbs = (node: Node) => (node.itemListElement as Array<{ position: number; name: string; item: string }>)
const text = (html: string) => new JSDOM(`<p>${html}</p>`).window.document.body.textContent!.replace(/\s+/g, ' ').trim()

describe('the home page (/)', () => {
  const library = read('public/lab/library_2/index.html')
  const env = { ASSETS: { fetch: async () => new Response(library, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) } }
  const home = async () => (await handleSeoAndStaticRequest(new Request('https://tinct.app/'), env as never, { waitUntil() {} } as never))!.text()

  it('is titled and headed by search intent, under 60 characters', async () => {
    const html = await home()
    expect(html).toContain(`<title>${HOME_TITLE}</title>`)
    // SEO Week 1 (Anders, 10 Dec 2026): the new title, and the h1 shown above the featured book.
    expect(HOME_TITLE).toBe('Tinct: classics in modern English beside the original')
    expect(HOME_TITLE.length).toBeLessThanOrEqual(60)
    expect(html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g)).toEqual([`<h1 class="home-h1">${HOME_H1}</h1>`])
    expect(HOME_H1).toBe('Read classic books in modern English')
    expect(html).toContain(`<div class="hero-copy"><h1 class="home-h1">${HOME_H1}</h1>`)
  })

  it('keeps the h1 for search engines and screen readers but does not show it (Anders, 2 Jan 2027)', () => {
    const css = read(join(process.cwd(), 'public/lab/library_2/styles.css'))
    const rules = css.match(/\.hero-copy \.home-h1\{[^}]*\}/g) ?? []
    expect(rules).toHaveLength(1)
    expect(rules[0]).toContain('position:absolute')
    expect(rules[0]).toContain('clip:rect(0,0,0,0)')
    expect(rules[0]).toContain('width:1px')
    expect(rules[0]).toContain('overflow:hidden')
    expect(rules[0]).not.toMatch(/display:none|visibility:hidden/)
  })

  it('links every shelf hub and every book page as plain HTML (SEO Week 1)', async () => {
    const html = await home()
    const books = [...html.matchAll(/<a href="\/read\/([a-z0-9-]+)">/g)].map(match => match[1])
    expect(new Set(books).size).toBeGreaterThanOrEqual(100)
    expect(books).toContain('odyssey')
    const hubs = [...html.matchAll(/<a href="\/read\/shelf\/([a-z0-9-]+)">/g)].map(match => match[1])
    // Every indexable shelf hub (16 at SEO Week 1, 21 after Wave 4 on 10 Dec 2026), once each.
    const indexableHubs = Object.entries(chapterPagesManifest.hubs as Record<string, boolean>).filter(([, indexable]) => indexable).map(([id]) => id)
    expect(hubs.slice().sort()).toEqual(indexableHubs.sort())
    expect(html).toContain('<nav class="site-footer-books" aria-label="All books"><details><summary>All books</summary><ul>')
  })

  // sameAs: Tinct's own profiles, confirmed by Anders on 10 Dec 2026.
  it('names the organisation and the site, with what terms.html says and its confirmed profiles', async () => {
    const html = await home()
    const [organization] = typed(html, '/', 'Organization')
    expect(organization).toEqual({
      '@type': 'Organization', '@id': 'https://tinct.app/#organization', name: 'Tinct', url: 'https://tinct.app',
      logo: 'https://tinct.app/brand/20260921/apple-touch-icon.png', email: 'contact@tinct.app',
      legalName: 'Tinct ApS',
      founder: { '@type': 'Person', name: 'Anders K. Hvelplund' },
      address: { '@type': 'PostalAddress', addressLocality: 'Copenhagen', addressCountry: 'DK' },
      sameAs: ['https://www.instagram.com/tinctapp/', 'https://www.tiktok.com/@tinct.app', 'https://www.youtube.com/@Tinct'],
    })
    expect(existsSync('public/brand/20260921/apple-touch-icon.png')).toBe(true)
    expect(read('public/terms.html')).toContain('operated by Tinct ApS (CVR 46867645), Luftmarinegade 130, 1432 København K, Denmark (contact@tinct.app)')
    expect(typed(html, '/', 'WebSite')).toHaveLength(1)
  })
})

describe('/about', () => {
  const html = read('public/about.html')
  const doc = new JSDOM(html).window.document

  it('offers Free, Premium monthly and Premium yearly at the prices the Pricing section shows', () => {
    const [app] = typed(html, '/about', 'SoftwareApplication')
    const offers = app.offers as Array<{ name: string; price: string; priceCurrency: string }>
    const shown = (key: string) => doc.querySelector(`[data-price="${key}"]`)!.textContent!.trim()
    expect(offers.map(offer => [offer.name, `$${offer.price}`, offer.priceCurrency])).toEqual([
      ['Free', shown('free'), 'USD'], ['Premium, monthly', shown('month'), 'USD'], ['Premium, yearly', shown('year'), 'USD'],
    ])
    expect([shown('free'), shown('month'), shown('year')]).toEqual(['$0', '$5', '$50'])
  })

  it('answers the five visible questions word for word', () => {
    const [faq] = typed(html, '/about', 'FAQPage')
    const visible = [...doc.querySelectorAll('#questions details')].map(details => [
      details.querySelector('summary')!.textContent!.trim(), details.querySelector('p')!.textContent!.trim(),
    ])
    expect(visible).toHaveLength(5)
    const entities = faq.mainEntity as Array<{ '@type': string; name: string; acceptedAnswer: { '@type': string; text: string } }>
    expect(entities.map(entity => [entity.name, entity.acceptedAnswer.text])).toEqual(visible)
    for (const entity of entities) expect([entity['@type'], entity.acceptedAnswer['@type']]).toEqual(['Question', 'Answer'])
  })

  it('has a breadcrumb from the home page', () => {
    const [breadcrumb] = typed(html, '/about', 'BreadcrumbList')
    expect(crumbs(breadcrumb).map(step => step.item)).toEqual(['https://tinct.app/', 'https://tinct.app/about'])
  })
})

describe('the collection pages', () => {
  const shakespeare = renderShakespearePage(
    { site: '/t.css', page: '/t.js', css: '/s.css' },
    {
      plays: shakespearePlays(),
      demo: shakespeareDemo(json<EditionFile>('public/data/editions/hamlet-original-en.json'), json<EditionFile>('public/data/editions/hamlet-modern-en.json'), json<VerseLineFile>('public/data/editions/hamlet-lines.json'), getBook('hamlet')!),
      poems: shakespearePoems(),
    },
  )
  const assets = { site: '/t.css', page: '/t.js', css: '/m.css', js: '/m.js' }
  it.each([
    ['/modern-english', renderModernEnglishPage(assets)],
    ['/nudansk', renderModernEnglishPage(assets, undefined, 'da')],
    ['/shakespeare', shakespeare],
  ])('%s is a CollectionPage with a breadcrumb, named as its title says', (path, html) => {
    const [page] = typed(html, path, 'CollectionPage')
    expect(page.url).toBe(`https://tinct.app${path}`)
    expect(page.description).toBe(text(html.match(/<meta name="description" content="([^"]*)">/)![1]))
    const [breadcrumb] = typed(html, path, 'BreadcrumbList')
    expect(crumbs(breadcrumb).map(step => step.item)).toEqual(['https://tinct.app/', `https://tinct.app${path}`])
  })
})

describe('book, chapter, scene and shelf pages', () => {
  const edition = (id: string, key: string) => json<never>(`public/data/editions/${id}-${key}.json`)
  const book = (id: string) => BOOKS.find(entry => entry.id === id)!
  const jane = renderChapterPages({ book: book('jane-eyre'), modern: edition('jane-eyre', 'modern-en'), original: edition('jane-eyre', 'original-en'), originalKey: 'original-en', note: (notes.books as Record<string, string>)['jane-eyre'], indexable: true, bookPage: true })
  const hamlet = renderScenePages({ book: { id: 'hamlet', title: 'Hamlet', author: 'William Shakespeare' }, modern: edition('hamlet', 'modern-en'), original: edition('hamlet', 'original-en'), bookPage: { source: null } })

  it('every chapter and scene page parses, with a breadcrumb that ends at the page', () => {
    for (const page of [...jane, ...hamlet]) {
      const where = `${page.bookId} ${page.chapterNumber}`
      const [breadcrumb] = typed(page.html, where, 'BreadcrumbList')
      const canonical = page.html.match(/<link rel="canonical" href="([^"]+)">/)![1]
      const last = crumbs(breadcrumb).at(-1)!.item
      // The first chapter's own page points at the book page, so its breadcrumb ends at its own address.
      expect(last === canonical || page.chapterNumber === 1, `${where}: ${last} vs ${canonical}`).toBe(true)
      expect(crumbs(breadcrumb)[0].item).toBe('https://tinct.app/read/')
    }
  })

  it('every /read/{bookId} library book page has the book and its breadcrumb', () => {
    const books = readdirSync('public/read').filter(id => existsSync(`public/read/${id}/book.html`))
    expect(books.length).toBeGreaterThan(100)
    for (const id of books) {
      const html = read(`public/read/${id}/book.html`)
      expect(typed(html, id, 'Book')).toHaveLength(1)
      const [breadcrumb] = typed(html, id, 'BreadcrumbList')
      expect(crumbs(breadcrumb).map(step => step.item), id).toEqual(['https://tinct.app/read/', `https://tinct.app/read/${id}`])
    }
  })

  it('every shelf hub parses, with its breadcrumb', () => {
    const hubs = renderShelfHubs({ books: BOOKS.map(entry => ({ id: entry.id, title: entry.title, modern: true, cover: null })), indexableBooks: new Set() })
    expect(hubs.length).toBeGreaterThan(20)
    for (const hub of hubs) {
      expect(typed(hub.html, hub.shelfId, 'CollectionPage')).toHaveLength(1)
      expect(crumbs(typed(hub.html, hub.shelfId, 'BreadcrumbList')[0]).map(step => step.item)).toEqual(['https://tinct.app/read/', `https://tinct.app/read/shelf/${hub.shelfId}`])
    }
    // Where a book is not offered, the region gate takes its card and its entry out, and the data still parses.
    const russians = hubs.find(hub => hub.shelfId === 'russian-novels')!
    const gated = withoutRestrictedCards(russians.html, new Set(['master-and-margarita']))
    const [collection] = typed(gated, 'gated russian-novels', 'CollectionPage')
    const parts = (collection.hasPart as Array<{ url: string }>).map(part => part.url)
    expect(parts).toContain('https://tinct.app/read/crime-and-punishment')
    expect(parts).not.toContain('https://tinct.app/read/master-and-margarita')
    expect(gated).not.toContain('href="/read/master-and-margarita"')
    expect(gated).not.toContain('Master and Margarita')
  })
})

// A local build, when there is one: every HTML page and chapter pack in dist/ (CI checks its own build in
// scripts/check-chapter-pages.mjs).
const DIST = 'dist'
describe.skipIf(!existsSync(join(DIST, 'seo/chapter-packs')))('the built pages (dist/)', () => {
  it('every JSON-LD block in the build parses', () => {
    let pages = 0
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const file = join(dir, name)
        if (statSync(file).isDirectory()) { if (!['assets', 'data', 'covers', 'brand', 'fonts'].includes(name)) walk(file); continue }
        if (!/\.(html|txt)$/.test(name)) continue
        const html = read(file)
        if (!html.includes('application/ld+json')) continue
        blocks(html, file)
        pages += 1
      }
    }
    walk(DIST)
    expect(pages).toBeGreaterThan(100)
  }, 120_000)
})
