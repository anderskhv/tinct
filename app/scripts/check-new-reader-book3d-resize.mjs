#!/usr/bin/env node
/**
 * The 3D book while its window is made larger and smaller (owner's recording, 2 Jan 2027: going to full screen showed
 * the old spread, another spread without its highlights, the highlights coming in, the chapter's first spread without
 * its drawn initial, the initial, and then other words on the right page; coming back, two sizes' words over each
 * other). The reader lays its pages out for every size on the way and once more for the last, and the book printed
 * and showed each of them. With `?book3d=1`, Genesis, a highlight on the page, Chromium and WebKit: the window glides
 * from 1280×800 to 1920×1080 in twelve steps, and back.
 *
 * For each of the two resizes:
 * 1. each page's picture changes once at most: from the one it had to the new size's own, nothing in between;
 * 2. two pages are printed at most (one each);
 * 3. the picture a page changes to is whole when it is first shown: every drawing it is printed with (the chapter's
 *    initial, the highlight's stroke) decoded, none coming in after;
 * 4. no page fades from its old print into its new one (two layouts' lines over each other);
 * 5. the book's picture is let go of again (not held for good), and the spread beside is printed ahead again.
 * And: the highlight is on the spread shown at the larger size, and after both resizes the reader is where it was.
 *
 * Nothing here times a frame: a sampler in the page, on a timer of its own, records every change of what each page shows.
 * The book's draw calls do nothing, so its frames come as fast as on a graphics card (software drawing hides the fault).
 * Built dist served on 127.0.0.1; every other host stubbed.
 *
 *   npm run build && node scripts/check-new-reader-book3d-resize.mjs
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }
const SMALL = [1280, 800], LARGE = [1920, 1080]
const engines = (process.env.READER_ENGINES || 'chromium,webkit').split(',').map(s => s.trim()).filter(Boolean)

async function run(engine) {
  const name = engine === 'webkit' ? 'WebKit' : 'Chromium'
  const browser = engine === 'webkit' ? await markInternal(await webkit.launch({ headless: true })) : await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
  try {
    const context = await readerContext(browser, origin, { viewport: { width: SMALL[0], height: SMALL[1] }, init: { handoff: handoffAt('bible', 1, 0, 0), local: {} } })
    // Nothing is rasterised: the book's frames then cost what they do on a graphics card, and it prints as often as it
    // would there. Drawn in software (headless), a frame takes so long that most of the layouts the reader passes
    // through are over before the book next looks, and the fault this check is for is not seen.
    await context.addInitScript(() => {
      sessionStorage.setItem('tinct:book3d-opened', 'bible')
      for (const C of [self.WebGL2RenderingContext, self.WebGLRenderingContext]) if (C) for (const call of ['drawElements', 'drawArrays', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) if (C.prototype[call]) C.prototype[call] = function () {}
    })
    const page = await context.newPage()
    page.on('pageerror', error => ok(`${name}: no page error`, false, error.message))
    await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page`)
    await readerReady(page)
    const stands = await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 60000 }).then(() => true, () => false)
    ok(`${name}: the 3D book stands`, stands)
    if (!stands) return
    await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 }).catch(() => {})
    // The book rests: no leaf in the air, nothing printed for a second and a half.
    const rests = () => page.waitForFunction(() => {
      const b = window.__book3d, now = `${b.counts.prints}|${b.counts.aheadPrints}|${b.counts.late}|${innerWidth}|${!!b.stage?.airborne}|${!!document.querySelector('.nr-b3-stage.is-held')}`
      if (window.__restAs !== now) { window.__restAs = now; window.__restAt = performance.now(); return false }
      // What each page shows is a print of that page at the size the reader has it now (its own width, not the leaning one's).
      const own = ['left', 'right'].every((side, sd) => { const el = document.querySelector(`.lab-page-wrap > .nr-book > .nr-page.is-${side}`), p = b.pictures.find(p => p.texture === b.stage?.showing(sd)); return !!el && !!p && Math.abs(p.canvas.width / p.k - el.offsetWidth) < 2 })
      return own && !b.stage?.airborne && !document.querySelector('.nr-b3-stage.is-held') && !document.querySelector('.lab-page-measure.is-measuring') && document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true' && performance.now() - window.__restAt > 1500
    }, null, { timeout: 90000, polling: 100 }).then(() => true, () => false)
    await rests()
    // Into the chapter: a spread that is not the chapter's first at this size, so the larger window has other pages.
    for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); await rests() }

    // A highlight on the left page's first words: they are on the spread at any size (the reader keeps its place by them).
    const at = await page.evaluate(() => {
      const left = document.querySelector('.lab-page-wrap > .nr-book > .nr-page.is-left')?.getBoundingClientRect()
      const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(e => !e.closest('.nr-leaf-layer')).map(e => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => left && r.width && r.left >= left.left && r.right <= left.right)
      const top = Math.min(...words.map(w => w.r.top)), line = words.filter(w => Math.abs(w.r.top - top) < 4).sort((a, b) => a.r.left - b.r.left)
      const a = line[0]?.r, b = line[Math.min(5, line.length - 1)]?.r
      return a && b ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 } : null
    })
    let marked = false
    if (at) {
      await page.mouse.move(at.x0, at.y0); await page.mouse.down()
      for (let i = 1; i <= 12; i++) { const t = i / 12; await page.mouse.move(at.x0 + (at.x1 - at.x0) * t, at.y0 + (at.y1 - at.y0) * t); await page.waitForTimeout(30) }
      await page.mouse.up()
      marked = await page.click('[data-testid="nr-selection-highlight"]', { timeout: 8000 }).then(() => true, () => false)
      await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.mouse.move(SMALL[0] / 2, 30)
    }
    ok(`${name}: a highlight is saved on the page`, marked)
    await rests()

    // What each page shows, whenever it changes: on a timer, so a frame that comes late hides nothing.
    await page.evaluate(() => {
      const b = window.__book3d
      const seen = window.__seen = { changes: [], fades: 0, unknown: 0, was: ['', ''] }
      // A picture by itself, not by its place among the book's pictures: that changes when spare ones are let go of.
      const names = new WeakMap(); let n = 0
      const named = p => { if (!names.has(p)) names.set(p, ++n); return names.get(p) }
      window.__sampler = setInterval(() => {
        const S = b.stage
        if (!S || !b.on) return
        if (S.fading === true) seen.fades++; else if (S.fading !== false) seen.unknown++
        for (const sd of [0, 1]) {
          const p = b.pictures.find(p => p.texture === S.showing(sd)), now = p ? `${named(p)}:${p.gen}:${p.canvas.width}x${p.canvas.height}` : 'none' // the picture and which print of it: a key forgotten (a font come in) draws nothing
          if (now !== seen.was[sd]) { seen.was[sd] = now; seen.changes.push({ sd, now, whole: !!p && !p.missing && !p.texture.userData.blank, w: innerWidth }) }
        }
      }, 4)
    })
    await page.waitForTimeout(200)
    const place = () => page.evaluate(() => {
      const left = document.querySelector('.lab-page-wrap > .nr-book > .nr-page.is-left')?.getBoundingClientRect()
      const first = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(e => !e.closest('.nr-leaf-layer')).map(e => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => left && r.width && r.left >= left.left && r.right <= left.right).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left).slice(0, 5).map(w => w.e.textContent).join(' ')
      return `${[...document.querySelectorAll('.lab-page-wrap > .nr-book > .nr-page .nr-folio')].map(e => e.textContent).join('|')} ${first}`
    })
    const state = () => page.evaluate(() => { const b = window.__book3d, s = window.__seen; return { prints: b.counts.prints, shownUnfinished: b.counts.shownUnfinished, changes: s.changes.splice(0), fades: s.fades, unknown: s.unknown } })
    const glide = async (from, to) => { for (let i = 1; i <= 12; i++) { const t = i / 12; await page.setViewportSize({ width: Math.round(from[0] + (to[0] - from[0]) * t), height: Math.round(from[1] + (to[1] - from[1]) * t) }); await page.waitForTimeout(25) } }
    const before = await place()
    await state()

    for (const [label, from, to] of [['larger', SMALL, LARGE], ['smaller', LARGE, SMALL]]) {
      const a = await state()
      await glide(from, to)
      const rested = await rests()
      const z = await state(), changes = z.changes, per = [0, 1].map(sd => changes.filter(c => c.sd === sd))
      ok(`${name}, ${label}: the book comes to rest at the new size`, rested)
      ok(`${name}, ${label}: each page's picture changes once at most`, per.every(c => c.length <= 1), per.map(c => c.map(x => `${x.w}:${x.now}`)))
      if (!per.every(c => c.length <= 1)) console.log('     the hold:', JSON.stringify(await page.evaluate(() => window.__book3d.resizeTrace ?? null)))
      ok(`${name}, ${label}: two pages printed at most`, z.prints - a.prints <= 2, { prints: z.prints - a.prints })
      ok(`${name}, ${label}: the picture a page changes to is whole when first shown`, changes.every(c => c.whole) && z.shownUnfinished === a.shownUnfinished, { unfinished: changes.filter(c => !c.whole).length, shownUnfinished: z.shownUnfinished - a.shownUnfinished })
      ok(`${name}, ${label}: no page fades from its old print into the new`, z.fades === a.fades && z.unknown === 0, { fades: z.fades - a.fades, unknown: z.unknown })
      ok(`${name}, ${label}: the new size's pages are what is shown`, await page.evaluate(() => { const b = window.__book3d; return ['left', 'right'].every((side, sd) => { const el = document.querySelector(`.lab-page-wrap > .nr-book > .nr-page.is-${side}`), p = b.pictures.find(p => p.texture === b.stage.showing(sd)); return !!el && !!p && Math.abs(p.canvas.width / p.k - el.offsetWidth) < 2 }) }))
      if (label === 'larger') ok(`${name}: the highlight is on the spread shown at the larger size`, await page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap .lab-highlight-stroke svg')].some(s => !s.closest('.nr-leaf-layer') && s.getBoundingClientRect().width > 0)))
      const ahead = await page.waitForFunction(() => window.__book3d.ahead.length > 0, null, { timeout: 30000, polling: 200 }).then(() => true, () => false)
      ok(`${name}, ${label}: the spread beside is printed ahead again`, ahead)
      await rests()
    }
    ok(`${name}: after both resizes the reader is where it was`, (await place()) === before, { before, after: await place() })
  } catch (error) {
    ok(`${name}: the check ran`, false, String(error?.stack ?? error).slice(0, 600))
  } finally {
    await browser.close()
  }
}
try { for (const engine of engines) await run(engine) } finally { close() }
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
