import { existsSync, readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { BOOKS, getBook } from '../data/bookRegistry'
import { LIBRARY_BOOK_META } from '../data/libraryTaxonomy'
import { handleSeoAndStaticRequest } from '../worker/routes/seo'
import type { Book } from '../types'
import { hasLiveModernEnglish } from './modernEnglishPage'
import {
  DEMO_PASSAGE,
  PLAY_ORDER,
  SHAKESPEARE_COPY,
  renderShakespearePage,
  shakespeareDemo,
  shakespearePlays,
  shakespearePoems,
  type EditionFile,
  type VerseLineFile,
} from './shakespearePage'

// The Shakespeare page at /shakespeare (27 Nov 2026; the open book since the design audit he approved on
// 26 Dec 2026): only Shakespeare in the original and in modern English.
const ASSETS = { site: '/lab/site/site.css?v=1', page: '/lab/site/site.js?v=1', css: '/lab/shakespeare/shakespeare.css?v=1' }
const json = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T
const original = json<EditionFile>('public/data/editions/hamlet-original-en.json')
const modern = json<EditionFile>('public/data/editions/hamlet-modern-en.json')
const lines = json<VerseLineFile>('public/data/editions/hamlet-lines.json')
const css = readFileSync('public/lab/shakespeare/shakespeare.css', 'utf8')
const site = readFileSync('public/lab/site/site.css', 'utf8')
const script = readFileSync('public/lab/site/site.js', 'utf8')

const plays = shakespearePlays()
const demo = shakespeareDemo(original, modern, lines, getBook('hamlet')!)
const poems = shakespearePoems()
const html = renderShakespearePage(ASSETS, { plays, demo, poems })
const text = (markup: string) => markup.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')

describe('the plays come from the registry', () => {
  it('lists every Shakespeare play whose Modern English is live, and only those', () => {
    const shelves = new Map(LIBRARY_BOOK_META.map(entry => [entry.id, entry.shelves]))
    const expected = BOOKS.filter(book => book.author === 'William Shakespeare'
      && (shelves.get(book.id) ?? []).some(shelf => shelf.startsWith('shakespeare-')) && hasLiveModernEnglish(book)).map(book => book.id)
    expect(plays.map(play => play.id).sort()).toEqual([...expected].sort())
    expect(new Set(plays.map(play => play.id)).size).toBe(plays.length)
    // A retelling by another author is not a play of his.
    expect(plays.some(play => play.id === 'beautiful-stories-from-shakespeare')).toBe(false)
    for (const play of plays) expect(play.title, play.id).toBe(getBook(play.id)!.title)
  })

  it('counts them in the heading and the description, never a number typed in', () => {
    expect(html).toContain(`<h2 id="plays-title">All ${plays.length} plays</h2>`)
    expect(html).toContain(`<meta name="description" content="${plays.length} Shakespeare plays, `)
    const fewer = renderShakespearePage(ASSETS, { plays: plays.slice(0, 7), demo })
    expect(fewer).toContain('<h2 id="plays-title">All 7 plays</h2>')
    expect(fewer.match(/<li><a class="shk-cover" href="\/reader/g)).toHaveLength(7)
  })

  it('leaves out a play whose Modern English is not live, and one that is not on a Shakespeare shelf', () => {
    const hamlet = getBook('hamlet')!
    const withoutModern = { ...hamlet, editions: hamlet.editions.filter(edition => edition.key !== 'modern-en') } as Book
    expect(shakespearePlays([withoutModern, getBook('macbeth')!]).map(play => play.id)).toEqual(['macbeth'])
    expect(shakespearePlays([{ ...hamlet, noModernEdition: true } as Book])).toEqual([])
    expect(shakespearePlays([{ ...hamlet, id: 'not-on-a-shelf' } as Book])).toEqual([])
    expect(shakespearePlays([{ ...hamlet, author: 'Someone Else' } as Book])).toEqual([])
  })

  it('opens the ten plays of the mockup first, in its order; a play the order does not name follows', () => {
    expect(plays.slice(0, 10).map(play => play.id)).toEqual([
      'hamlet', 'macbeth', 'romeo-and-juliet', 'othello', 'king-lear', 'midsummer', 'twelfth-night', 'the-tempest',
      'much-ado-about-nothing', 'julius-caesar',
    ])
    for (const play of plays) expect(PLAY_ORDER, play.id).toContain(play.id)
    expect(shakespearePlays([getBook('cymbeline')!, getBook('hamlet')!]).map(play => play.id)).toEqual(['hamlet', 'cymbeline'])
  })

  it('gives the Sonnets a section of their own under the plays, not counted among them (30 Nov 2026)', () => {
    expect(poems.map(poem => poem.id)).toEqual(['sonnets'])
    expect(plays.some(play => play.id === 'sonnets')).toBe(false)
    const section = html.slice(html.indexOf('<section class="shk-plays shk-poems" id="poems"'), html.indexOf('</main>'))
    expect(html.indexOf('id="poems"')).toBeGreaterThan(html.indexOf('id="plays"'))
    expect(section).toContain('<h2 id="poems-title">The Sonnets</h2>')
    expect(section.replace(/&amp;/g, '&')).toContain('<li><a class="shk-cover" href="/reader?book=sonnets&mode=free&ref=shakespeare&view=compare"')
    expect(section).toContain('<img src="/covers/v2/sonnets.webp?v=20261201"')
    expect(section).toContain('<a class="shk-title" href="/read/sonnets"><span>Shakespeare&#39;s Sonnets</span></a>'.replace('&#39;', section.includes('&#39;') ? '&#39;' : "'"))
    // Without poems the page has no such section.
    expect(renderShakespearePage(ASSETS, { plays, demo })).not.toContain('id="poems"')
  })

  it('opens every play in the reader\'s free mode, from its cover, in Compare on the desktop; its title links its page', () => {
    // Since 1 Dec 2026 (Anders, "C") the title is its own link, to the play's crawlable /read/ page.
    const playsSection = html.slice(html.indexOf('id="plays"'), html.indexOf('</section>', html.indexOf('id="plays"')))
    const links = [...playsSection.matchAll(/<li><a class="shk-cover" href="([^"]+)"[^>]*><img src="([^"]+)"[^>]*><\/a><a class="shk-title" href="([^"]+)"><span>([^<]+)<\/span><\/a><\/li>/g)]
    expect(links).toHaveLength(plays.length)
    links.forEach((link, index) => {
      const play = plays[index]
      expect(link[1].replace(/&amp;/g, '&')).toBe(`/reader?book=${play.id}&mode=free&ref=shakespeare&view=compare`)
      expect(link[2]).toBe(`/covers/v2/${play.id}.webp?v=20261201`)
      expect(existsSync(`public${link[2].split("?")[0]}`), link[2]).toBe(true)
      expect(link[3]).toBe(`/read/${play.id}`)
      expect(existsSync(`public/read/${play.id}/book.html`), link[3]).toBe(true)
      expect(link[4]).toBe(play.title)
    })
    // No other way into the reader than the covers (the plays and the Sonnets), and no chapter in the address: the
    // reader opens the first scene.
    expect(html.match(/href="\/reader/g)).toHaveLength(plays.length + poems.length)
    expect(html).not.toMatch(/\/reader\?[^"]*chapter=/)
  })
})

describe('the passage is Hamlet, Act 3, Scene 1, from the two editions', () => {
  const scene = original.chapters.find(chapter => chapter.title.startsWith('Act 3, Scene 1'))!
  const at = scene.paragraphs.findIndex(paragraph => paragraph.startsWith('HAMLET. To be, or not to be'))
  const originalSpeech = scene.paragraphs[at]
  const modernSpeech = modern.chapters.find(chapter => chapter.number === scene.number)!.paragraphs[at]

  it('shows the edition files\' own words, row by row, with nothing added, changed or left out between them', () => {
    expect(demo.title).toBe('Hamlet')
    expect(demo.scene).toBe('Act 3, Scene 1')
    expect(demo.rows).toHaveLength(3)
    const shownOriginal = demo.rows.map(row => row.original.join(' ')).join(' ')
    const shownModern = demo.rows.map(row => row.modern).join(' ')
    // One unbroken stretch of each edition's paragraph, from its first word.
    expect(originalSpeech.startsWith(shownOriginal)).toBe(true)
    expect(modernSpeech.startsWith(shownModern)).toBe(true)
    expect(shownOriginal.endsWith(DEMO_PASSAGE.original.last)).toBe(true)
    expect(shownModern.endsWith(DEMO_PASSAGE.modern.last)).toBe(true)
    expect(demo.rows[0].original).toEqual(['HAMLET. To be, or not to be, that is the question:'])
    expect(demo.rows[2].modern).toBe(modernSpeech.slice(modernSpeech.indexOf('To die — to sleep'), modernSpeech.indexOf('To die, to sleep.')).trim())
    for (const row of demo.rows) {
      expect(row.modern.length).toBeGreaterThan(0)
      for (const line of row.original) expect(originalSpeech).toContain(line)
    }
  })

  it('breaks the original where the play\'s verse lines break', () => {
    const offsets = lines.chapters[String(scene.number)][String(at)]
    const shown = demo.rows.flatMap(row => row.original)
    // Every verse line that begins inside the passage begins a line on the page.
    const end = originalSpeech.indexOf(DEMO_PASSAGE.original.last) + DEMO_PASSAGE.original.last.length
    for (const offset of offsets.filter(value => value < end)) {
      const lineStart = originalSpeech.slice(offset, offset + 12)
      expect(shown.some(line => line.startsWith(lineStart.trim().slice(0, 10))), lineStart).toBe(true)
    }
    expect(demo.rows[1].original).toEqual([
      'Whether ’tis nobler in the mind to suffer', 'The slings and arrows of outrageous fortune,',
      'Or to take arms against a sea of troubles,', 'And by opposing end them?',
    ])
    // Without the line file the words are the same, unbroken.
    const plain = shakespeareDemo(original, modern, null, getBook('hamlet')!)
    expect(plain.rows.map(row => row.original.join(' '))).toEqual(demo.rows.map(row => row.original.join(' ')))
    expect(plain.rows[1].original).toHaveLength(1)
  })

  it('fails the build rather than show something else when an edition no longer holds the passage', () => {
    const changed = (file: EditionFile, edit: (paragraph: string) => string): EditionFile => ({
      chapters: file.chapters.map(chapter => chapter.number === scene.number
        ? { ...chapter, paragraphs: chapter.paragraphs.map((paragraph, index) => index === at ? edit(paragraph) : paragraph) }
        : chapter),
    })
    const book = getBook('hamlet')!
    expect(() => shakespeareDemo(changed(original, paragraph => paragraph.replace('To die—to sleep', 'To die, or sleep')), modern, lines, book)).toThrow(/no longer in the passage/)
    expect(() => shakespeareDemo(original, changed(modern, paragraph => paragraph.replace('Is it nobler', 'Which is nobler')), lines, book)).toThrow(/no longer in the passage/)
    expect(() => shakespeareDemo(changed(original, () => 'KING. Something else.'), modern, lines, book)).toThrow(/is not in hamlet/)
    expect(() => shakespeareDemo({ chapters: [] }, modern, lines, book)).toThrow(/has no "Act 3, Scene 1"/)
    // A reworded modern line is shown as the edition now has it.
    const reworded = shakespeareDemo(original, changed(modern, paragraph => paragraph.replace('devoutly to be wished for.', 'an end devoutly to be wished for.')), lines, book)
    expect(reworded.rows[2].modern).toContain('an end devoutly to be wished for.')
  })

  it('sets the original, line by line, on the left page and the modern English on the right', () => {
    const document = new JSDOM(html).window.document
    const [left, right] = [...document.querySelectorAll('.site-open .site-page')]
    expect([left.getAttribute('data-edition'), right.getAttribute('data-edition')]).toEqual(['original', 'modern'])
    const head = (page: Element) => ['.site-page-title', '.site-edition'].map(part => page.querySelector(part)!.textContent)
    expect(head(left)).toEqual(['Hamlet', 'As he wrote it'])
    expect(head(right)).toEqual(['Act 3, Scene 1', 'In modern English'])
    expect([...left.querySelectorAll('.site-line')].map(line => line.textContent)).toEqual(demo.rows.flatMap(row => row.original))
    expect([...right.querySelectorAll('p:not(.site-page-title)')].map(line => line.textContent)).toEqual(demo.rows.map(row => row.modern))
  })
})

describe('the page', () => {
  it('says the headline and one line, once each, and then shows the book and the plays', () => {
    expect(html).toContain('<h1>Shakespeare as he wrote it, and in plain English.</h1>')
    expect(html).toContain('<p class="site-sub">Line by line, free.</p>')
    expect(html).toContain('<section class="shk-plays" id="plays" aria-labelledby="plays-title">')
    expect(html.match(/<h1\b/g)).toHaveLength(1)
    expect(SHAKESPEARE_COPY.plays(23)).toBe('All 23 plays')
  })

  it('shows nothing else: no Start reading, no pricing, no AI features, no account pitch', () => {
    expect(text(html)).not.toMatch(/Start reading|Create account|Premium|Pricing|\$\d|free month|credit card/i)
    expect(text(html)).not.toMatch(/\bAI\b|Explain|companion|Listen|narrat|audiobook|Talk|summary/i)
    expect(html).not.toContain('#pricing')
    expect(html).not.toMatch(/try-moments|try-plans|try-demo|data-try-/)
    // The one account link is a quiet Sign in in the top bar.
    expect(html.match(/href="\/sign-in[^"]*"/g)).toEqual(['href="/sign-in"'])
  })

  it('has no Questions section: the plays are the last thing before the footer (Anders, 27 Nov 2026)', () => {
    expect(html).not.toMatch(/id="questions"|<details|try-below|try-section/)
    expect(text(html)).not.toMatch(/\bQuestions\b/)
    expect(html).toMatch(/<\/ul>\s*<\/section>\s*<\/main>\s*<footer class="site-foot">/)
  })

  it('is indexable and self-canonical, with the shared stylesheet before its own and no inline script', () => {
    expect(html).not.toMatch(/<meta name="robots"/)
    expect(html).toContain('<link rel="canonical" href="https://tinct.app/shakespeare">')
    expect(html).toContain('<meta property="og:url" content="https://tinct.app/shakespeare">')
    expect(html).toContain('<title>Shakespeare in the original and in modern English | Tinct</title>')
    expect(html.indexOf(ASSETS.site)).toBeGreaterThan(0)
    expect(html.indexOf(ASSETS.site)).toBeLessThan(html.indexOf(ASSETS.css))
    // The Worker's content policy allows scripts from files only; structured data (JSON-LD) is data, never run.
    for (const tag of html.match(/<script\b[^>]*>/g)!.filter(tag => !tag.includes('type="application/ld+json"'))) expect(tag).toMatch(/\ssrc="\/lab\//)
    expect(html).not.toMatch(/\son[a-z]+="/)
    expect(html).not.toMatch(/location\.replace|tinct_auth/)
  })

  it('keeps to the design rules: the three type roles, never mono, no capitals by style', () => {
    for (const sheet of [css, site]) {
      const rules = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
      expect(rules).not.toMatch(/mono|Courier|Menlo|Consolas|text-transform|small-caps/i)
      // Every face is one of the three roles (or the surrounding one), never a family named in a rule.
      for (const declared of rules.matchAll(/[\s{;]font(?:-family)?:\s*([^;}]+)/g)) expect(declared[1], declared[0]).toMatch(/var\(--site-(display|book|ui)\)$|^inherit$/)
    }
    // Titles in Playfair Display, the passage in EB Garamond.
    expect(site).toMatch(/\.site-hero h1 \{[^}]*var\(--site-display\)/)
    expect(site).toMatch(/\.site-page \{[^}]*var\(--site-book\)/)
  })
})

describe('desktop shows both editions with no switch; a phone shows one, behind a switch that works', () => {
  it('hides the switch on the desktop and the second edition on a phone, in the stylesheet', () => {
    const [desktop, phone] = site.split('@media (max-width: 699px)')
    expect(desktop).toMatch(/\.site-switch \{ display: none; \}/)
    expect(desktop).not.toMatch(/data-view/)
    expect(phone).toMatch(/\.site-switch \{ display: inline-flex;/)
    expect(phone).toContain('.site-open[data-view="original"] [data-edition="modern"], .site-open[data-view="modern"] [data-edition="original"] { display: none; }')
    // Only Original and Modern: the phone reader has no Both view.
    expect(html.match(/data-open-view="[a-z]+"/g)).toEqual(['data-open-view="original"', 'data-open-view="modern"'])
  })

  const run = (cookie = '') => {
    const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://tinct.app/shakespeare' })
    if (cookie) dom.window.document.cookie = cookie
    dom.window.eval(script)
    return dom.window.document
  }
  it('switches the passage between Original and Modern, and marks the one in use', () => {
    const book = run().querySelector('[data-open-book]')!
    const buttons = [...book.querySelectorAll<HTMLButtonElement>('[data-open-view]')]
    const state = () => [book.getAttribute('data-view'), ...buttons.map(button => button.getAttribute('aria-pressed'))]
    expect(state()).toEqual(['original', 'true', 'false'])
    buttons[1].click()
    expect(state()).toEqual(['modern', 'false', 'true'])
    buttons[0].click()
    expect(state()).toEqual(['original', 'true', 'false'])
    // Nothing on the page calls the server or keeps anything on the device.
    expect(script).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie\s*=/)
  })

  it('asks a visitor to sign in, never a signed-in reader', () => {
    expect(run().querySelectorAll('[data-site-signin]')).toHaveLength(1)
    const signedIn = run('tinct_auth=1')
    expect(signedIn.querySelectorAll('[data-site-signin], .site-wide')).toHaveLength(0)
    expect(signedIn.querySelector('.site-top')!.textContent).toContain('Library')
  })
})

describe('built and served like the modern-English page', () => {
  it('is generated in prebuild, after the sitemap, and is not committed', () => {
    const prebuild = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts.prebuild
    expect(prebuild).toContain('node scripts/seo/build-shakespeare.mjs')
    expect(prebuild.indexOf('build-shakespeare.mjs')).toBeGreaterThan(prebuild.indexOf('generate-sitemap.cjs'))
    expect(readFileSync('.gitignore', 'utf8').split('\n')).toContain('public/shakespeare.html')
    const builder = readFileSync('scripts/seo/build-shakespeare.mjs', 'utf8')
    // It reads the passage's play (DEMO_PASSAGE.bookId) from the edition files, and nothing from the About page.
    for (const source of ['-original-en.json', '-modern-en.json', '-lines.json', 'public/shakespeare.html']) expect(builder, source).toContain(source)
    expect(builder).not.toContain('about.html')
    expect(DEMO_PASSAGE.bookId).toBe('hamlet')
  })

  it('is served indexable by the Worker, to signed-in readers too, with the share image; other spellings redirect', async () => {
    const env = { ASSETS: { fetch: async (request: Request) => new URL(request.url).pathname === '/shakespeare'
      ? new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
      : new Response('nf', { status: 404 }) } }
    const ctx = { waitUntil: () => {} } as unknown as ExecutionContext
    const get = (path: string, cookie?: string) => handleSeoAndStaticRequest(new Request(`https://tinct.app${path}`, cookie ? { headers: { Cookie: cookie } } : undefined), env as never, ctx)
    const page = await get('/shakespeare')
    expect(page.status).toBe(200)
    expect(page.headers.get('X-Robots-Tag')).toBeNull()
    expect(page.headers.get('Cache-Control')).toBe('public, max-age=300, stale-while-revalidate=86400')
    expect(page.headers.get('Content-Security-Policy')).toContain("script-src 'self'")
    const served = await page.text()
    expect(served).toContain('<h1>Shakespeare as he wrote it, and in plain English.</h1>')
    expect(served).toContain('<meta property="og:image" content="https://tinct.app/brand/')
    // Signed-in readers may see it: no redirect.
    const signedIn = await get('/shakespeare', 'tinct_auth=1')
    expect(signedIn.status).toBe(200)
    expect(signedIn.headers.get('Location')).toBeNull()
    for (const path of ['/shakespeare.html', '/shakespeare/']) {
      const moved = await get(path)
      expect(moved.status, path).toBe(301)
      expect(moved.headers.get('Location'), path).toBe('/shakespeare')
    }
    const ad = await get('/shakespeare/?utm_source=x')
    expect(ad.headers.get('Location')).toBe('/shakespeare?utm_source=x')
  })

  it('is in the sitemap and llms.txt, and robots.txt neither names nor blocks it', () => {
    expect(readFileSync('public/sitemap-core.xml', 'utf8')).toContain('<loc>https://tinct.app/shakespeare</loc>')
    expect(readFileSync('scripts/generate-sitemap.cjs', 'utf8')).toContain('${ORIGIN}/shakespeare')
    expect(readFileSync('public/llms.txt', 'utf8')).toContain('https://tinct.app/shakespeare')
    expect(readFileSync('public/robots.txt', 'utf8')).not.toContain('shakespeare')
  })
})

// The crawl graph (SEO, 1 Dec 2026): home, the library hub and the Modern English page, never the noindex /library.
describe('links', () => {
  it('links home, the library hub and Classics in modern English, never /library', () => {
    expect(html).toContain('<a class="site-logo" href="/" aria-label="Tinct home">tinct</a>')
    expect(html).toContain('<a href="/read/">Library</a>')
    expect(html).toContain('<a href="/modern-english">Classics in modern English</a>')
    expect(html).not.toMatch(/href="\/library|href="\/read"/)
  })
})
