#!/usr/bin/env node
/**
 * Chat and Talk never lose the reader's place (slice S4 part b; docs/design/reader-redesign/build/TESTS.md § 3,
 * progress/prep-s4.md § 3 "Reading position"). On the state page (scripts/reader-states/serve.mjs), with every route
 * canned and no AI, Talk or microphone call leaving the page:
 *   C1  opening and closing chat keeps the place (spread, margin reader, phone);
 *   C2  opening Talk and ending the call keeps the place (spread, margin reader, phone);
 *   C3  Talk's "next chapter" moves the book to chapter 2, and "undo" brings back the place before the move (F203);
 *   C4  Talk is the narration ribbon in every layout (owner ruling 11 Dec 2026, option A refined; DESIGN-RULES.md
 *       12.5a: it was minimising and reopening Talk's panel or card, which no longer exist), and the place holds
 *       while it is up.
 * The place is the reader's own read-out (`lab-root` data-chapter and data-place); a paged layout may show the end of
 * the previous paragraph first, so a place is compared by chapter and paragraph.
 *
 *   node scripts/check-new-reader-chat-talk-place.mjs [--base http://127.0.0.1:3210/reader]
 */
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const at = args.indexOf('--base')
const BASE = at >= 0 ? args[at + 1] : 'http://127.0.0.1:3210/reader'
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

async function open(state, phone) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, serviceWorkers: 'block' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${BASE}?state=${state}`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await page.waitForTimeout(800)
  return { context, page, errors }
}
const place = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const [paragraph] = String(root?.dataset.place || '').split(':')
  return { chapter: root?.dataset.chapter ?? null, paragraph: paragraph === '' ? null : Number(paragraph) }
})
// A place past the chapter's opening, so a lost place shows: the paged layouts turn two pages on, the margin reader scrolls.
async function advance(page, layout) {
  if (layout.name === 'margin') { await page.mouse.move(600, 450); await page.mouse.wheel(0, 1400) }
  else { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); await page.keyboard.press('ArrowRight') }
  await page.waitForTimeout(1200)
}
const same = (a, b) => a.chapter === b.chapter && a.paragraph === b.paragraph
const shown = (page, id) => page.waitForSelector(`[data-testid="${id}"]`, { timeout: 30000 })
const gone = (page, id) => page.waitForSelector(`[data-testid="${id}"]`, { state: 'detached', timeout: 30000 })
// The phone opens chat and Talk from the t menu.
async function fromMenu(page, row) {
  await page.click('[data-testid="nr-header-t"]', { timeout: 30000 })
  await page.waitForSelector('[data-testid="nr-panel"][data-panel="t"]', { timeout: 30000 })
  await page.evaluate(id => document.querySelector(`[data-testid="nr-menu-row"][data-row="${id}"]`)?.click(), row)
}

const LAYOUTS = [
  { name: 'spread', phone: false, chat: 'F315', talk: 'F185' },
  { name: 'margin', phone: false, chat: 'F179', talk: 'F180' },
  { name: 'phone', phone: true, chat: 'F188', talk: 'F190' },
]

for (const layout of LAYOUTS) {
  // C1
  {
    const { context, page, errors } = await open(layout.chat, layout.phone)
    await advance(page, layout)
    const before = await place(page)
    if (layout.phone) await fromMenu(page, 'chat'); else await page.keyboard.press('c')
    await shown(page, 'nr-chat')
    const during = await place(page)
    await page.click('[data-testid="nr-chat-close"]')
    await gone(page, 'nr-chat')
    await page.waitForTimeout(600)
    const after = await place(page)
    ok(`${layout.name} C1: chat opens and closes at the same place`, before.paragraph !== null && same(before, during) && same(before, after), { before, during, after })
    ok(`${layout.name} C1: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // C2 and C4
  {
    const { context, page, errors } = await open(layout.talk, layout.phone)
    await advance(page, layout)
    const before = await place(page)
    if (layout.phone) await fromMenu(page, 'talk'); else await page.keyboard.press('t')
    await shown(page, 'nr-talk-status')
    await page.waitForSelector('[data-testid="nr-talk-status"]', { timeout: 30000 })
    await page.waitForTimeout(400)
    const minimised = await place(page)
    const surface = await page.evaluate(() => ({
      ribbon: document.querySelector('[data-testid="nr-ribbon"]')?.getAttribute('data-mode'),
      inRibbon: !!document.querySelector('[data-testid="nr-ribbon"] [data-testid="nr-talk-status"]'),
      panel: !!document.querySelector('[data-testid="nr-panel"][data-panel="talk"], .nr-talk-layer'),
    }))
    ok(`${layout.name} C4: Talk is the narration ribbon, not a panel or card`, surface.ribbon === 'talk' && surface.inRibbon && !surface.panel, surface)
    await page.waitForSelector('[data-testid="nr-talk-end"]', { timeout: 30000 })
    await page.click('[data-testid="nr-talk-end"]')
    await gone(page, 'nr-talk-status')
    await page.waitForTimeout(600)
    const after = await place(page)
    ok(`${layout.name} C4: Talk in the ribbon keeps the place`, same(before, minimised), { before, minimised })
    ok(`${layout.name} C2: Talk ends where it began`, before.paragraph !== null && same(before, after), { before, after })
    ok(`${layout.name} C2: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// C3
{
  const { context, page, errors } = await open('F203', false)
  await advance(page, LAYOUTS[0])
  const before = await place(page)
  await page.keyboard.press('t')
  await page.waitForSelector('[data-testid="nr-paragraph"][data-chapter="2"]', { timeout: 30000 })
  await page.waitForSelector('[data-testid="nr-notice"][data-notice="talk-moved"]', { timeout: 30000 })
  const moved = await place(page)
  await page.click('[data-testid="nr-notice"][data-notice="talk-moved"] button, [data-testid="nr-notice"][data-notice="talk-moved"] .nr-chat-quiet-link')
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.chapter === '1', null, { timeout: 30000 })
  await page.waitForTimeout(800)
  const back = await place(page)
  ok('spread C3: Talk moved the book to chapter 2', moved.chapter === '2', { before, moved })
  ok('spread C3: undo returns to the place before the move', same(before, back) || (back.chapter === before.chapter && Math.abs(back.paragraph - before.paragraph) <= 1), { before, back })
  ok('spread C3: the move line leaves with the undo', await page.locator('[data-testid="nr-notice"][data-notice="talk-moved"]').count() === 0)
  ok('spread C3: no page error', errors.length === 0, errors)
  await context.close()
}

await browser.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
