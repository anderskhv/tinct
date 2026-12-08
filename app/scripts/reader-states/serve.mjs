#!/usr/bin/env node
/**
 * The state page's server (docs/design/reader-redesign/build/STATE-PAGE.md § 2).
 *
 * A static server for a built `dist` on http://127.0.0.1:3210, like scripts/serve-dist.cjs (static files,
 * `/api/` → 404), plus: `/reader` serves `dist/app.html`, and when the query has `state=<id>` it puts the
 * fixture (`window.__tinctFixture`) and the harness (harness.js, inline) first in `<head>`. An unknown id
 * answers 404 `unknown state <id>`. Nothing here is in dist: the harness and the fixtures always come
 * from the commit this file is in, so `--dist` can serve the build of another commit (COMPARE.md § 8).
 *
 *   node scripts/reader-states/serve.mjs [--dist <dir>] [--port <n>]
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadNarrationCore, pageFixture } from './fixtures.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(name)
  return at >= 0 && args[at + 1] ? args[at + 1] : fallback
}
const DIST = path.resolve(option('--dist', path.join(HERE, '..', '..', 'dist')))
const PORT = Number(option('--port', '3210'))
const HARNESS = path.join(HERE, 'harness.js')

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.pdf': 'application/pdf',
  '.ico': 'image/x-icon', '.xml': 'application/xml', '.gz': 'application/gzip',
}

if (!fs.existsSync(path.join(DIST, 'app.html'))) {
  console.error(`serve.mjs: ${DIST} has no app.html; run \`npm run build\` first`)
  process.exit(2)
}

/** The Supabase origin the build talks to: the harness answers it in the page (a fake session, no network). */
function supabaseOrigin() {
  const assets = path.join(DIST, 'assets')
  for (const name of fs.existsSync(assets) ? fs.readdirSync(assets) : []) {
    if (!name.endsWith('.js')) continue
    const match = fs.readFileSync(path.join(assets, name), 'utf8').match(/https:\/\/[a-z0-9]+\.supabase\.co/)
    if (match) return match[0]
  }
  return ''
}
const SUPABASE = supabaseOrigin()
await loadNarrationCore()

/** A value as a script, safe inside <script>: no "</script>", no raw line or paragraph separator. */
const scriptJson = value => JSON.stringify(value)
  .replace(/</g, '\\u003c')
  .replace(new RegExp(String.fromCharCode(0x2028), 'g'), '\\u2028')
  .replace(new RegExp(String.fromCharCode(0x2029), 'g'), '\\u2029')

function fixtureScript(fixture) {
  return `<script>window.__tinctHarness = ${scriptJson({ supabase: SUPABASE })}; window.__tinctFixture = ${scriptJson(fixture)}</script>`
}

function withHarness(html, fixture) {
  // Read every time, so a change to the harness needs no restart.
  const harness = fs.readFileSync(HARNESS, 'utf8')
  const head = `${fixtureScript(fixture)}<script>${harness}</script>`
  return html.replace(/<head([^>]*)>/i, match => `${match}\n${head}`)
}

const BLANK = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Board</title></head><body style="margin:0;background:#fff"></body></html>'

function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })
  res.end(body)
}

function sendFile(res, file) {
  const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })
  fs.createReadStream(file).pipe(res)
}

function page(res, file, fixture) {
  const html = fs.readFileSync(file, 'utf8')
  send(res, 200, 'text/html; charset=utf-8', fixture ? withHarness(html, fixture) : html)
}

const server = http.createServer((req, res) => {
  let url
  try { url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`) } catch { return send(res, 400, 'text/plain', 'bad request') }
  let pathname
  try { pathname = decodeURIComponent(url.pathname) } catch { return send(res, 400, 'text/plain', 'bad request') }
  if (pathname.startsWith('/api/')) return send(res, 404, 'application/json', '{"error":"no api in the state page server"}')

  // The harness's own files (canned audio): the state page's, never the app's.
  if (pathname.startsWith('/__state/')) {
    const file = path.join(HERE, 'canned', pathname.slice('/__state/'.length))
    if (file.startsWith(path.join(HERE, 'canned') + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return sendFile(res, file)
    return send(res, 404, 'text/plain', 'not found')
  }

  const stateId = url.searchParams.get('state')
  if ((pathname === '/reader' || pathname === '/library') && stateId) {
    const fixture = pageFixture(stateId)
    if (!fixture) return send(res, 404, 'text/plain; charset=utf-8', `unknown state ${stateId}`)
    if (fixture.layout === 'board') return send(res, 200, 'text/html; charset=utf-8', withHarness(BLANK, fixture))
    if (fixture.layout === 'library') return page(res, path.join(DIST, 'lab', 'library_2', 'index.html'), fixture)
    return page(res, path.join(DIST, 'app.html'), fixture)
  }
  if (pathname === '/reader' || pathname === '/') return page(res, path.join(DIST, 'app.html'), null)
  if (pathname === '/library') return page(res, path.join(DIST, 'lab', 'library_2', 'index.html'), null)

  const candidate = path.join(DIST, pathname)
  if (candidate.startsWith(DIST + path.sep)) {
    try {
      const stat = fs.statSync(candidate)
      if (stat.isFile()) return sendFile(res, candidate)
      if (stat.isDirectory() && fs.existsSync(path.join(candidate, 'index.html'))) return sendFile(res, path.join(candidate, 'index.html'))
    } catch { /* not a file */ }
  }
  if (!path.extname(pathname)) return page(res, path.join(DIST, 'app.html'), null)
  send(res, 404, 'text/plain', 'not found')
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`state page: http://127.0.0.1:${PORT}/reader?state=F021 (serving ${DIST})`)
})
