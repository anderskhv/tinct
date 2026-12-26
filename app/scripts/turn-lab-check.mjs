/**
 * The page-turn prototypes held to what must not change. Chrome's engine, on a served build.
 *   node scripts/turn-lab-check.mjs --base <origin> --part hand|frame|modes [--turn soft] [--out <dir for pictures>]
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
const args = process.argv.slice(2), option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const base = option('--base', 'http://127.0.0.1:3313'), part = option('--part', 'hand'), out = option('--out', '')
let failed = 0
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`) }
const browser = await chromium.launch()
async function open(turn, { local = {}, context = {}, query = 'book=the-prince&chapter=3' } = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1470, height: 830 }, ...context })).newPage()
  page.on('pageerror', error => check(false, turn, 'page error ' + error.message))
  await page.addInitScript(local => { for (const [k, v] of Object.entries(local)) localStorage.setItem(k, v)
    window.__turn = []; const animate = Element.prototype.animate
    Element.prototype.animate = function (...a) { const made = animate.apply(this, a); if (this.closest?.('.nr-leaf-layer')) { if (window.__hold) made.pause(); window.__turn.push(made) } return made } }, local)
  await page.goto(`${base}/reader?${query}&newReader=1&sharedReader=1&noswitch=1&turn=${turn}`)
  await page.waitForSelector('.lab[data-reader-ready="true"][data-nr-settled="true"]', { timeout: 60000 })
  await page.waitForTimeout(2200)
  return page
}
const words = page => page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]')].filter(w => !w.closest('.nr-leaf-layer, .lab-page-measure') && w.getBoundingClientRect().width).slice(0, 12).map(w => w.textContent).join(' '))
const layer = page => page.evaluate(() => document.querySelector('.nr-leaf-layer').childElementCount)
const shot = (page, name) => out ? page.screenshot({ path: path.join(out, name + '.png') }) : null
if (out) fs.mkdirSync(out, { recursive: true })
/** How far two pictures are apart: the share of pixels that differ by more than 24 of 255, and the most any does. */
const apart = async (a, b) => { const page = await browser.newPage(); const said = await page.evaluate(async ([a, b]) => {
  const data = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data }
  const [x, y] = [await data(a), await data(b)]; let far = 0, most = 0
  for (let k = 0; k < x.length; k += 4) { const d = Math.abs(x[k] - y[k]); if (d > 24) far++; if (d > most) most = d }
  return { percent: +(far / x.length * 400).toFixed(3), most } }, [a.toString('base64'), b.toString('base64')]); await page.close(); return said }

if (part === 'hand') await Promise.all(option('--turn', 'soft,peel').split(',').map(async turn => {
  const page = await open(turn), start = await words(page), m = page.mouse
  const drag = async (from, to, y, name) => { await m.move(from, y); await m.down(); for (let k = 1; k <= 12; k++) { await m.move(from + (to - from) * k / 12, y - k * 2); await page.waitForTimeout(16) } await page.waitForTimeout(150); await shot(page, `${turn}-${name}`) }
  await drag(1370, 800, 640, 'hand-foot')
  check(await layer(page) > 0, `${turn}: the page stays in the hand`)
  await m.up(); await page.waitForTimeout(900)
  const next = await words(page)
  check(next !== start && await layer(page) === 0, `${turn}: let go past the middle, it turns`)
  await drag(1370, 1290, 640, 'hand-little'); await m.up(); await page.waitForTimeout(100)
  await page.waitForTimeout(700)
  check(await words(page) === next && await layer(page) === 0, `${turn}: let go early, it falls back to the same page`)
  await drag(100, 700, 250, 'hand-back-head'); await m.up(); await page.waitForTimeout(900)
  check(await words(page) === start && await layer(page) === 0, `${turn}: the left page drags back`)
  await m.click(1372, 420); await page.waitForTimeout(700)
  check(await page.evaluate(() => !!document.querySelector('.nr-note-card, [data-testid="nr-note-card"]')), `${turn}: a click in the margin still opens a note`)
  check(await words(page) === start, `${turn}: and turns nothing`)
}))
if (part === 'frame') await Promise.all(option('--turn', 'soft,peel').split(',').map(async turn => {
  // The two papers, inside the leather: the stack at its edge changes with every turn.
  const page = await open(turn, { context: { deviceScaleFactor: Number(option('--scale', '1')) } }), clip = { x: 90, y: 96, width: 1290, height: 660 }
  const rest = await page.screenshot({ clip })
  await page.evaluate(() => { window.__hold = true; window.__turn = [] }); await page.keyboard.press('ArrowRight')
  await page.waitForFunction(() => window.__turn.length > 0); await page.waitForTimeout(200)
  const at = share => page.evaluate(share => new Promise(done => { for (const a of window.__turn) a.currentTime = share * a.effect.getTiming().duration; let k = 0; const f = () => ++k > 14 ? done() : requestAnimationFrame(f); f() }), share)
  await at(0); const first = await page.screenshot({ clip }), lifted = await apart(rest, first)
  if (out) { fs.writeFileSync(path.join(out, `${turn}-rest.png`), rest); fs.writeFileSync(path.join(out, `${turn}-first.png`), first) }
  // The light copies set a few letters a fraction of a pixel aside (turnLab.ts `thin`): under half a per cent, never a moved line.
  check(lifted.percent < .5 && lifted.most < 130, `${turn}: the first frame is the resting page`, lifted)
  // Nothing stands above or below the book: the room over and under it is untouched all the way.
  const strips = async () => Buffer.concat([await page.screenshot({ clip: { x: 0, y: 40, width: 1470, height: 36 } })]), head = await strips()
  let worst = { percent: 0, most: 0 }
  for (let k = 1; k < 20; k++) { await at(k / 20); const now = await apart(head, await strips()); if (now.most > worst.most) worst = now }
  check(worst.percent < .05, `${turn}: nothing rises above the page's head`, worst)
  await at(.9999); const last = await page.screenshot({ clip })
  await page.evaluate(() => { for (const a of window.__turn) a.finish() }); await page.waitForTimeout(900)
  const landed = await apart(last, await page.screenshot({ clip })); if (out) fs.writeFileSync(path.join(out, `${turn}-last.png`), last)
  if (out) fs.writeFileSync(path.join(out, `${turn}-after.png`), await page.screenshot({ clip }))
  check(landed.percent < .5 && landed.most < 130, `${turn}: the last frame is the page that stays`, landed)
}))
if (part === 'modes') await Promise.all(option('--turn', 'soft,peel').split(',').map(async turn => {
  const theme = theme => ({ 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark' }) })
  const mid = async (page, name, key = 'ArrowRight', share = .42) => {
    await page.evaluate(() => { window.__hold = true; window.__turn = [] }); await page.keyboard.press(key)
    await page.waitForFunction(() => window.__turn.length > 0, null, { timeout: 8000 }); await page.waitForTimeout(150)
    await page.evaluate(share => { for (const a of window.__turn) a.currentTime = share * a.effect.getTiming().duration }, share); await page.waitForTimeout(80)
    await shot(page, `${turn}-${name}`)
    const said = await page.evaluate(() => ({ marks: document.querySelectorAll('.nr-leaf-layer .nr-margin-number').length, live: [...document.querySelectorAll('.nr-margin-numbers > .nr-margin-number')].filter(m => getComputedStyle(m).visibility === 'visible' && getComputedStyle(m).opacity !== '0' && m.getBoundingClientRect().width).length }))
    await page.evaluate(() => { window.__hold = false; for (const a of window.__turn) a.finish() }); await page.waitForTimeout(700)
    return said
  }
  const calm = await open(turn, { context: { reducedMotion: 'reduce' } }), before = await words(calm)
  await calm.keyboard.press('ArrowRight'); await calm.waitForTimeout(60)
  check(await calm.evaluate(() => !document.querySelector('.nr-lab')), `${turn}: reduced motion keeps its fade`)
  await calm.waitForTimeout(500); check(await words(calm) !== before, `${turn}: and turns`); await calm.context().close()
  const ink = await open(turn); await ink.evaluate(() => { document.documentElement.dataset.eink = 'true' }); await ink.keyboard.press('ArrowRight'); await ink.waitForTimeout(40)
  check(await layer(ink) === 0, `${turn}: no motion on e-ink`); await ink.context().close()
  const dark = await open(turn, { local: theme('dark') }); await mid(dark, 'dark'); check(await layer(dark) === 0, `${turn}: Dark turns and is cleared away`); await dark.context().close()
  const noted = await open(turn); await noted.mouse.click(1372, 420); await noted.waitForTimeout(500); await noted.keyboard.type('A note'); await noted.waitForTimeout(300); await noted.keyboard.press('Escape'); await noted.waitForTimeout(900)
  const marks = await noted.evaluate(() => document.querySelectorAll('.nr-margin-numbers > .nr-margin-number').length)
  const seen = await mid(noted, 'note'); check(marks > 0 && seen.marks > 0 && seen.live === 0, `${turn}: a note's mark turns with its page`, { marks, ...seen })
  const back = await mid(noted, 'note-back', 'ArrowLeft', .75); check(back.marks > 0 && back.live === 0, `${turn}: and comes back with it`, back); await noted.context().close()
  const on = await open(turn, { query: 'book=the-prince&chapter=2' }), chapter = await words(on)
  await on.keyboard.press('ArrowRight'); await on.waitForTimeout(350); await shot(on, `${turn}-chapter`); await on.waitForTimeout(1300)
  check(await words(on) !== chapter && await layer(on) === 0, `${turn}: turns into the next chapter`)
  const quick = await words(on); for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft']) { await on.keyboard.press(key); await on.waitForTimeout(130) } await on.waitForTimeout(1100)
  check(await words(on) === quick && await layer(on) === 0, `${turn}: two quick turns on and two back end where they began`); await on.context().close()
}))
console.log(failed ? `${failed} failed` : 'all good')
await browser.close(); process.exit(failed ? 1 : 0)
