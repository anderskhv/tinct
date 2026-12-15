import { describe, expect, it, vi } from 'vitest'
import { EDGE_CACHE_HEADER, EDGE_HTML_TTL_SECONDS, edgeCacheKey, isEdgeCachedSeoPath, isStorable, withEdgeHtmlCache } from './edgeHtmlCache'
import { regionResponse } from './regionGate'

/** caches.default, in memory: what was put, by key. */
function memoryCache() {
  const store = new Map<string, Response>()
  return {
    store,
    match: vi.fn(async (key: RequestInfo | URL) => store.get(String(key))?.clone()),
    put: vi.fn(async (key: RequestInfo | URL, response: Response) => { store.set(String(key), response.clone()) }),
  }
}
function context() {
  const pending: Promise<unknown>[] = []
  return { ctx: { waitUntil: (promise: Promise<unknown>) => { pending.push(promise) } }, settle: () => Promise.all(pending.splice(0)) }
}
const PUBLIC_PAGE = 'public, max-age=300, stale-while-revalidate=86400'
const page = (body = '<!doctype html><title>Pride and Prejudice</title>', headers: Record<string, string> = {}, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': PUBLIC_PAGE, Vary: 'Cookie', ...headers } })
const get = (path: string, headers: Record<string, string> = {}, method = 'GET') => new Request(`https://tinct.app${path}`, { method, headers })

describe('the SEO pages kept at the edge (worker/lib/edgeHtmlCache)', () => {
  it('covers the book, chapter, scene, shelf and Danish pages and the hubs, nothing else', () => {
    for (const path of ['/read/', '/read/pride-and-prejudice', '/read/pride-and-prejudice/chapter-3', '/read/hamlet/act-3-scene-1', '/read/shelf/poetry', '/modern-english', '/shakespeare', '/nudansk', '/nudansk/stolthed-og-fordom', '/nudansk/hamlet/akt-1-scene-1', '/nudansk/frankenstein/kapitel-2']) {
      expect(isEdgeCachedSeoPath(path), path).toBe(true)
    }
    for (const path of ['/', '/read', '/library', '/reader', '/about', '/api/chat', '/read/hamlet.html', '/read/hamlet/', '/read/chapter-page.css', '/read/hamlet/act-1-scene-1/x', '/data/editions/hamlet-modern-en.json', '/modern-english/', '/nudansk/hamlet/akt-1-scene-1/x']) {
      expect(isEdgeCachedSeoPath(path), path).toBe(false)
    }
  })

  it('keys a page by version, signed-in marker and the books the country is not served; campaign tags share the page', () => {
    const key = edgeCacheKey(get('/read/pride-and-prejudice/chapter-3'), 'v1')
    expect(key).toBe('https://tinct.app/__edge-html/v1/read/pride-and-prejudice/chapter-3?auth=0&region=-')
    expect(edgeCacheKey(get('/read/pride-and-prejudice/chapter-3?utm_source=google&gclid=abc&fbclid=x'), 'v1')).toBe(key)
    expect(edgeCacheKey(get('/read/pride-and-prejudice/chapter-3'), 'v2')).not.toBe(key)
    expect(edgeCacheKey(get('/read/pride-and-prejudice/chapter-3', { Cookie: 'a=b; tinct_auth=1' }), 'v1')).toContain('auth=1')
    // Master and Margarita is not served in the US: a US request has its own copy, never a copy made for elsewhere.
    expect(edgeCacheKey(get('/read/pride-and-prejudice/chapter-3', { 'CF-IPCountry': 'US' }), 'v1')).toContain('region=master-and-margarita')
    expect(edgeCacheKey(get('/read/pride-and-prejudice/chapter-3', { 'CF-IPCountry': 'DK' }), 'v1')).toBe(key)
  })

  it('keeps nothing without a version, for other methods, app parameters, or a book with a country restriction', () => {
    expect(edgeCacheKey(get('/read/pride-and-prejudice'), undefined)).toBeNull()
    expect(edgeCacheKey(get('/read/pride-and-prejudice'), '')).toBeNull()
    expect(edgeCacheKey(get('/read/pride-and-prejudice', {}, 'HEAD'), 'v1')).toBeNull()
    for (const query of ['chapter=3', 'edition=original-en', 'from=library', 'view=book-detail', 'start=1.2', 'utm_source=x&chapter=2']) {
      expect(edgeCacheKey(get(`/read/pride-and-prejudice?${query}`), 'v1'), query).toBeNull()
    }
    expect(edgeCacheKey(get('/read/master-and-margarita'), 'v1')).toBeNull()
    expect(edgeCacheKey(get('/read/master-and-margarita/chapter-1'), 'v1')).toBeNull()
    expect(edgeCacheKey(get('/read/about'), 'v1')).not.toBeNull()
  })

  it('stores only a public 200 HTML page that sets no cookie', () => {
    expect(isStorable(page())).toBe(true)
    expect(isStorable(page(undefined, { 'X-Robots-Tag': 'noindex, follow' }))).toBe(true)
    expect(isStorable(new Response(null, { status: 301, headers: { Location: '/read/x', 'Cache-Control': 'public, max-age=86400' } }))).toBe(false)
    expect(isStorable(page('missing', { 'Cache-Control': 'no-store' }, 404))).toBe(false)
    expect(isStorable(page('refused', { 'Cache-Control': 'no-store' }, 451))).toBe(false)
    expect(isStorable(page(undefined, { 'Cache-Control': 'no-store' }))).toBe(false)
    expect(isStorable(page(undefined, { 'Cache-Control': 'private, max-age=300' }))).toBe(false)
    expect(isStorable(page(undefined, { 'Set-Cookie': 'a=b' }))).toBe(false)
    expect(isStorable(new Response('{}', { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' } }))).toBe(false)
  })

  it('renders a page once per version, then answers from the edge, telling the browser what the page said', async () => {
    const cache = memoryCache(), { ctx, settle } = context()
    const render = vi.fn(async () => page('<p>Chapter 3</p>', { 'X-Robots-Tag': 'noindex, follow' }))
    const first = await withEdgeHtmlCache(get('/read/pride-and-prejudice/chapter-3'), ctx, { cache, version: 'v1' }, render)
    await settle()
    expect(first.headers.get(EDGE_CACHE_HEADER)).toBe('miss')
    expect(first.headers.get('Cache-Control')).toBe(PUBLIC_PAGE)
    expect(await first.text()).toBe('<p>Chapter 3</p>')
    // The edge copy lives a day at most, with no stale-while-revalidate.
    const stored = [...cache.store.values()][0]
    expect(stored.headers.get('Cache-Control')).toBe(`public, max-age=${EDGE_HTML_TTL_SECONDS}`)
    expect(stored.headers.get('Cache-Control')).not.toMatch(/stale/)

    const second = await withEdgeHtmlCache(get('/read/pride-and-prejudice/chapter-3?utm_source=ads'), ctx, { cache, version: 'v1' }, render)
    expect(render).toHaveBeenCalledTimes(1)
    expect(second.headers.get(EDGE_CACHE_HEADER)).toBe('hit')
    expect(second.headers.get('Cache-Control')).toBe(PUBLIC_PAGE)
    expect(second.headers.get('Vary')).toBe('Cookie')
    expect(second.headers.get('X-Robots-Tag')).toBe('noindex, follow')
    expect(second.headers.get('Content-Type')).toContain('text/html')
    expect([...second.headers.keys()].some(name => name.toLowerCase() === 'x-tinct-browser-cache-control')).toBe(false)
    expect(await second.text()).toBe('<p>Chapter 3</p>')

    // A deploy is a new version: rendered again.
    await withEdgeHtmlCache(get('/read/pride-and-prejudice/chapter-3'), ctx, { cache, version: 'v2' }, render)
    expect(render).toHaveBeenCalledTimes(2)
  })

  it('never hands a signed-out book page to a signed-in reader (who is sent to the library)', async () => {
    const cache = memoryCache(), { ctx, settle } = context()
    await withEdgeHtmlCache(get('/read/pride-and-prejudice'), ctx, { cache, version: 'v1' }, async () => page('<h1>Pride and Prejudice</h1>'))
    await settle()
    const redirect = new Response(null, { status: 302, headers: { Location: '/library?book=pride-and-prejudice', 'Cache-Control': 'no-store' } })
    const signedIn = await withEdgeHtmlCache(get('/read/pride-and-prejudice', { Cookie: 'tinct_auth=1' }), ctx, { cache, version: 'v1' }, async () => redirect)
    await settle()
    expect(signedIn.status).toBe(302)
    expect(signedIn.headers.get('Cache-Control')).toBe('no-store')
    expect(cache.store.size).toBe(1)
  })

  it('keeps no redirect, missing page or region refusal, and leaves its headers alone', async () => {
    const cache = memoryCache(), { ctx, settle } = context()
    for (const response of [
      new Response(null, { status: 301, headers: { Location: '/read/hamlet', 'Cache-Control': 'public, max-age=86400' } }),
      page('missing', { 'Cache-Control': 'no-store' }, 404),
    ]) {
      const answer = await withEdgeHtmlCache(get('/read/hamlet/act-9-scene-9'), ctx, { cache, version: 'v1' }, async () => response)
      expect(answer.status).toBe(response.status)
      expect(answer.headers.get('Cache-Control')).toBe(response.headers.get('Cache-Control'))
      expect(answer.headers.get(EDGE_CACHE_HEADER)).toBe('bypass')
    }
    await settle()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it('passes other requests, HEAD and a missing cache or version straight to the renderer', async () => {
    const cache = memoryCache(), { ctx, settle } = context()
    const render = vi.fn(async () => page())
    const other = await withEdgeHtmlCache(get('/about'), ctx, { cache, version: 'v1' }, render)
    expect(other.headers.get('Cache-Control')).toBe(PUBLIC_PAGE)
    expect(other.headers.has(EDGE_CACHE_HEADER)).toBe(false)
    const head = await withEdgeHtmlCache(get('/read/hamlet', {}, 'HEAD'), ctx, { cache, version: 'v1' }, render)
    expect(head.headers.get('Cache-Control')).toBe(PUBLIC_PAGE)
    await withEdgeHtmlCache(get('/read/hamlet'), ctx, { cache, version: undefined }, render)
    await withEdgeHtmlCache(get('/read/hamlet'), ctx, { cache: null, version: 'v1' }, render)
    await settle()
    expect(render).toHaveBeenCalledTimes(4)
    expect(cache.match).not.toHaveBeenCalled()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it('renders as usual when the cache fails', async () => {
    const { ctx, settle } = context()
    const broken = { match: vi.fn(async () => { throw new Error('cache down') }), put: vi.fn(async () => { throw new Error('cache down') }) }
    const answer = await withEdgeHtmlCache(get('/read/hamlet'), ctx, { cache: broken, version: 'v1' }, async () => page('<p>Hamlet</p>'))
    await settle()
    expect(answer.status).toBe(200)
    expect(await answer.text()).toBe('<p>Hamlet</p>')
  })

  it('a shelf page kept for one region is never served to a region that may not see one of its books', async () => {
    const cache = memoryCache(), { ctx, settle } = context()
    const shelf = '<!doctype html><ul><li><a href="/read/master-and-margarita">The Master and Margarita</a></li><li><a href="/read/the-idiot">The Idiot</a></li></ul>'
    const render = vi.fn(async () => page(shelf))
    // As the Worker answers: the edge cache inside, the region's own changes (regionResponse) on every answer.
    const visit = async (country: string) => {
      const request = get('/read/shelf/russian-novels', { 'CF-IPCountry': country })
      const answer = await regionResponse(request, await withEdgeHtmlCache(request, ctx, { cache, version: 'v1' }, render))
      await settle()
      return { answer, html: await answer.text() }
    }
    const denmark = await visit('DK')
    expect(denmark.html).toContain('master-and-margarita')
    const us = await visit('US')
    expect(render).toHaveBeenCalledTimes(2)
    expect(us.answer.headers.get(EDGE_CACHE_HEADER)).toBe('miss')
    expect(us.html).not.toContain('master-and-margarita')
    expect(us.html).toContain('the-idiot')
    expect(us.answer.headers.get('Cache-Control')).toMatch(/^private/)
    // Each region again: from its own copy, still shaped for that region.
    const denmarkAgain = await visit('DK')
    const usAgain = await visit('US')
    expect(render).toHaveBeenCalledTimes(2)
    expect(denmarkAgain.html).toContain('master-and-margarita')
    expect(usAgain.html).not.toContain('master-and-margarita')
    expect(cache.store.size).toBe(2)
    // What the edge keeps is the page before any region's changes.
    for (const kept of cache.store.values()) expect(await kept.clone().text()).toBe(shelf)
  })
})
