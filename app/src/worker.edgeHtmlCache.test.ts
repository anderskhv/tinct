import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from './worker'
import { EDGE_CACHE_HEADER } from './worker/lib/edgeHtmlCache'

// The Worker as deployed (region gate, routing, edge cache), with caches.default in memory.
const hub = '<!doctype html><html><head><title>Tinct Library</title></head><body><ul><li><a href="/read/odyssey">The Odyssey</a></li><li><a href="/read/master-and-margarita">The Master and Margarita</a></li></ul></body></html>'
function setup(version: string | null = 'v1') {
  const store = new Map<string, Response>()
  vi.stubGlobal('caches', { default: {
    match: async (key: string) => store.get(String(key))?.clone(),
    put: async (key: string, response: Response) => { store.set(String(key), response.clone()) },
  } })
  const assets = vi.fn(async (request: Request) => {
    const url = new URL(request.url)
    if (url.pathname === '/read/') return new Response(hub, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    if (url.pathname === '/404.html') return new Response('<!doctype html><title>Not found</title>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    return new Response('Not found', { status: 404 })
  })
  const pending: Promise<unknown>[] = []
  const ctx = { waitUntil: (promise: Promise<unknown>) => { pending.push(promise) }, passThroughOnException() {} } as unknown as ExecutionContext
  const env = { ASSETS: { fetch: assets }, ...(version ? { CF_VERSION_METADATA: { id: version } } : {}) }
  const get = async (path: string, headers: Record<string, string> = {}) => {
    const response = await worker.fetch(new Request(`https://tinct.app${path}`, { headers }), env as never, ctx)
    await Promise.all(pending.splice(0))
    return response
  }
  return { store, assets, get }
}

describe('the Worker keeps the SEO pages at the edge', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('renders /read/ once per version and answers repeat visits from the cache', async () => {
    const { assets, get } = setup()
    const first = await get('/read/')
    expect(first.status).toBe(200)
    expect(first.headers.get(EDGE_CACHE_HEADER)).toBe('miss')
    const second = await get('/read/?utm_source=newsletter')
    expect(second.headers.get(EDGE_CACHE_HEADER)).toBe('hit')
    expect(await second.text()).toContain('href="/read/odyssey"')
    // The hub links a book with a country restriction, so every answer stays private to its country (regionResponse).
    expect(second.headers.get('Cache-Control')).toBe('private, max-age=300, stale-while-revalidate=86400')
    expect(second.headers.get('Content-Security-Policy')).toContain("default-src 'self'")
    expect(assets.mock.calls.filter(([request]) => new URL(request.url).pathname === '/read/')).toHaveLength(1)
  })

  it('serves a page kept for other countries with the region\'s own changes, from a copy of its own', async () => {
    const { store, get } = setup()
    await get('/read/', { 'CF-IPCountry': 'DK' })
    await get('/read/', { 'CF-IPCountry': 'DK' })
    const us = await get('/read/', { 'CF-IPCountry': 'US' })
    expect(us.headers.get(EDGE_CACHE_HEADER)).toBe('miss')
    const html = await us.text()
    expect(html).not.toContain('master-and-margarita')
    expect(html).toContain('/read/odyssey')
    expect(us.headers.get('Cache-Control')).toMatch(/^private/)
    expect([...store.keys()].map(key => new URL(key).searchParams.get('region')).sort()).toEqual(['-', 'master-and-margarita'])
  })

  it('refuses a restricted book in its restricted country before the cache is asked, and keeps nothing for it', async () => {
    const { store, get } = setup()
    const refused = await get('/read/master-and-margarita', { 'CF-IPCountry': 'US' })
    expect(refused.status).toBe(451)
    expect(refused.headers.has(EDGE_CACHE_HEADER)).toBe(false)
    expect(store.size).toBe(0)
  })

  it('keeps nothing without a version id (a local run)', async () => {
    const { store, assets, get } = setup(null)
    await get('/read/')
    await get('/read/')
    expect([...store.keys()]).toEqual([])
    expect(assets.mock.calls.filter(([request]) => new URL(request.url).pathname === '/read/')).toHaveLength(2)
  })
})
