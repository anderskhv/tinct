/**
 * A built `dist` over HTTP/2 on 127.0.0.1, slowed as a phone's connection slows it, for measure-reader-speed.mjs.
 *
 * Playwright slows only Chromium's network, and a plain local server answers over HTTP/1.1 (six requests at a time),
 * which is not how tinct.app answers. So the slowing is done here, the same for Chromium and WebKit:
 *   - one round trip before every answer, and two more on a new connection (TCP and TLS 1.3);
 *   - one shared line of `mbps` for all answers together, the most urgent first (the browser's `priority` header, as
 *     Cloudflare honours it), equals in turn;
 *   - text sent as brotli (quality 4, within 2 % of what tinct.app sent for the reader's bundle on 25 Dec 2026), with
 *     the Worker's own Cache-Control rules (src/worker/lib/staticCache.ts), so a warm load is warm where production is.
 * `/api/` is answered here, never forwarded: `api(url, request)` returns `{ status, json, sse, delay }` or null (404).
 * The certificate is made for the run and thrown away; `spki` lets Chromium trust it, so that it keeps its cache.
 */
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http2 from 'node:http2'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { dataJsonCacheControl, staticCacheControl } from '../../src/worker/lib/staticCache.ts'

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2',
  '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.txt': 'text/plain',
}
const CHUNK = 4096

function certificate() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tinct-speed-'))
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '2', '-subj', '/CN=localhost',
      '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1', '-keyout', path.join(dir, 'key.pem'), '-out', path.join(dir, 'cert.pem')], { stdio: 'ignore' })
    const key = fs.readFileSync(path.join(dir, 'key.pem')), cert = fs.readFileSync(path.join(dir, 'cert.pem'))
    const spki = crypto.createHash('sha256').update(new crypto.X509Certificate(cert).publicKey.export({ type: 'spki', format: 'der' })).digest('base64')
    return { key, cert, spki }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

/** One line shared by every answer: the most urgent first, equals in turn. `mbps` 0 is no limit. */
function sharedLine(mbps) {
  const waiting = []
  let running = false, free = 0
  const pump = () => {
    running = true
    const now = performance.now()
    if (free < now - 4) free = now - 4
    while (waiting.length && free <= performance.now()) {
      let best = 0
      for (let i = 1; i < waiting.length; i++) if (waiting[i].urgency < waiting[best].urgency) best = i
      const job = waiting.splice(best, 1)[0]
      const piece = job.body.subarray(job.at, job.at + CHUNK)
      job.at += piece.length
      free += piece.length * 8 / (mbps * 1000)
      if (job.stream.destroyed) continue
      if (job.at >= job.body.length) job.stream.end(piece)
      else { job.stream.write(piece); waiting.push(job) }
    }
    if (waiting.length) setTimeout(pump, Math.max(1, free - performance.now())); else running = false
  }
  return (stream, body, urgency) => {
    if (!mbps || !body.length) { stream.end(body); return }
    waiting.push({ stream, body, urgency, at: 0 })
    if (!running) pump()
  }
}

export async function shapedServer(dist, { rtt = 0, mbps = 0, api = () => null } = {}) {
  if (!fs.existsSync(path.join(dist, 'app.html'))) throw new Error(`no ${dist}/app.html; run npm run build`)
  const { key, cert, spki } = certificate()
  const net = { rtt, mbps }
  let line = sharedLine(mbps)
  const files = new Map(), log = []
  const load = pathname => {
    if (files.has(pathname)) return files.get(pathname)
    let file = pathname === '/reader' || pathname === '/' ? path.join(dist, 'app.html') : pathname === '/library' ? path.join(dist, 'lab/library_2/index.html') : path.join(dist, pathname)
    let entry = null
    if (file.startsWith(dist + path.sep) && fs.existsSync(file)) {
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file), type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'
        const packs = /^(text|application\/(json|wasm|manifest))|svg/.test(type) && raw.length > 512
        const body = packs ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }) : raw
        entry = { body, type, br: packs, etag: `"${crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16)}"` }
      }
    }
    files.set(pathname, entry)
    return entry
  }
  const server = http2.createSecureServer({ key, cert, allowHTTP1: false })
  const sessions = new Set()
  server.on('session', session => { sessions.add(session); session.on('close', () => sessions.delete(session)); session.on('error', () => {}) })
  server.on('stream', (stream, headers) => {
    stream.on('error', () => {})
    const url = new URL(headers[':path'], 'https://localhost')
    const urgency = Number(/u=(\d)/.exec(headers.priority || '')?.[1] ?? 3)
    const first = !stream.session.used
    stream.session.used = true
    const answer = (status, head, body = Buffer.alloc(0)) => {
      if (stream.destroyed) return
      log.push({ path: url.pathname, status, bytes: body.length, urgency })
      stream.respond({ ':status': status, ...head })
      line(stream, body, urgency)
    }
    // Two round trips open a connection: the requests sent with the first wait for it too.
    if (first) stream.session.readyAt = performance.now() + net.rtt * 2
    const connecting = Math.max(0, stream.session.readyAt - performance.now())
    setTimeout(() => {
      let pathname = url.pathname
      try { pathname = decodeURIComponent(pathname) } catch { /* as sent */ }
      if (pathname.startsWith('/api/')) {
        const reply = api(url, headers)
        const type = reply?.sse ? 'text/event-stream' : 'application/json'
        setTimeout(() => answer(reply?.status ?? (reply ? 200 : 404), { 'content-type': type, 'cache-control': 'no-store' }, Buffer.from(reply?.sse ?? JSON.stringify(reply?.json ?? {}))), reply?.delay ?? 0)
        return
      }
      const entry = load(pathname) || (path.extname(pathname) ? null : load('/reader'))
      if (!entry) { answer(404, { 'content-type': 'text/plain', 'cache-control': 'no-store' }); return }
      const html = entry.type.startsWith('text/html')
      const cache = html ? 'no-store' : pathname.startsWith('/data/') ? dataJsonCacheControl(url) : staticCacheControl(url, 200, entry.type) ?? 'public, max-age=0, must-revalidate'
      const head = { 'content-type': entry.type, 'cache-control': cache, etag: entry.etag, 'timing-allow-origin': '*' }
      if (!html && headers['if-none-match'] === entry.etag) { answer(304, head); return }
      answer(200, { ...head, ...(entry.br ? { 'content-encoding': 'br', vary: 'accept-encoding' } : {}) }, entry.body)
    }, net.rtt + connecting)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  return {
    origin: `https://localhost:${server.address().port}`, spki, log,
    /** Another line speed from here on (0 and 0 is the machine's own speed). */
    shape(next) { net.rtt = next.rtt; net.mbps = next.mbps; line = sharedLine(next.mbps) },
    close: () => { server.close(); for (const session of sessions) session.destroy() },
  }
}
