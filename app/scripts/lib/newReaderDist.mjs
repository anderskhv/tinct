/**
 * Serving a built `dist` for the new reader's browser checks (check-new-reader-s1.mjs, check-new-reader-typeset.mjs):
 * every /api/ answered empty, every other host stubbed, the reader at /reader. Nothing leaves the machine. With
 * TINCT_ORIGIN set the checks run against that site instead (production, RELEASE.md § 4 R6): the paid routes stubbed.
 */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import zlib from 'node:zlib'

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' }

/** Production (RELEASE.md § 4, R6): TINCT_ORIGIN names the site; nothing is served, paid routes are stubbed. */
export const REMOTE_ORIGIN = (process.env.TINCT_ORIGIN || '').replace(/\/+$/, '')
const PAID = /\/api\/(?:lab-chat|chat|lab-chapter-notes|lab-catch-up|lab-recap|lab-voice-[^/]+|voice-session|narration\/.*|dictation|audio-file|audio-manifest)(?:$|\?)/

export async function serveDist(dist) {
  if (REMOTE_ORIGIN) return { origin: REMOTE_ORIGIN, close: () => {} }
  if (!fs.existsSync(path.join(dist, 'app.html'))) throw new Error(`no ${dist}/app.html; run npm run build`)
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    let pathname = decodeURIComponent(url.pathname)
    if (pathname.startsWith('/api/')) { res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json' }); res.end(pathname === '/api/edition-patches' ? '[]' : '{}'); return }
    if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
    const file = path.join(dist, pathname)
    if (file.startsWith(dist + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      const type = TYPES[path.extname(file)] || 'application/octet-stream'
      // Text is sent gzipped, as the host sends it, so transfer sizes are the gzip sizes the budgets name (TESTS.md § 6).
      if (/^(text|application\/json)/.test(type) && /gzip/.test(String(req.headers['accept-encoding']))) {
        res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip', 'cache-control': 'no-store' })
        res.end(zlib.gzipSync(fs.readFileSync(file)))
        return
      }
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
      fs.createReadStream(file).pipe(res)
      return
    }
    if (!path.extname(pathname)) { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(dist, 'app.html')).pipe(res); return }
    res.writeHead(404); res.end()
  })
  // Node closes a kept-alive connection that has been idle for 5 s. A check that rests longer than that and then asks
  // again over Playwright's own client (route.fetch keeps its connections alive) can send on the connection as the
  // server closes it: "route.fetch: read ECONNRESET" (check-new-reader-phone-standalone, verify run 53256796657). The
  // server here never closes first: a check's connections stay open for as long as the check runs.
  server.keepAliveTimeout = 30 * 60 * 1000
  server.headersTimeout = server.keepAliveTimeout + 60 * 1000
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => { server.close(); server.closeAllConnections?.() } }
}

/** A context that reaches only `origin`; Supabase answers as for a signed-out reader. */
export async function readerContext(browser, origin, options = {}) {
  const { phone = false, viewport, reducedMotion, init, scale } = options
  const context = await browser.newContext({
    viewport: viewport ?? (phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }),
    // `scale` (group C) and `deviceScaleFactor` (group P) name the same thing; either is taken.
    hasTouch: phone, isMobile: phone, deviceScaleFactor: scale ?? options.deviceScaleFactor ?? (phone ? 2 : 1), serviceWorkers: 'block',
    ...(reducedMotion ? { reducedMotion } : {}),
    ...(options.userAgent ? { userAgent: options.userAgent } : {}),
    ...(options.ignoreHTTPSErrors ? { ignoreHTTPSErrors: true } : {}),
  })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && REMOTE_ORIGIN && PAID.test(url.pathname)) return route.fulfill({ status: 503, json: { error: 'stubbed by the new reader checks' } })
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(extra => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    for (const [key, value] of Object.entries(extra?.local ?? {})) localStorage.setItem(key, value)
    if (extra?.handoff && !sessionStorage.getItem('qa:handoff-set')) {
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(extra.handoff))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, init ?? null)
  return context
}

export const readerReady = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: Number(process.env.NEW_READER_READY_MS) || 45000 })

export function handoffAt(bookId, chapterNumber, paragraphIndex = 0, wordIndex = 0, editionKey = 'original-en') {
  return { kind: 'open-reader', bookId, primaryEditionKey: editionKey, savedPlace: { bookId, chapterNumber, paragraphIndex, wordIndex, page: 0 } }
}
