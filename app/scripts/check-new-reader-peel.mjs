#!/usr/bin/env node
/**
 * A page of the two-page book pulled over by its outer edge (core/leafPull.ts, core/NrLeafTurn.tsx, core/spreadBeside.ts;
 * Anders, 27 Dec 2026: "soft looks nice"):
 *   - what stands under the leaf is the spread the turn lands on, pixel for pixel: words, highlights, notes, page numbers and
 *     the print from behind; within a chapter, over its end both ways, past one-page psalms, beside a half-title, onto a
 *     book's first page, and in a reader's own book;
 *   - held, taken back, let go early, cancelled, resized or left, it moves neither the page nor the saved place;
 *   - let go past the turn, or flicked, it turns once, to where the key would have gone;
 *   - text, a selection, a click in the margin and an open panel keep their press; a chapter not laid out yet never lifts;
 *   - fingers pull it on a tablet lying flat; the phone, one page, Compare, today's reader, reduced motion and e-ink do not.
 *
 * Built dist, or `--base <origin>`; every other host stubbed. `--webkit` or `--firefox` instead of Chromium. `--only <name>`.
 *   npm run build && node scripts/check-new-reader-peel.mjs
 */
import { chromium, firefox, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serveDist } from './lib/newReaderDist.mjs'
import { reportOnly } from './lib/reportOnly.cjs'

const args = process.argv.slice(2), engine = args.includes('--webkit') ? 'webkit' : args.includes('--firefox') ? 'firefox' : 'chromium'
const value = name => args.includes(name) ? args[args.indexOf(name) + 1] : ''
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'))
const { origin, close } = value('--base') ? { origin: value('--base'), close: () => {} } : await serveDist(DIST).catch(error => { console.error(`check-new-reader-peel: ${error.message}`); process.exit(2) })
const browser = await { chromium, firefox, webkit }[engine].launch()
const shots = value('--shots')
if (shots) fs.mkdirSync(shots, { recursive: true })
let failed = 0
const check = (pass, name, detail = '') => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} ${pass ? '' : JSON.stringify(detail).slice(0, 700)}`) }

const colors = ['gold', 'blue', 'green', 'rose'], at = 1766700000000, marks = [], asked = []
for (const chapterNumber of [2, 3, 4]) for (let p = 0; p < 24; p++) {
  const place = { chapterNumber, paragraphIndex: p, endParagraphIndex: p }
  for (const [k, from] of [12, 75, 150].entries()) marks.push({ id: `hl-${chapterNumber}-${p}-${k}`, bookId: 'the-prince', editionKey: 'original-en', ...place, fromWord: from, toWord: from + 9, color: colors[(p + k) % 4], text: '', updatedAt: at, ...(k === 1 || p % 2 ? { note: 'A note', inked: true } : {}) })
  const id = `ask-${chapterNumber}-${p}`
  asked.push({ id: `mc_${id}`, bookId: 'the-prince', chapterNumber, paragraphIndex: p, startTimestamp: at, endTimestamp: at + 1, preview: 'Explain',
    messages: [{ id: id + 'a', role: 'user', content: 'Explain', timestamp: at, bookId: 'the-prince', chapterNumber }, { id: id + 'b', role: 'assistant', content: 'An answer.', timestamp: at + 1, bookId: 'the-prince', chapterNumber }],
    card: { id, kind: 'explain', chapterNumber, anchor: { editionKey: 'original-en', ...place, fromWord: 30, toWord: 36 }, text: 'x', at, u: at } })
}
const MARKED = { 'tinct-lab-highlights': JSON.stringify(marks), 'tinct-lab-highlights-tap-cleanup-v1': '1', 'tinct:chat-history:the-prince': JSON.stringify(asked) }

const USER = '00000000-0000-4000-8000-0000000000aa', HEX = '5e7e0000a1b2c3d4e5f600d4'
const prose = (n, tag) => Array.from({ length: n }, (_, i) => `${['lamp', 'shade', 'room', 'window', 'evening', 'table'][i % 6]}${i % 7 ? '' : tag}`).join(' ') + '.'
const OWN = { format: 'tinct-user-edition-v1', source: 'pdf', converter: 8, title: 'Field Conjectures', author: 'Gale Example', language: 'en',
  chapters: ['The lamp', 'The shade', 'The room'].map((title, i) => { const paragraphs = Array.from({ length: 11 }, (_, p) => prose(70, `${i}${p}`)); return { number: i + 1, title, paragraphs, kinds: [], links: [], figures: [], pages: paragraphs.map((_, p) => 1 + i * 6 + Math.floor(p / 2)) } }) }

const viewport = { width: 1440, height: 900 }
async function open({ book = 'the-prince', chapter = 3, stored = {}, context = {}, view = 'two-page', slow = null, wait = 1200, own = false, query = 'newReader=1' } = {}) {
  const made = await browser.newContext({ viewport, serviceWorkers: 'block', ...context })
  await made.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (own && url.hostname.endsWith('.supabase.co')) return route.fulfill({ json: url.pathname === '/auth/v1/user' ? { id: USER, aud: 'authenticated', email: 'qa-peel@test.tinct.app', user_metadata: {} } : url.pathname.startsWith('/rest/v1/') && !url.pathname.includes('/rpc/') ? [] : {} })
    if (own && url.pathname === '/api/user-books') return route.fulfill({ json: { books: [] } })
    if (own && /^\/api\/user-books\/(marks|cards)\//.test(url.pathname)) return route.fulfill({ json: { marks: [], cards: [], rev: 0 } })
    if (own && url.pathname === '/api/user-books/places') return route.fulfill({ json: { places: {} } })
    if (url.origin !== origin) return route.fulfill(url.hostname.endsWith('.supabase.co') ? { json: url.pathname.startsWith('/rest/v1/') ? [] : {} } : { status: 404, body: '' })
    if (slow?.(url.pathname)) await new Promise(done => setTimeout(done, 9000))
    return route.continue().catch(() => {})
  })
  const page = await made.newPage()
  page.on('pageerror', error => check(false, 'no page error', error.message))
  await page.addInitScript(({ stored, own, USER }) => {
    if (sessionStorage.getItem('peel-seeded')) return
    sessionStorage.setItem('peel-seeded', '1')
    localStorage.setItem('tinct:selection-actions-used', '1')
    for (const [k, v] of Object.entries(stored)) localStorage.setItem(k, v)
    if (!own) return
    localStorage.setItem('tinct:wipe-v1-done', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ seenOnce: { 'intro:device': true, [`intro:account:${USER}`]: true } }))
    const session = JSON.stringify({ access_token: 'qa', refresh_token: 'qa', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: { id: USER, email: 'qa-peel@test.tinct.app', aud: 'authenticated' } })
    for (const key of own) localStorage.setItem(key, session)
  }, { stored, own: own ? sessionKeys() : null, USER })
  if (own) {
    await page.goto(`${origin}/privacy.html`)
    await page.evaluate(async ({ OWN, USER, HEX }) => {
      const db = await new Promise((done, fail) => { const ask = indexedDB.open('tinct-addbook', 1); ask.onupgradeneeded = () => ask.result.createObjectStore('books', { keyPath: 'key' }); ask.onsuccess = () => done(ask.result); ask.onerror = () => fail(ask.error) })
      localStorage.setItem(`tinct-addbook:edition:${HEX}`, JSON.stringify('text'))
      await new Promise(done => { const tx = db.transaction('books', 'readwrite'); tx.objectStore('books').put({ key: `pdf:${HEX}`, kind: 'pdf', owner: USER, name: 'field.pdf', title: OWN.title, author: OWN.author, pages: 18, cloudId: '5ea7e0000000000000000000000000d4', edition: OWN, layout: { default: 'text' }, scan: { v: 1, pages: 18, textPages: 18, layout: { default: 'text' } }, at: Date.now() }); tx.oncomplete = done })
      db.close()
    }, { OWN, USER, HEX })
  }
  await page.goto(own ? `${origin}/reader?userBook=${HEX}&${query}&sharedReader=1&layout=desktop&view=${view}` : `${origin}/reader?book=${book}&chapter=${chapter}&${query}&sharedReader=1&view=${view}`)
  await page.waitForSelector('.lab[data-reader-ready="true"]', { timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(wait)
  return page
}
function sessionKeys() {
  const refs = new Set()
  for (const file of fs.readdirSync(path.join(DIST, 'assets'))) if (file.endsWith('.js')) for (const [, ref] of fs.readFileSync(path.join(DIST, 'assets', file), 'utf8').matchAll(/https:\/\/([a-z0-9]{20})\.supabase\.co/g)) refs.add(ref)
  return [...refs].map(ref => `sb-${ref}-auth-token`)
}
// Firefox draws the book without the plate; WebKit without a graphics card takes many seconds over it, and over a turn.
const plate = page => engine === 'firefox' ? page.waitForTimeout(1500) : page.waitForSelector('.nr-book[data-nr-plate="ready"]', { timeout: 90000 })

/** Where the reader is: its chapter and first words, the page numbers, and everything it has saved about its place. */
const where = page => page.evaluate(() => {
  const words = [...document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"], .lab-page-wrap [data-testid="lab-opening-word"]')].filter(w => !w.closest('.nr-leaf-layer, .lab-page-measure, .lab-desktop-measure') && w.getBoundingClientRect().width)
  return JSON.stringify([document.querySelector('.lab')?.dataset.chapter, words.length, words.slice(0, 10).map(w => w.textContent).join(' '), words.slice(-4).map(w => w.textContent).join(' '), [...document.querySelectorAll('.lab-page-wrap > .nr-book .nr-folio')].map(e => e.textContent)])
})
const saved = page => page.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => /position|place/i.test(k)).sort().map(k => [k, localStorage[k]])))
/** The place saved last: book, chapter, paragraph and word. */
const stands = page => page.evaluate(() => { const b = Object.values(JSON.parse(localStorage['tinct-lab-position'] ?? '{}').books ?? {}).sort((a, b) => b.updatedAt - a.updatedAt)[0]; return b ? [b.bookId, b.sequentialChapter, b.paragraphIndex, b.wordIndex].join() : null })
const leaf = page => page.evaluate(() => document.querySelector('.lab-page-wrap > .nr-leaf-layer')?.childElementCount ?? 0)
const landed = async (page, rest = 300) => { await page.waitForFunction(() => !document.querySelector('.nr-leaf-layer > *'), null, { timeout: 90000 }); await page.waitForTimeout(rest) }
/** A slow machine lays the lines of a chapter just opened again some seconds after its words are in, and may only then turn its leaf. */
const settled = async page => { for (let last = '', same = 0; same < (engine === 'webkit' ? 8 : 3); await page.waitForTimeout(500)) { const now = await page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap > .lab-passage [data-testid="nr-text"]')].map(e => [e.getBoundingClientRect().width, e.textContent.length, e.lastElementChild?.getBoundingClientRect().bottom]).join() + (document.querySelector('.nr-leaf-layer')?.childElementCount ? Math.random() : '')); same = now === last ? same + 1 : 0; last = now } }
const edge = (page, side) => page.evaluate(side => { const r = document.querySelector(`.lab-page-wrap > .nr-book > .nr-page.is-${side}`).getBoundingClientRect(); return { x: Math.round(side === 'right' ? r.right - 21 : r.left + 21), y: Math.round(r.top + r.height * .67), width: r.width, inward: side === 'right' ? -1 : 1 } }, side)

/** A hand on the page: the mouse, or a finger. Chromium takes real touches; WebKit has none to give a check, and is sent a finger's events. */
async function hand(page, side, { finger = false, y } = {}) {
  const from = await edge(page, side), cdp = finger && engine === 'chromium' ? await page.context().newCDPSession(page) : null
  if (y) from.y = y
  let x = from.x, row = from.y
  const touch = type => cdp ? cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: row }] }) : page.evaluate(({ type, x, y }) => {
    const target = type === 'touchStart' ? window.fingerOn = document.elementFromPoint(x, y) : window.fingerOn
    const name = { touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup' }[type], up = type === 'touchEnd'
    target.dispatchEvent(new PointerEvent(name, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: type === 'touchMove' ? -1 : 0, buttons: up ? 0 : 1, clientX: x, clientY: y }))
    try {
      const point = new Touch({ identifier: 7, target, clientX: x, clientY: y, pageX: x, pageY: y })
      target.dispatchEvent(new TouchEvent(type.toLowerCase(), { bubbles: true, cancelable: true, composed: true, touches: up ? [] : [point], targetTouches: up ? [] : [point], changedTouches: [point] }))
      window.fingerTouches = true
    } catch { /* no touch events to be made here */ }
  }, { type, x, y: row })
  if (finger) await touch('touchStart'); else { await page.mouse.move(x, row); await page.mouse.down() }
  return {
    ...from,
    /** Draws it inward to this many pages' widths from the press. */
    async to(widths, { steps = 12, pause = 12, down = 0 } = {}) {
      const first = x, end = Math.max(1, Math.min(page.viewportSize().width - 2, from.x + from.inward * widths * from.width)), top = row
      for (let k = 1; k <= steps; k++) { x = first + (end - first) * k / steps; row = top + down * k / steps; if (finger) await touch('touchMove'); else await page.mouse.move(x, row); if (pause) await page.waitForTimeout(pause) }
    },
    async up() { if (finger) await touch('touchEnd'); else await page.mouse.up() },
  }
}
/** Takes hold of the page once the chapter beside it, if one is needed, is laid out. */
async function lifted(page, side, options) {
  for (let k = 0; k < 40; k++) {
    const held = await hand(page, side, options)
    await held.to(.06, { steps: 3 })
    if (await leaf(page)) return held
    await held.to(0, { steps: 2 })
    await held.up()
    await page.waitForTimeout(400)
  }
  throw new Error(`the ${side} page never lifted`)
}
const apart = async (page, a, b) => page.evaluate(async ([a, b]) => {
  const data = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data }
  const [x, y] = [await data(a), await data(b)]; let clear = 0, faint = 0
  for (let k = 0; k < x.length; k += 4) { const d = Math.max(Math.abs(x[k] - y[k]), Math.abs(x[k + 1] - y[k + 1]), Math.abs(x[k + 2] - y[k + 2])); if (d > 24) clear++; if (d > 4) faint++ }
  return { clear: +(clear / x.length * 400).toFixed(3), faint: +(faint / x.length * 400).toFixed(3) } }, [a.toString('base64'), b.toString('base64')])
const picture = async (page, name) => {
  const clip = await page.evaluate(() => { const r = document.querySelector('.lab-page-wrap > .nr-book').getBoundingClientRect(); return { x: Math.ceil(r.left) + 30, y: Math.ceil(r.top) + 18, width: Math.floor(r.width) - 60, height: Math.floor(r.height) - 36 } })
  const shot = await page.screenshot({ clip }); if (shots) fs.writeFileSync(path.join(shots, `${engine}-${name.replace(/\W+/g, '-')}.png`), shot); return shot
}
// WebKit leaves a hairline in a letter where two cuts of the leaf meet; a head one pixel over moves far more than this.
// The paper's grain, drawn again in the leaf's own layers, comes to 1.1 % by itself; a page's print that is not its own, 3 %.
const FAINT = 1.6
const LIMIT = engine === 'chromium' ? .05 : .15

/** The page is pulled right over: what is seen then is what stays, and where the key would have gone. */
const same = (name, side, options, { before = [], expect = null } = {}) => async () => {
  const start = async () => { const page = await open(options); if (!options.context?.hasTouch) await plate(page); for (const key of before) { await page.keyboard.press(key); await page.waitForTimeout(400); await landed(page, 1800) } await settled(page); return page }
  const keyed = await start()
  await keyed.keyboard.press(side === 'right' ? 'ArrowRight' : 'ArrowLeft'); await keyed.waitForTimeout(1500); await landed(keyed, 1500); await settled(keyed)
  const there = await where(keyed), kept = await stands(keyed); await keyed.context().close()
  const page = await start(), here = await where(page), place = await saved(page)
  const held = await lifted(page, side, options.hand)
  await held.to(.03, { steps: 1 })
  await held.to(.5, { steps: 10 }); await page.waitForTimeout(300)
  if (shots) await picture(page, `${name}-1`)
  check(await where(page) === here && await saved(page) === place, `${name}: held, the page and the saved place stay`)
  await held.to(3, { steps: 14 }); await page.waitForTimeout(400)
  // A finger stops at the screen's edge, a little short of flat: the rest of the way is laid down here.
  if (options.hand?.finger) { await page.evaluate(() => { for (const el of document.querySelectorAll('.nr-leaf-layer, .nr-leaf-layer *')) for (const a of el.getAnimations()) a.currentTime = a.effect.getTiming().duration * .9999 }); await page.waitForTimeout(200) }
  const over = await picture(page, `${name}-2`)
  check(await where(page) === here && await saved(page) === place, `${name}: pulled right over and still held, they stay`)
  await held.up(); await page.waitForTimeout(300); await landed(page, 1500); await settled(page)
  const after = await picture(page, `${name}-3`), now = await where(page), gap = await apart(page, over, after)
  check(gap.clear < LIMIT && gap.faint < FAINT, `${name}: what lay under the leaf is the page that stays`, gap)
  check(now === there && now !== here, `${name}: it turned once, where the key goes`, { now, there })
  check(await stands(page) === kept, `${name}: and the place saved is the one the key saves`, { now: await stands(page), kept })
  if (expect) check(await page.evaluate(expect), `${name}: the spread it is meant to try`)
  await page.context().close()
}

const flat = async () => {
  const page = await open({ stored: MARKED }); await plate(page); await page.keyboard.press('ArrowRight'); await landed(page, 1200)
  for (const side of ['right', 'left']) {
    const rest = await picture(page, `flat-${side}-0`), held = await lifted(page, side)
    await held.to(0, { steps: 4 }); await page.waitForTimeout(250)
    const gap = await apart(page, rest, await picture(page, `flat-${side}-1`))
    check(gap.clear < LIMIT && gap.faint < FAINT, `${side}: taken up and brought back, still in the hand, it is the page at rest`, gap)
    await held.up(); await landed(page)
    const again = await apart(page, rest, await picture(page, `flat-${side}-2`))
    check(again.clear === 0 && again.faint < .02, `${side}: and let go, nothing has changed`, again)
  }
  await page.context().close()
}

const hands = async () => {
  const page = await open({ stored: MARKED }); await plate(page); await page.keyboard.press('ArrowRight'); await landed(page, 1500); await settled(page)
  const here = await where(page), place = await saved(page)
  const stays = async name => { await page.waitForTimeout(500); await landed(page, 300); check(await where(page) === here && await saved(page) === place, `${name}: the page and the saved place stay`, { here, now: await where(page) }) }
  let held = await lifted(page, 'right'); await held.to(.2); await page.waitForTimeout(150); await held.up(); await stays('let go at 20 %')
  held = await lifted(page, 'left'); await held.to(.2); await page.waitForTimeout(150); await held.up(); await stays('the left page let go at 20 %')
  held = await lifted(page, 'right'); await held.to(.9); await held.to(.7); await page.waitForTimeout(150); await held.up(); await stays('taken back')
  held = await lifted(page, 'right'); await held.to(.6); await held.to(.44); await page.waitForTimeout(150); await held.up(); await stays('taken back to just past the turn')
  held = await lifted(page, 'right'); await held.to(.9); await page.keyboard.press('Escape'); await page.waitForTimeout(100); await held.up(); await stays('Escape')
  check(await page.evaluate(() => !!document.querySelector('.lab-page-wrap')), 'Escape: the book is still open')
  held = await lifted(page, 'right'); await held.to(.6); await page.waitForTimeout(150)
  // Let go past the turn, and called off as it falls.
  await page.evaluate(() => window.addEventListener('pointerup', () => queueMicrotask(() => { window.fell = document.querySelector('.nr-soft-leaf .nr-strip')?.getAnimations()[0]?.playState === 'running'; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) }), { once: true, capture: true }))
  await held.up(); await stays('Escape as it falls'); check(await page.evaluate(() => window.fell), 'Escape as it falls: it was falling')
  held = await lifted(page, 'right'); await held.to(.6); await page.waitForTimeout(150)
  await page.evaluate(() => window.addEventListener('pointerup', () => queueMicrotask(() => { for (const key of ['Shift', 'Home', 'ArrowDown']) window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); window.dispatchEvent(new Event('blur')) }), { once: true, capture: true }))
  await held.up(); await stays('keys that turn nothing, then the window left as it falls')
  held = await lifted(page, 'right'); await held.to(.9); await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await held.up(); await stays('the window left')
  held = await lifted(page, 'right'); await held.to(.9); await page.waitForTimeout(100)
  const frames = await page.evaluate(() => new Promise(done => { const at = []; const tick = () => { at.push(document.querySelector('.nr-soft-leaf .nr-strip').getAnimations().map(a => [a.playState, a.currentTime]).join()); if (at.length < 20) requestAnimationFrame(tick); else done(new Set(at).size) }; tick() }))
  check(frames === 1, 'held still, the whole leaf stands still', frames)
  await page.setViewportSize({ width: 1300, height: 860 }); await page.waitForTimeout(400)
  check(await leaf(page) === 0, 'a window resized: the leaf is gone'); await held.up(); await page.setViewportSize(viewport); await page.waitForTimeout(2500); await stays('a window resized')
  // Let go past it, once each time; and at once again before the last is down.
  held = await lifted(page, 'right'); await held.to(.28); await page.waitForTimeout(150); await held.up(); await page.waitForTimeout(900); await landed(page)
  const one = await where(page); check(one !== here, 'let go at 28 %, it turns')
  held = await lifted(page, 'left'); await held.to(.28); await page.waitForTimeout(150); await held.up(); await page.waitForTimeout(900); await landed(page); check(await where(page) === here, 'and back')
  held = await lifted(page, 'right'); await page.waitForTimeout(300)
  // As a hand does it: the events come on their own time, not each when the page has drawn the last.
  // Sent to Chromium directly: Playwright's own moves can be overtaken by the release.
  const wire = engine === 'chromium' ? await page.context().newCDPSession(page) : null
  const sent = (type, x) => wire ? wire.send('Input.dispatchMouseEvent', { type, x, y: held.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }) : type === 'mouseReleased' ? page.mouse.up() : page.mouse.move(x, held.y)
  const going = [], flicked = k => held.x - held.width * (.06 + k * .012); for (let k = 1; k <= 6; k++) { going.push(sent('mouseMoved', flicked(k))); await new Promise(done => setTimeout(done, 12)) }
  going.push(sent('mouseReleased', flicked(6))); await Promise.all(going); if (wire) await page.mouse.up(); await page.waitForTimeout(900); await landed(page)
  if (engine === 'chromium') check(await where(page) === one, 'a short quick pull turns it')
  else if (await where(page) !== one) { console.log('note a flick drawn by this machine was too slow to be one'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); await landed(page) }
  for (const side of ['left', 'right', 'right', 'left', 'left']) { const next = await hand(page, side); await next.to(.8, { steps: 6, pause: 8 }); await page.waitForTimeout(110); await next.up(); await page.waitForTimeout(60) }
  await page.waitForTimeout(900); await landed(page, 500)
  check(await where(page) === here, 'five pulls one on the other end five pages along', { here, now: await where(page) })
  held = await lifted(page, 'right'); await held.to(.8); await page.waitForTimeout(110); await held.up(); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(1200); await landed(page)
  check(await where(page) === here, 'a key pressed as it falls: the page turned is turned back')
  await page.context().close()
}

/** Where the leaf's two outer corners stand, in from where they lay: what the hand holds comes first (Anders, 28 Dec 2026). */
const corners = (page, side) => page.evaluate(side => {
  const faces = [...document.querySelectorAll('.nr-soft-leaf .nr-facet:not(.is-arriving)')], face = faces[faces.length - 1], style = getComputedStyle(face)
  const [ox, oy] = style.transformOrigin.split(' ').map(parseFloat), turn = new DOMMatrix(style.transform), base = [face.offsetLeft, face.offsetTop]
  const points = [...style.clipPath.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map(m => [+m[1], +m[2]]).map(([x, y]) => { const p = turn.transformPoint({ x: x - ox, y: y - oy }); return { flat: base[0] + x, y, x: base[0] + ox + p.x } })
  const out = side === 'right' ? 1 : -1, foot = Math.max(...points.map(p => p.y)), far = half => half.reduce((a, b) => (b.flat - a.flat) * out > 0 ? b : a), top = far(points.filter(p => p.y < foot * .25)), low = far(points.filter(p => p.y > foot * .75))
  return { top: Math.round((top.flat - top.x) * out), foot: Math.round((low.flat - low.x) * out) }
}, side)
const grips = async () => {
  const page = await open({ stored: MARKED }); await plate(page); await page.keyboard.press('ArrowRight'); await landed(page, 1500); await settled(page)
  const box = await page.evaluate(() => { const r = document.querySelector('.lab-page-wrap > .nr-book > .nr-page.is-right').getBoundingClientRect(); return { top: r.top, height: r.height } })
  for (const side of ['right', 'left']) for (const [name, at] of [['top', .12], ['middle', .5], ['foot', .88]]) {
    const here = await where(page), place = await saved(page), held = await lifted(page, side, { y: Math.round(box.top + box.height * at) })
    await held.to(.45); await page.waitForTimeout(250)
    const { top, foot } = await corners(page, side)
    await picture(page, `held-${side}-${name}`)
    check(name === 'top' ? top > foot + 40 : name === 'foot' ? foot > top + 40 : Math.abs(top - foot) < Math.max(top, foot) * .3, `${side}, pulled by its ${name}: that part comes first`, { top, foot })
    await held.to(.1); await page.waitForTimeout(150); await held.up(); await page.waitForTimeout(400); await landed(page)
    check(await where(page) === here && await saved(page) === place, `${side}, pulled by its ${name} and put back: the page and the saved place stay`)
  }
  // The arrow standing in the middle of the edge still turns the page when it is only clicked, once.
  const here = await where(page), left = await hand(page, 'left', { y: Math.round(box.top + box.height * .5) })
  await left.up(); await page.waitForTimeout(1200); await landed(page)
  const back = await where(page); check(back !== here, 'a click on the arrow at the edge turns the page')
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1200); await landed(page)
  check(await where(page) === here, 'and one page only')
  await page.context().close()
}

const kept = async () => {
  const page = await open(); await plate(page); await page.keyboard.press('ArrowRight'); await landed(page, 1200)
  const here = await where(page), selected = () => page.evaluate(() => { const own = document.querySelectorAll('.lab-page-wrap .is-selecting, .lab-page-wrap [class*="is-selecting"]').length; return own + getSelection().toString().trim().length })
  // From the last word of a line on the right page, its nearest the edge, drawn to the left.
  const word = await page.evaluate(() => { const page = document.querySelector('.nr-page.is-right').getBoundingClientRect(); const all = [...document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]')].filter(w => !w.closest('.nr-leaf-layer')).flatMap(w => [...w.getClientRects()]).filter(r => r.width && r.left > page.left && r.top > page.top + 200); const r = all.reduce((a, b) => b.right > a.right ? b : a); return { x: r.right - 4, y: r.top + r.height / 2 } })
  await page.mouse.move(word.x, word.y); await page.mouse.down(); for (let k = 1; k <= 10; k++) { await page.mouse.move(word.x - k * 25, word.y); await page.waitForTimeout(12) }
  check(await leaf(page) === 0, 'a drag from the last word of a line lifts no page'); await page.mouse.up(); await page.waitForTimeout(500)
  const bar = await page.evaluate(() => !!document.querySelector('[data-testid="nr-selection-bar"], .nr-selection-bar, [data-testid="lab-selection-popup"]'))
  check(bar || await selected() > 0, 'it selects', { bar })
  const held = await hand(page, 'right'); await held.to(.5); check(await leaf(page) === 0, 'an open selection keeps the press'); await held.up(); await page.waitForTimeout(300)
  await page.keyboard.press('Escape'); await page.waitForTimeout(400)
  check(await where(page) === here, 'and the page stays')
  // The words beside the left edge too.
  const left = await page.evaluate(() => { const page = document.querySelector('.nr-page.is-left').getBoundingClientRect(); const all = [...document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]')].filter(w => !w.closest('.nr-leaf-layer')).flatMap(w => [...w.getClientRects()]).filter(r => r.width && r.left < page.right && r.top > page.top + 200); const r = all.reduce((a, b) => b.left < a.left ? b : a); return { x: r.left + 4, y: r.top + r.height / 2 } })
  await page.mouse.move(left.x, left.y); await page.mouse.down(); for (let k = 1; k <= 10; k++) { await page.mouse.move(left.x + k * 25, left.y); await page.waitForTimeout(12) }
  check(await leaf(page) === 0, 'nor does one from the first word of a line'); await page.mouse.up(); await page.waitForTimeout(500); check(await page.evaluate(() => !!document.querySelector('[data-testid="nr-selection-bar"], .nr-selection-bar, [data-testid="lab-selection-popup"]')) || await selected() > 0, 'it selects too'); await page.keyboard.press('Escape'); await page.waitForTimeout(400)
  const still = await hand(page, 'right'); await still.up(); await page.waitForTimeout(500)
  check(await leaf(page) === 0 && await where(page) === here, 'a click in the margin turns nothing')
  // Firefox opened none here before pages could be pulled, either.
  if (engine !== 'firefox') check(await page.evaluate(() => !!document.querySelector('.nr-note-card, [data-testid="nr-note-card"], [data-testid="nr-card"]')), 'and opens its note, as before'); await page.keyboard.press('Escape'); await page.waitForTimeout(500)
  const up = await hand(page, 'right'); await up.to(.02, { down: -160 }); check(await leaf(page) === 0, 'a drag along the edge lifts nothing'); await up.up(); await page.waitForTimeout(300); await page.keyboard.press('Escape')
  await page.context().close()
}

/** Until it is up, under a hand that does not move. */
const comes = page => page.waitForFunction(() => document.querySelector('.lab-page-wrap > .nr-leaf-layer')?.childElementCount, null, { timeout: 30000 }).then(() => true, () => false)
const slowly = async () => {
  // Psalm 79 opens a file of its own: the psalm before it, and the whole Bible, are held back nine seconds.
  const late = { book: 'bible', chapter: 557, slow: name => /editions-chapters\/.*p0(?!557)\d+\.json$|editions\/bible-/.test(name) }
  let page = await open(late); await plate(page)
  let here = await where(page), place = await saved(page), held = await hand(page, 'left'); await held.to(.2); await page.waitForTimeout(150)
  check(await leaf(page) === 0, 'the chapter before is not in: no page lifts')
  await held.up(); await page.waitForTimeout(600)
  check(await where(page) === here && await saved(page) === place, 'and let go early, nothing turns')
  held = await hand(page, 'left'); await held.to(.2); const early = await leaf(page)
  check(await comes(page) && !early, 'held still until it is in, the page lifts under the hand', { early })
  await page.waitForTimeout(400); await held.up(); await page.waitForTimeout(600); await landed(page)
  check(await where(page) === here && await saved(page) === place, 'and lies back down, the place unmoved')
  await page.context().close()

  // Another chapter chosen in Contents, still on its way, and a page of this one pulled right over.
  for (const when of ['before the pull', 'and come during it']) {
    page = await open(late); await plate(page); here = await where(page)
    const choose = async () => { await page.click('[data-testid="nr-header-chapter"]'); await page.waitForTimeout(900); const row = page.locator('[data-testid="nr-contents-row"][data-chapter]:not([data-chapter="557"])').first(); const number = await row.getAttribute('data-chapter'); await row.click(); return number }
    const wanted = await choose()
    // At once: after 400 ms its loading page stands there, and nothing can be pulled.
    held = await hand(page, 'left'); await held.to(.8, { steps: 4, pause: 0 })
    const at = await page.evaluate(() => document.querySelector('.lab').dataset.chapter)
    check(wanted && at === '557', `a chapter chosen ${when}: it is still on its way`, { wanted, at })
    check(await page.evaluate(() => document.documentElement.hasAttribute('data-nr-pulling')), `a chapter chosen ${when}: the page is in the hand`)
    if (when === 'and come during it') await page.waitForFunction(() => document.querySelector('.lab').dataset.chapter !== '557', null, { timeout: 30000 })
    await held.up()
    await page.waitForFunction(() => document.querySelector('.lab').dataset.chapter !== '557', null, { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(1500); await landed(page)
    check(await page.evaluate(() => document.querySelector('.lab').dataset.chapter) === wanted, `a chapter chosen ${when}: the reader is in it`, { wanted, now: await where(page) })
    await page.context().close()
  }
}

const not = async () => {
  const still = async (name, options, act = async () => {}) => {
    const page = await open(options); await act(page); const here = await where(page)
    if (await page.evaluate(() => !!document.querySelector('.lab-page-wrap > .nr-book > .nr-page.is-right')?.getBoundingClientRect().width && !!document.querySelector('.lab-page-wrap > .nr-book > .nr-page.is-left')?.getBoundingClientRect().width)) {
      const held = await hand(page, 'right'); await held.to(.4); check(!await page.evaluate(() => document.querySelector('.nr-soft-leaf')), `${name}: no page lifts`); await held.up()
    } else {
      const { width, height } = page.viewportSize(); await page.mouse.move(width - 30, height * .6); await page.mouse.down(); await page.mouse.move(width * .5, height * .6, { steps: 10 }); check(!await page.evaluate(() => document.querySelector('.nr-soft-leaf')), `${name}: no page lifts`); await page.mouse.up()
    }
    await page.waitForTimeout(500); if (name !== 'the phone') check(await where(page) === here, `${name}: nothing turns`); await page.context().close()
  }
  await still('reduced motion', { context: { reducedMotion: 'reduce' } })
  await still('e-ink', {}, page => page.evaluate(() => { document.documentElement.dataset.eink = 'true' }))
  await still('Contents open', {}, async page => { await page.keyboard.press('t'); await page.waitForTimeout(700) })
  await still('one page in a narrow window', { context: { viewport: { width: 760, height: 900 } } })
  await still('today’s reader', { query: 'newReader=0' })
  if (engine !== 'firefox') await still('the phone', { view: 'page', context: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } })
}

const tablet = { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
const touch = async () => {
  const page = await open({ context: tablet, wait: 2500 })
  check(await page.evaluate(() => !window.nrSoftLeaf), 'a tablet has not fetched the soft leaf before it is touched')
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500); await landed(page, 1500); await settled(page)
  const here = await where(page), place = await saved(page)
  let held = await lifted(page, 'right', { finger: true }); await held.to(.2); await page.waitForTimeout(150); await held.up(); await page.waitForTimeout(500); await landed(page)
  check(await where(page) === here && await saved(page) === place, 'a finger lets go at 20 %: the page and the saved place stay', { here, now: await where(page), place, saved: await saved(page) })
  held = await lifted(page, 'right', { finger: true }); await held.to(.7); await page.waitForTimeout(150); await held.up(); await page.waitForTimeout(900); await landed(page)
  const one = await where(page); check(one !== here, 'past it, the page turns')
  held = await lifted(page, 'left', { finger: true }); await held.to(.7); await page.waitForTimeout(150); await held.up(); await page.waitForTimeout(900); await landed(page); check(await where(page) === here, 'and back, once')
  // A tap or a swipe while a pulled page is still coming down: both turns are made (28 Dec 2026; the pulled one was lost).
  const keyed = async keys => { for (const key of keys) { await page.keyboard.press(key); await page.waitForTimeout(1300) } await landed(page) }
  await keyed(['ArrowRight', 'ArrowRight']); const two = await where(page); await keyed(['ArrowLeft', 'ArrowLeft'])
  for (const [name, then] of [['a tap', () => page.touchscreen.tap(tablet.viewport.width - 70, tablet.viewport.height * .75)], ['a click on the arrow', () => page.evaluate(() => document.querySelector('[data-testid="lab-page-next"]').click())]]) {
    held = await lifted(page, 'right', { finger: true }); await held.to(.7); await page.waitForTimeout(150); await held.up(); await page.waitForTimeout(60); await then(); await page.waitForTimeout(1300); await landed(page)
    check(await where(page) === two, `${name} as the page falls: two pages on`, { now: await where(page), two }); await keyed(['ArrowLeft', 'ArrowLeft'])
    check(await where(page) === here, `${name} as the page falls: and two back`, { now: await where(page), here })
  }
  await page.context().close()
  // Over a chapter's end the next chapter has yet to come: what is asked for meanwhile is made from there.
  const border = async act => { const at = await open({ context: tablet, wait: 2500, chapter: 2 }); await act(at); await at.waitForTimeout(2500); await landed(at, 1500); const ends = { page: await where(at), saved: await stands(at) }; await at.context().close(); return ends }
  const keys = (count, gap) => async at => { for (let i = 0; i < count; i++) { await at.keyboard.press('ArrowRight'); await at.waitForTimeout(gap) } }
  const slow2 = await border(keys(2, 1800))
  const pulledOver = await border(async at => { const over = await lifted(at, 'right', { finger: true }); await over.to(.7); await at.waitForTimeout(150); await over.up(); await at.waitForTimeout(60); await at.touchscreen.tap(tablet.viewport.width - 70, tablet.viewport.height * .75) })
  check(JSON.stringify(pulledOver) === JSON.stringify(slow2), 'pulled into the next chapter, and a tap as the page falls: two turns', { pulledOver, slow2 })
  // Turned upright in the middle of a turn back into the chapter before: its end stands, and a page turned there is saved.
  const upright = await open({ context: tablet, wait: 2500, chapter: 5 }); await upright.keyboard.press('ArrowLeft'); await upright.setViewportSize({ width: 820, height: 1180 }); await upright.waitForTimeout(3500)
  const end = { page: await where(upright), saved: await stands(upright) }; await upright.keyboard.press('ArrowLeft'); await upright.waitForTimeout(2000)
  const before2 = { page: await where(upright), saved: await stands(upright) }
  const uprightName = 'turned upright while turning back: the chapter before, and the next turn is saved'
  const inChapter4 = /^4\b/.test(String(await upright.evaluate(() => document.querySelector('.lab').dataset.chapter)))
  // Report only, exactly this (Anders, 29 Dec 2026; DECISIONS.md): the page turned and stands in the chapter before, but
  // the place saved is still the one of the page before it, in that chapter (one page back), and it catches up by
  // itself (on a slow machine some seconds later) or with the next turn. Another chapter, a page that did not turn or a
  // place that stays wrong still fails.
  const chapterOf = saved => saved?.split(',')[1]
  if (inChapter4 && before2.page !== end.page && before2.saved && before2.saved === end.saved && chapterOf(end.saved) === '4') {
    let caught = null
    for (let i = 0; i < 10 && !caught; i++) { await upright.waitForTimeout(500); const now = await stands(upright); if (now !== end.saved) caught = { by: 'waiting', saved: now } }
    if (!caught) {
      await upright.keyboard.press('ArrowLeft'); await upright.waitForTimeout(2000)
      const now = await stands(upright), shown = String(await upright.evaluate(() => document.querySelector('.lab').dataset.chapter)).match(/^\d+/)?.[0]
      if (now && now !== end.saved && chapterOf(now) === shown) caught = { by: 'the next turn', saved: now }
    }
    if (caught && (caught.by === 'the next turn' || chapterOf(caught.saved) === '4')) reportOnly(`Peel: ${uprightName}`, { saved: 'one page back, then caught up', ...caught, end, before2 })
    else check(false, uprightName, { end, before2, caught, note: 'the saved place stayed one page back' })
  } else check(inChapter4 && before2.page !== end.page && before2.saved !== end.saved, uprightName, { end, before2 })
  await upright.context().close()
  // TIN-17's finding: a finger that rests while the leaf's own file is on its way.
  const cold = await open({ context: tablet, wait: 2500, slow: name => /softLeaf/i.test(name) }); await cold.keyboard.press('ArrowRight'); await cold.waitForTimeout(1500); await landed(cold, 1500); await settled(cold)
  const before = await where(cold), kept = await saved(cold), finger = await hand(cold, 'right', { finger: true }); await finger.to(.2)
  const at = await leaf(cold); check(!at && await comes(cold), 'a finger held still while the leaf loads: the page lifts under it', { at })
  await finger.up(); await cold.waitForTimeout(600); await landed(cold)
  check(await where(cold) === before && await saved(cold) === kept, 'and lies back down, the place unmoved')
  await cold.context().close()
}

const jobs = {
  grips,
  on: same('on', 'right', { stored: MARKED }, { before: ['ArrowRight'] }),
  back: same('back', 'left', { stored: MARKED }, { before: ['ArrowRight', 'ArrowRight'] }),
  over: same('into the next chapter', 'right', { stored: MARKED, chapter: 2 }),
  under: same('back into the chapter before', 'left', { stored: MARKED, chapter: 3 }),
  facing: same('to an end the next chapter faces', 'right', { book: 'pride-and-prejudice', chapter: 1 }),
  first: same('back onto the book’s first page', 'left', { book: 'pride-and-prejudice', chapter: 1 }, { before: ['ArrowRight'], expect: () => document.querySelector('.lab-page-wrap').dataset.nrOpening === 'right' }),
  psalms: same('past short psalms', 'right', { book: 'bible', chapter: 594 }),
  psalmsBack: same('back over short psalms', 'left', { book: 'bible', chapter: 598 }),
  // Back over a chapter start, where the turn forward left it, and where only the pages say what stood before.
  returned: same('back over one-page chapters turned past', 'left', { book: 'the-manual', chapter: 4 }, { before: ['ArrowRight', 'ArrowRight', 'ArrowRight'] }),
  unvisited: same('back over a one-page chapter not turned past', 'left', { book: 'the-manual', chapter: 5 }),
  partBack: same('back over a part’s title', 'left', { book: 'brothers-karamazov', chapter: 5 }, { before: ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight'] }),
  bookBack: same('back into the biblical book before', 'left', { book: 'bible', chapter: 1063 }, { before: ['ArrowRight', 'ArrowRight', 'ArrowRight'] }),
  dark: same('in Dark', 'right', { stored: { ...MARKED, 'tinct-lab-prefs': JSON.stringify({ theme: 'dark', darkMode: true }) } }),
  own: same('in an own book', 'right', { own: true }, { before: ['ArrowRight'] }),
  ownBack: same('back over an own book’s chapter', 'left', { own: true }, { before: ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight'] }),
  tabletOn: same('under a finger', 'right', { stored: MARKED, context: tablet, hand: { finger: true } }),
  flat, hands, kept, slowly, not, touch,
}
if (engine === 'firefox') { delete jobs.touch; delete jobs.tabletOn }
if (engine === 'firefox') for (const name of Object.keys(jobs)) if (!['on', 'back', 'over', 'returned', 'unvisited', 'bookBack', 'hands', 'kept'].includes(name)) delete jobs[name]
const only = value('--only'), list = Object.entries(jobs).filter(([name]) => !only || only.split(',').includes(name))
await Promise.all((engine === 'chromium' ? [0, 1] : [0]).map(async () => { for (let job = list.shift(); job; job = list.shift()) await job[1]().catch(error => check(false, job[0], error.message)) }))
await browser.close(); close()
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
