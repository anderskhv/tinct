#!/usr/bin/env node
/**
 * A letter chapter's first page (Frankenstein Letter 1 and 4; owner round, 16 Dec 2026): the address and date lines sit
 * above the engraved initial, flush left over the whole measure, and the initial opens the body after them. No engine
 * puts the initial over the address (WebKit), shifts the dateline right (Firefox), or covers the body's first words.
 * Runs against the state page (scripts/reader-states/serve.mjs), patching the F345 fixture to each case:
 *   node scripts/check-new-reader-letter-initial.mjs [--base http://127.0.0.1:3210/reader] [--engines chromium,webkit,firefox]
 * Firefox runs when PW_FIREFOX names a binary (or Playwright's own is installed).
 */
import { chromium, webkit, firefox } from '@playwright/test'
import { existsSync } from 'node:fs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const base = option('--base', 'http://127.0.0.1:3210/reader')
const engines = option('--engines', 'chromium,webkit,firefox').split(',')
const types = { chromium, webkit, firefox }
const cases = [
  { name: 'spread, Modern, Letter 1', edition: 'modern-en', chapter: 1, layout: 'spread', w: 1440, h: 900, scale: 2 },
  { name: 'spread, Original, Letter 4', edition: 'original-en', chapter: 4, layout: 'spread', w: 1440, h: 900, scale: 2 },
  { name: 'phone 390, Original, Letter 1', edition: 'original-en', chapter: 1, layout: 'phone', w: 390, h: 844, scale: 3 },
  { name: 'phone 390, Modern, Letter 4', edition: 'modern-en', chapter: 4, layout: 'phone', w: 390, h: 844, scale: 3 },
  { name: 'phone 308, Original, Letter 1 (the address wraps)', edition: 'original-en', chapter: 1, layout: 'phone', w: 308, h: 667, scale: 3 },
]
let failed = 0, passed = 0

/** In the page: the visible chapter's address lines and body against the initial (the initial stands at the column's left). */
function measure() {
  const root = document.querySelector('.lab[data-nr-address-lines]')
  const count = Number(root?.getAttribute('data-nr-address-lines') || 0)
  const initial = [...document.querySelectorAll('.nr-initial:not(.is-placeholder)')].find(el => !el.parentElement.closest('[aria-hidden="true"]'))
  if (!count || !initial) return { problem: `no letter page (address lines ${count}, initial ${!!initial})` }
  const box = initial.getBoundingClientRect()
  const inColumn = el => !el.closest('[aria-hidden="true"]') && Math.abs(el.getBoundingClientRect().left - box.left) < 4
  const wordsOf = el => [...el.querySelectorAll('.lab-hearing-word')].map(word => word.getBoundingClientRect()).filter(rect => rect.width > 4 && rect.height > 1)
  const lines = [...document.querySelectorAll('.lab-hearing-line[data-paragraph]')].filter(inColumn)
  const out = { address: [], body: [], found: lines.map(el => el.dataset.paragraph).join(',') }
  for (const el of lines) {
    const index = Number(el.dataset.paragraph)
    const words = wordsOf(el)
    if (!words.length) continue
    if (index < count) {
      for (const rect of words) out.address.push({ bottom: rect.bottom - box.top, top: rect.top - box.top })
      out.address.push({ left: words[0].left - box.left })
    } else if (index === count) {
      // A body line is beside the initial when the middle of its text stands within the initial's height.
      for (const rect of words) out.body.push({ overlaps: (rect.top + rect.bottom) / 2 > box.top && (rect.top + rect.bottom) / 2 < box.bottom, gap: rect.left - box.right })
    }
  }
  out.addressLines = lines.filter(el => Number(el.dataset.paragraph) < count).length
  return out
}

for (const engine of engines) {
  let executablePath
  if (engine === 'firefox') {
    executablePath = process.env.PW_FIREFOX || (existsSync('/opt/pw-browsers/firefox-1586/firefox/firefox') ? '/opt/pw-browsers/firefox-1586/firefox/firefox' : undefined)
    if (!executablePath && !existsSync(types.firefox.executablePath())) { console.log('skip firefox: no binary'); continue }
  }
  let browser
  try { browser = await types[engine].launch({ headless: true, executablePath }) } catch (error) { console.log(`skip ${engine}: ${String(error.message).split('\n')[0]}`); continue }
  for (const c of cases) {
    const context = await browser.newContext({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: c.scale, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC', hasTouch: c.layout === 'phone' })
    await context.route('**/api/**', route => route.fulfill({ status: 404, body: '{}' }))
    await context.route(/\/reader\?state=F345/, async route => {
      const response = await route.fetch()
      const body = (await response.text()).replace(/window\.__tinctFixture = (\{.*?\})<\/script>/, (match, json) => {
        const fixture = JSON.parse(json)
        Object.assign(fixture, { layout: c.layout, edition: c.edition, chapter: c.chapter, viewport: { width: c.w, height: c.h, scale: c.scale } })
        Object.assign(fixture.resolved, { edition: c.edition, chapter: c.chapter })
        return `window.__tinctFixture = ${JSON.stringify(fixture)}</script>`
      })
      await route.fulfill({ response, body })
    })
    const page = await context.newPage()
    await page.goto(`${base}?state=F345`)
    await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 60000 })
    await page.waitForTimeout(2500)
    const m = await page.evaluate(measure)
    await context.close()
    const label = `${engine}: ${c.name}`
    const problems = []
    if (m.problem) problems.push(m.problem)
    else {
      if (m.addressLines < 1) problems.push(`no address line found over the initial (paragraphs here: ${m.found})`)
      for (const line of m.address) {
        if (line.left > 3) problems.push(`an address line starts ${Math.round(line.left)}px in (shifted right)`)
        if (line.bottom > 3) problems.push(`an address line reaches ${Math.round(line.bottom)}px into the initial`)
      }
      if (!m.body.some(line => line.overlaps)) problems.push('no body line stands beside the initial')
      for (const line of m.body) if (line.overlaps && line.gap < -1) problems.push(`a body line starts ${Math.round(-line.gap)}px under the initial`)
    }
    if (problems.length) { failed += 1; console.log(`FAIL ${label}: ${[...new Set(problems)].join('; ')}`) } else { passed += 1; console.log(`ok   ${label}`) }
  }
  await browser.close()
}
console.log(`${passed} of ${passed + failed} checks passed`)
process.exit(failed ? 1 : 0)
