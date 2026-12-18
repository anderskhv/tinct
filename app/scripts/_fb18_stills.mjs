// usage: node _fb18_stills.mjs <stateOrigin> <outdir> <tag>
import { chromium } from '@playwright/test'
import fs from 'node:fs'
const [ORIGIN, OUT, TAG] = process.argv.slice(2)
fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const shot = (page, name, clip) => page.screenshot({ path: `${OUT}/${name}-${TAG}.png`, ...(clip ? { clip } : {}) })
async function state(id, query = '', viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.goto(`${ORIGIN}/reader?state=${id}${query ? '&' + query : ''}`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await page.waitForTimeout(1800)
  return { context, page }
}
async function book(bookId, chapter, edition, phone, theme = 'book') {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 2, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' })
  await context.route('**/*', route => { const url = new URL(route.request().url()); if (url.origin === ORIGIN) return url.pathname.startsWith('/api/') ? route.fulfill({ status: url.pathname === '/api/edition-patches' ? 200 : 404, json: url.pathname === '/api/edition-patches' ? [] : {} }) : route.continue(); if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} }); return route.fulfill({ status: 404, body: '' }) })
  await context.addInitScript(x => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: x.theme, primaryEdition: x.edition, seenOnce: { 'intro:device': true } }))
    if (!sessionStorage.getItem('qa')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: x.bookId, primaryEditionKey: x.edition, savedPlace: { bookId: x.bookId, chapterNumber: x.chapter, paragraphIndex: 0, wordIndex: 0, page: 0 } })); sessionStorage.setItem('qa', '1') }
  }, { bookId, chapter, edition, theme })
  const page = await context.newPage()
  await page.goto(`${ORIGIN}/reader?${phone ? '' : 'layout=desktop&view=two-page&'}sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
  await page.waitForTimeout(3500)
  return { context, page }
}
const openChat = async page => { if (!await page.locator('[data-testid="nr-chat"]').count()) { await page.keyboard.press('c'); await page.waitForSelector('[data-testid="nr-chat"]') } await page.waitForTimeout(1800) }
// 1 Berean
for (const phone of [false, true]) { const { context, page } = await book('bible', 1153, 'bsb-en', phone); await shot(page, `01-berean-1-peter-2-${phone ? 'phone' : 'desktop'}`); await context.close() }
// 2 arrows
{ const { context, page } = await state('F315'); await page.mouse.move(720, 460); await page.waitForTimeout(500); await shot(page, '02-tabs-pointer-mid-book'); await page.mouse.move(1340, 460); await page.waitForTimeout(500); await shot(page, '02-tabs-pointer-right-edge'); await context.close() }
// 3 docked (Book, Dark, Bible dark)
for (const theme of ['book', 'dark']) { const { context, page } = await state('F315', `theme=${theme}`); await openChat(page); await shot(page, `03-chat-docked-${theme}`); await context.close() }
{ const { context, page } = await book('bible', 1153, 'web-en', false, 'dark'); await openChat(page); await shot(page, '03-chat-docked-bible-dark'); await context.close() }
// 4, 6, 12 chat with history
{ const { context, page } = await state('F184'); await openChat(page); await shot(page, '04-chat-opened-with-history'); await shot(page, '06-chat-field', { x: 1160, y: 780, width: 280, height: 120 })
  const t = await page.evaluate(() => { const b = document.querySelector('[data-testid="nr-chat-thread"]').getBoundingClientRect(); return { x: b.left + 100, y: b.top + 200 } }); await page.mouse.move(t.x, t.y); await page.mouse.wheel(0, -5000); await page.waitForTimeout(600); await shot(page, '12-chat-type-docked', { x: 1160, y: 56, width: 280, height: 844 }); await context.close() }
for (const theme of ['book', 'dark']) { const { context, page } = await state('F179', `theme=${theme}`); await openChat(page); const t = await page.evaluate(() => { const b = document.querySelector('[data-testid="nr-chat-thread"]').getBoundingClientRect(); return { x: b.left + 100, y: b.top + 200 } }); await page.mouse.move(t.x, t.y); await page.mouse.wheel(0, -5000); await page.waitForTimeout(600); await shot(page, `12-chat-type-margin-${theme}`); await context.close() }
// 7 highlight after closing chat
{ const { context, page } = await state('F021'); await openChat(page); await shot(page, '07-marks-docked'); await page.click('[data-testid="nr-chat-close"]'); await page.waitForTimeout(2200); await shot(page, '07-marks-after-closing-chat'); await context.close() }
// 10 menus over chat
{ const { context, page } = await state('F315'); await openChat(page); await page.click('[data-testid="nr-header-aa"]'); await page.waitForTimeout(900); await shot(page, '10-appearance-over-chat'); await page.keyboard.press('Escape'); await page.waitForTimeout(500); if (!await page.locator('[data-testid="nr-chat"]').count()) await openChat(page); await page.click('[data-testid="nr-header-t"]'); await page.waitForTimeout(900); await shot(page, '10-t-menu-over-chat'); await context.close() }
await browser.close()
