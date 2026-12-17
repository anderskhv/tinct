#!/usr/bin/env node
/**
 * The place across the new reader's panes (slice S7b; NEW-BEHAVIOUR.md N-05, N-62; build/TESTS.md § 3, P2 for the
 * tablet and the narrow window): a reader on the spread whose window narrows to the narrowest spread (1070 px; owner
 * ruling, Anders, 17 Dec 2026: the spread holds until the phone layout, no one page between) and widens again, and a
 * tablet turned from flat to upright and back, keeps the paragraph it was reading. The narrowed window must still show
 * the spread: both pages, no pane. Against the state page
 * (scripts/reader-states/serve.mjs): node scripts/check-new-reader-place-s7b.mjs [--base http://127.0.0.1:3210/reader]
 */
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'

const args = process.argv.slice(2)
const at = args.indexOf('--base')
const base = at >= 0 && args[at + 1] ? args[at + 1] : 'http://127.0.0.1:3210/reader'
const executablePath = process.env.PW_CHROMIUM || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'], executablePath })
let failed = 0, passed = 0

/** The paragraphs on the visible page(s): chapter:paragraph of every nr-paragraph inside the window. */
const visible = page => page.evaluate(() => {
  const seen = new Set()
  for (const element of document.querySelectorAll('[data-testid="nr-paragraph"]')) {
    if (element.closest('[aria-hidden="true"], [inert]')) continue
    const box = element.getBoundingClientRect()
    if (box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth) seen.add(element.getAttribute('data-anchor-id'))
  }
  return [...seen]
})
const pane = page => page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-pane') ?? 'none')
/** How many of the spread's two pages are drawn. */
const pages = page => page.evaluate(() => ['nr-page-left', 'nr-page-right'].filter(id => { const r = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect(); return !!r && r.width > 0 && r.height > 0 }).length)

async function run(name, state, viewports, hasTouch, spread = false) {
  const context = await browser.newContext({ viewport: viewports[0], serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC', hasTouch })
  const page = await context.newPage()
  await page.goto(`${base}?state=${state}`)
  await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 60000 })
  await page.waitForTimeout(800)
  const first = await visible(page)
  for (const viewport of viewports.slice(1)) {
    await page.setViewportSize(viewport)
    await page.waitForTimeout(2500)
    const now = await visible(page)
    // The reader's place is the first paragraph on the page it opened at: it is on the page after every change.
    const kept = first.length > 0 && now.includes(first[0])
    const label = `${name}: ${viewport.width}×${viewport.height} (pane ${await pane(page)}) keeps ${first[0]} — shows [${now.join(', ')}]`
    if (kept) { passed += 1; console.log(`ok   ${label}`) } else { failed += 1; console.log(`FAIL ${label}`) }
    if (spread) {
      const shown = { pane: await pane(page), pages: await pages(page) }
      const whole = shown.pane === 'none' && shown.pages === 2
      const line = `${name}: ${viewport.width}×${viewport.height} shows the spread (both pages, no pane) — ${JSON.stringify(shown)}`
      if (whole) { passed += 1; console.log(`ok   ${line}`) } else { failed += 1; console.log(`FAIL ${line}`) }
    }
  }
  await context.close()
}

// The spread deep in Moby-Dick chapter 1 (F305's place, page 3, without its turn): narrow to the narrowest spread
// (F035's window, then 1070 px) and back.
await run('spread → narrow spread → spread', 'F305', [{ width: 1440, height: 900 }, { width: 1100, height: 760 }, { width: 1070, height: 760 }, { width: 1440, height: 900 }], false, true)
// A tablet lying flat (F034's place) turned upright and back.
await run('tablet flat → upright → flat', 'F034', [{ width: 1366, height: 1024 }, { width: 1024, height: 1366 }, { width: 1366, height: 1024 }], true)
await browser.close()
console.log(`${passed} of ${passed + failed} checks passed`)
process.exit(failed ? 1 : 0)
