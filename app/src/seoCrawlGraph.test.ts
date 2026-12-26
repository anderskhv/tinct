import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PAGE_FOOTER_LINKS, bookShelfLinks, bookShelvesHtml } from './seo/scenePages'
import { DA_PAGE_COPY } from './seo/pageCopy'

// The crawl graph (SEO, 1 Dec 2026): the home page's footer, no links to the noindex /library (or the redirects
// /app?view=library and bare /read) on public pages, and every indexable shelf hub reachable from /read/ and from
// the book pages of its books.

const read = (file: string) => readFileSync(file, 'utf8')
const home = read('public/lab/library_2/index.html')
const hubs = (JSON.parse(read('src/data/chapterPages.generated.json')) as { hubs: Record<string, boolean> }).hubs
const hrefs = (html: string) => [...html.matchAll(/\shref="([^"]*)"/g)].map(match => match[1].replace(/&amp;/g, '&'))
const OFF_GRAPH = /^(?:\/library(?:[/?#]|$)|\/app\?view=library|\/read(?:[?#]|$))/

describe('the home page (/, the library)', () => {
  it('has a logo to /, and keeps the Add file entry without a static address (the script sets it)', () => {
    expect(home).toContain('<a class="logo" href="/" aria-label="Tinct home">tinct</a>')
    const addFile = home.match(/<a id="search-add-file"[^>]*>/)![0]
    expect(addFile).not.toContain('href=')
    expect(addFile).toContain('hidden')
    expect(read('public/lab/library_2/add-to-tinct.js')).toMatch(/export function syncSearchAddFile\(link\)\{\s*if\(!link\)return;\s*link\.href=ADD_FILE_PAGE;/)
  })

  it('ends with a footer of absolute links, below the shelves', () => {
    const footer = home.match(/<footer class="site-footer"[\s\S]*?<\/footer>/)![0]
    expect(home.indexOf('<div id="shelves"></div>')).toBeLessThan(home.indexOf(footer))
    expect(home.indexOf(footer)).toBeLessThan(home.indexOf('</main>'))
    expect(hrefs(footer)).toEqual([
      '/read/', '/modern-english', '/shakespeare', '/nudansk', '/byob', '/about',
      '/read/hamlet', '/read/odyssey', '/read/pride-and-prejudice', '/read/crime-and-punishment', '/read/meditations', '/read/frankenstein', '/read/moby-dick', '/read/the-prince',
      '/credits', '/privacy', '/terms', '/copyright', 'mailto:contact@tinct.app',
    ])
    // Under <base href="/lab/library_2/">, a relative link would point into the asset folder.
    for (const href of hrefs(footer)) expect(href, href).toMatch(/^(?:\/|mailto:)/)
    expect(read('public/lab/library_2/styles.css')).toContain('.site-footer{')
  })
})

describe('public pages link the indexable library, never /library', () => {
  const books = readdirSync('public/read').filter(id => existsSync(`public/read/${id}/book.html`))
  const pages = ['about', 'byob', 'credits', 'copyright', 'privacy', 'terms', '404', 'read/index'].map(name => `public/${name}.html`)
    .concat(books.map(id => `public/read/${id}/book.html`))
  it.each(pages)('%s', file => {
    for (const href of hrefs(read(file))) expect(OFF_GRAPH.test(href), `${file}: ${href}`).toBe(false)
  })

  // One button, to the library, since 26 Dec 2026 (the page is noindex: the hub's own links are elsewhere).
  it('gives the 404 page the library and the collection pages', () => {
    const links = hrefs(read('public/404.html'))
    for (const href of ['/', '/modern-english', '/shakespeare', '/byob']) expect(links, href).toContain(href)
  })

  it('gives /read/ and every reading page\'s footer the collection pages (2 Dec 2026)', () => {
    const hub = read('public/read/index.html')
    const footer = hub.slice(hub.indexOf('<footer class="site">'), hub.indexOf('</footer>'))
    for (const href of ['/modern-english', '/shakespeare']) expect(hrefs(footer), href).toContain(href)
    for (const href of ['/modern-english', '/shakespeare']) expect(PAGE_FOOTER_LINKS.map(([link]) => link), href).toContain(href)
    expect(DA_PAGE_COPY.footerLinks.map(([link]) => link)).toContain('/nudansk')
  })
})

describe('shelf hubs', () => {
  const indexable = Object.entries(hubs).filter(([, open]) => open).map(([id]) => id)

  it('are each linked once from /read/', () => {
    const hub = read('public/read/index.html')
    const list = hub.slice(hub.indexOf('<ul class="shelf-links">'), hub.indexOf('</ul>', hub.indexOf('<ul class="shelf-links">')))
    expect(hrefs(list).sort()).toEqual(indexable.map(id => `/read/shelf/${id}`).sort())
    expect(indexable).toEqual(expect.arrayContaining(['gothic-novels', 'on-war']))
  })

  it('count the plays with scene pages as indexable books: the tragedies hub is indexable and the plays link it (2 Dec 2026)', () => {
    expect(hubs['shakespeare-tragedy']).toBe(true)
    // No play with scene pages is a comedy, history or romance.
    expect([hubs['shakespeare-comedy'], hubs['shakespeare-history'], hubs['shakespeare-romance']]).toEqual([false, false, false])
    for (const play of ['hamlet', 'macbeth', 'othello', 'julius-caesar', 'romeo-and-juliet']) {
      expect(bookShelfLinks(play, hubs).map(shelf => shelf.id), play).toContain('shakespeare-tragedy')
    }
  })

  it('are linked from the book pages of their books, only when indexable', () => {
    expect(bookShelfLinks('frankenstein', hubs).map(shelf => shelf.id)).toEqual(['english-novels', 'gothic-novels'])
    expect(bookShelfLinks('frankenstein', { ...hubs, 'gothic-novels': false }).map(shelf => shelf.id)).toEqual(['english-novels'])
    expect(bookShelfLinks('no-such-book', hubs)).toEqual([])
    expect(bookShelvesHtml([])).toBe('')
    expect(bookShelvesHtml([{ id: 'gothic-novels', title: 'The Gothic' }])).toBe('\n<p class="book-head-facts book-head-shelves"><span>Shelves:</span><a href="/read/shelf/gothic-novels" data-scene-keep>The Gothic</a></p>')
    const page = read('public/read/frankenstein/book.html')
    expect(page).toContain('<p class="breadcrumb book-shelves">Shelves: <a href="/read/shelf/english-novels">19th-Century English Novels</a> · <a href="/read/shelf/gothic-novels">The Gothic</a></p>')
  })
})
