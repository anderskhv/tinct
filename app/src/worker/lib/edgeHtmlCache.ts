/**
 * Edge cache for the server-rendered SEO pages (Anders, SEO brief, 2 Dec 2026): the book, chapter, scene and shelf
 * pages under /read/, the hubs /modern-english, /shakespeare and /nudansk, and the Danish pages under /nudansk/. They
 * are the same for every visitor and change only with a deploy, so a page the Worker rendered once is kept in
 * Cloudflare's cache (the Cache API, caches.default: per data centre) and a repeat visit is answered from there
 * instead of reading a chapter pack and re-rendering.
 *
 * - The key is the page's address plus everything its answer depends on: the Worker version (a deploy starts with an
 *   empty cache; nothing to purge), whether the request carries the signed-in marker (`tinct_auth=1`: a signed-in
 *   reader's /read/{book} is a redirect to the library, never the public page), and the books the request's country is
 *   not served (lib/regionGate.ts: empty for almost every country). What one region may read is never handed to
 *   another: the gate refuses a restricted book before this cache is asked, the copy kept here is the page before
 *   the region's own changes (regionResponse runs on every answer, hit or miss), the key separates every country
 *   group, and the pages of a book with a country restriction are never kept at all.
 * - A query string other than campaign tags (utm_*, gclid, fbclid, …) skips the cache: the app's own parameters
 *   (chapter, edition, …) change what /read/{book} answers.
 * - Only a public 200 HTML answer is kept (no redirect, 404, 451, no-store or private answer), for a day at most and
 *   never served stale at the edge (no stale-while-revalidate, Anders). The browser is told what the page itself says,
 *   hit or miss (routes/seo.ts: five minutes).
 * - No version (a local harness, `wrangler dev` without the binding) or no Cache API: the page is rendered as before.
 */
import { bookHasCountryRestriction, restrictedBookIdsIn } from '../../data/regionRestrictions'
import { contentBookIdForPath, requestCountry } from './regionGate'

/** How long the edge keeps a page (a deploy replaces it sooner: the key carries the version). */
export const EDGE_HTML_TTL_SECONDS = 86_400
/** Answers say whether the edge copy was used: `hit`, `miss` (rendered and kept) or `bypass` (rendered, not kept). */
export const EDGE_CACHE_HEADER = 'X-Tinct-Edge-Cache'
/** The browser's Cache-Control, kept beside the edge copy while the copy itself carries the edge's lifetime. */
const BROWSER_CACHE_HEADER = 'X-Tinct-Browser-Cache-Control'

const SEO_PAGE_PATHS = [
  /^\/read\/$/, // the library hub
  /^\/read\/[a-z0-9-]+$/, // a book page
  /^\/read\/[a-z0-9-]+\/[a-z0-9-]+$/, // a chapter page, a scene page, a shelf hub
  /^\/(?:modern-english|shakespeare|nudansk)$/, // the hubs
  /^\/nudansk\/[^/]+(?:\/[a-z0-9-]+)?$/, // a Danish book, chapter or scene page
]

/** Whether the address is one of the SEO pages (its canonical form; redirects and 404s are never kept anyway). */
export function isEdgeCachedSeoPath(pathname: string): boolean {
  return SEO_PAGE_PATHS.some(pattern => pattern.test(pathname))
}

/** Campaign and click tags: they never change the page (the page's own script carries them into the reader). */
const TRACKING_PARAM = /^(?:utm_[a-z_]+|gclid|gbraid|wbraid|gad_source|gad_campaignid|fbclid|msclkid|ttclid|twclid|li_fat_id|mc_cid|mc_eid|igshid|srsltid)$/i

function signedIn(request: Request): boolean {
  return /(?:^|;\s*)tinct_auth=1(?:;|$)/.test(request.headers.get('Cookie') || '')
}

/**
 * The cache key for this request, or null when the answer must not come from (or go into) the edge cache. Campaign
 * tags are left out of the key, so an ad click shares the page with everyone else.
 */
export function edgeCacheKey(request: Request, version: string | null | undefined): string | null {
  if (!version || request.method !== 'GET') return null
  const url = new URL(request.url)
  if (!isEdgeCachedSeoPath(url.pathname)) return null
  for (const name of url.searchParams.keys()) if (!TRACKING_PARAM.test(name)) return null
  const book = contentBookIdForPath(url.pathname)
  if (book && bookHasCountryRestriction(book)) return null
  const region = restrictedBookIdsIn(requestCountry(request)).join(',') || '-'
  const key = new URL(`/__edge-html/${encodeURIComponent(version)}${url.pathname}`, url.origin)
  key.searchParams.set('auth', signedIn(request) ? '1' : '0')
  key.searchParams.set('region', region)
  return key.toString()
}

/** A rendered answer the edge may keep: a public 200 HTML page, no cookie set. */
export function isStorable(response: Response): boolean {
  const cache = response.headers.get('Cache-Control') || ''
  return response.status === 200
    && (response.headers.get('Content-Type') || '').includes('text/html')
    && !response.headers.has('Set-Cookie')
    && /\bpublic\b/i.test(cache)
    && !/\b(?:private|no-store|no-cache)\b/i.test(cache)
}

function marked(response: Response, state: 'hit' | 'miss' | 'bypass'): Response {
  const result = new Response(response.body, response)
  result.headers.set(EDGE_CACHE_HEADER, state)
  return result
}

export interface EdgeHtmlCacheOptions {
  /** caches.default; null where there is none. */
  cache: Pick<Cache, 'match' | 'put'> | null | undefined
  /** The Worker version (CF_VERSION_METADATA.id); null keeps nothing. */
  version: string | null | undefined
}

/**
 * The SEO page from the edge cache, or rendered by `render` and kept there. Any other request is `render()` as is.
 */
export async function withEdgeHtmlCache(
  request: Request,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  options: EdgeHtmlCacheOptions,
  render: () => Promise<Response>,
): Promise<Response> {
  const url = new URL(request.url)
  if (!isEdgeCachedSeoPath(url.pathname) || (request.method !== 'GET' && request.method !== 'HEAD')) return render()
  const key = options.cache ? edgeCacheKey(request, options.version) : null
  if (key && options.cache) {
    let hit: Response | undefined
    try { hit = await options.cache.match(key) } catch { hit = undefined }
    if (hit) {
      const served = marked(hit, 'hit')
      const browser = hit.headers.get(BROWSER_CACHE_HEADER)
      if (browser) served.headers.set('Cache-Control', browser)
      else served.headers.delete('Cache-Control')
      for (const header of [BROWSER_CACHE_HEADER, 'Age', 'CF-Cache-Status', 'Expires']) served.headers.delete(header)
      return served
    }
  }
  const response = await render()
  if (!key || !options.cache || !isStorable(response)) return key ? marked(response, 'bypass') : response
  const stored = new Response(response.clone().body, response)
  stored.headers.set(BROWSER_CACHE_HEADER, response.headers.get('Cache-Control') || '')
  stored.headers.set('Cache-Control', `public, max-age=${EDGE_HTML_TTL_SECONDS}`)
  for (const header of ['Content-Length', 'ETag']) stored.headers.delete(header)
  const cache = options.cache
  ctx.waitUntil(cache.put(key, stored).catch(() => {}))
  return marked(response, 'miss')
}
