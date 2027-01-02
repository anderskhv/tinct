/**
 * The reader's remote switches: turned without a release (AGENTS.md, "3D book remote off switch").
 *
 * GET /api/reader-switches answers `{ "book3d": "on" | "off" }`. `book3d` is "off" only while the key `switch:book3d`
 * in the RATE_LIMIT KV namespace holds `off` (`npm run switch:book3d -- off`, or the Cloudflare dashboard); any other
 * value, no key, no namespace or a failed read is "on", the default. The reader asks only where it would show the 3D
 * book, and treats an answer it cannot read as the default too (src/lab/book3dSwitch.ts).
 *
 * The free KV tier is kept: the value is read with KV's own 60 s edge cache, and the answer itself is kept in
 * caches.default for 60 s per data centre, so a busy data centre reads KV about once a minute. A change is seen by
 * readers within about two minutes (KV's spread plus these 60 s; the browser is told 60 s as well).
 */
export const BOOK3D_SWITCH_KEY = 'switch:book3d'
export const READER_SWITCHES_PATH = '/api/reader-switches'
const TTL_SECONDS = 60

interface SwitchEnv { RATE_LIMIT?: Pick<KVNamespace, 'get'> }
type EdgeCache = Pick<Cache, 'match' | 'put'>

export async function readBook3dSwitch(env: SwitchEnv): Promise<'on' | 'off'> {
  try {
    const value = await env.RATE_LIMIT?.get(BOOK3D_SWITCH_KEY, { cacheTtl: TTL_SECONDS })
    return value?.trim().toLowerCase() === 'off' ? 'off' : 'on'
  } catch {
    return 'on'
  }
}

const defaultCache = (): EdgeCache | null => {
  try { return (globalThis as { caches?: { default?: EdgeCache } }).caches?.default ?? null } catch { return null }
}

export async function handleReaderSwitches(request: Request, env: SwitchEnv, ctx?: Pick<ExecutionContext, 'waitUntil'>, cache: EdgeCache | null = defaultCache()): Promise<Response> {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } })
  // One key for every visitor: the query string never changes the answer.
  const key = new Request(new URL(READER_SWITCHES_PATH, request.url).toString())
  try {
    const kept = await cache?.match(key)
    if (kept) return kept
  } catch { /* read it afresh */ }
  const body = JSON.stringify({ book3d: await readBook3dSwitch(env) })
  const response = new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL_SECONDS}` } })
  if (cache) {
    const put = cache.put(key, response.clone()).catch(() => undefined)
    if (ctx) ctx.waitUntil(put); else await put
  }
  return response
}
