#!/usr/bin/env node
/**
 * Two of Anders's requests of 24 Dec 2026, on a phone.
 *
 * Sideways: an AI card stands in the margin beside its line, whole inside the window and clear of the text, opens in
 * view, and turning the phone keeps the reader's place (the sheet is narrower than it was, so its lines are its own).
 * Paper (on in Safari on an iPhone; `?paper=1` elsewhere): the document is paper past both ends of the window and rests scrolled between them; the page's
 * layout, the place and a page turn are exactly those of the reader without it, after a reload, a rotation, a stray
 * scroll and the keyboard too.
 *
 * Built dist on 127.0.0.1, the AI route canned, other hosts stubbed, headless and muted.
 *   node scripts/check-new-reader-phone-sideways-paper.mjs [--out dir]      READER_ENGINES=chromium,webkit
 */
import * as playwright from '@playwright/test'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const outAt = process.argv.indexOf('--out'), out = outAt > 0 ? process.argv[outAt + 1] : null
if (out) mkdirSync(out, { recursive: true })
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist')))
let failed = 0, passed = 0
const ANSWER = 'Melville makes the sea an enemy with intent.\n\nThe waves are malicious: not dangerous by chance but hostile, and the chapter sets the refuge of the land against them.'
const SSE = `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: ANSWER } })}\n\ndata: {"type":"message_stop"}\n\n`
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const UP = { width: 393, height: 660 }, SIDE = { width: 852, height: 340 }

async function run(engine) {
  const browser = await markInternal(await playwright[engine].launch({ headless: true, ...(engine === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
  const ok = (label, pass, detail) => { pass ? passed++ : failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${engine} ${label}${pass ? '' : ' ' + JSON.stringify(detail ?? null).slice(0, 500)}`) }
  const open = async (viewport, query = '') => {
    const context = await readerContext(browser, origin, { phone: true, viewport, scale: 2, ...(engine === 'webkit' ? { userAgent: IPHONE } : {}), init: { handoff: handoffAt('moby-dick', 23, 1) } })
    await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => route.request().method() === 'POST'
      ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: SSE }) : route.fulfill({ status: 404, body: '' }))
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`${origin}/reader?sharedReader=1&newReader=1${query}`, { waitUntil: 'domcontentloaded' })
    await readerReady(page); await page.waitForTimeout(2200)
    return { context, page, errors }
  }
  const words = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"], .lab-passage [data-testid="lab-word"]')]
    .map(el => ({ r: el.getBoundingClientRect(), p: +el.dataset.paragraphIndex, w: +el.dataset.wordIndex, t: el.textContent.trim() }))
    .filter(({ r }) => r.width && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth)
    .map(({ r, p, w, t }) => ({ x: Math.round(r.left * 2) / 2, y: Math.round(r.top * 2) / 2, right: r.right, bottom: r.bottom, p, w, t })))
  const layout = page => page.evaluate(() => document.querySelector('.lab')?.dataset.nrLayout)

  // ── Sideways ───────────────────────────────────────────────────────────────
  {
    const { context, page, errors } = await open(SIDE)
    ok('sideways: the scroll reader', await layout(page) === 'sideways', await layout(page))
    for (const [name, pick] of [['a line near the top', list => list[2]], ['a line near the foot', list => list.filter(w => w.y > 220)[1]]]) {
      const list = await words(page), a = pick(list), b = list[list.indexOf(a) + 2]
      // A long press takes the word; the bar's Explain asks about it.
      const from = { x: a.x + 5, y: (a.y + a.bottom) / 2 }, to = { x: b.right - 5, y: from.y }
      if (engine === 'chromium') {
        const touch = await context.newCDPSession(page), send = (type, at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] })
        await send('touchStart', from); await page.waitForTimeout(600); await send('touchMove', to); await page.waitForTimeout(80); await send('touchEnd')
      } else await page.evaluate(async ([from, to]) => {
        const el = document.elementFromPoint(from.x, from.y), at = (type, p, buttons) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y, button: 0, buttons }))
        at('pointerdown', from, 1); await new Promise(r => setTimeout(r, 600)); at('pointermove', to, 1); await new Promise(r => setTimeout(r, 80)); at('pointerup', to, 0)
      }, [from, to])
      const bar = await page.waitForSelector('[data-testid="nr-selection-explain"]', { timeout: 6000 }).catch(() => null)
      ok(`sideways, ${name}: a long press selects`, !!bar, { a, b }); if (!bar) continue
      await bar.click()
      await page.waitForFunction(() => [...document.querySelectorAll('.nr-card')].some(el => el.textContent.includes('malicious')), null, { timeout: 12000 }).catch(() => {})
      await page.waitForTimeout(700)
      const card = await page.evaluate(() => { const el = [...document.querySelectorAll('.nr-card')].find(el => el.textContent.includes('malicious')); if (!el) return null
        const r = el.getBoundingClientRect(), body = el.querySelector('.nr-card-body'), x = el.querySelector('.nr-card-close').getBoundingClientRect(), hit = document.elementFromPoint(x.x + x.width / 2, x.y + x.height / 2)
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, column: el.classList.contains('is-column'), seen: body?.clientHeight, all: body?.scrollHeight, close: !!hit?.closest('.nr-card-close'), w: innerWidth, h: innerHeight } })
      const text = Math.max(...(await words(page)).map(w => w.right))
      ok(`sideways, ${name}: the card stands in the margin`, card?.column && card.left > text, { card, text })
      ok(`sideways, ${name}: the whole card is in the window`, card && card.top >= 0 && card.bottom <= card.h && card.right <= card.w - 6, card)
      ok(`sideways, ${name}: room to read the answer`, card && (card.seen >= 120 || card.seen >= card.all), card)
      ok(`sideways, ${name}: the top bar is not over it`, await page.evaluate(() => { const bar = document.querySelector('[data-testid="nr-header"]')?.getBoundingClientRect(); return !bar || bar.bottom <= 1 }))
      ok(`sideways, ${name}: its × is under the finger`, card?.close, card)
      if (out) await page.screenshot({ path: path.join(out, `${engine}-sideways-${name.split(' ').at(-1)}.png`) })
      await page.locator('.nr-card-close').first().click(); await page.waitForTimeout(500)
      ok(`sideways, ${name}: closed`, await page.evaluate(() => ![...document.querySelectorAll('.nr-card')].some(el => el.textContent.includes('malicious'))))
    }
    ok('sideways: no page errors', !errors.length, errors)
    await context.close()
  }

  // ── The paper behind Safari's bars ─────────────────────────────────────────
  // On an iPhone in Safari it is on without asking (24 Dec 2026), and `?paper=0` turns it off.
  if (engine === 'webkit') {
    const usual = await open(UP), bled = await usual.page.evaluate(() => [document.documentElement.hasAttribute('data-nr-bleed'), scrollY])
    ok('paper: on by itself in Safari on an iPhone', bled[0] && bled[1] === 120, bled); await usual.context.close()
  }
  const plain = await open(UP, '&paper=0'), paper = await open(UP, '&paper=1')
  ok('paper: off when asked', !await plain.page.evaluate(() => document.documentElement.hasAttribute('data-nr-bleed')))
  const { page } = paper
  const state = () => page.evaluate(() => { const b = document.querySelector('.nr-room')?.getBoundingClientRect(); return { y: scrollY, top: b?.top, bottom: b?.bottom, h: innerHeight, doc: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth } })
  const rests = async label => { const s = await state(); ok(`paper, ${label}: paper past both ends, at rest`, s.y === 120 && s.top === -120 && s.bottom >= s.h + 100 && s.doc === s.bottom + 120 && s.wide === UP.width, s) }
  const same = async label => { const a = await words(plain.page), b = await words(page); ok(`paper, ${label}: every word where it was`, a.length > 30 && JSON.stringify(a) === JSON.stringify(b), { a: a.slice(0, 2), b: b.slice(0, 2), n: [a.length, b.length] }) }
  await rests('opening'); await same('opening')
  if (out) await page.screenshot({ path: path.join(out, `${engine}-paper.png`) })
  for (const p of [plain.page, page]) { await p.touchscreen.tap(380, 400); await p.waitForTimeout(900) }
  await rests('a page turn'); await same('a page turn')
  // Safari fills the space behind its address bar with the flat colour of anything fixed at the window's top edge.
  const pinned = await page.evaluate(() => [...document.querySelectorAll('.lab *')].filter(el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.position === 'fixed' && r.height && r.width && s.visibility !== 'hidden' && r.top <= 2 }).map(el => el.className))
  ok('paper: nothing is pinned to the top edge', !pinned.length, pinned)
  if (engine === 'chromium') {
    const touch = await paper.context.newCDPSession(page), send = (type, x) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y: 400 }] })
    await send('touchStart', 340); for (let x = 330; x >= 200; x -= 10) { await send('touchMove', x); await page.waitForTimeout(12) }
    const fold = await page.evaluate(() => { const r = document.querySelector('.nr-fold')?.getBoundingClientRect(), room = document.querySelector('.nr-room').getBoundingClientRect(); const held = []; for (let e = document.querySelector('.nr-fold'); e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') held.push(e.className); return r && [r.top, r.bottom, room.top, room.bottom, held] })
    ok('paper: the folding page runs from end to end of the paper', fold && fold[0] === fold[2] && fold[1] === fold[3] && fold[0] === -120, fold)
    // Safari cuts whatever hangs from the window at its bars (Anders's recording, 24 Dec 2026): it must lie in the document.
    ok('paper: the folding page lies in the document, not fixed to the window', fold && !fold[4].length, fold)
    if (out) await page.screenshot({ path: path.join(out, 'fold-full.png'), clip: { x: 0, y: 0, width: UP.width, height: UP.height } })
    for (let x = 210; x <= 338; x += 16) { await send('touchMove', x); await page.waitForTimeout(12) }
    await page.waitForTimeout(150); await send('touchEnd'); await page.waitForTimeout(900)
    await same('a page taken and put back')
    // A swipe starts anywhere from the top bar to the page number, on the bar's buttons too, and presses nothing there.
    const spots = await page.evaluate(() => ['.nr-header.is-phone button', '.nr-foot.is-phone'].map(q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && r.height ? { q, y: r.y + r.height / 2, x: Math.min(330, r.right - 6) } : { q } }))
    for (const { q, x, y } of spots) {
      const drag = (type, at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at == null ? [] : [{ x: at, y }] })
      const was = await words(page)
      await drag('touchStart', x); for (let d = 10; d <= 100; d += 10) { await drag('touchMove', x - d); await page.waitForTimeout(12) }
      const folding = await page.evaluate(() => !!document.querySelector('.nr-fold'))
      for (let d = 90; d >= 2; d -= 11) { await drag('touchMove', x - d); await page.waitForTimeout(12) }
      await page.waitForTimeout(150); await drag('touchEnd'); await page.waitForTimeout(900)
      ok(`paper: a swipe from ${q} folds the page and presses nothing`, folding && JSON.stringify(await words(page)) === JSON.stringify(was) && await page.evaluate(() => !document.documentElement.hasAttribute('data-nr-open')), { x, y, folding })
    }
  }
  // Safari's own back and forward swipes start at the screen's edges: the reader claims those touches (24 Dec 2026).
  if (engine === 'chromium') {
    await page.evaluate(() => { window.__claimed = []; document.addEventListener('touchstart', e => window.__claimed.push(e.defaultPrevented)) })
    const touch = await paper.context.newCDPSession(page), was = await words(page), claims = []
    for (const [x, on] of [[6, 1], [388, -1]]) {
      const drag = (type, at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at == null ? [] : [{ x: at, y: 420 }] })
      await drag('touchStart', x); for (let d = 10; d <= 90; d += 10) { await drag('touchMove', x + on * d); await page.waitForTimeout(12) }
      claims.push([await page.evaluate(() => window.__claimed.at(-1)), await page.evaluate(() => !!document.querySelector('.nr-fold'))])
      for (let d = 80; d >= 2; d -= 13) { await drag('touchMove', x + on * d); await page.waitForTimeout(12) }
      await page.waitForTimeout(150); await drag('touchEnd'); await page.waitForTimeout(900)
    }
    ok('a swipe from either edge is the reader\'s, never Safari\'s, and folds', JSON.stringify(claims) === '[[true,true],[true,true]]' && JSON.stringify(await words(page)) === JSON.stringify(was), claims)
  }
  // A menu's dimming too: Safari kept its grey behind the address bar after the menu had closed (24 Dec 2026).
  const menu = await page.evaluate(async () => { const wait = ms => new Promise(done => setTimeout(done, ms)), out = []
    const pinned = () => [...document.querySelectorAll('.lab *')].filter(el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.position === 'fixed' && r.height > 2 && r.width > 200 && r.top <= 8 && s.visibility !== 'hidden' }).map(el => el.className)
    for (const q of ['.nr-header-t', '.nr-header-title']) { document.querySelector(q)?.click(); await wait(500); if (!document.querySelector('.nr-panel')) { document.querySelector(q)?.click(); await wait(500) }
      const dim = document.querySelector('.nr-scrim'), r = dim?.getBoundingClientRect(); out.push([!!document.querySelector('.nr-panel'), pinned(), r && [r.top, r.bottom - innerHeight]]); dim?.click(); await wait(500) }
    return out })
  ok('paper: an open menu pins nothing to the top edge and dims past both ends', menu.some(([open, , r]) => open && r && r[0] <= -100 && r[1] >= 100) && menu.every(([, held]) => !held.length), menu)
  await same('a menu opened and closed')
  const place = await words(page)
  await page.evaluate(() => scrollTo(0, 30)); await page.waitForTimeout(250); await rests('a stray scroll')
  await page.reload({ waitUntil: 'domcontentloaded' }); await plain.page.reload({ waitUntil: 'domcontentloaded' })
  await Promise.all([readerReady(page), readerReady(plain.page)]); await page.waitForTimeout(2200)
  await rests('a reload'); await same('a reload')
  ok('paper, a reload: the same page', JSON.stringify((await words(page))[0]) === JSON.stringify(place[0]), { was: place[0], now: (await words(page))[0] })
  // Shortened while Safari still turned, the document left it placing the page by a scroll that was gone, and a press
  // took words lines below the finger (28 Dec 2026): it goes to its top first, while it can still scroll.
  await page.evaluate(() => { window.__leaves = []; new MutationObserver(() => __leaves.push([document.documentElement.getAttribute('data-nr-bleed'), scrollY, document.documentElement.scrollHeight - innerHeight])).observe(document.documentElement, { attributes: true, attributeFilter: ['data-nr-bleed'] }) })
  for (const [name, size] of [['turned sideways', SIDE], ['turned back', UP]]) {
    for (const p of [plain.page, page]) { await p.setViewportSize(size); await p.waitForTimeout(1800) }
    if (size === UP) await rests(name)
    else ok('paper, turned sideways: the scroll reader has none of it', await page.evaluate(() => scrollY === 0 && !document.documentElement.hasAttribute('data-nr-bleed')))
    if (size === SIDE) { const leaves = await page.evaluate(() => __leaves); ok('paper, turned sideways: the document is at its top before it is shortened', leaves[0]?.[0] === 'leaving' && leaves[0][1] === 0 && leaves[0][2] > 100 && leaves.at(-1)[0] === null, leaves) }
    await same(name)
    const now = await words(page), top = place[0]
    ok(`paper, ${name}: the place is kept`, now.some(w => w.p === top.p && w.w === top.w) || now.some(w => w.p === place.at(-1).p && w.w === place.at(-1).w) || now.some(w => place.some(q => q.p === w.p && q.w === w.w)), { top, now: now[0] })
  }
  // Last: a picture of the whole document changes the emulated screen. Grain, not a flat colour, past both ends.
  const whole = await page.screenshot({ ...(out ? { path: path.join(out, `${engine}-paper-whole.png`) } : {}), fullPage: true })
  const tones = await plain.page.evaluate(async src => {
    const img = new Image(); img.src = src; await img.decode()
    const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height
    const ink = canvas.getContext('2d'); ink.drawImage(img, 0, 0)
    return [20, img.height - 60].map(y => { const d = ink.getImageData(100, y, 400, 40).data, seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(d[i]); return seen.size })
  }, `data:image/png;base64,${whole.toString('base64')}`)
  ok('paper: its grain is drawn above and below the window', tones.every(n => n >= 5), tones)
  ok('paper: no page errors', !paper.errors.length, paper.errors)
  await plain.context.close(); await paper.context.close(); await browser.close()
}
await Promise.all((process.env.READER_ENGINES || 'chromium,webkit').split(',').map(run))
close()
console.log(`${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
