// The Worker's own *.workers.dev address (tinct.ahvelplund.workers.dev, and a version's preview URL) serves the
// same pages as tinct.app, so it must never be indexed in its place (SEO, 1 Dec 2026). There it answers
// /robots.txt with a disallow-all and puts `X-Robots-Tag: noindex, nofollow` on every response. It never
// redirects to tinct.app: the smoke test and the release checks run against that host. tinct.app is untouched.

export const WORKERS_DEV_ROBOTS_TXT = 'User-agent: *\nDisallow: /\n'
export const WORKERS_DEV_ROBOTS_TAG = 'noindex, nofollow'

export function isWorkersDevHost(url: URL): boolean {
  return url.hostname.endsWith('.workers.dev')
}

/** `/robots.txt` on a *.workers.dev host: keep every crawler out. Null for any other request. */
export function workersDevRobotsResponse(request: Request): Response | null {
  const url = new URL(request.url)
  if (!isWorkersDevHost(url) || url.pathname !== '/robots.txt' || (request.method !== 'GET' && request.method !== 'HEAD')) return null
  return new Response(request.method === 'HEAD' ? null : WORKERS_DEV_ROBOTS_TXT, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Robots-Tag': WORKERS_DEV_ROBOTS_TAG },
  })
}

/** On a *.workers.dev host, the response with `X-Robots-Tag: noindex, nofollow`; elsewhere (and a WebSocket upgrade) as it was. */
export function withWorkersDevNoindex(request: Request, response: Response): Response {
  if (!isWorkersDevHost(new URL(request.url))) return response
  if (response.status === 101 || response.webSocket) return response
  const result = new Response(response.body, response)
  result.headers.set('X-Robots-Tag', WORKERS_DEV_ROBOTS_TAG)
  return result
}
