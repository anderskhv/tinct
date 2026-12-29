#!/usr/bin/env node
/**
 * The two-page book is never empty while a chapter is on its way or being laid out (28 Dec 2026). On every animation
 * frame one of these stands: the chapter's text, the bars of a chapter on its way (NrLoadingLeaf), or the old spread held
 * over the book (NrLeafTurn); and no leaf turns over pages that are not laid out.
 *   E1  a tablet turned from Scroll (upright) to the two pages: the bars stand at once, none over the engraving
 *   E2  a chapter whose text comes late: its bars stay until its own pages do
 *   E3  a turn on a slow machine: the old spread, bars if it takes long, then the text; never a turn over a few words, nor
 *       a turn after the new pages have stood open (Chromium only)
 *   E4  a chapter chosen in Contents whose text is here already: bars after 180 ms, on a slow machine too
 *   E5  each opens at the place it should
 * Built dist on 127.0.0.1, every other host stubbed, headless. --webkit for WebKit.
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const safari = process.argv.includes('--webkit')
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await (safari ? webkit : chromium).launch({ headless: true }))
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
let failures = 0
const ok = (label, pass, detail) => { if (!pass) failures += 1; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${pass ? '' : ' ' + JSON.stringify(detail).slice(0, 700)}`) }

async function open({ at, ...options }, url = '/reader?sharedReader=1&newReader=1') {
  const context = await readerContext(browser, origin, { ...options, init: { handoff: handoffAt('frankenstein', ...at, 'original-en') } })
  const page = await context.newPage()
  await page.goto(origin + url, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1500)
  return { context, page }
}

/** From now on, what stands in the two-page book on every frame. */
const watch = page => page.evaluate(() => {
  const seen = window.__stood = [], start = performance.now()
  const look = () => {
    requestAnimationFrame(look)
    const wrap = document.querySelector('.lab-page-wrap[data-nr-surface="spread"]'), passage = wrap?.querySelector(':scope > .lab-passage')
    if (!passage) return
    const layer = wrap.querySelector('.nr-leaf-layer')
    const bars = [...wrap.querySelectorAll('.nr-loading-leaf')].filter(leaf => getComputedStyle(leaf).visibility === 'visible')
    const waits = wrap.querySelector('.nr-loading-layer.is-soon')
    const now = {
      chapter: Number(document.querySelector('[data-testid="lab-root"]').dataset.chapter),
      text: getComputedStyle(passage).visibility === 'visible' && !!passage.querySelector('[data-testid="lab-word"]'),
      bars: waits && getComputedStyle(waits).opacity === '0' ? 0 : bars.length, soon: !!waits, overEngraving: !!wrap.querySelector('.nr-frontispiece') && bars.some(leaf => leaf.getBoundingClientRect().right < innerWidth / 2),
      held: !!layer?.childElementCount, turning: !!layer?.getAnimations({ subtree: true }).length,
    }
    const last = seen.at(-1)
    if (!last || Object.keys(now).some(key => now[key] !== last[key])) seen.push({ t: Math.round(performance.now() - start), ...now })
  }
  look()
})

async function judge(label, page, chapter, place, soon = false) {
  await page.waitForFunction(chapter => { const last = window.__stood.at(-1); return last?.chapter === chapter && last.text && !last.held && !last.bars }, chapter, { timeout: 60_000 }).catch(() => {})
  await page.waitForTimeout(300)
  const stood = await page.evaluate(() => window.__stood), last = stood.at(-1)
  // Lines on their way (E4) may wait 180 ms unseen, so that a quick jump shows none; the frames after a long task come later.
  ok(`${label}: the book is never empty${soon ? ' but while its lines wait to show' : ''}`, stood.length > 0 && !stood.some(at => !at.text && !at.bars && !at.held && !(soon && at.soon)), stood)
  ok(`${label}: no leaf turns over pages not laid out`, !stood.some(at => at.turning && !at.text), stood)
  const at = await page.evaluate(() => document.querySelector('[data-testid="lab-root"]').dataset.place)
  ok(`${label}: it ends on chapter ${chapter} at ${place}`, last?.chapter === chapter && last.text && !last.bars && at === place, { last, at })
  return stood
}

/** The right-hand page in each filmed frame: text, lines (grey only) or empty; frames alike are told once. */
async function filmed(film) {
  const page = await (await browser.newContext()).newPage(), shown = []
  for (const { t, data } of film) {
    const is = await page.evaluate(async data => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const { width, height } = image, context = new OffscreenCanvas(width, height).getContext('2d')
      context.drawImage(image, 0, 0)
      const points = context.getImageData(width * .54, height * .15, width * .36, height * .7).data
      let grey = 0, dark = 0
      for (let i = 0; i < points.length; i += 4) { if (points[i] < 150) dark += 1; else if (points[i] < 238) grey += 1 }
      return dark > points.length / 400 ? 'text' : grey > points.length / 80 ? 'lines' : 'empty'
    }, data)
    if (shown.at(-1)?.is !== is) shown.push({ t: t - film[0].t, is })
  }
  await page.context().close()
  return shown
}

const name = safari ? 'webkit' : 'chromium'
for (const at of [[1, 0, 0], [5, 6, 0]]) {
  const { context, page } = await open({ at, phone: true, viewport: { width: 820, height: 1180 }, userAgent: IPAD })
  const upright = await page.evaluate(() => document.querySelector('.lab-page-wrap')?.dataset.nrSurface)
  ok(`${name} tablet, chapter ${at[0]}: upright it is in Scroll`, upright === 'margin', upright)
  await watch(page)
  await page.setViewportSize({ width: 1180, height: 820 })
  const stood = await judge(`${name} tablet turned, chapter ${at[0]}`, page, at[0], `${at[1]}:${at[2]}`)
  if (at[0] === 1) ok(`${name} tablet turned: no bars over the engraving`, !stood.some(now => now.overEngraving), stood)
  await context.close()
}

const TWO = '/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1'
{
  // Chapters come in packs, asked for as they are needed: from Letter 3, chapter 20's comes only once it is chosen.
  const { context, page } = await open({ at: [3, 0, 0], viewport: { width: 1440, height: 900 } }, TWO)
  await context.route(url => url.pathname.startsWith('/data/editions'), async route => { await new Promise(done => setTimeout(done, 1500)); await route.fallback() })
  await page.click('[data-testid="nr-header-chapter"]')
  const row = page.locator('[data-testid="nr-contents-row"][data-chapter="20"]').first()
  await row.waitFor()
  await watch(page)
  await row.click()
  const stood = await judge(`${name} late chapter`, page, 20, '0:0')
  ok(`${name} late chapter: the bars stood in for it`, stood.some(now => now.bars), stood)
  await context.close()
}
for (const [chapter, slow] of safari ? [[4, false], [1, false]] : [[4, true], [1, true]]) {
  // Its text is here already, and the laying out begins before a wait of any length has passed.
  const { context, page } = await open({ at: [chapter === 1 ? 5 : 3, 0, 0], viewport: { width: 1440, height: 900 } }, TWO)
  await page.click('[data-testid="nr-header-chapter"]')
  const row = page.locator(`[data-testid="nr-contents-row"][data-chapter="${chapter}"]`).first()
  await row.waitFor()
  await watch(page)
  // What is drawn while the page itself is busy, no script of its own can say: it is filmed.
  const film = []
  if (slow) {
    const cdp = await context.newCDPSession(page)
    cdp.on('Page.screencastFrame', frame => { film.push({ t: Math.round(frame.metadata.timestamp * 1000), data: frame.data }); cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {}) })
    await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 720, maxHeight: 450 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 12 })
  }
  await row.click()
  const stood = await judge(`${name} chapter ${chapter} from Contents, its text here`, page, chapter, '0:0', true)
  if (slow) {
    const shown = await filmed(film), empty = shown.findIndex(at => at.is === 'empty'), after = shown.slice(empty + 1).find(at => at.is !== 'empty')
    ok(`${name} chapter ${chapter} from Contents, a slow machine: the lines are drawn within half a second, before the text`, empty >= 0 && after?.is === 'lines' && after.t - shown[empty].t < 500, shown)
    console.log('     ', shown.map(at => `${at.t} ${at.is}`).join(', '))
  }
  if (chapter === 1) ok(`${name} chapter 1 from Contents: no bars over the engraving`, !stood.some(now => now.overEngraving), stood)
  await context.close()
}
if (!safari) {
  // The same turn at full speed says where it should end.
  let place = null
  for (const rate of [1, 12]) {
    const { context, page } = await open({ at: [3, 0, 0], viewport: { width: 1440, height: 900 } }, TWO)
    // Slow from the page before: the chapter turn meets a reader still at work, and laying out takes over 2 s.
    if (rate > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate })
    for (let i = 0; i < 4 && !await page.locator('[data-testid="nr-chapter-end-block"], [data-testid="lab-next-chapter-opening"]').count(); i += 1) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(rate > 1 ? 900 : 1500) }
    await watch(page)
    await page.keyboard.press('ArrowRight')
    if (rate === 1) {
      await page.waitForFunction(() => { const last = window.__stood.at(-1); return last?.chapter === 4 && last.text && !last.held }, null, { timeout: 60_000 }).catch(() => {})
      place = await page.evaluate(() => document.querySelector('[data-testid="lab-root"]').dataset.place)
    } else {
      const stood = await judge(`${name} next chapter, slow machine`, page, 4, place)
      const bare = stood.findIndex(now => now.chapter === 4 && now.text && !now.held)
      ok(`${name} next chapter, slow machine: once the chapter stands open, no old page comes back over it`, !stood.slice(bare).some(now => now.held), stood)
      console.log('     ', stood.map(({ t, text, bars, held, turning }) => [t, text && 'text', bars && 'bars', held && 'held', turning && 'turning'].filter(Boolean).join(' ')).join(', '))
    }
    await context.close()
  }
}
await browser.close()
close()
console.log(failures ? `\n${failures} failed` : '\nall passed')
process.exit(failures ? 1 : 0)
