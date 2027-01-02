#!/usr/bin/env node
/**
 * The phone's page turn lands on the page's own colours and nothing changes them after (Anders, 1 Jan 2027, an iPhone
 * recording in Dark: "there seems to be a weird color switch on mobile right after the page lands", "in any case
 * shouldn't be there"). Frame by frame the sliding page was dimmer and warmer than the page, and brightened when the
 * reader's own page came back under it: the copies' words missed the Dark ink (their test id is taken off, and the
 * Dark ink was keyed to it), so they stood in production's warm Night ink.
 *
 * For each engine, theme and book, one turn with the slide held (its Web Animations paused):
 *   1. its first frame is the page before it (the turning page has the page's colours);
 *   2. its last frame is the first frame of the landed page (no switch at the landing);
 *   3. from the first landed frame on (timers held for that frame, then let go), every frame for 1.5 s, and the page
 *      2.5 s later, is that frame: no colour changes after the landing.
 * Then a swipe (pageFold.ts): the page taken in the hand has the page's colours, and once it is down nothing changes.
 * Compared: the page under the bar and above the foot, less the 24 px at each side where the spine's shade returns a
 * quarter of a second after the pages stop (NrPageSlide `calm`, by design). Each compare gives the mean of each channel
 * (must differ by under .35 of a level: the fault moved them by 1 to 3) and the share of pixels off by more than 48
 * (under .1 %, a letter's antialiasing).
 *
 * Chromium and WebKit with the iPhone 13 profile (390 × 664, Safari's window), Dark and Light, a library book and an own
 * book (a made-up text in the shape a PDF is converted to). Built dist on 127.0.0.1; other hosts stubbed; headless.
 *
 *   node scripts/check-new-reader-phone-turn-color.mjs [--out dir]   (READER_ENGINES=chromium,webkit THEMES=dark,light BOOKS=library,own)
 */
import { chromium, devices, webkit } from '@playwright/test'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const at = process.argv.indexOf('--out'), OUT = at > 0 ? path.resolve(process.argv[at + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-phone-turn-color: ${error.message}`); process.exit(2) })
const ENGINES = { chromium, webkit }
const list = (name, fallback) => (process.env[name] || fallback).split(',').filter(Boolean)

// Made-up prose in the shape a PDF is converted to (tinct-user-edition-v1). Nothing here comes from a real book.
const WORDS = ['the', 'harbourmaster', 'counted', 'every', 'lantern', 'along', 'the', 'breakwater', 'before', 'evening,',
  'and', 'nobody', 'remembered', 'whether', 'the', 'unaccountable', 'ferry', 'had', 'ever', 'arrived', 'on', 'time;',
  'it', 'is', 'better', 'to', 'be', 'a', 'living', 'cartographer', 'than', 'an', 'imaginary', 'one,', 'said', 'the',
  'lighthouse', 'keeper', 'to', 'his', 'considerably', 'patient', 'neighbours.']
const prose = (length, seed) => Array.from({ length }, (_, i) => WORDS[(i * 7 + seed * 3) % WORDS.length]).join(' ').replace(/^./, c => c.toUpperCase()) + '.'
const OWN_EDITION = { format: 'tinct-user-edition-v1', source: 'pdf', converter: 10, title: 'The Harbour Ledger', author: 'Gale Example', language: 'en',
  chapters: ['The Breakwater', 'The Ferry'].map((title, c) => {
    const paragraphs = Array.from({ length: 14 }, (_, p) => prose(70 + ((p * 13 + c * 5) % 50), p + c))
    return { number: c + 1, title, paragraphs, kinds: paragraphs.map(() => null), links: [], figures: [], pages: paragraphs.map((_, p) => 1 + c * 5 + Math.floor(p / 3)) }
  }) }
const HEX = createHash('sha256').update('phone-turn-color').digest('hex').slice(0, 24)

// Signed in for the own book: the built client's session keys.
const USER = '00000000-0000-4000-8000-0000000000c7'
const keys = new Set(['sb-qa-auth-token'])
for (const name of fs.readdirSync(path.join(DIST, 'assets'))) if (name.endsWith('.js')) for (const match of fs.readFileSync(path.join(DIST, 'assets', name), 'utf8').matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) keys.add(`sb-${match[1]}-auth-token`)
const person = { id: USER, aud: 'authenticated', email: 'qa-turn-color@test.tinct.app', user_metadata: {} }
const session = JSON.stringify({ access_token: 'qa-turn-color', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: person })

let failed = 0, total = 0
const ok = (label, pass, detail) => { total++; if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

/** Mean colour and pixels far off, between two screenshots, over the page less its side strips. */
const MEAN = .35, OFF = .1
async function differ(page, a, b, box) {
  return page.evaluate(async ([a, b, box]) => {
    const pixels = await Promise.all([a, b].map(async data => { const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode(); const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const x = c.getContext('2d'); x.drawImage(image, 0, 0); return { data: x.getImageData(0, 0, c.width, c.height).data, width: c.width } }))
    const k = devicePixelRatio, width = pixels[0].width, sums = [[0, 0, 0], [0, 0, 0]]
    let n = 0, off = 0
    for (let y = Math.ceil(box.top * k); y < Math.floor(box.bottom * k); y++) for (let x = Math.ceil(box.left * k); x < Math.floor(box.right * k); x++) {
      const i = (y * width + x) * 4
      let far = false
      for (let c = 0; c < 3; c++) { sums[0][c] += pixels[0].data[i + c]; sums[1][c] += pixels[1].data[i + c]; if (Math.abs(pixels[0].data[i + c] - pixels[1].data[i + c]) > 48) far = true }
      n++; if (far) off++
    }
    const mean = sums.map(s => s.map(v => +(v / n).toFixed(2)))
    return { from: mean[0], to: mean[1], shift: +Math.max(...[0, 1, 2].map(c => Math.abs(mean[0][c] - mean[1][c]))).toFixed(2), off: +(off / n * 100).toFixed(3) }
  }, [a.toString('base64'), b.toString('base64'), box])
}
const same = d => d.shift < MEAN && d.off < OFF

async function phoneContext(browser, engineName, theme, own) {
  const { defaultBrowserType: _ignored, ...iphone } = devices['iPhone 13']
  const context = await browser.newContext({ ...iphone, viewport: { width: 390, height: 664 }, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && url.pathname.startsWith('/api/')) {
      const kept = url.pathname === '/api/edition-patches' ? [] : url.pathname === '/api/user-books' ? { books: [] } : url.pathname === '/api/user-books/places' ? { places: {} } : /^\/api\/user-books\/(marks|cards)\//.test(url.pathname) ? { marks: [], cards: [], rev: 0 } : null
      return route.fulfill(kept ? { json: kept } : { status: 404, json: {} })
    }
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) {
      if (own) return route.fulfill({ json: url.pathname === '/auth/v1/user' ? person : url.pathname.startsWith('/rest/v1/') && !url.pathname.startsWith('/rest/v1/rpc/') ? [] : {} })
      return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    }
    return route.fulfill({ status: 404, body: '' })
  })
  const prefs = JSON.stringify({ theme, darkMode: theme === 'dark', seenOnce: { 'intro:device': true, ['intro:account:' + USER]: true } })
  const local = { 'tinct:selection-actions-used': '1', 'tinct:wipe-v1-done': '1', 'tinct-lab-prefs': prefs,
    ...(own ? { ...Object.fromEntries([...keys].map(key => [key, session])), ['tinct-addbook:edition:' + HEX]: JSON.stringify('text') } : {}) }
  await context.addInitScript(({ handoff, local }) => {
    for (const [key, value] of Object.entries(local)) localStorage.setItem(key, value)
    if (handoff && !sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)); sessionStorage.setItem('qa:handoff-set', '1') }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    // The slide held: its animations paused as they start.
    const animate = Element.prototype.animate
    window.__held = []; window.__hold = false
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args)
      if (window.__hold && this.closest('.nr-slide-layer')) { animation.pause(); window.__held.push(animation) }
      return animation
    }
    // The page's timers held for one frame (the first landed one): what is due waits until they are let go.
    const setTimer = window.setTimeout.bind(window), clearTimer = window.clearTimeout.bind(window)
    const waiting = new Map()
    window.__freeze = false
    window.setTimeout = (run, ms, ...args) => {
      const id = setTimer(() => { if (window.__freeze) waiting.set(id, () => typeof run === 'function' ? run(...args) : undefined); else if (typeof run === 'function') run(...args) }, ms)
      return id
    }
    window.clearTimeout = id => { waiting.delete(id); clearTimer(id) }
    window.__thaw = () => { window.__freeze = false; const due = [...waiting.values()]; waiting.clear(); for (const run of due) setTimer(run, 0) }
  }, { handoff: own ? null : handoffAt('moby-dick', 3, 1), local })
  return context
}

async function seedOwn(page) {
  await page.goto(origin + '/privacy.html')
  await page.evaluate(async ({ edition, hex, user }) => {
    const db = await new Promise((resolve, reject) => { const request = indexedDB.open('tinct-addbook', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('books', { keyPath: 'key' }); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
    const record = { key: 'pdf:' + hex, kind: 'pdf', owner: user, cloudId: hex + '0000c7c7', name: 'ledger.pdf', title: edition.title, author: edition.author, pages: 10, edition, layout: { default: 'text' }, scan: { v: 1, pages: 10, textPages: 10, layout: { default: 'text' } } }
    await new Promise((resolve, reject) => { const tx = db.transaction('books', 'readwrite'); tx.objectStore('books').put(record); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
    db.close()
  }, { edition: OWN_EDITION, hex: HEX, user: USER })
}

async function run(browser, engineName, theme, book) {
  const own = book === 'own', name = `${engineName}, ${theme}, ${own ? 'own book' : 'library book'}`
  const context = await phoneContext(browser, engineName, theme, own)
  const page = await context.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    if (own) await seedOwn(page)
    await page.goto(`${origin}/reader?${own ? `userBook=${HEX}&` : ''}layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForFunction(() => document.querySelector('.lab[data-nr-settled="true"]'), null, { timeout: 30000 })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForLoadState('networkidle').catch(() => {})
    await page.waitForTimeout(2000)
    const shown = await page.evaluate(theme => document.querySelector('.lab')?.dataset.theme === theme && !!document.querySelector('.lab-page-wrap[data-nr-surface] [data-testid="nr-text"] .lab-hearing-word'), theme)
    ok(`${name}: the reader shows the book's text in ${theme}`, shown)
    if (!shown) return
    // The page under the bar and above the foot, less the side strips where the spine's shade comes back.
    const box = await page.evaluate(() => {
      const bar = document.querySelector('.nr-header.is-phone')?.getBoundingClientRect(), foot = document.querySelector('.nr-foot.is-phone')?.getBoundingClientRect()
      return { left: 24, right: innerWidth - 24, top: Math.ceil(bar?.bottom ?? 60), bottom: Math.floor(foot?.top ?? innerHeight - 40) }
    })
    const shot = async label => { const buffer = await page.screenshot(); if (OUT) fs.writeFileSync(path.join(OUT, `${engineName}-${theme}-${book}-${label}.png`), buffer); return buffer }
    const before = await shot('0-before')
    await page.evaluate(() => { window.__hold = true; window.__held = [] })
    await page.keyboard.press('ArrowRight')
    const slid = await page.waitForFunction(() => window.__held.length >= 2, null, { timeout: 5000 }).then(() => true, () => false)
    ok(`${name}: the page slides`, slid)
    if (!slid) return
    await page.evaluate(() => { for (const animation of window.__held) animation.currentTime = 0 })
    const first = await differ(page, before, await shot('1-first'), box)
    ok(`${name}: the turning page has the page's colours at its first frame`, same(first), first)
    const end = await page.evaluate(() => Math.max(...window.__held.map(animation => Number(animation.effect?.getComputedTiming().endTime) || 0)))
    await page.evaluate(end => { for (const animation of window.__held) animation.currentTime = end - .1 }, end)
    const last = await shot('2-last')
    // Let the slide end, and hold the page's timers on the first frame the reader's own page shows.
    await page.evaluate(() => { window.__hold = false; for (const animation of window.__held) animation.finish() })
    await page.waitForFunction(() => {
      const layer = document.querySelector('.nr-slide-layer.is-lifted') ?? document.querySelector('.nr-slide-layer')
      if (layer && layer.childElementCount) return false
      window.__freeze = true
      return true
    }, null, { polling: 'raf', timeout: 5000 })
    const landed = await shot('3-landed')
    const landing = await differ(page, last, landed, box)
    ok(`${name}: the landing changes no colour (the slide's last frame is the landed page)`, same(landing), landing)
    await page.evaluate(() => window.__thaw())
    const started = Date.now(), later = []
    while (Date.now() - started < 1500) later.push([Date.now() - started, await shot(`4-after-${later.length}`)])
    await page.waitForTimeout(2500)
    later.push(['settled', await shot('5-settled')])
    const worst = { shift: 0, off: 0 }
    for (const [time, buffer] of later) {
      const d = await differ(page, landed, buffer, box)
      if (d.shift >= worst.shift) Object.assign(worst, d, { time })
      if (!same(d)) { ok(`${name}: no colour changes after the first landed frame (at ${time}${time === 'settled' ? '' : ' ms'})`, false, d); return }
    }
    ok(`${name}: no colour changes after the first landed frame (${later.length} frames to 4 s)`, true, worst)

    // A swipe folds the page from the finger (pageFold.ts): the page under the finger is a copy from the first move.
    const cdp = engineName === 'chromium' ? await context.newCDPSession(page) : null
    const send = (type, x, y) => cdp
      ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
      : page.evaluate(([type, x, y]) => { const on = window.__on = type === 'down' || !window.__on?.isConnected ? document.elementFromPoint(x, y) : window.__on
        on.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1 })) }, [type, x, y])
    const y = Math.round((box.top + box.bottom) / 2)
    const still = await shot('6-fold-before')
    // The finger's first 12 px in one quick stroke. A finger that rests on a word for 160 ms before it has moved 8 px is
    // selecting (LAB_PAGE_LONG_PRESS_MS), not folding. Sent one event at a time, 16 ms apart, they reached a loaded CI
    // runner's page 150 ms to 2 s apart, so WebKit read the swipe as a press held on a word (2 Jan 2027, release bundle,
    // part 8). So the stroke is sent in one go (CDP without waiting; WebKit from the page in one task), and the times the
    // page saw are reported if no fold starts.
    await page.evaluate(() => { window.__swipe = []; for (const type of ['pointerdown', 'pointermove']) document.addEventListener(type, event => { if (window.__swipe) window.__swipe.push([type, event.timeStamp, event.clientX]) }, true) })
    if (cdp) await Promise.all([send('down', 330, y), ...[326, 322, 318].map(x => send('move', x, y))])
    else await page.evaluate(y => {
      const on = window.__on = document.elementFromPoint(330, y), at = (type, x) => on.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: 1 }))
      at('down', 330)
      for (const x of [326, 322, 318]) at('move', x)
    }, y)
    await page.evaluate(() => new Promise(requestAnimationFrame))
    const folding = await page.evaluate(() => !!document.querySelector('.nr-fold'))
    const swipe = await page.evaluate(() => { const seen = window.__swipe ?? []; window.__swipe = null; const down = seen.find(([type]) => type === 'pointerdown'); const past = seen.find(([type, , x]) => type === 'pointermove' && down && Math.abs(x - down[2]) > 8)
      return { events: seen.length, msToPass8px: down && past ? Math.round(past[1] - down[1]) : null } })
    ok(`${name}: a swipe folds the page`, folding, folding ? undefined : swipe)
    if (!folding) { await send('up', 318, y); return }
    const taken = await differ(page, still, await shot('7-fold-taken'), box)
    ok(`${name}: the page taken in the hand has the page's colours`, same(taken), taken)
    for (let x = 290; x >= 40; x -= 50) { await send('move', x, y); await page.waitForTimeout(16) }
    await send('up', 40, y)
    const down = await page.waitForFunction(() => {
      const layer = document.querySelector('.nr-slide-layer.is-lifted') ?? document.querySelector('.nr-slide-layer')
      if (document.querySelector('.nr-fold') || layer?.childElementCount) return false
      window.__freeze = true
      return true
    }, null, { polling: 'raf', timeout: 5000 }).then(() => true, () => false)
    ok(`${name}: the folded page comes down`, down)
    if (!down) return
    const foldLanded = await shot('8-fold-landed')
    await page.evaluate(() => window.__thaw())
    const foldStarted = Date.now(), foldLater = []
    while (Date.now() - foldStarted < 1500) foldLater.push([Date.now() - foldStarted, await shot(`9-fold-after-${foldLater.length}`)])
    await page.waitForTimeout(2500)
    foldLater.push(['settled', await shot('9-fold-settled')])
    let foldSteady = true
    for (const [time, buffer] of foldLater) {
      const d = await differ(page, foldLanded, buffer, box)
      if (!same(d)) { ok(`${name}: after a swipe, no colour changes after the first landed frame (at ${time}${time === 'settled' ? '' : ' ms'})`, false, d); foldSteady = false; break }
    }
    if (foldSteady) ok(`${name}: after a swipe, no colour changes after the first landed frame (${foldLater.length} frames to 4 s)`, true)
    ok(`${name}: no page errors`, !errors.length, errors.length ? errors : undefined)
  } catch (error) {
    ok(`${name}: ran`, false, String(error).slice(0, 400))
  } finally {
    await context.close()
  }
}

await Promise.all(list('READER_ENGINES', 'chromium,webkit').map(async engineName => {
  const browser = await ENGINES[engineName].launch({ headless: true, args: engineName === 'chromium' ? ['--mute-audio'] : [] })
  try { for (const theme of list('THEMES', 'dark,light')) for (const book of list('BOOKS', 'library,own')) await run(browser, engineName, theme, book) }
  finally { await browser.close() }
}))
close()
console.log(`${total - failed} of ${total}`)
process.exit(failed ? 1 : 0)
