import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import worker from './worker'
import { filterHeldDiscoveryCards, handleIndexNowVerification, handleSeoAndStaticRequest } from './worker/routes/seo'

function routerEnv() {
  const shell = '<!doctype html><html><head><title>Tinct — A New Way to Read</title></head><body>app shell</body></html>'
  const hub = '<!doctype html><html><head><title>Tinct Library</title></head><body><a href="/read/odyssey">The Odyssey</a></body></html>'
  const labSignIn = '<!doctype html><html><head><meta name="robots" content="noindex, noarchive"><title>Sign in</title></head><body><div id="tinct-lab-sign-in">sign in shell</div></body></html>'
  const notFound = '<!doctype html><html><head><title>Page not found — Tinct</title></head><body><a class="nf-wm" href="/">Tinct.</a><h1>This page isn’t on the shelf.</h1><a href="/library">Browse the library</a></body></html>'
  return {
    ASSETS: {
      fetch: async (request: Request) => {
        const url = new URL(request.url)
        if (url.pathname === '/app.html' || url.pathname === '/app') {
          return new Response(shell, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
        }
        if (url.pathname === '/read/index.html') {
          return new Response(null, { status: 307, headers: { Location: '/read/' } })
        }
        if (url.pathname === '/read/') {
          return new Response(hub, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
        }
        if (url.pathname === '/lab/library_2/') { return new Response('<html><head><title>Tinct</title></head><body>approved cinematic library</body></html>', {headers:{'Content-Type':'text/html'}}) }
        if (url.pathname === '/404.html') {
          return new Response(notFound, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
        }
        if (url.pathname === '/lab/sign-in/') {
          return new Response(labSignIn, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
        }
        if (url.pathname === '/lab/prefaces/odyssey.json') {
          return Response.json({ marker: 'complete approved preface' })
        }
        if (url.pathname === '/lab/catalogue.json') {
          return Response.json({ marker: 'published catalogue' })
        }
        if (url.pathname === '/lab/catalogue-runtime.js') {
          if (request.headers.has('If-None-Match')) {
            return new Response(null, { status: 304, headers: { ETag: '"lab-runtime"' } })
          }
          return new Response('window.__labRuntimeLoaded = true', { headers: { 'Content-Type': 'text/javascript' } })
        }
        if (url.pathname === '/lab/interaction-runtime.js') {
          return new Response('window.__labInteractionsLoaded = true', { headers: { 'Content-Type': 'text/javascript' } })
        }
        if (url.pathname === '/lab/library-2-runtime.js') {
          return new Response('window.__labLibrary2Loaded = true', { headers: { 'Content-Type': 'text/javascript' } })
        }
        if (url.pathname === '/lab/library-2-model.js') {
          return new Response('export const library2Model = true', { headers: { 'Content-Type': 'text/javascript' } })
        }
        if (url.pathname === '/lab/auth-status.js') {
          return new Response('window.__labAuthStatusLoaded = true', { headers: { 'Content-Type': 'text/javascript' } })
        }
        if (url.pathname === '/lab/unlock-silence.wav') {
          return new Response('RIFF-unlock-silence', { headers: { 'Content-Type': 'audio/wav' } })
        }
        if (url.pathname === '/lab/narration-hold.wav') {
          return new Response('RIFF-narration-hold', { headers: { 'Content-Type': 'audio/wav' } })
        }
        if (url.pathname === '/lab/sign-in-runtime.js') {
          return new Response('window.__labSignInLoaded = true', { headers: { 'Content-Type': 'text/javascript' } })
        }
        if (url.pathname === '/robots.txt') {
          return new Response('User-agent: *\nAllow: /\nDisallow: /data/\nDisallow: /api/\n', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
        }
        if (url.pathname === '/llms.txt') {
          return new Response('# Tinct\n\nUse public HTML pages for citations.\n', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
        }
        return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
      },
    },
  }
}

const ctx = { waitUntil: () => undefined } as unknown as ExecutionContext

describe('worker SEO routing', () => {
  it.each(['/privacy-policy', '/privacy-policy/', '/privacy-policy.html'])('redirects the legacy privacy URL %s to /privacy', async (pathname) => {
    const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`), routerEnv() as never, ctx)
    expect(resp.status).toBe(301)
    expect(resp.headers.get('Location')).toBe('https://tinct.app/privacy')
  })

  it('leaves /privacy itself to the static privacy.html asset', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/privacy'), routerEnv() as never, ctx)
    expect(resp.status).not.toBe(301)
  })

  it.each([
    ['/lab', '/'],
    ['/lab/', '/'],
    ['/lab/landing', '/'],
    ['/lab/index.html', '/'],
    ['/lab/library', '/library'],
    ['/lab/library_2', '/library'],
    ['/lab/library_2/', '/library'],
    ['/lab/library_2/index.html', '/library'],
    ['/lab/library-2', '/library'],
    ['/lab/library-2/', '/library'],
    ['/lab/reader', '/reader'],
    ['/lab/phone', '/reader?layout=phone'],
    ['/lab/desktop/', '/reader?layout=desktop'],
    ['/lab/sign-in', '/sign-in'],
    ['/lab/sign-in/', '/sign-in'],
    ['/lab/sign-in/index.html', '/sign-in'],
  ])('redirects the old page URL %s permanently to %s', async (pathname, target) => {
    for (const method of ['GET', 'HEAD']) {
      const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`, { method }), routerEnv() as never, ctx)
      expect(resp.status).toBe(308)
      expect(resp.headers.get('Location')).toBe(target)
    }
  })

  it('keeps the query string when redirecting an old page URL', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/lab/library_2/?book=hamlet&view=book-detail'), routerEnv() as never, ctx)
    expect(resp.status).toBe(308)
    expect(resp.headers.get('Location')).toBe('/library?book=hamlet&view=book-detail')
    const phone = await worker.fetch(new Request('https://tinct.app/lab/phone?chrome=v2&voice=v2'), routerEnv() as never, ctx)
    expect(phone.headers.get('Location')).toBe('/reader?voice=v2&layout=phone')
  })

  it('does not redirect asset files under the old folders, and answers unknown /lab pages with 404', async () => {
    const asset = await worker.fetch(new Request('https://tinct.app/lab/sign-in-runtime.js'), routerEnv() as never, ctx)
    expect(asset.status).toBe(200)
    expect(asset.headers.get('Location')).toBeNull()
    const unknown = await worker.fetch(new Request('https://tinct.app/lab/experiment'), routerEnv() as never, ctx)
    expect(unknown.status).toBe(404)
  })

  it.each(['/', '/library', '/library/'])('serves the library at %s with the URL unchanged', async (pathname) => {
    const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`), routerEnv() as never, ctx)
    expect(resp.status).toBe(200)
    expect(resp.headers.get('Location')).toBeNull()
    expect(resp.headers.get('Cache-Control')).toBe('no-store')
    const html = await resp.text()
    expect(html).toContain('approved cinematic library')
    expect(html).not.toContain('app shell')
  })

  it.each(['/sign-in', '/sign-in/'])('serves the sign-in page at %s with the URL unchanged', async (pathname) => {
    const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`), routerEnv() as never, ctx)
    expect(resp.status).toBe(200)
    expect(resp.headers.get('Location')).toBeNull()
    expect(resp.headers.get('X-Robots-Tag')).toContain('noindex')
    const html = await resp.text()
    expect(html).toContain('id="tinct-lab-sign-in"')
    expect(html).not.toContain('app shell')
  })

  it.each([
    ['/lab/catalogue.json', 'application/json', 'published catalogue'],
    ['/lab/prefaces/odyssey.json', 'application/json', 'complete approved preface'],
    ['/lab/catalogue-runtime.js', 'text/javascript', '__labRuntimeLoaded'],
    ['/lab/interaction-runtime.js', 'text/javascript', '__labInteractionsLoaded'],
    ['/lab/library-2-runtime.js', 'text/javascript', '__labLibrary2Loaded'],
    ['/lab/library-2-model.js', 'text/javascript', 'library2Model'],
    ['/lab/auth-status.js', 'text/javascript', '__labAuthStatusLoaded'],
    ['/lab/sign-in-runtime.js', 'text/javascript', '__labSignInLoaded'],
    // Same-origin iPhone audio unlock clip; media-src 'self' admits it.
    ['/lab/unlock-silence.wav', 'audio/wav', 'RIFF-unlock-silence'],
    // Silence that holds the narration element on a locked iPhone between recordings.
    ['/lab/narration-hold.wav', 'audio/wav', 'RIFF-narration-hold'],
  ])('serves the standalone Lab asset %s instead of the app shell', async (pathname, contentType, marker) => {
    const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`), routerEnv() as never, ctx)
    expect(resp.status).toBe(200)
    expect(resp.headers.get('Content-Type')).toContain(contentType)
    const body = await resp.text()
    expect(body).toContain(marker)
    expect(body).not.toContain('app shell')
  })

  it('keeps versioned Lab assets on the static asset path', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/lab/catalogue.json?v=20260903-2'), routerEnv() as never, ctx)
    expect(resp.headers.get('Content-Type')).toContain('application/json')
    expect(await resp.text()).toContain('published catalogue')
  })

  it('returns conditional Lab asset responses without falling through to the app shell', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/lab/catalogue-runtime.js?v=20260903-2', {
      headers: { 'If-None-Match': '"lab-runtime"' },
    }), routerEnv() as never, ctx)
    expect(resp.status).toBe(304)
    expect(await resp.text()).toBe('')
  })

  it('keeps every library script executable under the production CSP', async () => {
    const source = readFileSync(new URL('../public/lab/library_2/index.html', import.meta.url), 'utf8')
    const scripts = [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    expect(scripts.length).toBeGreaterThan(0)
    expect(scripts.every(([, attributes, body]) => /\bsrc=/i.test(attributes) && body.trim() === '')).toBe(true)
    expect(source).toMatch(/src="app\.js\?v=[\w-]+"/)

    const resp = await worker.fetch(new Request('https://tinct.app/library'), routerEnv() as never, ctx)
    const csp = resp.headers.get('Content-Security-Policy') || ''
    const scriptDirective = csp.split(';').find(directive => directive.trim().startsWith('script-src')) || ''
    expect(scriptDirective).toContain("script-src 'self'")
    expect(scriptDirective).not.toContain("'unsafe-inline'")
  })

  it('serves the crawlable hub directly at /read/ instead of redirecting or falling back', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/read/'), routerEnv() as never, ctx)
    expect(resp.status).toBe(200)
    expect(resp.headers.get('Location')).toBeNull()
    expect(resp.headers.get('Cache-Control')).toBe('public, max-age=300, stale-while-revalidate=86400')
    expect(await resp.text()).toContain('href="/read/odyssey"')
  })

  // The crawl graph (SEO, 1 Dec 2026): one address per page.
  it('sends a signed-out /read to /read/ once, permanently, and never cached', async () => {
    for (const method of ['GET', 'HEAD']) {
      const resp = await worker.fetch(new Request('https://tinct.app/read', { method }), routerEnv() as never, ctx)
      expect(resp.status, method).toBe(301)
      expect(resp.headers.get('Location'), method).toBe('/read/')
      expect(resp.headers.get('Cache-Control'), method).toBe('no-store')
    }
  })

  it('keeps a signed-in /read, and any /read with a query, going to the app', async () => {
    const signedIn = await worker.fetch(new Request('https://tinct.app/read', { headers: { Cookie: 'tinct_auth=1' } }), routerEnv() as never, ctx)
    expect(signedIn.status).toBe(302)
    expect(signedIn.headers.get('Location')).toBe('/app')
    expect(signedIn.headers.get('Cache-Control')).toBe('no-store')
    const intent = await worker.fetch(new Request('https://tinct.app/read?signin=1'), routerEnv() as never, ctx)
    expect(intent.status).toBe(302)
    expect(intent.headers.get('Location')).toBe('/app?signin=1')
  })

  it('sends /index.html to / permanently, never to the build\'s landing page', async () => {
    const env = routerEnv()
    const assets = env.ASSETS.fetch
    let landingFetched = false
    env.ASSETS.fetch = async (request: Request) => {
      if (new URL(request.url).pathname === '/index.html') { landingFetched = true; return new Response('old landing', { headers: { 'Content-Type': 'text/html' } }) }
      return assets(request)
    }
    for (const [path, location] of [['/index.html', '/'], ['/index.html?book=odyssey', '/?book=odyssey']]) {
      const resp = await worker.fetch(new Request(`https://tinct.app${path}`), env as never, ctx)
      expect(resp.status, path).toBe(301)
      expect(resp.headers.get('Location'), path).toBe(location)
    }
    expect(landingFetched).toBe(false)
  })

  it.each(['/odyssey', '/odyssey/'])('sends bare book URL %s to that book in the current library', async (pathname) => {
    const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`), routerEnv() as never, ctx)
    expect(resp.status).toBe(302)
    // A shared link puts the book in the hero; it does not open the introduction.
    expect(resp.headers.get('Location')).toBe('/library?book=odyssey')
  })

  // X's card fetcher does not follow the redirect (30 Nov 2026: tinct.app/bible showed no card on X).
  it.each([
    ['Twitterbot/1.0'],
    ['facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'],
    ['Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)'],
    ['WhatsApp/2.23.20.0'],
  ])('gives a link-preview fetcher (%s) the book\'s card at a bare book URL', async (agent) => {
    const resp = await worker.fetch(new Request('https://tinct.app/bible', { headers: { 'User-Agent': agent } }), routerEnv() as never, ctx)
    expect(resp.status).toBe(200)
    const html = await resp.text()
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">')
    expect(html).toContain('<meta property="og:image" content="https://tinct.app/brand/20261201/books/bible.jpg">')
    expect(html).toContain('<meta name="twitter:image" content="https://tinct.app/brand/20261201/books/bible.jpg">')
    expect(html).toMatch(/<meta property="og:title" content="The Bible">/)
    expect(html).toContain('<link rel="canonical" href="https://tinct.app/read/bible">')
    expect(html).toContain('<meta http-equiv="refresh" content="0; url=/library?book=bible">')
    expect(resp.headers.get('Cache-Control')).toBe('no-store')
    expect(resp.headers.get('Vary')).toBe('User-Agent')
  })

  it('still redirects people and search engines from a bare book URL', async () => {
    for (const agent of ['Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 Safari/605.1.15', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', '']) {
      const resp = await worker.fetch(new Request('https://tinct.app/bible', { headers: agent ? { 'User-Agent': agent } : {} }), routerEnv() as never, ctx)
      expect(resp.status, agent).toBe(302)
      expect(resp.headers.get('Location'), agent).toBe('/library?book=bible')
    }
    const unknown = await worker.fetch(new Request('https://tinct.app/not-a-real-book', { headers: { 'User-Agent': 'Twitterbot/1.0' } }), routerEnv() as never, ctx)
    expect(unknown.status).toBe(404)
  })

  it.each(['/notes', '/notes/'])('opens the normal Notes cover with the explicit post-author-note start from %s', async (pathname) => {
    const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`), routerEnv() as never, ctx)
    expect(resp.status).toBe(302)
    expect(resp.headers.get('Location')).toBe('/library?book=notes-from-underground&start=1.2&edition=modern-en&compare=original-en&direct=reader')
    expect(resp.headers.get('Cache-Control')).toBe('no-store')
  })

  it('does not serve the legacy app shell for a bare book URL', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/odyssey'), routerEnv() as never, ctx)
    expect(await resp.text()).not.toContain('app shell')
  })

  it('returns the branded 404 page for an unknown bare book URL', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/not-a-real-book'), routerEnv() as never, ctx)
    expect(resp.status).toBe(404)
    expect(resp.headers.get('Content-Type')).toContain('text/html')
    expect(resp.headers.get('X-Robots-Tag')).toContain('noindex')
    const html = await resp.text()
    expect(html).toContain('Browse the library')
    expect(html).not.toContain('app shell')
  })

  it('returns the branded 404 page for unknown /read/{bookId} routes', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/read/seo-audit-missing-book'), routerEnv() as never, ctx)
    expect(resp.status).toBe(404)
    expect(resp.headers.get('Content-Type')).toContain('text/html')
    expect(resp.headers.get('X-Robots-Tag')).toContain('noindex')
    expect(await resp.text()).toContain('Browse the library')
  })

  it('falls back to an inline branded 404 when /404.html is missing from the build', async () => {
    const env = {
      ASSETS: {
        fetch: async () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } }),
      },
    }
    const resp = await worker.fetch(new Request('https://tinct.app/this-does-not-exist'), env as never, ctx)
    expect(resp.status).toBe(404)
    expect(resp.headers.get('Content-Type')).toContain('text/html')
    const html = await resp.text()
    expect(html).toContain('Tinct')
    expect(html).toContain('href="/read/"')
  })

  it('keeps missing files as plain 404s rather than serving an HTML page', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/missing-image.png'), routerEnv() as never, ctx)
    expect(resp.status).toBe(404)
    expect(resp.headers.get('Content-Type')).toContain('text/plain')
  })

  it('returns no body for a HEAD request to an unknown path', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/this-does-not-exist', { method: 'HEAD' }), routerEnv() as never, ctx)
    expect(resp.status).toBe(404)
    expect(await resp.text()).toBe('')
  })

  it('keeps the public /read/:slug book page for SEO, but in-app opens skip it', async () => {
    const env = {
      ASSETS: {
        fetch: async (request: Request) => {
          const url = new URL(request.url)
          if (url.pathname === '/read/odyssey/book') {
            return new Response('<html>odyssey marketing</html>', {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          }
          if (url.pathname === '/app.html' || url.pathname === '/app') {
            return new Response('<html>app shell</html>', {
              status: 200,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          }
          return new Response('Not found', { status: 404 })
        },
      },
    }

    const marketing = await worker.fetch(new Request('https://tinct.app/read/odyssey'), env as never, ctx)
    expect(await marketing.text()).toContain('odyssey marketing')

    const fromApp = await worker.fetch(new Request('https://tinct.app/read/odyssey?from=app'), env as never, ctx)
    expect(fromApp.status).toBe(302)
    expect(fromApp.headers.get('Location')).toBe('/library?book=odyssey&view=book-detail')

    const signedIn = await worker.fetch(new Request('https://tinct.app/read/odyssey', {
      headers: { Cookie: 'tinct_auth=1' },
    }), env as never, ctx)
    expect(signedIn.status).toBe(302)
    expect(signedIn.headers.get('Location')).toBe('/library?book=odyssey')
  })

  describe('shared book links', () => {
    const library = readFileSync('public/lab/library_2/index.html', 'utf8')
    const bookPage = readFileSync('public/read/wuthering-heights/book.html', 'utf8')
    const env = {
      ASSETS: {
        fetch: async (request: Request) => {
          const url = new URL(request.url)
          if (url.pathname === '/lab/library_2/') return new Response(library, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
          if (url.pathname === '/read/wuthering-heights/book') return new Response(bookPage, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
          return new Response('Not found', { status: 404 })
        },
      },
    }

    it.each(['/read/wuthering-heights', '/read/wuthering-heights/', '/read/wuthering-heights?fbclid=abc', '/read/wuthering-heights/?utm_source=x'])('serves %s as the library with the book in the hero and its search tags', async pathname => {
      const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`), env as never, ctx)
      expect(resp.status).toBe(200)
      expect(resp.headers.get('X-Robots-Tag')).toBeNull()
      const html = await resp.text()
      expect(html).not.toMatch(/name="robots"/)
      expect(html).toContain('<title>Read Wuthering Heights free in modern English | Tinct</title>')
      expect(html).toContain('<link rel="canonical" href="https://tinct.app/read/wuthering-heights">')
      expect(html).toContain('<meta property="og:title" content="Read Wuthering Heights free in modern English | Tinct">')
      expect(html).toContain('<meta property="og:image" content="https://tinct.app/brand/20261201/books/wuthering-heights.jpg">')
      expect(html).toContain('<meta name="twitter:image" content="https://tinct.app/brand/20261201/books/wuthering-heights.jpg">')
      expect(html).not.toContain('og-image-v4.jpg')
      expect(html.match(/<title>/g)).toHaveLength(1)
      expect(html).toContain('"@type":"Book"')
      // The library experience, with this book from the first paint.
      expect(html).toContain('data-linked-book="wuthering-heights"')
      expect(html).toContain('<h1 id="hero-title">Wuthering Heights</h1>')
      expect(html).toContain('<p class="author" id="hero-author">Emily Brontë’s</p>')
      // The cover carries its art tag (book-cover.js COVER_ART_TAG) once the book pages are regenerated.
      expect(html).toMatch(/src="\/covers\/v2\/wuthering-heights\.webp(?:\?v=\w+)?"/)
      expect(html).not.toContain('Frankenstein</h1>')
      expect(html).toContain('<script src="boot.js')
      // Its crawlable text: the book's own opening and chapter links to its chapter pages (since 16 Nov 2026; they
      // went straight into the reader before); no AI-written blurb.
      expect(html).toContain('id="book-about"')
      expect(html).not.toContain('A tenant&#39;s curiosity and a housekeeper&#39;s memory tell the story')
      expect(html).toContain('I have just returned from a visit to my landlord')
      expect(html).toContain('href="/read/wuthering-heights/chapter-3"')
      expect(html.match(/<main\b/g)).toHaveLength(1)
    })

    it('answers HEAD without a body', async () => {
      const resp = await worker.fetch(new Request('https://tinct.app/read/wuthering-heights', { method: 'HEAD' }), env as never, ctx)
      expect(resp.status).toBe(200)
      expect(await resp.text()).toBe('')
    })

    it('puts the linked book in the /library hero, which stays noindex', async () => {
      for (const search of ['?book=wuthering-heights', '?book=wuthering-heights&view=book-detail']) {
        const resp = await worker.fetch(new Request(`https://tinct.app/library${search}`), env as never, ctx)
        expect(resp.status).toBe(200)
        expect(resp.headers.get('X-Robots-Tag')).toContain('noindex')
        const html = await resp.text()
        expect(html).toContain('data-linked-book="wuthering-heights"')
        expect(html).toContain('<h1 id="hero-title">Wuthering Heights</h1>')
        expect(html).not.toContain('id="book-about"')
      }
      const plain = await (await worker.fetch(new Request('https://tinct.app/library?book=not-a-book'), env as never, ctx)).text()
      expect(plain).not.toContain('data-linked-book')
      expect(plain).toContain('<h1 id="hero-title">Frankenstein</h1>')
    })

    it('keeps signed-in readers on their library with the book in focus', async () => {
      const resp = await worker.fetch(new Request('https://tinct.app/read/wuthering-heights?utm_source=x', { headers: { Cookie: 'tinct_auth=1' } }), env as never, ctx)
      expect(resp.status).toBe(302)
      // The link's campaign tags go along (11 Dec 2026), so the library landing keeps its attribution.
      expect(resp.headers.get('Location')).toBe('/library?book=wuthering-heights&utm_source=x')
    })

    it('gives the homepage one <h1>, about Tinct; the featured book is a section heading', async () => {
      const resp = await worker.fetch(new Request('https://tinct.app/'), env as never, ctx)
      expect(resp.status).toBe(200)
      const html = await resp.text()
      expect(html.match(/<h1\b[^>]*>[^<]*<\/h1>/g)).toEqual(['<h1 class="home-h1">Read classic books in modern English</h1>'])
      expect(html).toContain('<h2 id="hero-title">')
    })

    it('caches the public book page briefly, varying by the sign-in cookie', async () => {
      const resp = await worker.fetch(new Request('https://tinct.app/read/wuthering-heights', { headers: { 'User-Agent': 'Googlebot' } }), env as never, ctx)
      expect(resp.status).toBe(200)
      expect(resp.headers.get('Cache-Control')).toBe('public, max-age=300, stale-while-revalidate=86400')
      expect(resp.headers.get('Vary')).toBe('Cookie')
    })

    // The AI-written summary, themes, cast and chapters pages were removed: summary and
    // chapters are one permanent redirect to the indexable book page. (chapter-N is a
    // chapter page again since 16 Nov 2026: worker.chapterPages.test.ts.)
    it.each([
      '/read/wuthering-heights/summary', '/read/wuthering-heights/summary/', '/read/wuthering-heights/summary.html',
      '/read/wuthering-heights/chapters', '/read/wuthering-heights/chapters.html',
    ])('sends the retired page %s to the book page in one 301', async pathname => {
      const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`, { headers: { 'User-Agent': 'Googlebot' } }), env as never, ctx)
      expect(resp.status).toBe(301)
      expect(resp.headers.get('Location')).toBe('/read/wuthering-heights')
      expect(resp.headers.get('Cache-Control')).toBe('public, max-age=86400')
      const target = await worker.fetch(new Request(`https://tinct.app${resp.headers.get('Location')}`, { headers: { 'User-Agent': 'Googlebot' } }), env as never, ctx)
      expect(target.status).toBe(200)
      expect(target.headers.get('X-Robots-Tag')).toBeNull()
      const html = await target.text()
      expect(html).not.toMatch(/name="robots"/)
      expect(html).toContain('<link rel="canonical" href="https://tinct.app/read/wuthering-heights">')
    })

    // Themes and cast are gone since 10 Dec 2026 (SEO Week 1): 410 with the not-found page, noindex.
    it.each(['/read/wuthering-heights/themes', '/read/wuthering-heights/cast.html', '/read/odyssey/themes/', '/read/not-a-book/cast'])('answers the retired page %s with 410 Gone', async pathname => {
      const resp = await worker.fetch(new Request(`https://tinct.app${pathname}`, { headers: { 'User-Agent': 'Googlebot' } }), env as never, ctx)
      expect(resp.status).toBe(410)
      expect(resp.headers.get('Location')).toBeNull()
      expect(resp.headers.get('X-Robots-Tag')).toBe('noindex, noarchive')
      expect(resp.headers.get('Content-Type')).toBe('text/html; charset=utf-8')
    })

    it('names the book page as the canonical of /library?book=, and the library of /library (noindex)', async () => {
      const linked = await worker.fetch(new Request('https://tinct.app/library?book=odyssey'), env as never, ctx)
      expect(linked.headers.get('X-Robots-Tag')).toBe('noindex, noarchive')
      const html = await linked.text()
      expect(html.match(/<link rel="canonical"[^>]*>/g)).toEqual(['<link rel="canonical" href="https://tinct.app/read/odyssey">'])
      const bare = await (await worker.fetch(new Request('https://tinct.app/library'), env as never, ctx)).text()
      expect(bare.match(/<link rel="canonical"[^>]*>/g)).toEqual(['<link rel="canonical" href="https://tinct.app/read/">'])
      const unknown = await (await worker.fetch(new Request('https://tinct.app/library?book=not-a-book'), env as never, ctx)).text()
      expect(unknown.match(/<link rel="canonical"[^>]*>/g)).toEqual(['<link rel="canonical" href="https://tinct.app/read/">'])
    })

    it('sends a retired Bible book summary to the Bible', async () => {
      const resp = await worker.fetch(new Request('https://tinct.app/read/bible-genesis/summary'), env as never, ctx)
      expect(resp.status).toBe(301)
      expect(resp.headers.get('Location')).toBe('/read/bible')
    })

    it('answers a retired page of an unknown book with the branded 404', async () => {
      const resp = await worker.fetch(new Request('https://tinct.app/read/not-a-book/summary'), env as never, ctx)
      expect(resp.status).toBe(404)
      expect(resp.headers.get('X-Robots-Tag')).toBe('noindex, noarchive')
    })
  })

  it('opens the live reader on the named chapter and edition from a legacy /read/{book}?chapter= link', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/read/odyssey?chapter=4&edition=modern-en&compare=original-en&split=1'), routerEnv() as never, ctx)
    expect(resp.status).toBe(302)
    expect(resp.headers.get('Location')).toBe('/reader?book=odyssey&edition=modern-en&chapter=4')
    const noEdition = await worker.fetch(new Request('https://tinct.app/read/odyssey?chapter=2'), routerEnv() as never, ctx)
    expect(noEdition.headers.get('Location')).toBe('/reader?book=odyssey&chapter=2')
    const bad = await worker.fetch(new Request('https://tinct.app/read/odyssey?chapter=x'), routerEnv() as never, ctx)
    expect(bad.headers.get('Location')).toBe('/library?book=odyssey&view=book-detail')
  })

  // QA 2026-10-09: /read/pd-pg-1672/ (a book readers added) answered 404.
  it('opens an added (pd-) book’s /read/ link in the library, or the reader with a chapter, never the 404', async () => {
    for (const cookie of ['', 'tinct_auth=1']) {
      for (const path of ['/read/pd-pg-1672', '/read/pd-pg-1672/']) {
        const resp = await worker.fetch(new Request(`https://tinct.app${path}`, { headers: cookie ? { Cookie: cookie } : {} }), routerEnv() as never, ctx)
        expect(resp.status).toBe(302)
        expect(resp.headers.get('Location')).toBe('/library?book=pd-pg-1672')
      }
    }
    const chapter = await worker.fetch(new Request('https://tinct.app/read/pd-pg-1672/?chapter=2&edition=modern-en'), routerEnv() as never, ctx)
    expect(chapter.status).toBe(302)
    expect(chapter.headers.get('Location')).toBe('/reader?book=pd-pg-1672&edition=modern-en&chapter=2')
    // Not a book id at all: still the branded 404.
    const unknown = await worker.fetch(new Request('https://tinct.app/read/pd-x/'), routerEnv() as never, ctx)
    expect(unknown.status).toBe(404)
  })

  it('serves /reader?book=&edition=&chapter= as the reader without redirecting', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/reader?book=odyssey&edition=modern-en&chapter=4'), routerEnv() as never, ctx)
    expect(resp.status).toBe(200)
  })

  it('serves the reader as a noindex surface', async () => {
    const reader = await worker.fetch(new Request('https://tinct.app/reader?layout=phone'), routerEnv() as never, ctx)
    expect(reader.status).toBe(200)
    expect(reader.headers.get('X-Robots-Tag')).toContain('noindex')
    expect(reader.headers.get('Cache-Control')).toBe('no-store')
    const html = await reader.text()
    expect(html).toContain('name="robots"')
    expect(html).toContain('noindex')

    const head = await worker.fetch(new Request('https://tinct.app/reader', { method: 'HEAD' }), routerEnv() as never, ctx)
    expect(head.headers.get('X-Robots-Tag')).toContain('noindex')
    expect(await head.text()).toBe('')
  })

  it.each(['GET', 'HEAD'])('serves the promoted homepage without noindex (%s)', async method => {
    const response = await worker.fetch(new Request('https://tinct.app/', { method }), routerEnv() as never, ctx)
    expect(response.status).toBe(200)
    expect(response.headers.get('X-Robots-Tag')).toBeNull()
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const body = await response.text()
    if (method === 'HEAD') expect(body).toBe('')
    else {
      expect(body).toContain('approved cinematic library')
      expect(body).not.toContain('noindex')
      expect(body).toContain('href="https://tinct.app/"')
      expect(body).toContain('<meta property="og:image" content="https://tinct.app/brand/20261125/share-tinct-1200x630.jpg">')
      expect(body).toContain('<meta name="twitter:image" content="https://tinct.app/brand/20261125/share-tinct-1200x630.jpg">')
      expect(body).toContain('<meta property="og:description" content="Read, listen and talk with great books, or your own PDFs and articles: the original beside a modern edition, narration, and a companion to ask anything.">')
      // At most 155 characters, as the HTML sends it (a result shows that much whole; 173 before 2 Dec 2026).
      expect(body.match(/<meta name="description" content="([^"]*)">/)![1].length).toBeLessThanOrEqual(155)
      expect(body).toContain('<title>Tinct: classics in modern English beside the original</title>')
      for (const tag of ['twitter:card', 'og:image"', 'twitter:image"']) expect(body.split(tag).length - 1, tag).toBe(1)
    }
  })

  it.each([
    ['/lab/reader?chrome=v2&book=bible&chapter=3&voiceTrial=full', '/reader?book=bible&chapter=3', 308],
    ['/app?signin=1', '/sign-in', 302],
    ['/lab/library?chrome=v2', '/library', 308],
    ['/app?book=ulysses', '/library?book=ulysses&view=book-detail', 302],
  ])('preserves public navigation intent from %s', async (path, target, status) => {
    const response = await worker.fetch(new Request('https://tinct.app' + path), routerEnv() as never, ctx)
    expect(response.status).toBe(status)
    expect(response.headers.get('Location')).toBe(target)
  })

  it.each(['/reader', '/reader/', '/library', '/library/'])('serves clean public route %s without redirecting to lab', async (path) => {
    const response = await worker.fetch(new Request('https://tinct.app' + path), routerEnv() as never, ctx)
    expect(response.status).toBe(200)
    expect(response.headers.get('Location')).toBeNull()
    expect(response.headers.get('X-Robots-Tag')).toContain('noindex')
  })

  it.each(['/library', '/reader', '/reader?layout=phone'])('permits only the Omarchy palette endpoint on %s', async (path) => {
    const resp = await worker.fetch(new Request(`https://tinct.app${path}`), routerEnv() as never, ctx)
    expect(resp.status).toBe(200)
    const policy = resp.headers.get('Content-Security-Policy') || ''
    const connect = policy.split(';').find(directive => directive.trim().startsWith('connect-src')) || ''
    const localSources = connect.split(/\s+/).filter(source => source.startsWith('http:') || source.includes('localhost') || source.includes('127.0.0.1'))
    expect(localSources).toEqual(['http://127.0.0.1:47653/theme'])
    expect(connect).not.toContain('*')
    // A guest's Talk trial runs over the Worker's own relay socket (older Safari does not count wss under 'self').
    expect(connect.split(/\s+/)).toContain('wss://tinct.app')
    expect(policy).toContain("script-src 'self';")
    expect(policy).toContain("frame-ancestors 'self'")
  })

  it('opens the promoted library from /app', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/app'), routerEnv() as never, ctx)
    expect(resp.status).toBe(302)
    expect(resp.headers.get('Location')).toBe('/library')
  })

  it('serves unknown paths as a branded 404, not the legacy app shell', async () => {
    const resp = await worker.fetch(new Request('https://tinct.app/some-deep-app-state'), routerEnv() as never, ctx)
    expect(resp.status).toBe(404)
    expect(resp.headers.get('X-Robots-Tag')).toContain('noindex')
    const html = await resp.text()
    expect(html).toContain('Browse the library')
    expect(html).not.toContain('app shell')
    const csp = resp.headers.get('Content-Security-Policy') || ''
    expect(csp).toContain('wss://api.x.ai')
    expect(csp).not.toContain('api.openai.com')
    expect(csp).toContain('mediastream:')
  })

  it('allows reputable AI crawlers while still blocking junk scrapers', async () => {
    const allowed = await worker.fetch(new Request('https://tinct.app/llms.txt', {
      headers: { 'User-Agent': 'GPTBot/1.0' },
    }), routerEnv() as never, ctx)
    expect(allowed.status).toBe(200)

    const blocked = await worker.fetch(new Request('https://tinct.app/llms.txt', {
      headers: { 'User-Agent': 'Bytespider/1.0' },
    }), routerEnv() as never, ctx)
    expect(blocked.status).toBe(403)
  })
})

describe('worker static routing helpers', () => {
  it('serves the IndexNow key dynamically', async () => {
    const resp = handleIndexNowVerification(
      new Request('https://tinct.app/abc123XYZ.txt'),
      { INDEXNOW_KEY: 'abc123XYZ', ASSETS: { fetch: async () => new Response('not used') } },
    )

    expect(resp?.status).toBe(200)
    expect(resp?.headers.get('Cache-Control')).toBe('public, max-age=3600')
    expect(await resp!.text()).toBe('abc123XYZ')
  })

  it('rejects cross-site JSON data embeds before asset fetch', async () => {
    let assetFetches = 0
    const resp = await handleSeoAndStaticRequest(
      new Request('https://tinct.app/data/editions/odyssey-modern-en.json', {
        headers: { 'sec-fetch-site': 'cross-site' },
      }),
      {
        ASSETS: {
          fetch: async () => {
            assetFetches += 1
            return new Response('{}', { headers: { 'Content-Type': 'application/json' } })
          },
        },
      },
      ctx,
    )

    expect(resp.status).toBe(403)
    expect(resp.headers.get('X-Robots-Tag')).toContain('noindex')
    expect(assetFetches).toBe(0)
  })
})

// Paid traffic and shared links (11 Dec 2026): /read/hamlet?utm_source=google&gclid=… answered 302 to
// /library?book=hamlet and the tags were gone, so the landing had no campaign. Every redirect on an ad or
// shared-link path carries the request's query; the book named by the path wins over a `book` in the query.
describe('redirects keep the campaign tags and share refs', () => {
  const ADS = 'utm_source=google&utm_medium=cpc&utm_campaign=adult-classics&utm_term=odyssey+modern+english&utm_content=ad-1&gclid=EAIaIQ'
  const go = async (path: string, cookie = '') => {
    const resp = await worker.fetch(new Request(`https://tinct.app${path}`, { headers: cookie ? { Cookie: cookie } : {} }), routerEnv() as never, ctx)
    return { status: resp.status, location: resp.headers.get('Location') }
  }
  const params = (location: string | null) => Object.fromEntries(new URL(location!, 'https://tinct.app').searchParams)

  it('/read/{book} for a signed-in reader: the library with the book and every tag', async () => {
    const { status, location } = await go(`/read/hamlet?${ADS}`, 'tinct_auth=1')
    expect(status).toBe(302)
    expect(location).toBe(`/library?book=hamlet&${ADS}`)
  })

  it('the book in the path wins over a book in the query; a share ref passes through unchanged', async () => {
    const { location } = await go('/read/hamlet?book=macbeth&ref=hl-abc123&utm_source=x', 'tinct_auth=1')
    expect(location).toBe('/library?book=hamlet&ref=hl-abc123&utm_source=x')
    expect(params(location).ref).toBe('hl-abc123')
  })

  it('an in-app /read/{book} link keeps its own meaning, and the tags', async () => {
    const detail = await go(`/read/odyssey?from=app&${ADS}`)
    expect(detail.location).toBe(`/library?book=odyssey&view=book-detail&${ADS}`)
    const chapter = await go(`/read/odyssey?chapter=4&edition=modern-en&compare=original-en&split=1&${ADS}`)
    expect(chapter.location).toBe(`/reader?book=odyssey&edition=modern-en&chapter=4&${ADS}`)
  })

  it('an added book, a bare book link, the /notes link and a retired book page', async () => {
    expect((await go(`/read/pd-pg-1672?${ADS}`)).location).toBe(`/library?book=pd-pg-1672&${ADS}`)
    expect((await go(`/odyssey?${ADS}`)).location).toBe(`/library?book=odyssey&${ADS}`)
    expect((await go('/notes?ref=hl-1&start=9.9')).location).toBe('/library?book=notes-from-underground&start=1.2&edition=modern-en&compare=original-en&direct=reader&ref=hl-1')
    const retired = await go(`/read/odyssey/summary?${ADS}`)
    expect(retired.status).toBe(301)
    expect(retired.location).toBe(`/read/odyssey?${ADS}`)
  })

  it('no query, no change', async () => {
    expect((await go('/read/hamlet', 'tinct_auth=1')).location).toBe('/library?book=hamlet')
    expect((await go('/odyssey')).location).toBe('/library?book=odyssey')
  })
})

describe('approved brand entry metadata', () => {
  it.each(['/','/library','/reader'])('serves install assets and one social image in initial HTML at %s', async path => {
    const response=await worker.fetch(new Request('https://tinct.app'+path),routerEnv() as never,ctx)
    const html=await response.text()
    expect(html).toContain('href="/brand/20260921/apple-touch-icon.png"')
    expect(html).toContain('href="/brand/manifest.webmanifest"')
    expect(html.match(/property="og:image"/g)).toHaveLength(1)
    expect(html).toContain('property="og:image:alt"')
  })
  it('uses the requested public book for a library link without exposing private query text', async () => {
    const response=await worker.fetch(new Request('https://tinct.app/library?book=frankenstein&note=private-secret'),routerEnv() as never,ctx)
    const html=await response.text()
    expect(html).toContain('/brand/20261201/books/frankenstein.jpg')
    expect(html).toContain('Frankenstein')
    expect(html).not.toContain('private-secret')
  })
})

describe('temporary edition direct links', () => {
  it('opens an offered Danish edition through the canonical reader query', async () => {
    const response = await worker.fetch(new Request('https://tinct.app/reader?book=grimms-fairy-tales&edition=modern-da&chapter=11&paragraph=0'), routerEnv() as never, ctx)
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(html).toContain('app shell')
    expect(html).not.toContain('Temporarily unavailable')
  })

  it('retains the requested book and coordinates for a withdrawn reader edition', async () => {
    const response = await worker.fetch(new Request('https://tinct.app/reader?book=julius-caesar&edition=modern-da&chapter=8&paragraph=2&word=4'), routerEnv() as never, ctx)
    const html = await response.text()
    expect(html).toContain('Temporarily unavailable')
    expect(html).toContain('heldBook=julius-caesar')
    expect(html).not.toContain('heldBook=reader')
    expect(html).toContain('heldEdition=modern-da')
    expect(html).toContain('chapter=8')
    expect(html).toContain('paragraph=2')
    expect(html).toContain('word=4')
  })

  it('explains holds before serving cached pages and retains exact recovery coordinates', async () => {
    // Only the withdrawn Danish editions remain held; no whole book is held.
    for (const path of ['/read/julius-caesar/chapter-8?edition=modern-da', '/read/jane-eyre?edition=modern-da&chapter=6&paragraph=59&word=2', '/library?book=odyssey&edition=modern-da', '/jane-eyre?edition=modern-da']) {
      const response = await handleSeoAndStaticRequest(new Request('https://tinct.app' + path), routerEnv(), { waitUntil() {} } as unknown as ExecutionContext)
      expect(response.status).toBe(200)
      expect(response.headers.get('Cache-Control')).toBe('no-store')
      expect(response.headers.get('X-Robots-Tag')).toContain('noindex')
      const html = await response.text()
      expect(html).toContain('Temporarily unavailable')
      expect(html).toContain('heldBook=')
      expect(html).toContain('saved')
      if (path.includes('chapter-8')) expect(html).toContain('chapter=8')
      if (path.includes('paragraph=59')) {
        expect(html).toContain('heldEdition=modern-da')
        expect(html).toContain('paragraph=59')
        expect(html).toContain('word=2')
      }
    }
  })
  it('does not intercept sound edition links or the recovery reader', async () => {
    for (const path of ['/reader?heldBook=macbeth&heldEdition=modern-da', '/read/jerusalem?edition=original-en', '/read/jerusalem?edition=modern-en', '/read/faust-part-1?edition=original-de', '/read/faust-part-1', '/faust-part-1', '/read/macbeth', '/as-you-like-it', '/?book=macbeth']) {
      const response = await handleSeoAndStaticRequest(new Request('https://tinct.app' + path), routerEnv(), { waitUntil() {} } as unknown as ExecutionContext)
      expect(await response.text()).not.toContain('<h2>Temporarily unavailable</h2>')
    }
  })
})

it('never labels a retained English static excerpt as Faust original German', async () => {
  const response = await handleSeoAndStaticRequest(new Request('https://tinct.app/read/faust-part-1/chapter-1?edition=original-de'), routerEnv(), { waitUntil() {} } as unknown as ExecutionContext)
  expect(response.status).toBe(302)
  expect(response.headers.get('Location')).toContain('edition=original-de')
  expect(response.headers.get('Location')).toContain('/library?')
})

it('retains one-based library start links when opening held-edition recovery', async () => {
  const response = await handleSeoAndStaticRequest(new Request('https://tinct.app/library?book=julius-caesar&edition=modern-da&start=8.3'), routerEnv(), { waitUntil() {} } as unknown as ExecutionContext)
  const html = await response.text()
  expect(html).toContain('chapter=8')
  expect(html).toContain('paragraph=2')
  expect(html).toContain('heldEdition=modern-da')
})

it('no longer hides Read next cards for Macbeth, whose repaired English editions are released', () => {
  // No whole book is held now, so the filter leaves every card and editorial text alone.
  const released = '<a href="/read/macbeth/summary" class="guide-card"><div>Macbeth</div></a>'
  const sound = '<a href="/read/hamlet/summary" class="guide-card"><div>Hamlet</div></a>'
  const editorial = '<p>Macbeth is mentioned here.</p>'
  expect(filterHeldDiscoveryCards(released + sound + editorial)).toBe(released + sound + editorial)
})

it('routes Faust recommendation cards through the labelled German book landing', () => {
  const card = '<a href="/read/faust-part-1/summary" class="guide-card"><div>Faust</div></a>'
  expect(filterHeldDiscoveryCards(card)).toBe('<a href="/read/faust-part-1" class="guide-card"><div>Faust</div></a>')
})

 it.each(['/','/library','/library/'])('serves the cinematic library at %s',async path=>{
 const result=await worker.fetch(new Request('https://tinct.app'+path),routerEnv() as never,ctx)
 expect(await result.text()).toContain('approved cinematic library')
 expect(result.headers.get('Cache-Control')).toBe('no-store')
 })

describe('the Conjecture Institute link', () => {
  const image = 'https://tinct.app/brand/20261126/share-conjecture-1200x630.jpg'
  it.each(['/conjecture', '/conjecture/', '/library?collection=conjecture'])('serves the library with its own preview at %s', async path => {
    const result = await worker.fetch(new Request('https://tinct.app' + path), routerEnv() as never, ctx)
    expect(result.status).toBe(200)
    expect(result.headers.get('Location')).toBeNull()
    expect(result.headers.get('Cache-Control')).toBe('no-store')
    const html = await result.text()
    expect(html).toContain('approved cinematic library')
    expect(html).toContain('<title>Conjecture Institute on Tinct</title>')
    expect(html).toContain('<meta property="og:title" content="Conjecture Institute on Tinct">')
    expect(html).toContain('<meta property="og:description" content="The Sovereign Child, Lords of the Cosmos, Bold Conjectures I and II, The Farthest Reaches.">')
    expect(html).toContain('<meta property="og:url" content="https://tinct.app/conjecture">')
    // Its own share image survives the brand pass that gives every other page the Tinct image.
    expect(html).toContain(`<meta property="og:image" content="${image}">`)
    expect(html).toContain(`<meta name="twitter:image" content="${image}">`)
    expect(html).not.toContain('share-tinct-1200x630.jpg')
    for (const tag of ['og:image"', 'twitter:image"', 'twitter:card', 'og:title"']) expect(html.split(tag).length - 1, tag).toBe(1)
    expect(html).not.toMatch(/public domain/i)
  })

  it('serves a signed-in reader the same library, never the landing page', async () => {
    const result = await worker.fetch(new Request('https://tinct.app/conjecture', { headers: { Cookie: 'tinct_auth=1' } }), routerEnv() as never, ctx)
    expect(result.status).toBe(200)
    const html = await result.text()
    expect(html).toContain('approved cinematic library')
    expect(html).not.toContain('landing')
  })

  it('answers HEAD without a body, and leaves the plain library its usual preview', async () => {
    const head = await worker.fetch(new Request('https://tinct.app/conjecture', { method: 'HEAD' }), routerEnv() as never, ctx)
    expect(head.status).toBe(200)
    expect(await head.text()).toBe('')
    const library = await (await worker.fetch(new Request('https://tinct.app/library'), routerEnv() as never, ctx)).text()
    expect(library).not.toContain('Conjecture Institute on Tinct')
    expect(library).toContain('share-tinct-1200x630.jpg')
  })
})
