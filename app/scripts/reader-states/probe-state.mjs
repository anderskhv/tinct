#!/usr/bin/env node
/**
 * A hand tool beside debug-state.mjs: opens one state of the state page, waits for its ready signal, runs one
 * expression in the page and prints what it returns (as JSON). For looking at computed styles and boxes while
 * building a frame.
 *
 *   node scripts/reader-states/probe-state.mjs F020 '<expression>' [--base http://127.0.0.1:3210/reader] [--steps]
 *
 * The viewport and scale are the fixture's. With --steps the fixture's steps are not run (this tool never runs them);
 * use compare.cjs for a state that needs them.
 */
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'

const args = process.argv.slice(2)
const [id, expression] = args
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const base = option('--base', 'http://127.0.0.1:3210/reader')
if (!id || !expression) { console.error('usage: probe-state.mjs <id> <expression>'); process.exit(2) }

const html = await (await fetch(`${base}?state=${id}`)).text()
const match = html.match(/window\.__tinctFixture = (\{.*?\})<\/script>/)
const fixture = match ? JSON.parse(match[1]) : {}
const vp = fixture.viewport || { width: 1440, height: 900, scale: 1 }
// The same Chromium as compare.cjs (its chromiumPath()): a different build lays text out differently.
const executablePath = process.env.PW_CHROMIUM || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'], executablePath })
const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.scale || 1,
  serviceWorkers: 'block', hasTouch: /phone|tablet/.test(String(fixture.layout)), locale: 'en-US', timezoneId: 'UTC' })
const page = await context.newPage()
page.on('pageerror', error => console.error('pageerror:', error.message))
await page.goto(`${base}?state=${id}`)
await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 30000 }).catch(() => {})
console.log(JSON.stringify(await page.evaluate(expression), null, 1))
await browser.close()
