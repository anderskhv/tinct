#!/usr/bin/env node
/**
 * A Bible book's title page: its "Primer" and "Summary" open the card on the title page's own line (Anders, 16 Dec 2026,
 * Colossians: the card hung under chapter 1's Primer link). The card's request is shown, never sent: `/api` is stubbed,
 * the service worker blocked, and the request is read from the page's fetch.
 *
 * Scope: the title page asks for the whole book's card (`scope: "book:<name>"`, from the book's first chapter; Anders,
 * 16 Dec 2026, "1 yes": "he wanted a Primer for the book of Colossians"), as check-new-reader-bible-book-primer.mjs
 * checks in full. Before it the title page asked for chapter 1's; this check pinned that and its expectation is the
 * one changed (ERRATA.md, 16 Dec 2026).
 *   node scripts/check-new-reader-title-primer.mjs [--base http://127.0.0.1:3210/reader]
 */
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'

const args = process.argv.slice(2)
const at = args.indexOf('--base')
const base = at >= 0 && args[at + 1] ? args[at + 1] : 'http://127.0.0.1:3210/reader'
const executablePath = process.env.PW_CHROMIUM || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'], executablePath })
let failed = 0, passed = 0
const check = (label, ok, detail = '') => { if (ok) { passed += 1; console.log(`ok   ${label}`) } else { failed += 1; console.log(`FAIL ${label} ${detail}`) } }

// Colossians 1 on the spread (the title page on the left, chapter 1 on the right), from F290's fixture.
const cases = [{ name: 'spread', layout: 'spread', w: 1440, h: 900, chapter: 1108 }]

for (const c of cases) for (const kind of ['primer', 'summary']) {
  const context = await browser.newContext({ viewport: { width: c.w, height: c.h }, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' })
  await context.route('**/api/**', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"stubbed"}' }))
  await context.route(/\/reader\?state=F290/, async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace(/window\.__tinctFixture = (\{.*?\})<\/script>/, (match, json) => {
      const fixture = JSON.parse(json)
      Object.assign(fixture, { layout: c.layout, chapter: c.chapter })
      delete fixture.state.place
      Object.assign(fixture.resolved, { chapter: c.chapter })
      return `window.__tinctFixture = ${JSON.stringify(fixture)}</script>`
    })
    await route.fulfill({ response, body })
  })
  const page = await context.newPage()
  await page.goto(`${base}?state=F290`)
  await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 60000 })
  await page.waitForTimeout(2000)
  await page.evaluate(() => {
    window.__notesRequests = []
    const original = window.fetch
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input.url
      if (/lab-chapter-notes/.test(url)) { try { window.__notesRequests.push(JSON.parse(init?.body || '{}')) } catch { window.__notesRequests.push({}) } }
      return original.call(window, input, init)
    }
  })
  const title = page.locator('[data-testid="nr-half-title"]').first()
  const name = await title.locator('[data-testid="nr-half-title-name"]').textContent().catch(() => null)
  const link = title.locator(`[data-testid="nr-primer-line-${kind}"]`)
  const head = page.locator(`[data-testid="nr-chapter-head"] [data-testid="nr-primer-line-${kind}"]`).first()
  if (!name || !(await link.count())) { check(`${c.name}: a title page with a ${kind} link`, false, `name ${name}`); await context.close(); continue }
  await link.click()
  await page.waitForSelector('[data-testid="nr-card"]', { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(800)
  const m = await page.evaluate(() => {
    const arrow = document.querySelector('[data-testid="nr-card"] .nr-card-arrow')
    const box = arrow?.getBoundingClientRect()
    return { requests: window.__notesRequests, arrow: box ? [box.left + box.width / 2, box.top + box.height / 2] : null }
  })
  const centre = async locator => { const box = await locator.boundingBox(); return box ? [box.x + box.width / 2, box.y + box.height / 2] : null }
  const own = await centre(link), chapterOne = await centre(head)
  const distance = (a, b) => a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : Infinity
  const label = `${c.name}, ${name}: ${kind}`
  check(`${label}: the card hangs on the title page's own link`, m.arrow && distance(m.arrow, own) < distance(m.arrow, chapterOne), JSON.stringify({ arrow: m.arrow, own, chapterOne }))
  const request = m.requests[0]
  check(`${label}: asks for the whole book (scope book:${name}, from its first chapter), once (the same request again only as the card's silent retry)`, (m.requests.length === 1 || (m.requests.length === 2 && JSON.stringify(m.requests[1]) === JSON.stringify(request))) && request.bookId === 'bible' && request.scope === `book:${name}` && request.chapterNumber === c.chapter && request.kind === (kind === 'primer' ? 'primer' : 'end'), JSON.stringify(m.requests))
  await context.close()
}
await browser.close()
console.log(`${passed} of ${passed + failed} checks passed`)
process.exit(failed ? 1 : 0)
