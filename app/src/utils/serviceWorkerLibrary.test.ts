import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { expect, it, vi } from 'vitest'

// The library opens at once and offline (11 Dec 2026): public/sw.js keeps /library stale-while-revalidate in a cache
// named per deploy, its files as the library loads them, and the page the reader warms at idle (WARM_LIBRARY).
// Book text under a content tag is served from the cache without asking again.
const ORIGIN = 'https://tinct.app'
const PAGE = '<!doctype html><base href="/lab/library_2/"><script src="boot.js?v=0123456789"></script>'
  + '<link rel="stylesheet" href="/lab/tinct-ui.css?v=abcdefabcd"><link rel="modulepreload" href="app.js?v=20261109white">'
  + '<script src="https://elsewhere.test/x.js"></script><link rel="icon" href="data:image/svg+xml,x">'

function harness({ cacheName = 'tinct-library-dev' } = {}) {
  const listeners: Record<string, Function> = {}
  const caches = new Map<string, Map<string, Response>>()
  const keyOf = (request: Request | string) => new URL(typeof request === 'string' ? request : request.url, ORIGIN).href
  const open = async (name: string) => {
    if (!caches.has(name)) caches.set(name, new Map())
    const stored = caches.get(name)!
    return {
      match: async (request: Request | string, options?: { ignoreSearch?: boolean }) => {
        const key = keyOf(request)
        if (stored.has(key)) return stored.get(key)!.clone()
        if (options?.ignoreSearch) for (const [k, value] of stored) if (new URL(k).pathname === new URL(key).pathname) return value.clone()
        return undefined
      },
      put: async (request: Request | string, response: Response) => { stored.set(keyOf(request), response) },
      delete: async (request: Request | string) => stored.delete(keyOf(request)),
      keys: async (request?: Request | string, options?: { ignoreSearch?: boolean }) => [...stored.keys()]
        .filter(k => !request || (options?.ignoreSearch ? new URL(k).pathname === new URL(keyOf(request)).pathname : k === keyOf(request)))
        .map(url => ({ url })),
    }
  }
  let online = true
  const version = { page: 'v1' }
  // A same-origin fetch answers with type 'basic' in a browser (a constructed Response says 'default').
  const basic = (response: Response) => Object.defineProperty(response, 'type', { value: 'basic' }) as Response
  const fetch = vi.fn(async (request: Request | string) => basic(await answer(request)))
  const answer = async (request: Request | string) => {
    if (!online) throw new TypeError('offline')
    const url = new URL(keyOf(request))
    if (url.pathname === '/library') return new Response(PAGE.replace('<!doctype html>', `<!doctype html><!--${version.page}-->`), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
    if (url.pathname === '/lab/private.json') return new Response('{}', { headers: { 'Cache-Control': 'private, no-store' } })
    return new Response(`network ${url.pathname}${url.search}`, { headers: { 'Content-Type': 'text/plain' } })
  }
  const clientUrls = new Map<string, string>([['library-tab', `${ORIGIN}/library`], ['reader-tab', `${ORIGIN}/reader`]])
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (name: string, fn: Function) => { listeners[name] = fn },
    skipWaiting: () => {},
    clients: { claim: () => Promise.resolve(), get: async (id: string) => (clientUrls.has(id) ? { url: clientUrls.get(id) } : undefined) },
    registration: null,
  }
  const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8')
    .replace(/const LIBRARY_CACHE_NAME = ['"][^'"]+['"]/, `const LIBRARY_CACHE_NAME = '${cacheName}'`)
  vm.runInNewContext(source, {
    self, fetch, URL, Request, Response, Headers, Set, Map, Promise, JSON,
    caches: { open, keys: async () => [...caches.keys()], delete: async (name: string) => caches.delete(name), match: async () => undefined },
  })
  const pending: Promise<unknown>[] = []
  async function dispatch(request: Request | Record<string, unknown>, extra: Record<string, unknown> = {}) {
    let response: Promise<Response> | undefined
    listeners.fetch({ request, respondWith: (value: Promise<Response>) => { response = value }, waitUntil: (p: Promise<unknown>) => { pending.push(p) }, ...extra })
    const result = response ? await response : null
    await Promise.all(pending.splice(0))
    return result
  }
  const navigate = (path: string) => {
    const request = new Request(ORIGIN + path)
    Object.defineProperty(request, 'mode', { value: 'navigate' })
    return dispatch(request, { preloadResponse: Promise.resolve(undefined), resultingClientId: 'library-tab' })
  }
  const asset = (path: string, clientId = 'library-tab') => dispatch(new Request(ORIGIN + path), { clientId })
  async function message(data: unknown) {
    let done: Promise<unknown> = Promise.resolve()
    listeners.message({ data, waitUntil: (p: Promise<unknown>) => { done = p } })
    await done
  }
  async function activate() {
    let done: Promise<unknown> = Promise.resolve()
    listeners.activate({ waitUntil: (p: Promise<unknown>) => { done = p } })
    await done
  }
  const library = () => caches.get(cacheName) ?? new Map<string, Response>()
  return { navigate, asset, dispatch, message, activate, fetch, caches, library, version, setOnline: (value: boolean) => { online = value } }
}

it('keeps the library page and answers the next visit from the copy, refreshing it behind', async () => {
  const h = harness()
  expect(await (await h.navigate('/library'))!.text()).toContain('<!--v1-->')
  expect(h.library().has(`${ORIGIN}/library`)).toBe(true)
  h.version.page = 'v2'
  // The kept copy at once; the newer page replaces it for the visit after.
  expect(await (await h.navigate('/library'))!.text()).toContain('<!--v1-->')
  expect(await (await h.navigate('/library'))!.text()).toContain('<!--v2-->')
})

it('opens the kept library offline, and the reader only when there is no copy', async () => {
  const h = harness()
  await h.navigate('/library?sharedReader=1')
  h.setOnline(false)
  expect(await (await h.navigate('/library?sharedReader=1'))!.text()).toContain('<base href="/lab/library_2/">')
  // Another address of the library: any copy, rather than none.
  expect(await (await h.navigate('/library?book=frankenstein'))!.text()).toContain('<base href="/lab/library_2/">')
  const empty = harness()
  empty.setOnline(false)
  const page = await empty.navigate('/library')
  expect(page!.status).toBe(503) // no reader page cached in this harness either: says offline, as before
})

it('drops the copy when the server stops serving the address as a page', async () => {
  const h = harness()
  await h.navigate('/library')
  h.fetch.mockImplementationOnce(async () => Object.defineProperty(new Response(null, { status: 302, headers: { Location: '/library' } }), 'type', { value: 'basic' }) as Response)
  await h.navigate('/library')
  expect(h.library().has(`${ORIGIN}/library`)).toBe(false)
})

it('keeps the library page\'s files: content-tagged ones from the cache, others from the network first', async () => {
  const h = harness()
  await h.navigate('/library')
  expect(await (await h.asset('/lab/library_2/boot.js?v=0123456789'))!.text()).toBe('network /lab/library_2/boot.js?v=0123456789')
  expect(await (await h.asset('/lab/catalogue.json'))!.text()).toBe('network /lab/catalogue.json')
  h.fetch.mockClear()
  // A content tag names one file: no request.
  expect(await (await h.asset('/lab/library_2/boot.js?v=0123456789'))!.text()).toBe('network /lab/library_2/boot.js?v=0123456789')
  expect(h.fetch).not.toHaveBeenCalled()
  // A fixed name is asked again while online; the copy answers offline.
  await h.asset('/lab/catalogue.json')
  expect(h.fetch).toHaveBeenCalledTimes(1)
  h.setOnline(false)
  expect(await (await h.asset('/lab/catalogue.json'))!.text()).toBe('network /lab/catalogue.json')
})

it('keeps nothing personal, nothing from other pages and nothing outside the library\'s files', async () => {
  const h = harness()
  await h.navigate('/library')
  await h.asset('/lab/private.json')
  await h.asset('/lab/book-cover.js?v=0123456789', 'reader-tab')
  expect(await h.asset('/api/lab-position')).toBeNull()
  expect(await h.asset('/lab/addbook/data/catalog-en.json.gz')).toBeNull()
  expect([...h.library().keys()]).toEqual([`${ORIGIN}/library`])
})

it('warms the exact library address the reader names, with the files its page names', async () => {
  const h = harness()
  await h.message({ type: 'WARM_LIBRARY', url: `${ORIGIN}/library?sharedReader=1#my-shelf` })
  expect([...h.library().keys()].sort()).toEqual([
    `${ORIGIN}/lab/library_2/app.js?v=20261109white`,
    `${ORIGIN}/lab/library_2/boot.js?v=0123456789`,
    `${ORIGIN}/lab/tinct-ui.css?v=abcdefabcd`,
    `${ORIGIN}/library?sharedReader=1`,
  ])
  // Nothing but the library.
  const other = harness()
  await other.message({ type: 'WARM_LIBRARY', url: `${ORIGIN}/reader` })
  await other.message({ type: 'WARM_LIBRARY', url: 'https://elsewhere.test/library' })
  expect(other.library().size).toBe(0)
  // Then offline, before any library visit, the warmed page opens.
  h.setOnline(false)
  expect(await (await h.navigate('/library?sharedReader=1'))!.text()).toContain('<!--v1-->')
})

it('a new deploy\'s worker starts a new library copy and removes the old one', async () => {
  const old = harness({ cacheName: 'tinct-library-aaaaaaaaaaaa' })
  await old.navigate('/library')
  const next = harness({ cacheName: 'tinct-library-bbbbbbbbbbbb' })
  // The activate handler deletes every cache it does not name.
  next.caches.set('tinct-library-aaaaaaaaaaaa', old.library())
  next.caches.set('tinct-offline-v3', new Map())
  next.caches.set('tinct-library-bbbbbbbbbbbb', new Map())
  await next.activate()
  expect([...next.caches.keys()].sort()).toEqual(['tinct-library-bbbbbbbbbbbb', 'tinct-offline-v3'])
})

it('serves book text under a content tag from the cache without asking again; a build tag still revalidates', async () => {
  const h = harness()
  const text = (path: string) => h.dispatch(new Request(ORIGIN + path))
  expect(await (await text('/data/editions/candide-modern-en.json?v=0123456789'))!.text()).toBe('network /data/editions/candide-modern-en.json?v=0123456789')
  await vi.waitFor(() => expect(h.caches.get('tinct-offline-v3')?.size).toBe(1))
  h.fetch.mockClear()
  expect(await (await text('/data/editions/candide-modern-en.json?v=0123456789'))!.text()).toBe('network /data/editions/candide-modern-en.json?v=0123456789')
  expect(h.fetch).not.toHaveBeenCalled()
  await text('/data/editions/frankenstein-modern-en.json?v=mxioyohn')
  await vi.waitFor(() => expect(h.caches.get('tinct-offline-v3')?.size).toBe(2))
  h.fetch.mockClear()
  await text('/data/editions/frankenstein-modern-en.json?v=mxioyohn')
  expect(h.fetch).toHaveBeenCalledTimes(1)
})
