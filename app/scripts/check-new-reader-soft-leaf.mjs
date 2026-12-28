#!/usr/bin/env node
/**
 * The desktop's soft leaf (core/softLeaf.ts; Anders, 26 Dec 2026: "we have to maintain the see through - keeping the
 * highlights, notes on the pages as they turn"). On pages marked for the test, forward, back and across a chapter's end:
 *   - the first frame is the resting page and the last is the page that stays (the drop capital, chapter head, page number);
 *   - both faces of the leaf and the page beneath carry every highlight, note and AI mark and the print from behind;
 *   - the whole leaf is drawn from its first frame, its back too, and its shadow was drawn before the turn (softened live it
 *     cost a machine without a graphics card a third of the turn's frames);
 *   - a drag in the page's margin moves neither the page nor the saved place;
 *   - in windows from the narrowest that shows two pages to low and tall ones, the chat docked or not, the words stand still
 *     as a turn starts and ends and the leaf stays inside the book; a window resized during a turn ends it, the place kept;
 *   - on a machine too slow for it the simpler leaf takes its place before anything moves, with every word and mark, and from
 *     the second such turn on is the session's; the place is kept;
 *   - where only its first frames are slow to draw, the turn moves a short step in each and then runs to its end;
 *   - reduced motion fades, e-ink does not move, Dark turns; a touch screen never fetches the file.
 * Playwright's pictures repaint the page: scripts/safari-turn.swift films Safari's engine itself on a Mac.
 *
 * Built dist, or `--base <origin>`; every other host stubbed. `--webkit` runs WebKit instead of Chromium.
 *   npm run build && node scripts/check-new-reader-soft-leaf.mjs     `--marks <file>` writes the marks for safari-turn.swift
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serveDist } from './lib/newReaderDist.mjs'

const args = process.argv.slice(2)
const colors = ['gold', 'blue', 'green', 'rose'], at = 1766700000000, marks = [], asked = []
for (const chapterNumber of [2, 3, 4]) for (let p = 0; p < 24; p++) {
  const place = { chapterNumber, paragraphIndex: p, endParagraphIndex: p }
  for (const [k, from] of [12, 75, 150].entries()) marks.push({ id: `hl-${chapterNumber}-${p}-${k}`, bookId: 'the-prince', editionKey: 'original-en', ...place, fromWord: from, toWord: from + 9, color: colors[(p + k) % 4], text: '', updatedAt: at, ...(k === 1 || p % 2 ? { note: 'A note', inked: true } : {}) })
  const id = `ask-${chapterNumber}-${p}`
  asked.push({ id: `mc_${id}`, bookId: 'the-prince', chapterNumber, paragraphIndex: p, startTimestamp: at, endTimestamp: at + 1, preview: 'Explain',
    messages: [{ id: id + 'a', role: 'user', content: 'Explain', timestamp: at, bookId: 'the-prince', chapterNumber }, { id: id + 'b', role: 'assistant', content: 'An answer.', timestamp: at + 1, bookId: 'the-prince', chapterNumber }],
    card: { id, kind: 'explain', chapterNumber, anchor: { editionKey: 'original-en', ...place, fromWord: 30, toWord: 36 }, text: 'x', at, u: at } })
}
const local = { 'tinct-lab-highlights': JSON.stringify(marks), 'tinct-lab-highlights-tap-cleanup-v1': '1', 'tinct:chat-history:the-prince': JSON.stringify(asked) }
if (args.includes('--marks')) { fs.writeFileSync(args[args.indexOf('--marks') + 1], Object.entries(local).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)},${JSON.stringify(v)})`).join(';') + ';'); process.exit(0) }

const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'))
const { origin, close } = args.includes('--base') ? { origin: args[args.indexOf('--base') + 1], close: () => {} } : await serveDist(DIST).catch(error => { console.error(`check-new-reader-soft-leaf: ${error.message}`); process.exit(2) })
const browser = await (args.includes('--webkit') ? webkit : chromium).launch(), clip = { x: 90, y: 92, width: 1290, height: 676 }
let failed = 0
// WebKit leaves a hairline in a letter where two cuts of the leaf meet.
const limit = args.includes('--webkit') ? .1 : .05
const check = (pass, name, detail = '') => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} ${pass ? '' : JSON.stringify(detail).slice(0, 700)}`) }
const apart = async (page, a, b) => page.evaluate(async ([a, b]) => {
  const data = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data }
  const [x, y] = [await data(a), await data(b)]; let clear = 0, faint = 0, most = 0
  for (let k = 0; k < x.length; k += 4) { const d = Math.max(Math.abs(x[k] - y[k]), Math.abs(x[k + 1] - y[k + 1]), Math.abs(x[k + 2] - y[k + 2])); if (d > 24) clear++; if (d > 4) faint++; if (d > most) most = d }
  return { clear: +(clear / x.length * 400).toFixed(3), faint: +(faint / x.length * 400).toFixed(3), most } }, [a.toString('base64'), b.toString('base64')])
/** What stands on the resting pages, and on the copies in the layer. */
const seen = page => page.evaluate(() => {
  const wrap = document.querySelector('.lab-page-wrap'), mid = r => r.left + r.width / 2, spine = mid(wrap.getBoundingClientRect()), layer = wrap.querySelector('.nr-leaf-layer')
  const kinds = { strokes: '.lab-highlight-stroke', numbers: '.nr-margin-number', print: '.nr-ghost[data-print]', initial: '.nr-initial, .lab-drop-cap, [class*="initial"] img, [class*="initial"] svg', folio: '.nr-folio' }
  const live = { left: {}, right: {} }
  for (const [k, q] of Object.entries(kinds)) for (const side of ['left', 'right']) live[side][k] = [...document.querySelectorAll(q)].filter(e => !e.closest('.nr-leaf-layer, .lab-page-measure') && e.getBoundingClientRect().width && (mid(e.getBoundingClientRect()) < spine) === (side === 'left')).length
  const of = root => Object.fromEntries(Object.entries(kinds).map(([k, q]) => [k, root.querySelectorAll(q).length]))
  // A cut of the leaf carries the strokes and the note marks it shows: together the cuts must carry every one, wherever it stands.
  const all = (faces, q, name) => new Set(faces.flatMap(e => [...e.querySelectorAll(q)].map(name))).size
  const share = faces => { const strokes = all(faces, kinds.strokes, x => x.dataset.highlightId + x.getAttribute('style')), numbers = all(faces, kinds.numbers, x => x.outerHTML); return faces.map(e => ({ ...of(e), strokes, numbers })) }
  // The leaf's whole faces: every facet.
  const faces = back => [...layer.querySelectorAll('.nr-strip')].filter(e => e.classList.contains('is-arriving') === back && e.querySelector('[data-testid="nr-text"]'))
  return { live, front: share(faces(false)), back: share(faces(true)), held: [...layer.querySelectorAll('.is-held')].map(of) } })
const words = page => page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]')].filter(w => !w.closest('.nr-leaf-layer, .lab-page-measure') && w.getBoundingClientRect().width).slice(0, 12).map(w => w.textContent).join(' '))
const settled = '.lab[data-reader-ready="true"][data-nr-settled="true"]'
async function open(chapter, { stored = {}, context = {}, soft = true, view = '', judged = false } = {}) {
  const made = await browser.newContext({ viewport: { width: 1470, height: 830 }, serviceWorkers: 'block', ...context })
  await made.route('**/*', route => { const url = new URL(route.request().url()); return url.origin === origin ? route.continue() : route.fulfill(url.hostname.endsWith('.supabase.co') ? { json: url.pathname.startsWith('/rest/v1/') ? [] : {} } : { status: 404, body: '' }) })
  const page = await made.newPage()
  page.on('pageerror', error => check(false, 'no page error', error.message))
  // Whatever the machine, the leaf asked for: only `slowed` lets the reader judge.
  if (!judged) await page.addInitScript(() => sessionStorage.setItem('tinct:nr-simple-leaf', '0'))
  await page.addInitScript(stored => { for (const [k, v] of Object.entries(stored)) localStorage.setItem(k, v)
    window.__turn = []; const animate = Element.prototype.animate
    Element.prototype.animate = function (...a) { const made = animate.apply(this, a); if (window.__hold && this.closest?.('.nr-leaf-layer')) { made.pause(); window.__turn.push(made) } return made } }, stored)
  await page.goto(`${origin}/reader?book=the-prince&chapter=${chapter}&newReader=1&sharedReader=1${view}`)
  await page.waitForSelector(settled, { timeout: 60000 })
  if (soft) { await page.waitForSelector('.nr-book[data-nr-plate="ready"]', { timeout: 30000 }); await page.waitForFunction(() => window.nrSoftLeaf?.shaded(), null, { timeout: 60000 }) }
  await page.waitForTimeout(1500)
  return page
}
const press = async (page, key) => { await page.evaluate(() => { window.__hold = true; window.__turn = [] }); await page.keyboard.press(key); await page.waitForFunction(() => window.__turn.length > 0, null, { timeout: 8000 }) }
const moment = (page, share) => page.evaluate(share => new Promise(done => { for (const a of window.__turn) a.currentTime = share * a.effect.getTiming().duration; let k = 0; const f = () => ++k > 10 ? done() : requestAnimationFrame(f); f() }), share)
/** After a turn left to run: until it has landed (a slow machine's takes longer than its own time), and the page is at rest. */
const landed = async (page, rest = 300) => { await page.waitForTimeout(1000); await page.waitForFunction(() => !document.querySelector('.nr-leaf-layer > *'), null, { timeout: 15000 }); await page.waitForTimeout(rest) }
const land = async page => { await page.evaluate(() => { window.__hold = false; for (const a of window.__turn) a.finish() }); await page.waitForTimeout(1100) }

const turns = [['a turn on', 3, 'ArrowRight', 1], ['a turn back', 3, 'ArrowLeft', 2], ['into the next chapter', 2, 'ArrowRight', 0], ['back into the chapter before', 3, 'ArrowLeft', 0]]
const marked = async ([name, chapter, key, before]) => {
  const page = await open(chapter, { stored: local, context: { deviceScaleFactor: 2 } })
  for (let k = 0; k < before; k++) { await page.keyboard.press('ArrowRight'); await landed(page) }
  await page.waitForTimeout(500)
  const rest = await page.screenshot({ clip }), old = (await seen(page)).live
  await press(page, key)
  const drawn = await page.evaluate(() => { const all = [...document.querySelectorAll('.nr-soft-leaf .nr-strip')]; return { facets: all.length, hidden: all.filter(e => getComputedStyle(e).visibility !== 'visible').length, shadow: !!document.querySelector('.nr-cast-shadow > img')?.naturalWidth, blurred: [...document.querySelectorAll('.nr-leaf-layer .nr-soft-leaf, .nr-leaf-layer .nr-cast-shadow')].some(e => getComputedStyle(e).filter !== 'none') } })
  check(drawn.facets > 0 && drawn.hidden === 0 && drawn.shadow && !drawn.blurred, `${name}: the whole leaf is drawn from the first frame, over a shadow drawn before the turn`, drawn)
  await page.waitForTimeout(400); await moment(page, 0)
  const first = await page.screenshot({ clip }), there = await seen(page)
  await moment(page, .9999); const last = await page.screenshot({ clip }); await land(page)
  const after = await page.screenshot({ clip }), now = (await seen(page)).live
  const [turned, stays] = key === 'ArrowRight' ? ['right', 'left'] : ['left', 'right']
  const same = (copies, page) => copies.length > 0 && copies.every(c => ['strokes', 'numbers', 'print', 'folio'].every(k => c[k] === page[k]))
  check(same(there.front, old[turned]) && same(there.held, old[stays]) && same(there.back, now[stays]), `${name}: every page carries its highlights, notes and the print from behind`, { old, now, front: there.front[0], back: there.back[0], held: there.held[0] })
  const start = await apart(page, rest, first), end = await apart(page, last, after)
  check(start.clear < limit, `${name}: the first frame is the resting page`, start)
  check(end.clear < limit, `${name}: the last frame is the page that stays`, end)
  await page.context().close()
}
const dragged = async () => {
  const page = await open(3); await page.keyboard.press('ArrowRight'); await landed(page, 500)
  const saved = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => /position|place/i.test(k)).map(k => [k, localStorage[k]])))
  const at = async () => { const { books } = JSON.parse((await saved())['tinct-lab-position']), b = books['the-prince']; return [b.sequentialChapter, b.paragraphIndex, b.wordIndex].join() }
  const start = await words(page), place = await saved()
  await page.mouse.move(1372, 640); await page.mouse.down()
  for (let x = 1360; x > 700; x -= 60) { await page.mouse.move(x, 630); await page.waitForTimeout(16) }
  await page.waitForTimeout(900)
  check(Object.keys(place).length > 0 && await words(page) === start && JSON.stringify(await saved()) === JSON.stringify(place), 'a drag in the margin, still held: the page and the saved place stay')
  await page.keyboard.press('Escape'); await page.mouse.up(); await page.waitForTimeout(900)
  // Anders, 28 Dec 2026: "if the page turns during peel it turns"; a shorter pull leaves everything as it was.
  await page.mouse.move(1372, 640); await page.mouse.down(); await page.mouse.move(1160, 630, { steps: 12 }); await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(900)
  check(await words(page) === start && JSON.stringify(await saved()) === JSON.stringify(place), 'and let go short of the turn: they stay')
  await page.mouse.move(1372, 640); await page.mouse.down()
  for (let x = 1360; x > 700; x -= 60) { await page.mouse.move(x, 630); await page.waitForTimeout(16) }
  await page.waitForTimeout(300); await page.mouse.up(); await page.waitForTimeout(1500); await landed(page, 500)
  const next = await words(page), moved = await saved(), stands = await at()
  check(next !== start && JSON.stringify(moved) !== JSON.stringify(place), 'let go past the turn: the page turns and the new place is saved')
  await page.reload(); await page.waitForTimeout(3000); await landed(page, 500)
  check(await words(page) === next, 'and reopened, the reader is on that page')
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(1500); await landed(page, 500); const back = await words(page)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500); await landed(page, 500)
  check(back === start && await words(page) === next && await at() === stands, 'one page on: where the key goes, and the place it saves', { start, back, next, stands, now: await at() })
  await page.context().close()
}
const modes = async () => {
  const calm = await open(3, { context: { reducedMotion: 'reduce' } }), before = await words(calm)
  await calm.keyboard.press('ArrowRight'); await calm.waitForTimeout(60)
  check(await calm.evaluate(() => !document.querySelector('.nr-soft-leaf')), 'reduced motion keeps its fade'); await calm.waitForTimeout(500)
  check(await words(calm) !== before, 'and turns'); await calm.context().close()
  const ink = await open(3); await ink.evaluate(() => { document.documentElement.dataset.eink = 'true' }); await ink.keyboard.press('ArrowRight'); await ink.waitForTimeout(40)
  check(await ink.evaluate(() => !document.querySelector('.nr-leaf-layer > *')), 'no motion on e-ink'); await ink.context().close()
}
const themes = async () => {
  for (const theme of ['white', 'paper', 'book', 'dark']) {
    const page = await open(3, { stored: { 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark' }) } })
    const rest = await page.screenshot({ clip }); await press(page, 'ArrowRight'); await moment(page, 0)
    const start = await apart(page, rest, await page.screenshot({ clip })); await moment(page, .9999); const last = await page.screenshot({ clip }); await land(page)
    const end = await apart(page, last, await page.screenshot({ clip }))
    check(start.clear < limit && end.clear < limit, `${theme}: lifts from the resting page and lands on the one that stays`, { start, end }); await page.context().close()
  }
}
const touch = async () => {
  const page = await open(3, { soft: false, context: { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: !args.includes('--webkit') } }), asked = []
  page.on('request', request => asked.push(request.url())); await page.waitForTimeout(2500)
  const fetched = await page.evaluate(() => !!window.nrSoftLeaf || performance.getEntriesByType('resource').some(entry => /softLeaf/.test(entry.name)))
  if (!args.includes('--webkit')) check(!fetched, 'a touch screen never fetches the soft leaf')
  await page.context().close()
}
/** How far the drawn leaf stands past the book at its left, head, right and foot: every corner of every cut, by its own transform. */
const past = page => page.evaluate(() => {
  const box = e => e.getBoundingClientRect(), book = box(document.querySelector('.nr-book')); let l = 1e9, t = 1e9, r = -1e9, b = -1e9
  for (const cut of document.querySelectorAll('.nr-soft-leaf .nr-strip')) {
    const css = getComputedStyle(cut); if (css.opacity === '0') continue
    const m = new DOMMatrix(css.transform), [ox, oy] = css.transformOrigin.split(' ').map(parseFloat), from = box(cut.offsetParent), x0 = from.left + cut.offsetLeft + ox, y0 = from.top + cut.offsetTop + oy
    for (const corner of css.clipPath.match(/polygon\((.*)\)/)[1].split(',')) {
      const [x, y] = corner.trim().split(' ').map(parseFloat), at = m.transformPoint(new DOMPoint(x - ox, y - oy))
      l = Math.min(l, x0 + at.x); r = Math.max(r, x0 + at.x); t = Math.min(t, y0 + at.y); b = Math.max(b, y0 + at.y)
    }
  }
  return [book.left - l, book.top - t, r - book.right, b - book.bottom].map(v => +v.toFixed(1)) })
// Half a pixel's shift of the words (a book on half a pixel, 940 to 1070 px wide) and a head raised 24 px over a low book,
// letters beside the spine gone from a page over 676 px wide: 27 Dec 2026.
const windows = [[940, 700], [1000, 700, true], [1100, 700], [1280, 720, true], [1440, 600], [1440, 400], [1920, 600, true], [1920, 1080], [1024, 1300]]
const sized = async ([width, height, chat]) => {
  const page = await open(3, { stored: local, context: { viewport: { width, height } }, view: '&view=two-page' }), name = `${width} x ${height}${chat ? ', chat docked' : ''}`
  if (chat) { await page.keyboard.press('c'); await page.waitForTimeout(2000) }
  const paper = await page.evaluate(() => { const r = document.querySelector('.nr-book').getBoundingClientRect(); return { x: Math.ceil(r.left) + 30, y: Math.ceil(r.top) + 30, width: Math.floor(r.width) - 70, height: Math.floor(r.height) - 60 } })
  const shot = () => page.screenshot({ clip: paper }), place = () => page.evaluate(() => document.querySelector('.lab').dataset.place), start = await place()
  // By the pages' own edges: with the chat docked the arrow keys may be its own.
  const press = async side => { await page.evaluate(() => { window.__hold = true; window.__turn = [] }); await page.evaluate(id => document.querySelector(`[data-testid="${id}"]`).click(), side); await page.waitForFunction(() => window.__turn.length > 0, null, { timeout: 8000 }); await page.waitForTimeout(400) }
  for (const side of ['lab-page-next', 'lab-page-prev']) {
    const rest = await shot(); await press(side); await moment(page, 0)
    const first = await shot(); let over = [-1e9, -1e9, -1e9, -1e9]
    for (let k = 1; k < 20; k++) { await page.evaluate(k => { for (const a of window.__turn) a.currentTime = k / 20 * a.effect.getTiming().duration }, k); const now = await past(page); over = over.map((v, i) => Math.max(v, now[i])) }
    await moment(page, .9999); const last = await shot(); await land(page)
    const at = await apart(page, rest, first), end = await apart(page, last, await shot()), turn = `${name}, ${side === 'lab-page-next' ? 'on' : 'back'}`
    // On the lowest page those hairlines weigh more; a shift of the words measures 1.5 to 9.
    const most = args.includes('--webkit') ? .15 : limit
    check(at.clear < most && end.clear < most, `${turn}: the words stand still as the turn starts and ends`, { at, end })
    check(over.every(v => v < 1), `${turn}: the leaf stays inside the book`, over)
  }
  check(await place() === start, `${name}: on and back keeps the place`, [start, await place()])
  await page.context().close()
}
const resized = async () => {
  const page = await open(3), place = () => page.evaluate(() => document.querySelector('.lab').dataset.place)
  await page.keyboard.press('ArrowRight'); await landed(page); const start = await words(page)
  for (const [width, height] of [[1100, 700], [1440, 600], [940, 700], [1470, 830]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(1200) }
  check(await words(page) === start, 'a window resized between turns: the same words lead the page')
  await press(page, 'ArrowRight'); await page.waitForTimeout(400); await moment(page, .4)
  const turned = await place(); await page.setViewportSize({ width: 1100, height: 700 }); await page.waitForTimeout(150)
  check(await page.evaluate(() => { const layer = document.querySelector('.nr-leaf-layer'); return !layer.childElementCount || layer.style.opacity === '0' }), 'a window resized during a turn: the turn ends, nothing lies beside the book')
  await page.evaluate(() => { window.__hold = false }); await page.waitForTimeout(1200)
  check(await place() === turned, 'and the page it turned to stands', [turned, await place()]); await page.context().close()
}
// A machine that cannot keep up (GitHub's WebKit showed 3 frames of a turn, 27 Dec 2026), made here by standing still for
// 300 ms while the leaf lies flat.
const slowed = async () => {
  const page = await open(3, { stored: local, judged: true })
  const slow = on => page.evaluate(on => {
    window.__slow = on
    window.__asks ??= (() => { const ask = window.requestAnimationFrame.bind(window), seen = new WeakSet()
      window.requestAnimationFrame = f => ask(t => { f(t); const leaf = document.querySelector('.nr-leaf-layer .nr-soft-leaf'); if (window.__slow && window.__turn.length && leaf && !seen.has(leaf)) { seen.add(leaf); for (const from = performance.now(); performance.now() - from < 300;); } })
      return true })() }, on)
  const texts = side => page.evaluate(side => { const spine = document.querySelector('.nr-page.is-right').getBoundingClientRect().left, of = e => [...e.querySelectorAll('[data-testid="nr-text"]')].map(x => x.textContent.replace(/[\s\u00ad\u2010-]/g, '')).join('')
    const live = [...document.querySelectorAll('.lab-page-wrap [data-testid="nr-text"]')].filter(e => !e.closest('.nr-leaf-layer, .lab-page-measure') && (e.getBoundingClientRect().left >= spine - 1) === (side === 'right'))
    return { live: live.flatMap(e => [...e.querySelectorAll('.lab-hearing-line > *, :scope > :not(:has(.lab-hearing-line)):not(.lab-hearing-line)')]).filter(e => e.getClientRects().length).map(e => e.textContent.replace(/[\s\u00ad\u2010-]/g, '')).join(''), front: [...document.querySelectorAll('.nr-leaf-layer .nr-strip:not(.is-arriving)')].map(of).join(''), back: [...document.querySelectorAll('.nr-leaf-layer .nr-strip.is-arriving')].map(of).join('') } }, side)
  const start = await words(page); await slow(true)
  for (const [key, name, turned, stays] of [['ArrowRight', 'on', 'right', 'left'], ['ArrowLeft', 'back', 'left', 'right']]) {
    const rest = await page.screenshot({ clip }), old = (await seen(page)).live, was = (await texts(turned)).live
    await press(page, key); await page.waitForTimeout(900)
    check(await page.evaluate(() => !document.querySelector('.nr-soft-leaf') && !!document.querySelector('.nr-leaf-layer .nr-strip')), `too slow, ${name}: the simpler leaf has taken over before anything moved`)
    await page.evaluate(() => { window.__turn = window.__turn.filter(a => a.effect.target.isConnected) }); await moment(page, 0)
    const first = await page.screenshot({ clip }), now = await seen(page), text = await texts(stays)
    check(was.length > 200 && text.front === was && text.back === text.live, `too slow, ${name}: both its faces have every word`, { was: was.length, front: text.front.length, live: text.live.length, back: text.back.length })
    const most = (faces, k) => Math.max(0, ...faces.map(f => f[k]))
    check(['strokes', 'numbers'].every(k => most(now.front, k) === old[turned][k] && most(now.back, k) === now.live[stays][k]), `too slow, ${name}: and every highlight and note`, { old: old[turned], front: now.front[0], live: now.live[stays], back: now.back[0] })
    await moment(page, .9999); const last = await page.screenshot({ clip }); await land(page)
    const at = await apart(page, rest, first), end = await apart(page, last, await page.screenshot({ clip }))
    check(at.clear < .15 && end.clear < .15, `too slow, ${name}: it lies as the resting page and lands on the one that stays`, { at, end })
  }
  check(await words(page) === start, 'too slow, on and back: the page it began on')
  await slow(false); await press(page, 'ArrowRight')
  check(await page.evaluate(() => !document.querySelector('.nr-soft-leaf') && !!document.querySelector('.nr-leaf-layer .nr-strip')), 'after two such turns the session keeps the simpler leaf'); await land(page)
  await page.context().close()
  const fast = await open(3, { judged: true }); await fast.keyboard.press('ArrowRight'); await landed(fast)
  if (await fast.evaluate(() => sessionStorage.getItem('tinct:nr-simple-leaf')) !== null) check(false, 'one turn never decides for the session'); await fast.context().close()
}
// Slow to draw only its first frames, as GitHub's WebKit is (100 ms each): the turn waits for them, and is seen to move.
const slowStart = async () => {
  const page = await open(3, { stored: local }), start = await words(page)
  for (const [key, name] of [['ArrowRight', 'on'], ['ArrowLeft', 'back']]) {
    const seen = await page.evaluate(key => new Promise(done => {
      const at = []; let still = 0, ends = 0; const from = performance.now()
      const tick = () => {
        const turn = document.querySelector('.nr-leaf-layer .nr-soft-leaf .nr-strip')?.getAnimations()[0]
        if (turn) { at.push(Math.round(Number(turn.currentTime))); ends = turn.effect.getComputedTiming().endTime; if (at.length <= 5) for (const now = performance.now(); performance.now() - now < 100;); } else if (at.length) still++
        if (still < 4 && performance.now() - from < 8000) requestAnimationFrame(tick); else done({ at, ends, landed: !document.querySelector('.nr-leaf-layer > *') })
      }
      requestAnimationFrame(tick); window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }))
    }), key)
    const steps = seen.at.slice(1, 6).map((t, i) => t - seen.at[i])
    // How many frames come after the slow ones is the machine's affair: the steps, and that it lands, are the turn's.
    check(steps.length === 5 && steps.every(step => step >= 0 && step <= 60) && seen.at[5] > seen.at[0] && seen.landed, `slow to start, ${name}: the turn moves a short step in each slow frame, then runs to its end`, seen)
  }
  check(await words(page) === start, 'slow to start, on and back: the page it began on')
  await page.context().close()
}
const quick = async () => {
  const page = await open(3); await page.keyboard.press('ArrowRight'); await landed(page); const start = await words(page)
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) { await page.keyboard.press(key); await page.waitForTimeout(130) }
  await landed(page, 100)
  check(await words(page) === start && await page.evaluate(() => !document.querySelector('.nr-leaf-layer > *')), 'two quick turns on and two back end where they began'); await page.context().close()
}
// A chapter being laid out is hidden for a moment. A key pressed just then turned pages without their words (26 Dec 2026).
const pressedWhileLaid = async () => {
  const page = await open(2)
  await page.evaluate(() => {
    window.__blank = 0; window.__hit = 0
    const hidden = e => getComputedStyle(e).visibility === 'hidden'
    new MutationObserver(() => {
      const live = document.querySelector('.lab-page-wrap > .lab-book')
      if (live && hidden(live) && window.__hit < 2) { window.__hit++; document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true })) }
      if ([...document.querySelectorAll('.nr-leaf-layer .lab-passage')].some(hidden)) window.__blank++
    }).observe(document.querySelector('.lab-page-wrap'), { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] })
  })
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(2500)
  const said = await page.evaluate(() => ({ hit: window.__hit, blank: window.__blank }))
  check(said.hit > 0 && said.blank === 0, 'a key pressed while a chapter is laid out: no page turns without its words', said); await page.context().close()
}
// Two at a time: pictures of a busy machine are late.
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : ''
const jobs = only ? only === 'windows' ? windows.map(size => () => sized(size)) : [{ pressedWhileLaid, quick, modes, themes, dragged, resized, slowed, slowStart }[only]] : [...turns.map(turn => () => marked(turn)), dragged, modes, themes, touch, quick, pressedWhileLaid, resized, slowed, slowStart, ...windows.map(size => () => sized(size))]
await Promise.all([0, 1].map(async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job() }))
await browser.close(); close()
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
