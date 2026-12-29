// A scanned PDF's own pages are drawn, and its page images reach the account, in Safari's engine as in Chrome's.
// 28 Dec 2026: WebKit drew them white, on the screen and for the page reading, and the whole book was taken for blank.
// Local build only; the account is made up and every request is answered here.
//   node scripts/check-own-scan-pages.mjs [--engines webkit,chromium] [--dist dist]
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { deflateSync } from 'node:zlib'
import playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const option = (name, fallback) => { const at = process.argv.indexOf('--' + name); return at < 0 ? fallback : process.argv[at + 1] }
const dist = path.resolve(option('dist', 'dist')), engines = option('engines', 'webkit,chromium').split(',')
const PAGES = 12, W = 3386, H = 5366

/** Each page one 1-bit picture, 600 dots to the inch, with bars for lines of print. */
function scanPdf() {
  const row = Math.ceil(W / 8), objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${PAGES} /Kids [${Array.from({ length: PAGES }, (_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`]
  for (let n = 0; n < PAGES; n++) {
    const bits = Buffer.alloc(row * H, 0xff)
    for (let y = 600 + n * 7; y < H - 600; y += 120) for (let k = 0; k < 40; k++) bits.fill(0, (y + k) * row + 50, (y + k) * row + row - 50)
    const image = deflateSync(bits), draw = Buffer.from('q 406 0 0 644 0 0 cm /I Do Q')
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 406 644] /Contents ${4 + n * 3} 0 R /Resources << /XObject << /I ${5 + n * 3} 0 R >> >> >>`,
      [`<< /Length ${draw.length} >>`, draw], [`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /BitsPerComponent 1 /ColorSpace /DeviceGray /Filter /FlateDecode /Length ${image.length} >>`, image])
  }
  const parts = [Buffer.from('%PDF-1.4\n')], offsets = []; let at = parts[0].length
  const add = part => { const b = Buffer.isBuffer(part) ? part : Buffer.from(part); parts.push(b); at += b.length }
  objects.forEach((o, i) => { offsets.push(at); add(`${i + 1} 0 obj\n`); if (Array.isArray(o)) { add(o[0] + '\nstream\n'); add(o[1]); add('\nendstream') } else add(o); add('\nendobj\n') })
  const start = at
  add(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  return Buffer.concat(parts)
}
const bytes = scanPdf(), sha256 = createHash('sha256').update(bytes).digest('hex'), hex = sha256.slice(0, 24)
const owner = 'scan-pages-fixture', fileId = 'c'.repeat(32), book = { id: fileId, type: 'pdf', sha256, name: 'scan.pdf', title: 'A scan', author: '', size: bytes.length, createdAt: '2026-12-28T00:00:00.000Z' }
const bundle = (await fs.readdir(path.join(dist, 'assets'))).find(name => /^supabase-.*\.js$/.test(name))
const ref = bundle && /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(await fs.readFile(path.join(dist, 'assets', bundle), 'utf8'))?.[1]
assert(ref, 'the build names no Supabase project')
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const server = createServer(async (req, res) => {
  const { pathname, search } = new URL(req.url, 'http://x')
  if (pathname === '/lab/addbook/') { res.writeHead(308, { Location: '/reader' + search }); return res.end() }
  if (pathname === '/qa-seed') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!doctype html><meta charset=utf-8>') }
  const file = path.resolve(dist, '.' + (pathname === '/reader' ? '/app.html' : pathname))
  try { assert(file.startsWith(dist + path.sep)); const body = await fs.readFile(file); res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' }); res.end(body) } catch { res.writeHead(404); res.end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const failures = []

for (const engine of engines) {
  const browser = await markInternal(await playwright[engine].launch({ headless: true, ...(engine === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
  try {
    const context = await browser.newContext({ viewport: { width: 1194, height: 834 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' })
    const page = await context.newPage(); page.setDefaultTimeout(45000)
    const sent = new Set(), blank = new Set(); let stored = false, started = false
    const job = () => { const missing = Array.from({ length: PAGES }, (_, i) => i + 1).filter(n => !sent.has(n) && !blank.has(n))
      return { state: started ? missing.length ? 'uploading' : 'running' : 'none', pages: started ? PAGES : 0, uploaded: sent.size, done: 0, failed: 0, blank: blank.size, ...(started && missing.length ? { missing } : {}), month: { used: 0, limit: 1500 }, tier: 'premium' } }
    await context.route(url => url.origin !== origin || url.pathname.startsWith('/api/'), async route => {
      const request = route.request(), url = new URL(request.url()), p = url.pathname, method = request.method()
      const headers = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': '*', 'Access-Control-Allow-Headers': request.headers()['access-control-request-headers'] || '*' }
      const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers, body: JSON.stringify(body) })
      if (url.hostname.endsWith('.supabase.co')) return method === 'OPTIONS' ? route.fulfill({ status: 204, headers }) : p === '/auth/v1/user' ? json(200, { id: owner, email: 'scan@example.test', aud: 'authenticated' }) : json(200, [])
      if (url.origin !== origin) return route.abort()
      if (p.startsWith('/api/user-books/ocr/')) {
        if (method === 'PUT') { sent.add(Number(p.split('/').at(-1))); return json(200, { ok: true }) }
        if (method === 'POST') { started = true; for (const n of request.postDataJSON().blank || []) blank.add(n); return json(202, job()) }
        return json(200, job())
      }
      if (p === '/api/user-books') { if (method === 'POST') { stored = true; return json(201, { book }) } return json(200, { books: stored ? [book] : [] }) }
      if (p === `/api/user-books/${fileId}`) return route.fulfill({ contentType: 'application/pdf', body: bytes })
      const list = /\/(marks|cards)\//.exec(p)?.[1]
      if (list) return json(200, { [list]: [], rev: method === 'GET' ? 0 : 1, fileId })
      if (p === '/api/user-books/places') return json(200, { places: {} })
      if (/^\/api\/user-books\/(places|covers|primers)\//.test(p)) return json(200, { place: null, cover: null, primer: null })
      return json(404, { error: 'fixture' })
    })
    await page.addInitScript(({ key, owner }) => localStorage.setItem(key, JSON.stringify({ access_token: 'x', refresh_token: 'x', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 36000, token_type: 'bearer', user: { id: owner, email: 'scan@example.test', aud: 'authenticated' } })), { key: `sb-${ref}-auth-token`, owner })
    await page.goto(origin + '/qa-seed')
    await page.addScriptTag({ url: origin + '/lab/wait-ring.js' }); await page.addStyleTag({ url: origin + '/lab/tinct-ui.css' })
    await page.evaluate(async () => { document.documentElement.classList.add('signed-in'); const { openFileDialog } = await import('/lab/library_2/add-to-tinct.js'); openFileDialog() })
    await page.locator('input[type=file]').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: bytes })
    await page.locator('.own-file-rights-box').check(); await page.locator('.own-file-continue').click()
    await page.waitForURL('**/reader?**', { waitUntil: 'domcontentloaded' })

    const drawn = async () => page.evaluate(() => [...document.querySelectorAll('.pdf-original__page[data-ready="true"] canvas')].filter(c => c.width > 200).map(c => {
      const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let ink = 0
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128 && data[i] < 128) ink++
      return ink / (data.length / 4)
    }))
    for (const at of [1, 7]) {
      await page.goto(`${origin}/reader?userBook=${hex}&page=${at}&sharedReader=1&pages=1`)
      await page.locator('.pdf-original__page[data-ready="true"] canvas').first().waitFor()
      await page.waitForTimeout(3000)
      const shares = await drawn(), white = shares.filter(share => share < 0.02).length
      console.log(`${engine}: at page ${at}, ${shares.length} pages drawn, ${white} white`)
      if (!shares.length || white) failures.push(`${engine}: ${white} of ${shares.length} pages white at page ${at}`)
    }
    for (let i = 0; i < 90 && sent.size + blank.size < PAGES; i++) await page.waitForTimeout(500)
    console.log(`${engine}: ${sent.size} of ${PAGES} page images sent, ${blank.size} called blank`)
    if (sent.size !== PAGES || blank.size) failures.push(`${engine}: ${sent.size} of ${PAGES} page images sent, ${blank.size} called blank`)
  } finally { await browser.close() }
}
server.close()
assert.deepEqual(failures, [])
console.log('A scan\'s pages are drawn and sent.')
