import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import worker from './worker'
import { WORKERS_DEV_ROBOTS_TXT, isWorkersDevHost, withWorkersDevNoindex } from './worker/lib/workersDev'

// The Worker's *.workers.dev address (SEO, 1 Dec 2026): kept out of search indexes, never redirected (the smoke
// test and the release checks run against it). tinct.app answers exactly as before.

const robots = readFileSync('public/robots.txt', 'utf8')
const hub = '<!doctype html><html><head><title>The Tinct Library</title></head><body><a href="/read/odyssey">The Odyssey</a></body></html>'
const env = {
  ASSETS: {
    fetch: async (request: Request) => {
      const url = new URL(request.url)
      if (url.pathname === '/robots.txt') return new Response(robots, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
      if (url.pathname === '/read/') return new Response(hub, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
      if (url.pathname === '/lab/library_2/') return new Response('<html><head><title>Tinct</title></head><body>library</body></html>', { headers: { 'Content-Type': 'text/html' } })
      if (url.pathname === '/404.html') return new Response('<title>Page not found — Tinct</title>', { headers: { 'Content-Type': 'text/html' } })
      return new Response('Not found', { status: 404 })
    },
  },
}
const ctx = { waitUntil: () => undefined } as unknown as Parameters<typeof worker.fetch>[2]
const get = (origin: string, path: string, init: RequestInit = {}) => worker.fetch(new Request(`${origin}${path}`, init), env as never, ctx)

const WORKERS_DEV = 'https://tinct.ahvelplund.workers.dev'
const PREVIEW = 'https://1a2b3c4d-tinct.ahvelplund.workers.dev'

describe('*.workers.dev', () => {
  it('recognises the Worker address and its version previews, and nothing else', () => {
    expect(isWorkersDevHost(new URL(WORKERS_DEV))).toBe(true)
    expect(isWorkersDevHost(new URL(PREVIEW))).toBe(true)
    for (const other of ['https://tinct.app', 'https://www.tinct.app', 'http://127.0.0.1:8787', 'https://workers.dev.example.com']) expect(isWorkersDevHost(new URL(other)), other).toBe(false)
  })

  it.each([WORKERS_DEV, PREVIEW])('answers /robots.txt on %s with a disallow-all', async origin => {
    const resp = await get(origin, '/robots.txt')
    expect(resp.status).toBe(200)
    expect(await resp.text()).toBe('User-agent: *\nDisallow: /\n')
    expect(resp.headers.get('Content-Type')).toContain('text/plain')
    expect(resp.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    const head = await get(origin, '/robots.txt', { method: 'HEAD' })
    expect(head.status).toBe(200)
    expect(await head.text()).toBe('')
  })

  it('puts noindex, nofollow on every response there, pages, redirects, 404s and the API alike, and never redirects to tinct.app', async () => {
    for (const [path, status] of [['/read/', 200], ['/', 200], ['/read', 301], ['/index.html', 301], ['/no-such-page', 404], ['/api/no-such-route', 404]] as const) {
      const resp = await get(WORKERS_DEV, path)
      expect(resp.status, path).toBe(status)
      expect(resp.headers.get('X-Robots-Tag'), path).toBe('noindex, nofollow')
      expect(resp.headers.get('Location') ?? '', path).not.toContain('tinct.app')
    }
  })

  it('leaves a WebSocket upgrade as it is', () => {
    const upgrade = { status: 101, webSocket: {}, headers: new Headers() } as unknown as Response
    expect(withWorkersDevNoindex(new Request(`${WORKERS_DEV}/api/voice`), upgrade)).toBe(upgrade)
  })
})

describe('tinct.app', () => {
  it('serves the real robots.txt, with its sitemap, and no X-Robots-Tag', async () => {
    const resp = await get('https://tinct.app', '/robots.txt')
    const body = await resp.text()
    expect(body).toBe(robots)
    expect(body).not.toBe(WORKERS_DEV_ROBOTS_TXT)
    expect(body).toContain('Sitemap: https://tinct.app/sitemap.xml')
    expect(resp.headers.get('X-Robots-Tag')).toBeNull()
  })

  it('keeps the public pages indexable', async () => {
    for (const path of ['/read/', '/']) {
      const resp = await get('https://tinct.app', path)
      expect(resp.status, path).toBe(200)
      expect(resp.headers.get('X-Robots-Tag'), path).toBeNull()
    }
  })

  it('names /privacy in robots.txt, not the old /privacy-policy.html', () => {
    expect(robots).toMatch(/^Allow: \/privacy$/m)
    expect(robots).not.toContain('privacy-policy')
  })
})
