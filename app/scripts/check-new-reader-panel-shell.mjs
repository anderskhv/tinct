#!/usr/bin/env node
/**
 * The desktop panel shell's joins and its one colour (docs/design/reader-redesign/DESIGN-RULES.md 9.2b, 9.2c;
 * build/TESTS.md § 7, the S2 panel check, which S2 runs over every real panel). Slice S1 builds the shell
 * (src/lab/newReader/core/NrPanelShell.tsx) and mounts no panel in it yet, so this check lays the shell's own markup
 * (as NrPanelShell renders it; NrPanelShell.test.tsx holds the markup) into the reader with the switch on, in the
 * Book and the Dark theme, at the three places the package measures (contents F112, the edition panel F295, the
 * t menu F155), and reads the screen:
 *   - the pixels 2px above and 2px below the panel's top edge are identical (rule 9.2c: no shadow on the bar)
 *   - beside each side that is not the window's edge, the pixel 2px outside and 2px below the bar's hairline has the
 *     panel's colour and the pixel 14px outside and 14px below does not (rule 9.2b: the curved join); none on a flush side
 * Owner ruling 9 Dec 2026 (owner round 1, scenario 5): the bar is --nr-bar closed and open, with a 1px hairline the panel
 * covers where they meet; the panel starts at y 55 and the hairline runs along the join's curve, so the join's inner
 * pixel is read 2px out (4px out lies on the hairline of the curve).
 * Built dist, every /api/ and every other host stubbed; headless.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { atRest } from './lib/waits.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-panel-shell: no ${DIST}/app.html; run npm run build`); process.exit(2) }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' }
const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname.startsWith('/api/')) { res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json' }); res.end(pathname === '/api/edition-patches' ? '[]' : '{}'); return }
  if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
  const file = path.join(DIST, pathname)
  if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' })
    fs.createReadStream(file).pipe(res)
    return
  }
  if (!path.extname(pathname)) { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(DIST, 'app.html')).pipe(res); return }
  res.writeHead(404); res.end()
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await markInternal(await chromium.launch({ headless: true }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`) }

const PANELS = [
  // At the menu scale (owner ruling 10 Dec 2026): contents 440px and the edition panel 240px, on the same centres.
  { name: 'contents (F112)', x: 550.25, width: 440 },
  { name: 'edition panel (F295)', x: 720.125, width: 240 },
  { name: 't menu (F155)', x: 1150, width: 290 },
]

for (const theme of ['book', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(prefsTheme => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: prefsTheme }))
  }, theme)
  const page = await context.newPage()
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1&book=moby-dick`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  for (const panel of PANELS) {
    const pixels = await page.evaluate(async ({ x, width }) => {
      const root = document.querySelector('.lab[data-new-reader="1"]')
      document.querySelectorAll('[data-qa-shell]').forEach(node => node.remove())
      const flushRight = x + width >= window.innerWidth - 0.5
      // An open desktop panel marks the root as NrPanelFrame does (slice S2), which the bar's open colour reads.
      document.documentElement.setAttribute('data-nr-open', 'desktop')
      const shell = document.createElement('div')
      shell.dataset.qaShell = '1'
      shell.className = `nr-panel is-desktop${flushRight ? ' is-flush-right' : ''}`
      shell.setAttribute('data-testid', 'nr-panel')
      Object.assign(shell.style, { left: `${x}px`, width: `${width}px`, height: '300px' })
      shell.innerHTML = `<span class="nr-panel-join is-left" data-testid="nr-panel-join"></span>${flushRight ? '' : '<span class="nr-panel-join is-right" data-testid="nr-panel-join"></span>'}<div class="nr-panel-body"></div>`
      root.append(shell)
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      return { joins: [...shell.querySelectorAll('[data-testid="nr-panel-join"]')].map(join => { const r = join.getBoundingClientRect(); return [r.x, r.y, r.width, r.height] }), flushRight }
    }, panel)
    // The bar takes its open colour with a transition: the picture is taken once nothing on the page is still moving.
    await atRest(page)
    const shot = await page.screenshot()
    const colours = await page.evaluate(async ({ png, probes }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width; canvas.height = image.height
      const g = canvas.getContext('2d')
      g.drawImage(image, 0, 0)
      return probes.map(([px, py]) => [...g.getImageData(Math.round(px), Math.round(py), 1, 1).data.slice(0, 3)])
    }, {
      png: shot.toString('base64'),
      probes: [
        [panel.x + panel.width / 2, 56 - 2], [panel.x + panel.width / 2, 56 + 2],
        [panel.x - 2, 56 + 2], [panel.x - 14, 56 + 14],
        [panel.x + panel.width + 2, 56 + 2], [panel.x + panel.width + 14, 56 + 14],
        [panel.x + 20, 56 + 20],
      ],
    })
    const [above, below, leftIn, leftOut, rightIn, rightOut, paper] = colours
    const same = (a, b) => a.every((value, index) => value === b[index])
    const label = `${theme} ${panel.name}`
    ok(`${label}: the bar 2px above the panel and the panel 2px below are the same pixel (rule 9.2c)`, same(above, below), { above, below })
    ok(`${label}: a join on the left, 16 × 16 at the bar's bottom edge (over its 1px hairline)`, pixels.joins.length >= 1 && pixels.joins[0][1] === 55 && pixels.joins[0][2] === 16 && pixels.joins[0][3] === 16, pixels.joins)
    ok(`${label}: the left join is the panel's colour 2px out and clear 14px out (rule 9.2b)`, same(leftIn, paper) && !same(leftOut, paper), { leftIn, leftOut, paper })
    if (pixels.flushRight) ok(`${label}: flush with the window's right edge, no right join`, pixels.joins.length === 1, pixels.joins)
    else ok(`${label}: the right join is the panel's colour 2px out and clear 14px out`, pixels.joins.length === 2 && same(rightIn, paper) && !same(rightOut, paper), { rightIn, rightOut, paper })
  }
  await context.close()
}

await browser.close()
server.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
