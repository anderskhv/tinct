#!/usr/bin/env node
/**
 * A picture on the page does not stop the page from turning (28 Dec 2026, live site): in Pinocchio, chapter 1, a swipe
 * that began on the drawing did nothing, and a tap on it near the page's edge opened the picture instead of turning.
 * On the phone, with motion and without: a swipe each way from the picture turns one page, a tap on its outer thirds
 * turns, a tap on its middle opens it, and closing it leaves the page. On a sideways tablet a swipe from it turns and a
 * tap opens it. The opened picture stands on the reader's own sheet, light and dark.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-picture-turn.mjs [--only <surface>] [--out <dir>]
 * WebKit takes no real swipe from Playwright: there the same pointer events are sent by script.
 */
import * as playwright from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const option = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const only = option('--only')?.split(','), out = option('--out')
if (out) mkdirSync(out, { recursive: true })
const SURFACES = [
  { name: 'phone', size: [390, 844], agent: IPHONE, thirds: true },
  { name: 'phone-dark', size: [390, 844], agent: IPHONE, thirds: true, theme: 'dark' },
  { name: 'phone-still', size: [390, 844], agent: IPHONE, thirds: true, still: true },
  { name: 'ipad-sideways', size: [1194, 790], agent: IPAD, tablet: true },
].filter(surface => !only || only.includes(surface.name))

let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const surface of SURFACES) {
    const label = engine + ' · ' + surface.name
    const context = await readerContext(browser, origin, { phone: true, scale: 1, userAgent: surface.agent, viewport: { width: surface.size[0], height: surface.size[1] }, init: {
      handoff: handoffAt('pinocchio', 1, 0, 0, 'modern-en'),
      local: { 'tinct-lab-prefs': JSON.stringify({ theme: surface.theme ?? 'light', seenOnce: { 'intro:device': true } }) } } })
    if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    const page = await context.newPage(), errors = []
    if (surface.still) await page.emulateMedia({ reducedMotion: 'reduce' })
    page.on('pageerror', error => errors.push(String(error).slice(0, 200)))
    try {
      await page.goto(origin + '/reader?sharedReader=1'); await readerReady(page); await page.waitForTimeout(3500)
      const cdp = engine === 'chromium' ? await context.newCDPSession(page) : null
      const picture = () => page.evaluate(() => { for (const el of document.querySelectorAll('[data-testid="lab-figure"]')) { const r = el.querySelector('.lab-figure-frame')?.getBoundingClientRect(); if (!r || r.width < 80) continue
        const x = r.left + r.width / 2, y = r.top + r.height / 2; if (document.elementFromPoint(x, y)?.closest('[data-testid="lab-figure"]') === el) return { left: r.left, width: r.width, y } } return null })
      const place = () => page.evaluate(() => { const root = document.querySelector('[data-testid="lab-root"]'); return root.dataset.chapter + ':' + root.dataset.place })
      const opened = () => page.locator('[data-testid="lab-figure-card"]').isVisible()
      const swipe = async (x, y, dx, rest = 1600) => {
        if (cdp) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
          for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 8, y }] }); await page.waitForTimeout(16) }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        } else await page.evaluate(async ([x, y, dx]) => {
          const target = document.elementFromPoint(x, y), send = (type, at) => (target.isConnected ? target : document.body).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, clientX: at, clientY: y }))
          send('pointerdown', x); for (let i = 1; i <= 8; i++) { await new Promise(done => setTimeout(done, 16)); send('pointermove', x + dx * i / 8) } send('pointerup', x + dx)
        }, [x, y, dx])
        await page.waitForTimeout(rest)
      }
      const tap = async (x, y) => { await page.touchscreen.tap(x, y); await page.waitForTimeout(1600) }
      let at = null
      for (let i = 0; i < 6 && !(at = await picture()); i++) await tap(surface.size[0] * .88, surface.size[1] * .75)
      if (!at) throw new Error('no page with a picture')
      const home = await place(), middle = at.left + at.width / 2, reach = surface.size[0] * .3
      if (out) await page.screenshot({ path: out + '/' + engine + '-' + surface.name + '-page.png' })
      // Away and back, each from the picture where there is one, and by the page's edge where there is none.
      const back = async forward => { await tap(forward ? surface.size[0] * .12 : surface.size[0] * .88, surface.size[1] * .75); return await place() === home && !!await picture() }
      const turned = async (name, act, forward) => { await act(); const after = await place(), sheet = await opened()
        const order = (a, b) => { const p = a.split(':').map(Number), q = b.split(':').map(Number); return p[0] - q[0] || p[1] - q[1] || p[2] - q[2] }
        say(!sheet && (forward ? order(after, home) > 0 : order(after, home) < 0), label + ': ' + name, { home, after, sheet })
        if (sheet) { await page.locator('[data-testid="lab-figure-close"]').click(); await page.waitForTimeout(500) }
        if (after !== home) say(await back(forward), label + ': ' + name + ', one page only', { home, now: await place() }) }
      await turned('a swipe left from the picture turns on', () => swipe(middle + reach / 2, at.y, -reach), true)
      await turned('a swipe right from the picture turns back', () => swipe(middle - reach / 2, at.y, reach), false)
      if (surface.thirds) {
        await turned('a tap on the picture at the right edge turns on', () => tap(at.left + at.width - 20, at.y), true)
        await turned('a tap on the picture at the left edge turns back', () => tap(at.left + 20, at.y), false)
      }
      // A slow drag too short to turn settles back; the tap right after it is the reader's own.
      if (!surface.still) {
        await swipe(middle + 16, at.y, -32, 165)
        await tap(middle, at.y)
        say(await opened() && await place() === home, label + ': a tap right after a drag that settled back opens it', { opened: await opened(), home, now: await place() })
        if (await opened()) { await page.locator('[data-testid="lab-figure-close"]').click(); await page.waitForTimeout(600) }
      }
      await tap(middle, at.y)
      say(await opened() && await place() === home, label + ': a tap on its middle opens it', { opened: await opened(), home, now: await place() })
      if (await opened()) {
        const look = await page.evaluate(() => { const card = document.querySelector('[data-testid="lab-figure-card"]'), probe = document.createElement('i'); probe.style.background = 'var(--nr-sheet)'; document.querySelector('.lab').append(probe)
          const token = getComputedStyle(probe).backgroundColor; probe.remove()
          const picture = card.querySelector('img').getBoundingClientRect(), box = card.getBoundingClientRect()
          return { sheet: getComputedStyle(card).backgroundColor, image: getComputedStyle(card).backgroundImage, token, action: getComputedStyle(card.querySelector('.lab-catch-up-discuss')).backgroundColor, whole: picture.width > 100 && picture.top >= box.top && picture.bottom <= box.bottom && box.top >= 0, foot: Math.round(innerHeight - box.bottom) } })
        say(look.sheet === look.token && look.image === 'none' && look.action === 'rgba(0, 0, 0, 0)' && look.whole && (surface.tablet || look.foot <= 1), label + ": it stands whole on the reader's own sheet", look)
        if (out) await page.screenshot({ path: out + '/' + engine + '-' + surface.name + '-open.png' })
        await page.locator('[data-testid="lab-figure-close"]').click(); await page.waitForTimeout(600)
        say(!await opened() && await place() === home, label + ': closed, the same page', { home, now: await place() })
      }
      say(errors.length === 0, label + ': no page errors', errors.slice(0, 3))
    } catch (error) { say(false, label + ': ran', String(error).slice(0, 300)); if (out) await page.screenshot({ path: out + '/' + engine + '-' + surface.name + '-error.png' }).catch(() => {}) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
