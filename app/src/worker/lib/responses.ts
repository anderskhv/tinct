export const ALLOWED_ORIGINS = ['https://tinct.app', 'https://tinct.ahvelplund.workers.dev', 'capacitor://localhost', 'https://localhost', 'http://localhost']

/**
 * The native apps' own page origins: Capacitor serves the bundled pages from https://localhost on
 * Android and capacitor://localhost on iOS, and every API call they make is cross-origin to tinct.app.
 */
export const APP_ORIGINS = ['https://localhost', 'capacitor://localhost']

/**
 * What only the apps need on top of the website's CORS answer (the website calls its own origin, so
 * none of this reaches it):
 * - DELETE removes a book from the account (/api/user-books/{id}); PATCH edits its title and author
 *   (/api/user-books/metadata/{hex}).
 * - The upload of an own book names it and its rights confirmation in request headers; a retried
 *   explanation says so in X-Tinct-Retry.
 * - The share card, the share preview and an imported link's file say what they are in response
 *   headers, which a cross-origin page can only read when exposed.
 */
const APP_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
const APP_REQUEST_HEADERS = 'X-Book-Name, X-Book-Title, X-Book-Author, X-Rights-Version, X-Rights-At, X-Tinct-Retry'
const APP_EXPOSED_HEADERS = 'X-Card-Link, X-Card-Line, X-Share-Cards, X-File-Name, X-File-Url'

export function isAppOrigin(origin: string): boolean {
  return APP_ORIGINS.includes(origin)
}

export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') || ''
  // Allow Capacitor origins (capacitor://, https://localhost, null, or empty)
  const isCapacitorOrigin = !origin || origin === 'null' || origin.startsWith('capacitor://') || origin.startsWith('https://localhost') || origin.startsWith('http://localhost')
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : isCapacitorOrigin ? '*' : ALLOWED_ORIGINS[0]
  const app = isAppOrigin(origin)
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': app ? APP_METHODS : 'GET, POST, PUT, OPTIONS',
    // X-Tinct-Check: Tinct's own testing labels its AI and narration calls (the native app is cross-origin).
    'Access-Control-Allow-Headers': app ? `Content-Type, Authorization, X-Tinct-Check, ${APP_REQUEST_HEADERS}` : 'Content-Type, Authorization, X-Tinct-Check',
    ...(app ? { 'Access-Control-Expose-Headers': APP_EXPOSED_HEADERS } : {}),
    'Access-Control-Max-Age': '86400',
  }
}

export function handleOptions(request: Request): Response {
  return new Response(null, { status: 204, headers: corsHeaders(request) })
}

export function jsonResponse(data: unknown, status: number, request: Request): Response {
  return Response.json(data, { status, headers: corsHeaders(request) })
}

export function getAllowedOrigin(request: Request): string {
  const origin = request.headers.get('origin') || ''
  return ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0]
}
