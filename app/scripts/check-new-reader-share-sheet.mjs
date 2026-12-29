#!/usr/bin/env node
/**
 * Share as image holds on every screen: with a passage as long as the page, the sheet stands whole on the screen, its
 * card scrolls to the end, ×, the choices, Copy and Download can be tapped, their words read at 4.5:1 or better, and
 * closing keeps the place (28 Dec 2026: on a phone or an iPad held sideways Copy and Download lay under the foot of the
 * screen, and in the Dark theme the controls were pale grey on cream).
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-share-sheet.mjs [--shots <dir>]
 */
import * as playwright from '@playwright/test'
import path from 'node:path'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const at = process.argv.indexOf('--shots'), SHOTS = at > 0 ? process.argv[at + 1] : null
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const SCREENS = [
  { name: 'phone sideways', agent: IPHONE, size: [844, 330] }, { name: 'phone sideways, short', agent: IPHONE, size: [667, 290] },
  { name: 'phone upright', agent: IPHONE, size: [390, 664] }, { name: 'iPad sideways', agent: IPAD, size: [1112, 760], tablet: true },
  { name: 'iPad upright', agent: IPAD, size: [834, 1112], tablet: true }, { name: 'desktop', size: [1280, 720] },
]
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 500)}`) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const screen of engine === 'firefox' ? SCREENS.filter(screen => !screen.agent) : SCREENS) for (const theme of ['light', 'dark']) {
    const name = `${engine} ${screen.name}, ${theme}`, [width, height] = screen.size
    const context = await readerContext(browser, origin, { phone: !!screen.agent, scale: 1, ...(screen.agent ? { userAgent: screen.agent } : {}), viewport: { width, height }, init: { local: {
      'tinct:selection-actions-used': '1', 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark' }), 'tinct:share-prefs': JSON.stringify({ context: true, highlight: true, tagline: true }) } } })
    if (screen.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    const page = await context.newPage()
    try {
      await page.goto(`${origin}/reader?sharedReader=1&newReader=1&book=moby-dick&chapter=1&paragraph=2&word=0`)
      await readerReady(page); await page.waitForTimeout(2000)
      const ends = await page.evaluate(() => {
        const list = [...document.querySelectorAll('[data-testid="nr-text"] .lab-hearing-word[data-word-index]')].filter(w => !w.closest('.lab-page-measure')).map(w => w.getClientRects()[0]).filter(r => {
          if (!r || r.width < 8 || r.top < 70 || r.bottom > innerHeight - 20 || r.left < 0 || r.right > innerWidth) return false
          return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.lab-hearing-word') })
        const column = list.filter(r => r.left < list[0].left + innerWidth * (innerWidth > innerHeight ? .4 : 1))
        return [column[2], column.at(-2)].map(r => [r.left + r.width / 2, r.top + r.height / 2])
      })
      const place = () => page.evaluate(() => { const at = Object.values(JSON.parse(localStorage.getItem('tinct-lab-position') || '{"books":{}}').books)[0]; return JSON.stringify([document.querySelector('.lab').dataset.place, at && [at.chapterNumber, at.paragraphIndex, at.wordIndex], Math.round(document.querySelector('[data-testid=continuous-reader]')?.scrollTop ?? 0)]) })
      const before = await place()
      if (screen.agent) {
        const send = (type, [x, y]) => page.evaluate(([type, x, y]) => { const on = window.__on = type === 'down' || !window.__on?.isConnected ? document.elementFromPoint(x, y) : window.__on; on.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1 })) }, [type, x, y])
        await send('down', ends[0]); await page.waitForTimeout(700); await send('move', ends[1]); await page.waitForTimeout(150); await send('up', ends[1])
      } else { await page.mouse.move(...ends[0]); await page.mouse.down(); await page.mouse.move(...ends[1], { steps: 10 }); await page.mouse.up() }
      await page.locator('[data-testid=nr-selection-more]').click({ timeout: 6000 }); await page.waitForTimeout(500)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `more-${name.replace(/[ ,]+/g, '-')}.png`) })
      await page.locator('.nr-more [data-row="share-image"]').click({ timeout: 6000 }); await page.waitForTimeout(700)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `share-${name.replace(/[ ,]+/g, '-')}.png`) })
      const sheet = await page.evaluate(() => {
        const lum = c => { const v = c.map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] }
        const rgb = value => (value.match(/[\d.]+/g) ?? []).map(Number), clear = c => c.length < 3 || c[3] === 0
        const ground = e => { for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (!clear(c)) return c.slice(0, 3) } return [255, 255, 255] }
        const contrast = e => { const a = lum(rgb(getComputedStyle(e).color).slice(0, 3)), b = lum(ground(e)); return Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 100) / 100 }
        const reach = e => { const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.top >= 0 && b.bottom <= innerHeight && !!hit && e.contains(hit) }
        const box = document.querySelector('.nr-share').getBoundingClientRect(), well = document.querySelector('.nr-share-well')
        const controls = [...document.querySelectorAll('[data-testid=nr-share-action], [data-testid=nr-share-option], .nr-share .nr-close')]
        well.scrollTop = well.scrollHeight
        const end = document.querySelector('[data-testid=nr-share-card-foot]').getBoundingClientRect(), frame = well.getBoundingClientRect()
        return { sheetLight: Math.round(lum(ground(document.querySelector('.nr-share'))) * 100) / 100, wellLight: Math.round(lum(ground(well)) * 100) / 100, box: [box.left, box.top, box.right, box.bottom].map(Math.round), whole: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight + 1, words: document.querySelector('[data-testid=nr-share-card-passage]').textContent.split(' ').length,
          controls: controls.length, unreached: controls.filter(e => !reach(e)).map(e => e.dataset.action ?? e.dataset.option ?? '×'), pale: [...controls, document.querySelector('.nr-share-title')].map(e => [e.dataset.action ?? e.dataset.option ?? e.textContent, contrast(e)]).filter(([, c]) => c < 4.5), end: end.bottom <= frame.bottom && end.top >= frame.top, room: Math.round(frame.height) }
      })
      say(sheet.whole, `${name}: the sheet is whole on the screen, ${sheet.words} words`, sheet)
      say(sheet.controls >= 6 && !sheet.unreached.length, `${name}: ×, the choices, Copy and Download can be tapped`, sheet)
      say(sheet.end && sheet.room >= 60, `${name}: the card scrolls to its end (${sheet.room} px)`, sheet)
      say(theme === 'dark' ? sheet.sheetLight < .1 && sheet.wellLight < .1 : sheet.sheetLight > .7, `${name}: the sheet takes the theme`, [sheet.sheetLight, sheet.wellLight])
      say(!sheet.pale.length, `${name}: the controls are readable`, sheet.pale)
      await page.locator('.nr-share .nr-close').click(); await page.waitForTimeout(800)
      const after = await place()
      say(!(await page.locator('.nr-share').count()) && after === before, `${name}: × closes it and the place is kept`, { before, after })
    } catch (error) { say(false, `${name}: ran to its end`, String(error).slice(0, 300)) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
