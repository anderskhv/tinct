#!/usr/bin/env node
/**
 * Switching Book ↔ Scroll (and Compare → Scroll) on the desktop goes straight from one new-design state to the other
 * (Anders's recording, 1 Jan 2027: "in scroll mode there seems to be a mix between an old animation and the new mode when
 * u switch from book"). Every frame of each switch is read in the page (requestAnimationFrame), from the click on the
 * layout in Appearance until the new layout has stood for a while.
 *
 *   S1  No frame shows the old look: the bare margin surface, the margin reader without its Scroll frame
 *       (`.lab[data-nr-layout="margin"][data-nr-scroll-sheet="1"]` without `data-nr-scroll="1"`). That surface is what
 *       showed the flat top bar and the page's dark red leather edge. It stood for a frame or more because Scroll mode
 *       was mounted after the margin reader had been drawn.
 *   S2  No blank page after the first new frame: Scroll does not play its arrival on a switch (the unroll,
 *       `data-nr-scroll-open`, nor the title page's reveal from an empty sheet, `nr-open-scroll`), and the sheet's words
 *       are never hidden (the text page at opacity 0) with nothing held over them.
 *   S3  With the 3D book (?book3d=1, when this browser draws it): the table stays through the switch (`data-nr-b3` is
 *       never dropped), and the words are hidden only while the picture of what lay there before is held over them.
 *   S4  Scroll → Book: no frame shows Scroll's rollers over the book.
 *   S5  The place is the same before and after each switch (the reader's place, and it is on screen in Scroll), and the
 *       address says the layout: no `view=` in Scroll, `view=two-page` in Book.
 *   S6  Scroll chosen while its code is still on its way, then Book: Book stays when the code arrives. With the code
 *       refused, choosing Scroll leaves the reader in Book.
 *
 * Built dist, every /api/ and every other host stubbed; service workers blocked.
 *   node scripts/check-new-reader-scroll-switch.mjs [--engines chromium,webkit] [--out dir]
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_SCROLL_SWITCH_DIST || path.join(HERE, '..', 'dist'))
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-scroll-switch: no ${DIST}/app.html; run npm run build`); process.exit(2) }
const args = process.argv.slice(2)
const arg = name => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : null }
const ENGINES = (arg('--engines') || 'chromium').split(',').filter(Boolean)
const OUT = arg('--out')
if (OUT) fs.mkdirSync(OUT, { recursive: true })

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname.startsWith('/api/')) {
    const body = pathname === '/api/edition-patches' ? '[]' : '{}'
    res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json' }); res.end(body); return
  }
  if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
  const file = path.join(DIST, pathname)
  if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }[path.extname(file)] || 'application/octet-stream'
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
    fs.createReadStream(file).pipe(res)
    return
  }
  if (!path.extname(pathname)) { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(DIST, 'app.html')).pipe(res); return }
  res.writeHead(404); res.end()
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

async function openContext(browser, book3d) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(on => {
    try { localStorage.setItem('tinct:selection-actions-used', '1'); localStorage.setItem('tinct:book3d-on', on ? '1' : '0') } catch { /* blocked storage */ }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, book3d)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, errors }
}

const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 90000 })
const state = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  return { layout: root?.dataset.nrLayout ?? null, chapter: root?.dataset.chapter ?? null, place: root?.dataset.place ?? null, b3: root?.hasAttribute('data-nr-b3') ?? false, search: location.search }
})
/** Whether the word at `place` of the reader's chapter is on screen in the Margin reader, not under the top bar. */
const placeSeen = (page, place) => page.evaluate(place => {
  const host = document.querySelector('[data-testid="continuous-reader"]')
  const chapter = document.querySelector('[data-testid="lab-root"]')?.dataset.chapter
  const [p, w] = String(place).split(':')
  const scope = host?.querySelector(`[data-book-scroll-chapter="${chapter}"]`) ?? host
  const word = scope?.querySelector(`[data-testid="lab-word"][data-paragraph-index="${p}"][data-word-index="${w}"]`)
  // The opening of a chapter (0:0) stands under its title: the title is what is seen of it.
  if (!word) return false
  const r = word.getBoundingClientRect(), box = host.getBoundingClientRect()
  return r.height > 0 && r.top >= box.top - 0.5 && r.bottom <= Math.min(box.bottom, innerHeight) + 0.5
}, place)

/** Starts reading every frame's markers; `stop` returns them. */
async function record(page) {
  await page.evaluate(() => {
    const frames = []
    window.__scrollSwitch = { frames, on: true }
    const t0 = performance.now()
    const tick = () => {
      const root = document.querySelector('[data-testid="lab-root"]')
      const wrap = root?.querySelector('.lab-page-wrap[data-nr-surface]')
      const host = wrap?.querySelector('[data-testid="continuous-reader"]')
      let words = 0
      if (host) {
        const box = host.getBoundingClientRect()
        for (const word of host.querySelectorAll('[data-testid="lab-word"]')) {
          const r = word.getBoundingClientRect()
          if (r.bottom < box.top || r.height === 0) continue
          if (r.top > innerHeight) break
          words++
          if (words > 5) break
        }
      }
      frames.push({
        t: Math.round(performance.now() - t0),
        layout: root?.dataset.nrLayout ?? null,
        // S1: the margin reader without Scroll's frame.
        bare: !!root?.matches('[data-nr-layout="margin"][data-nr-scroll-sheet="1"]:not([data-nr-scroll="1"])'),
        scroll: root?.getAttribute('data-nr-scroll') === '1',
        unroll: !!root?.hasAttribute('data-nr-scroll-open'),
        rollers: !!root?.querySelector(':scope > .nr-scroll-layer'),
        b3: !!root?.hasAttribute('data-nr-b3'),
        held: !!document.querySelector('.nr-b3-still.is-was'),
        lays: root?.getAttribute('data-nr-b3-lays') ?? null,
        stills: [...document.querySelectorAll('.nr-b3-still')].map(c => `${c.className.replace('nr-b3-still', '').trim()}:${getComputedStyle(c).opacity}`).join(','),
        textOpacity: wrap ? Number(getComputedStyle(wrap).opacity) : null,
        // The title page's opening reveal (scrollMode.css nr-open-scroll): it starts from a fully clipped, empty page.
        reveal: !!wrap && [...wrap.querySelectorAll('.nr-half-title')].some(el => el.getAnimations().some(a => a.animationName === 'nr-open-scroll' && a.playState === 'running')),
        words,
        search: location.search,
      })
      if (window.__scrollSwitch.on) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  return async () => page.evaluate(() => { window.__scrollSwitch.on = false; return window.__scrollSwitch.frames })
}

async function openAppearance(page) {
  await page.mouse.move(720, 450)
  await page.mouse.move(720, 30, { steps: 4 })
  await page.waitForTimeout(400)
  await page.click('[data-testid="nr-header-aa"]')
}

/** Chooses `layout` in Appearance and returns every frame from the click until the layout has stood for 3 s. */
async function switchTo(page, layout, name, shoot) {
  await openAppearance(page)
  const option = `[data-testid="nr-option"][data-option="${layout}"]`
  await page.waitForSelector(option, { timeout: 15000 })
  await page.waitForTimeout(500)
  const stop = await record(page)
  let shooting = !!shoot, shots = 0
  const shooter = shoot ? (async () => { while (shooting && shots < 30) { await page.screenshot({ path: path.join(OUT, `${name}-${String(shots++).padStart(2, '0')}.png`) }).catch(() => {}) } })() : null
  await page.click(option)
  // Until the new layout is up (a software-drawn 3D book on a busy machine takes seconds), then while it stands.
  const expected = { margin: 'margin', 'two-page': 'spread', compare: 'compare' }[layout]
  await page.waitForFunction(want => document.querySelector('[data-testid="lab-root"]')?.dataset.nrLayout === want, expected, { timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(3000)
  shooting = false
  await shooter
  const frames = await stop()
  await page.keyboard.press('Escape').catch(() => {})
  await page.waitForTimeout(800)
  return frames
}

/** S1–S4 over one switch's frames. `into` is the layout switched to. */
function judge(label, frames, { into, book3d }) {
  const first = frames.findIndex(f => f.layout === into)
  ok(`${label}: the ${into} layout came up`, first >= 0, { frames: frames.length })
  if (first < 0) return
  const after = frames.slice(first)
  if (into === 'margin') {
    const bare = after.filter(f => f.bare)
    ok(`${label} S1: no frame shows the bare margin surface (flat bar, leather edge)`, bare.length === 0, { bare: bare.length, of: after.length, firstBareAt: bare[0]?.t, switchedAt: frames[first].t })
    const unroll = after.filter(f => f.unroll)
    ok(`${label} S2: Scroll does not unroll on a switch (no empty sheet between the layouts)`, unroll.length === 0, { unroll: unroll.length })
    const blank = after.filter(f => !f.unroll && f.textOpacity !== null && f.textOpacity < 0.05 && !f.held)
    ok(`${label} S2: the sheet's words are never hidden with nothing held over them`, blank.length === 0, { blank: blank.length, at: blank.slice(0, 3) })
    // Where the stood sheet shows words (not a title page filling the screen), every frame of it does.
    const reveal = after.filter(f => f.reveal)
    ok(`${label} S2: the title page is not revealed from an empty sheet on a switch`, reveal.length === 0, { reveal: reveal.length })
    const wordless = after[after.length - 1].words > 0 ? after.filter(f => f.scroll && f.words === 0) : []
    ok(`${label} S2: Scroll shows its words from its first frame`, wordless.length === 0, { wordless: wordless.length, at: wordless.slice(0, 3).map(f => f.t) })
  } else {
    const rollers = after.filter(f => f.rollers)
    ok(`${label} S4: no frame shows Scroll's rollers over the ${into} layout`, rollers.length === 0, { rollers: rollers.length, of: after.length })
    const bare = after.filter(f => f.bare)
    ok(`${label} S1: no frame shows the bare margin surface`, bare.length === 0, { bare: bare.length })

  }
  if (book3d) {
    const dropped = frames.filter(f => !f.b3)
    ok(`${label} S3: the 3D table stays through the switch`, dropped.length === 0, { dropped: dropped.length, of: frames.length, firstAt: dropped[0]?.t })
  }
}

/**
 * Scroll mode's lazy chunk in this build: the one JS file that sets `data-nr-scroll-switch` (newReader/delight/index.ts).
 * S6 holds or refuses it to test a switch made while it is on its way.
 */
const SCROLL_CHUNK = (() => {
  const found = []
  const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const file = path.join(dir, entry.name); if (entry.isDirectory()) walk(file); else if (entry.name.endsWith('.js') && fs.readFileSync(file, 'utf8').includes('data-nr-scroll-switch')) found.push(file) } }
  walk(path.join(DIST, 'assets'))
  return found.length === 1 ? '/' + path.relative(DIST, found[0]).split(path.sep).join('/') : null
})()

/**
 * S6: Scroll chosen while its code is still on its way, then Book: when the code arrives, Book stays (only the latest
 * choice is applied). And with the code refused, choosing Scroll leaves the reader in Book; it does not switch.
 */
async function lateScroll(browser, engine) {
  ok(`${engine} S6: Scroll mode's chunk is found in the build`, !!SCROLL_CHUNK, SCROLL_CHUNK)
  if (!SCROLL_CHUNK) return
  for (const mode of ['held', 'refused']) {
    const { context, page, errors } = await openContext(browser, false)
    let release
    const released = new Promise(resolve => { release = resolve })
    await context.route(url => new URL(url).pathname === SCROLL_CHUNK, async route => {
      if (mode === 'refused') return route.abort()
      await released
      return route.continue()
    })
    // A refused chunk reads as a stale deploy, which reloads the page (staleChunkRecovery.ts) at most twice in two
    // minutes: used up here, so the page stays and what the reader sees after the refusal can be read.
    if (mode === 'refused') await context.addInitScript(() => { try { sessionStorage.setItem('tinct:stale-reload', JSON.stringify([Date.now(), Date.now()])) } catch { /* blocked storage */ } })
    await page.goto(`${origin}/reader?book=bible&chapter=1&newReader=1&sharedReader=1&layout=desktop&view=two-page&book3d=0`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(3000)
    const before = await state(page)
    await openAppearance(page)
    await page.waitForSelector('[data-testid="nr-option"][data-option="margin"]', { timeout: 15000 })
    await page.click('[data-testid="nr-option"][data-option="margin"]')
    await page.waitForTimeout(600)
    const waiting = await state(page)
    if (mode === 'held') {
      ok(`${engine} S6 held: Scroll waits for its code (still Book)`, waiting.layout === 'spread', waiting)
      if (await page.$('[data-testid="nr-option"][data-option="two-page"]') === null) await openAppearance(page)
      await page.click('[data-testid="nr-option"][data-option="two-page"]')
      await page.waitForTimeout(400)
      release()
      await page.waitForTimeout(2500)
      const after = await state(page)
      ok(`${engine} S6 held: Book chosen after Scroll stays when Scroll's code arrives late`, after.layout === 'spread' && after.place === before.place, { before, after })
    } else {
      await page.waitForTimeout(1500)
      const after = await state(page)
      ok(`${engine} S6 refused: with Scroll's code refused the reader stays in Book, at its place`, after.layout === 'spread' && after.place === before.place, { before, after })
    }
    // A refused chunk is the test's own doing; WebKit also reports a fetch the test cancels as an access-control failure.
    const own = errors.filter(message => !/dynamically imported module|Importing a module script failed|error loading dynamically imported module|due to access control checks\.$/i.test(message))
    ok(`${engine} S6 ${mode}: no page error`, own.length === 0, own)
    await context.close()
  }
}

for (const engine of ENGINES) {
  const browser = await markInternal(await playwright[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] }))
  await lateScroll(browser, engine)
  for (const book3d of [false, true]) {
    const tag = `${engine} 3D ${book3d ? 'on' : 'off'}`
    const { context, page, errors } = await openContext(browser, book3d)
    await page.goto(`${origin}/reader?book=bible&chapter=1&newReader=1&sharedReader=1&layout=desktop&view=two-page&book3d=${book3d ? 1 : 0}`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(5000)
    let before = await state(page)
    // The 3D book draws with WebGL (asked for in the address, so a slow software renderer still draws it): a browser here
    // without WebGL reads the flat book, and S3 has nothing to judge.
    const drawn = book3d && before.b3
    if (book3d && !drawn) console.log(`note ${tag}: this browser does not draw the 3D book here; the flat reader is checked`)
    const shoot = OUT ? `${engine}-3d${book3d ? 1 : 0}` : null

    // Book → Scroll at Genesis 1's opening, as recorded.
    let frames = await switchTo(page, 'margin', `${shoot}-book-to-scroll`, !!shoot)
    judge(`${tag} Book → Scroll`, frames, { into: 'margin', book3d: drawn })
    let after = await state(page)
    ok(`${tag} Book → Scroll S5: the place is kept`, after.place === before.place && after.chapter === before.chapter, { before: before.place, after: after.place })
    if (drawn) ok(`${tag} Book → Scroll S3: the scroll lies on the 3D table once it has stood`, after.b3, after)
    ok(`${tag} Book → Scroll S5: the address has no view= in Scroll`, !/(^|[?&])view=/.test(after.search), after.search)

    // Scroll → Book.
    before = after
    frames = await switchTo(page, 'two-page', `${shoot}-scroll-to-book`, !!shoot)
    judge(`${tag} Scroll → Book`, frames, { into: 'spread', book3d: drawn })
    after = await state(page)
    ok(`${tag} Scroll → Book S5: the place is kept`, after.place === before.place && after.chapter === before.chapter, { before: before.place, after: after.place })
    if (drawn) ok(`${tag} Scroll → Book S3: the book lies on the 3D table once it has stood`, after.b3, after)
    ok(`${tag} Scroll → Book S5: the address says view=two-page`, /[?&]view=two-page/.test(after.search), after.search)

    // Inside the chapter: a turned page, then Book → Scroll again (a second switch in the same page).
    await page.mouse.move(720, 500)
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(2000)
    before = await state(page)
    frames = await switchTo(page, 'margin', `${shoot}-book-to-scroll-inside`, false)
    judge(`${tag} Book → Scroll inside the chapter`, frames, { into: 'margin', book3d: drawn })
    after = await state(page)
    ok(`${tag} Book → Scroll inside the chapter S5: the place is kept and on screen`, after.place === before.place && after.chapter === before.chapter && await placeSeen(page, after.place), { before: before.place, after: after.place })

    // Compare → Scroll, when this book offers Compare here.
    await openAppearance(page)
    await page.waitForSelector('[data-testid="nr-option"][data-option="compare"]', { timeout: 15000 }).catch(() => {})
    const offered = await page.evaluate(() => { const o = document.querySelector('[data-testid="nr-option"][data-option="compare"]'); return !!o && o.getAttribute('aria-disabled') !== 'true' && !o.hasAttribute('disabled') })
    await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(600)
    if (offered) {
      await switchTo(page, 'compare', 'compare', false)
      const inCompare = await state(page)
      if (inCompare.layout === 'compare') {
        frames = await switchTo(page, 'margin', `${shoot}-compare-to-scroll`, false)
        judge(`${tag} Compare → Scroll`, frames, { into: 'margin', book3d: false })
        after = await state(page)
        ok(`${tag} Compare → Scroll S5: the place is kept`, after.place === inCompare.place && after.chapter === inCompare.chapter, { before: inCompare.place, after: after.place })
      } else console.log(`note ${tag}: Compare asked for an edition first; Compare → Scroll not reached`)
    } else console.log(`note ${tag}: Compare is not offered for this book here`)

    const own = errors.filter(message => !(engine === 'webkit' && /due to access control checks\.$/.test(message)))
    ok(`${tag}: no page error`, own.length === 0, own)
    await context.close()
  }
  await browser.close()
}
server.close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} checks failed` : `\nall ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
