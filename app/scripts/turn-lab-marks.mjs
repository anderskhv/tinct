/**
 * What stands on a page must stand on it all through a turn (Anders, 26 Dec 2026): the faint print from behind, highlights,
 * note and AI marks, initial, chapter head, page number. Chrome's engine, on a served build, on pages marked for the test.
 *   node scripts/turn-lab-marks.mjs [--base <origin>] [--turn today,soft] [--out <dir>]     node scripts/turn-lab-marks.mjs --local <file>   (writes the marks as a script for safari-turn.swift)
 * Per turn: the held first frame against the resting page, the last frame against the page that stays, and, in between,
 * that both faces and the pages beneath carry everything. `clear`: % of pixels over 24 of 255 apart; `faint`: over 4 (the print).
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
const args = process.argv.slice(2), option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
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
if (option('--local')) { fs.writeFileSync(option('--local'), Object.entries(local).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)},${JSON.stringify(v)})`).join(';') + ';'); process.exit(0) }

const base = option('--base', 'http://127.0.0.1:3313'), out = option('--out', '')
if (out) fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch(), clip = { x: 90, y: 92, width: 1290, height: 676 }
let failed = 0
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
  // The leaf's whole faces: today's text panel, a peel's leaf, every facet.
  const faces = back => [...layer.querySelectorAll('.nr-strip, .nr-lab-half > .nr-leaf')].filter(e => e.classList.contains('is-arriving') === back && e.querySelector('[data-testid="nr-text"]'))
  return { live, front: share(faces(false)), back: share(faces(true)), held: [...layer.querySelectorAll('.is-held')].map(of) } })
const cases = [['on', 3, 'ArrowRight', 1], ['back', 3, 'ArrowLeft', 2], ['next chapter', 2, 'ArrowRight', 0], ['chapter before', 3, 'ArrowLeft', 0]].filter(c => !option('--case') || c[0].includes(option('--case')))
const lines = await Promise.all(option('--turn', 'today,soft,peel,about,deep').split(',').map(async turn => {
  const page = await (await browser.newContext({ viewport: { width: 1470, height: 830 }, deviceScaleFactor: 2 })).newPage(), said = []
  await page.addInitScript(local => { for (const [k, v] of Object.entries(local)) localStorage.setItem(k, v)
    window.__turn = []; const animate = Element.prototype.animate
    Element.prototype.animate = function (...a) { const made = animate.apply(this, a); if (window.__hold && this.closest?.('.nr-leaf-layer')) { made.pause(); window.__turn.push(made) } return made } }, args.includes('--plain') ? {} : local)
  for (const [name, chapter, key, before] of cases) {
    await page.goto(`${base}/reader?book=the-prince&chapter=${chapter}&newReader=1&sharedReader=1&noswitch=1&turn=${turn}${option('--more', '')}`)
    await page.waitForSelector('.lab[data-reader-ready="true"][data-nr-settled="true"] .nr-book[data-nr-plate="ready"]', { timeout: 60000 }); await page.waitForTimeout(1800)
    for (let k = 0; k < before; k++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1300) }
    await page.waitForTimeout(500)
    const rest = await page.screenshot({ clip }), old = (await seen(page)).live
    await page.evaluate(() => { window.__hold = true; window.__turn = [] }); await page.keyboard.press(key)
    await page.waitForFunction(() => window.__turn.length > 0, null, { timeout: 8000 }); await page.waitForTimeout(400)
    const at = share => page.evaluate(share => new Promise(done => { for (const a of window.__turn) a.currentTime = share * a.effect.getTiming().duration; let k = 0; const f = () => ++k > 10 ? done() : requestAnimationFrame(f); f() }), share)
    await at(0); const first = await page.screenshot({ clip }), there = await seen(page)
    await at(.4); const early = await page.screenshot({ clip }); await at(.62); const late = await page.screenshot({ clip }); await at(.9999); const last = await page.screenshot({ clip })
    await page.evaluate(() => { window.__hold = false; for (const a of window.__turn) a.finish() }); await page.waitForTimeout(1100)
    const after = await page.screenshot({ clip }), now = (await seen(page)).live
    if (out) for (const [n, b] of Object.entries({ rest, first, early, late, last, after })) fs.writeFileSync(path.join(out, `${turn}-${name.replace(' ', '-')}-${n}.png`), b)
    const on = key === 'ArrowRight', [turned, stays] = on ? ['right', 'left'] : ['left', 'right']
    const same = (copies, page) => copies.length > 0 && copies.every(c => ['strokes', 'numbers', 'print', 'folio'].every(k => c[k] === page[k]))
    const whole = { front: same(there.front, old[turned]), held: same(there.held, old[stays]), back: same(there.back, now[stays]) }
    const start = await apart(page, rest, first), end = await apart(page, last, after)
    said.push({ turn, name, start, end, ...whole, ...(Object.values(whole).includes(false) ? { old, now, there: { front: there.front[0], back: there.back[0], held: there.held[0] } } : { marks: `front ${JSON.stringify(old[turned])} back ${JSON.stringify(now[stays])}` }) })
  }
  return said
}))
for (const line of lines.flat()) console.log(args.includes('--short') ? `${line.turn.padEnd(7)} ${line.name.padEnd(14)} start ${line.start.clear}/${line.start.faint} end ${line.end.clear}/${line.end.faint} carried ${line.front && line.held && line.back}` : JSON.stringify(line))
await browser.close(); process.exit(failed ? 1 : 0)
