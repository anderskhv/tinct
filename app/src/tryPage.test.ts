import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { handleSeoAndStaticRequest, withTryDemo, TRY_DEMO_SCRIPT } from './worker/routes/seo'
import { CARDS_COPY } from './cards/cardsCopy'
import { TRIAL_DAYS } from './worker/lib/aiAllowance'
import { firstSentenceWords } from './lab/tryDemo/tryDemo'
import { LAB_EXPLAIN_PROMPT } from './companion/companionRequest'
import { parseChapterNotesBeats } from './chapterNotes'

// The Try page (docs/try-page/BRIEF.md), the About page at /about since 19 Nov 2026 (Anders); /try redirects there.
const page = readFileSync('public/about.html', 'utf8')
const script = readFileSync('public/lab/about/landing.js', 'utf8')
const css = readFileSync('public/lab/about/landing.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ')

function worker(cookie?: string) {
  const env = {
    ASSETS: {
      fetch: async (request: Request) => new URL(request.url).pathname === '/about'
        ? new Response(page, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
        : new Response('nf', { status: 404 }),
    },
  }
  const ctx = { waitUntil: () => {} } as unknown as ExecutionContext
  return (pathname: string) => handleSeoAndStaticRequest(new Request(`https://tinct.app${pathname}`, cookie ? { headers: { Cookie: cookie } } : undefined), env as never, ctx)
}

describe('/about is the Try page, and /try redirects to it', () => {
  it('is indexable: no noindex in the page or the header, self-canonical, one h1, the brand promise in its titles', async () => {
    expect(page).not.toMatch(/name="robots"/)
    const response = await worker()('/about')
    expect(response.status).toBe(200)
    expect(response.headers.get('X-Robots-Tag')).toBeNull()
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=300, stale-while-revalidate=86400')
    expect(response.headers.get('Content-Security-Policy')).toContain("script-src 'self'")
    const html = await response.text()
    expect(html).toMatch(/<h1\b[^>]*>No text is<br>beyond you\.<\/h1>/)
    expect(page).toContain('<link rel="canonical" href="https://tinct.app/about">')
    expect(page).toContain('<meta property="og:url" content="https://tinct.app/about">')
    // The title by search intent since 1 Dec 2026 (SEO audit).
    expect(page).toContain('<title>Tinct Reading App — Modern Classics, AI Margin Help &amp; Audio</title>')
    expect(page).toContain('<meta property="og:title" content="Tinct Reading App — Modern Classics, AI Margin Help &amp; Audio">')
    expect(page.match(/<h1\b/g)).toHaveLength(1)
  })

  it('/try, /try.html and /try/ redirect permanently to /about, keeping the query string', async () => {
    for (const path of ['/try', '/try.html', '/try/']) {
      const response = await worker()(path)
      expect(response.status, path).toBe(301)
      expect(response.headers.get('Location'), path).toBe('/about')
    }
    const ad = await worker()('/try?ref=launch&utm_source=x')
    expect(ad.status).toBe(301)
    expect(ad.headers.get('Location')).toBe('/about?ref=launch&utm_source=x')
  })

  it('does not send a signed-in reader away (no Worker redirect, no head guard)', async () => {
    const response = await worker('tinct_auth=1')('/about')
    expect(response.status).toBe(200)
    expect(response.headers.get('Location')).toBeNull()
    expect(page).not.toMatch(/try-guard|location\.replace/)
  })

  it('/about is in the sitemap; /try is not in the sitemap, robots.txt or the llms files', () => {
    expect(readFileSync('public/sitemap-core.xml', 'utf8')).toContain('<loc>https://tinct.app/about</loc>')
    for (const file of ['public/sitemap.xml', 'public/sitemap-core.xml', 'public/sitemap-priority.xml', 'public/sitemap-chapters.xml', 'public/sitemap-nudansk.xml', 'public/robots.txt', 'public/llms.txt', 'public/llms-full.txt']) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/tinct\.app\/try\b|["'(\s]\/try\b/)
    }
  })

  it('nothing in the app, the public pages or the emails links to /try: links name /about', () => {
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const file = join(dir, name)
        if (statSync(file).isDirectory()) { if (!['node_modules', 'read', 'data', 'covers', 'try'].includes(name)) walk(file); continue }
        if (!/\.(tsx?|jsx?|html|cjs|mjs|json)$/.test(name) || /\.test\.|tryPage/.test(name)) continue
        const body = readFileSync(file, 'utf8')
        if (/href=["'`]\/try\b|['"`]\/try['"`?#]|tinct\.app\/try\b/.test(body)) offenders.push(file)
      }
    }
    walk('src'); walk('public')
    // The Worker's own redirect names the path; nothing else may.
    expect(offenders.filter(file => !/worker[\\/]routes[\\/]seo\.ts$/.test(file))).toEqual([])
  })
})

describe('/about content', () => {
  it('takes its prices from the code: $5 a month, $50 a year, a free first month', () => {
    const monthly = CARDS_COPY.monthlyPrice.match(/\$\d+/)![0]
    const yearly = CARDS_COPY.yearlyPrice.match(/\$\d+/)![0]
    expect(page).toContain(`<span data-price="month">${monthly}</span>`)
    expect(page).toContain(`<span data-price="year">${yearly}</span> a year`)
    expect(TRIAL_DAYS).toBe(30)
    expect(page).toContain('First month free')
  })

  it("answers 'Which AI do you use?' as the privacy notice does: Anthropic for the companion, xAI for Talk and narration", () => {
    const privacy = text(readFileSync('public/privacy.html', 'utf8'))
    expect(privacy).toContain("powered by Anthropic's Claude")
    expect(privacy).toContain("Talk (spoken conversation) is powered by xAI's Grok")
    expect(privacy).toContain('xAI also produces the narration voices')
    const answer = text(page.slice(page.indexOf('Which AI do you use?'), page.indexOf('</details>', page.indexOf('Which AI do you use?'))))
    expect(answer).toContain('Claude by Anthropic')
    expect(answer.replace(/’/g, "'")).toContain("xAI's Grok")
    expect(answer).not.toMatch(/train/i)
    expect(page).toContain('<a href="/privacy">privacy statement</a>')
  })

  it('has the footer of the public pages, with /copyright', () => {
    for (const href of ['/read/', '/privacy', '/terms', 'mailto:contact@tinct.app', '/copyright']) expect(page).toContain(`href="${href}"`)
    // The crawl graph (1 Dec 2026): the library is / (the app) or /read/ (the hub), never /library (noindex).
    expect(page).not.toMatch(/href="\/library/)
  })

  it('never uses mono and keeps sentence case on buttons', () => {
    const shared = readFileSync('public/lab/try/try.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') // /shakespeare still uses it
    for (const sheet of [css, shared]) expect(sheet).not.toMatch(/mono|uppercase|letter-spacing:\s*[1-9]/i)
  })
})

describe('the scripted answers (written ahead of time, never generated in development)', () => {
  const data = JSON.parse(readFileSync('public/lab/try/meditations-2.json', 'utf8'))

  it('Explain has the house shape: a lead sentence, then at most two short paragraphs, about 100 words', () => {
    expect(LAB_EXPLAIN_PROMPT).toContain('About 100 words or fewer')
    const paragraphs = data.explain.answer.split(/\n\n/)
    expect(paragraphs.length).toBeLessThanOrEqual(3)
    expect(data.explain.answer.split(/\s+/).length).toBeLessThanOrEqual(100)
    expect(paragraphs[0].split(/(?<=\.)\s/)[0].split(/\s+/).length).toBeLessThanOrEqual(25)
  })

  it('the Summary parses as a chapter card: four beats, short titles, at most 40 words each', () => {
    const beats = parseChapterNotesBeats(data.summary)!
    expect(beats).toHaveLength(4)
    for (const beat of beats) {
      expect(beat.title.split(/\s+/).length).toBeLessThanOrEqual(5)
      expect(beat.text.split(/\s+/).length).toBeLessThanOrEqual(40)
    }
  })

  it('the scripted passage is the first sentence of Book 2 in the original edition', () => {
    const edition = JSON.parse(readFileSync('public/data/editions/meditations-original-en.json', 'utf8'))
    const chapters = edition.chapters ?? edition
    const chapter = (Array.isArray(chapters) ? chapters : Object.values(chapters)).find((item: { number?: number; chapterNumber?: number }) => (item.number ?? item.chapterNumber) === 2) as { paragraphs: Array<string | { text: string }> }
    const first = chapter.paragraphs[0]
    const paragraph = typeof first === 'string' ? first : first.text
    const words = paragraph.split(/\s+/).filter(Boolean)
    const range = firstSentenceWords(paragraph)!
    expect(words.slice(range.fromWord, range.toWord + 1).join(' ')).toBe(data.explain.selection)
  })
})

describe('the reader in demo mode', () => {
  it('gets its demo script first in the head, only for /reader?demo=try', () => {
    const html = '<!doctype html><html><head><script src="/assets/reader-boot.js"></script></head><body></body></html>'
    const demo = withTryDemo(new URL('https://tinct.app/reader?demo=try'), html)
    expect(demo.indexOf(TRY_DEMO_SCRIPT)).toBeGreaterThan(0)
    expect(demo.indexOf(TRY_DEMO_SCRIPT)).toBeLessThan(demo.indexOf('reader-boot'))
    expect(withTryDemo(new URL('https://tinct.app/reader?book=meditations'), html)).toBe(html)
    expect(withTryDemo(new URL('https://tinct.app/reader?demo=other'), html)).toBe(html)
  })

  it('the demo script runs only when /try frames it, and holds storage in memory', () => {
    const demo = readFileSync('public/lab/try/reader-demo.js', 'utf8')
    expect(demo).toContain("params.get('demo') !== 'try'")
    expect(demo).toContain("window.parent.location.pathname === '/try'")
    expect(demo).toMatch(/defineProperty\(window, 'localStorage'/)
    expect(demo).toMatch(/defineProperty\(window, 'sessionStorage'/)
    expect(demo).toContain("headers.set('X-Tinct-Surface', 'try')")
  })

  it('firstSentenceWords skips a section number and stops at the first full stop', () => {
    expect(firstSentenceWords('1. Begin the morning. All these things')).toEqual({ fromWord: 1, toWord: 3 })
    expect(firstSentenceWords('No number here, and no stop')).toEqual({ fromWord: 0, toWord: 5 })
  })

})

describe('the redesign of 23 Dec 2026 (public/lab/about/)', () => {
  const assets = (source: string) => [...source.matchAll(/["'`(]\/?(lab\/about\/[^"'`)?$]+\.\w+)|["'`(](\/lab\/library_2\/assets\/scenes\/[^"'`)?$]+\.\w+)/g)].map(match => (match[1] ?? match[2]).replace(/^\//, ''))

  it('shows the four reading moments on the opened book, then hearing, your own books and the shelf', () => {
    for (const line of ['Stuck on a line? Ask the page.', 'Say so.', 'Hear how it begins.', 'Bring your own.', '120+ classics']) expect(text(page)).toContain(line)
    expect(page).not.toMatch(/<iframe/)
  })

  it('opens the library, real books and /byob, all on this site', () => {
    expect(page).toContain('href="/byob"')
    expect(page).toMatch(/href="\/"[^>]*>Start reading free</)
    for (const id of ['bible', 'the-republic', 'moby-dick']) expect(page).toContain(`href="/read/${id}"`)
    expect(page.replace(/<head>[\s\S]*?<\/head>/, '')).not.toContain('https://tinct.app')
    expect(script).not.toMatch(/https?:\/\/(?!www\.w3\.org)/)
  })

  it('every file the page, its styles and its script name is there', () => {
    const files = [...assets(page), ...assets(script), ...[...css.matchAll(/url\((assets\/[^)]+)\)/g)].map(match => `lab/about/${match[1]}`)]
    const sitemap = readFileSync('public/sitemap-priority.xml', 'utf8') + readFileSync('public/sitemap-core.xml', 'utf8')
    expect(files.length).toBeGreaterThan(8)
    for (const file of files) expect(statSync(`public/${file}`).size, file).toBeGreaterThan(100)
    for (const id of [...script.matchAll(/room: '([\w-]+)'/g)].map(match => match[1])) expect(statSync(`public/lab/about/assets/rooms/${id}-phone.webp`).size, id).toBeGreaterThan(1000)
    for (const [, row] of script.matchAll(/\[('[a-z-]+'(?:, '[a-z-]+'){8,})\]/g)) for (const id of row.replace(/'/g, '').split(', ')) {
      expect(statSync(`public/lab/about/assets/covers/${id}.webp`).size, id).toBeGreaterThan(1000)
      expect(sitemap, id).toContain(`<loc>https://tinct.app/read/${id}</loc>`)
    }
  })

  it('sends nothing, and scrolls only when "Scroll to open the book" is pressed', () => {
    expect(script).not.toMatch(/XMLHttpRequest|sendBeacon|postMessage|scrollBy|scrollIntoView|scrollTop\s*=|fetch\(/)
    expect(script.match(/scrollTo\(/g)).toHaveLength(1)
  })

  it('keeps still for a reader who asks for less motion, and never relies on backface hiding (Safari ignores it here)', () => {
    expect(script).toContain('prefers-reduced-motion')
    expect(css).not.toContain('backface-visibility')
  })
})
