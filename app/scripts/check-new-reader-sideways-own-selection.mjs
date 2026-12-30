#!/usr/bin/env node
/**
 * A phone held sideways, or an iPad in Scroll: the book's words cannot be selected by the browser, so iOS adds no blue selection and no Copy
 * menu over Tinct's mark and bar (Anders's iPhone, 28 Dec 2026). Tinct's own selection still takes the words, paints
 * them and brings its bar; a saved highlight is still drawn; Ask, a note and an answer are still selectable; the
 * upright phone and every other system keep what they had.
 * The rule holds on iOS alone (`@supports (-webkit-touch-callout: none)`), which no engine here is: the check opens that
 * condition in the stylesheets it serves. iOS's own menu is drawn by the phone, and is not seen here.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-sideways-own-selection.mjs
 */
import * as playwright from '@playwright/test'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const SURFACES = [
  { name: 'phone sideways, iOS', agent: IPHONE, ios: true, size: [874, 290], layout: 'sideways', own: true },
  { name: 'phone sideways, not iOS', agent: IPHONE, ios: false, size: [874, 290], layout: 'sideways', own: false },
  { name: 'phone upright, iOS', agent: IPHONE, ios: true, size: [402, 714], layout: 'phone', own: false },
  { name: 'iPad upright in Scroll, iOS', agent: IPAD, ios: true, size: [834, 1112], layout: 'margin', own: true, tablet: true },
  { name: 'iPad sideways in Scroll, iOS', agent: IPAD, ios: true, size: [1194, 752], layout: 'margin', own: true, tablet: true, scroll: true },
  { name: 'iPad upright in Scroll, not iOS', agent: IPAD, ios: false, size: [834, 1112], layout: 'margin', own: false, tablet: true },
]
let failed = 0
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const surface of SURFACES) {
    const say = (ok, text, detail) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${engine} ${surface.name}: ${text}${ok ? '' : ' ' + JSON.stringify(detail)}`) }
    const [width, height] = surface.size
    const context = await readerContext(browser, origin, { phone: true, scale: 1, userAgent: surface.agent, viewport: { width, height }, init: {
      handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'bsb-en', savedPlace: { bookId: 'bible', chapterNumber: 1181, paragraphIndex: 0, wordIndex: 0, page: 0 } },
      local: { 'tinct:selection-actions-used': '1', ...(surface.scroll ? { 'tinct:reader-desktop-layout': JSON.stringify({ bible: 'margin' }) } : {}) } } })
    if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    if (surface.ios) await context.route(/\.css(\?|$)/, async route => {
      // A stylesheet still on its way when the surface's context is closed: its fetch fails (ECONNRESET), and unhandled
      // that ended the whole check between surfaces (CI, 29 Dec 2026). Nothing is left to style then.
      try { const response = await route.fetch(); await route.fulfill({ response, body: (await response.text()).replace(/@supports\s*\(-webkit-touch-callout:\s*none\)/g, '@supports (display:block)') }) } catch { await route.abort().catch(() => {}) }
    })
    const page = await context.newPage()
    await page.goto(`${origin}/reader?sharedReader=1&newReader=1`)
    await readerReady(page); await page.waitForTimeout(2500)
    const look = () => page.evaluate(() => {
      const select = e => { const s = getComputedStyle(e); return s.userSelect || s.webkitUserSelect }
      const words = [...document.querySelectorAll('[data-testid="nr-text"] .lab-hearing-word, [data-testid="nr-text"] .lab-hearing-word *, [data-testid="nr-text"] .lab-hearing-line')].filter(e => !e.closest('.lab-page-measure') && e.checkVisibility())
      const passage = document.querySelector('.lab-passage.is-touch-scroll')
      const paint = [...document.querySelectorAll('.lab-passage .lab-highlight-stroke')].filter(e => e.getBoundingClientRect().width > 0).length
      return { layout: document.querySelector('.lab').dataset.nrLayout, scroll: !!passage, words: words.length, off: words.filter(e => select(e) === 'none').length, taken: document.querySelectorAll('.lab-hearing-word.is-selecting').length, paint, saved: document.querySelectorAll('.lab-hearing-word[data-highlight-id]').length,
        touch: passage && getComputedStyle(passage).touchAction, bar: !!document.querySelector('[data-testid=nr-selection-bar]'),
        fields: [...document.querySelectorAll('.nr-card :is(input, textarea, .nr-note-input), .nr-card p')].map(select) }
    })
    const press = async () => {
      const [a, b] = await page.evaluate(() => { const all = [...document.querySelectorAll('.lab-hearing-word[data-word-index]')].map(w => w.getClientRects()[0]).filter(r => r && r.width > 8 && r.left > 0 && r.right < innerWidth && r.top > 100 && r.bottom < innerHeight - 12); const row = all.filter(r => Math.abs(r.top - all[0].top) < 3); return [row[1], row[4] ?? row.at(-1)].map(r => [r.left + r.width / 2, r.top + r.height / 2]) })
      const send = (type, [x, y]) => page.evaluate(([type, x, y]) => { const on = window.__on = type === 'down' || !window.__on?.isConnected ? document.elementFromPoint(x, y) : window.__on; on.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1 })) }, [type, x, y])
      await send('down', a); await page.waitForTimeout(700); await send('move', b); await page.waitForTimeout(150); await send('up', b); await page.waitForTimeout(700)
    }
    const right = s => surface.own ? s.off === s.words && s.words > 20 : s.off === 0 && s.words > 20
    await page.evaluate(() => { const host = document.querySelector('[data-testid=continuous-reader]'), first = host?.querySelector('[data-book-scroll-chapter="1181"] .lab-hearing-word'); if (first) host.scrollBy(0, first.getBoundingClientRect().top - 120) })
    await page.waitForTimeout(1000)
    let s = await look()
    say(s.layout === surface.layout, 'the layout meant', s)
    say(right(s), surface.own ? 'the browser can select no word' : 'the words are as selectable as before', s)
    if (surface.own) say(/pan-y/.test(s.touch), 'a finger still scrolls the text', s.touch)
    await press(); s = await look()
    say(s.taken > 1 && s.paint > 0 && s.bar, 'a long press and a drag take the words, paint them and bring the bar', s)
    say(right(s), 'the same while they are taken', s)
    if (surface.own) {
      await page.locator('[data-testid=nr-selection-ask]').click(); await page.waitForTimeout(1200); s = await look()
      say(s.fields.length > 0 && !s.fields.includes('none'), "Ask's field is selectable", s.fields)
      await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(600)
      await press(); await page.locator('[data-testid=nr-selection-note]').click(); await page.waitForTimeout(1000)
      await page.keyboard.type('hello'); s = await look()
      say(s.fields.length > 0 && !s.fields.includes('none'), "a note's field is selectable", s.fields)
      await page.keyboard.press('Escape'); await page.waitForTimeout(900)
      await press(); await page.locator('[data-testid=nr-selection-highlight]').first().click().catch(() => {}); await page.waitForTimeout(1200); s = await look()
      say(s.saved > 0 && s.paint > 0 && right(s), 'a saved highlight is drawn, and its words stay unselectable', s)
    }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
