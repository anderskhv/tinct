#!/usr/bin/env node
/**
 * Look at one state of the state page by hand: opens it headless, waits for the ready signal or an error,
 * and prints what the harness saw (requests, refused requests, position writes), the page's errors and
 * console messages, and saves a screenshot.
 *
 *   node scripts/reader-states/debug-state.mjs F021 [--base http://127.0.0.1:3210/reader] [--out /tmp/state.png]
 */
import { chromium } from '@playwright/test'

const args = process.argv.slice(2)
const id = args[0]
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const base = option('--base', 'http://127.0.0.1:3210/reader')
const out = option('--out', `/tmp/state-${id}.png`)
if (!id) { console.error('usage: debug-state.mjs <id>'); process.exit(2) }

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const fixtureRes = await fetch(`${base}?state=${id}`)
const html = await fixtureRes.text()
const match = html.match(/window\.__tinctFixture = (\{.*?\})<\/script>/)
const fixture = match ? JSON.parse(match[1]) : {}
const vp = fixture.viewport || { width: 1440, height: 900, scale: 1 }
const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.scale || 1, serviceWorkers: 'block',
  hasTouch: /phone|tablet/.test(String(fixture.layout)), locale: 'en-US', timezoneId: 'UTC' })
const page = await context.newPage()
await context.addInitScript(() => {
  addEventListener('pagehide', () => { try { console.log('[before leaving] ' + location.href + ' ' + JSON.stringify(window.__tinctStates && { blocked: window.__tinctStates.blocked, requests: window.__tinctStates.requests })) } catch (e) { /* none */ } })
})
const host = new URL(base).host
const errors = [], consoleLines = [], outside = []
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 400)))
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('[before leaving]')) consoleLines.push(`${m.type()}: ${m.text().slice(0, 1500)}`) })
await page.route('**/*', route => {
  const u = new URL(route.request().url())
  if (u.protocol === 'data:' || u.protocol === 'blob:' || u.host === host) return route.continue()
  outside.push(`${u.host}${u.pathname}`)
  return route.abort()
})
const started = Date.now()
await page.goto(`${base}?state=${id}`, { waitUntil: 'load' })
await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 30000 }).catch(() => {})
// Optional: --click <selector> [--after <ms>] clicks once the page is ready (for looking at a step by hand).
const click = option('--click', null)
if (click) {
  await page.waitForTimeout(Number(option('--after', '0')))
  await page.click(click, { timeout: 10000 }).catch(error => errors.push('click: ' + error.message.split('\n')[0]))
  await page.waitForTimeout(3000)
}
const result = await page.evaluate(() => ({
  ready: document.documentElement.dataset.stateReady || null,
  error: document.documentElement.dataset.stateError || null,
  newReader: document.documentElement.dataset.newReader || null,
  url: location.href,
  states: window.__tinctStates ? { blocked: window.__tinctStates.blocked, requests: window.__tinctStates.requests, positionWrites: window.__tinctStates.positionWrites.length } : null,
  text: document.body ? document.body.innerText.slice(0, 400) : '',
  notice: document.querySelector('[data-testid="lab-narration-error"] span')?.getAttribute('aria-label') || null,
}))
await page.screenshot({ path: out })
console.log(JSON.stringify({ id, ms: Date.now() - started, ...result, errors, outside, console: consoleLines.slice(0, 15) }, null, 2))
await browser.close()
