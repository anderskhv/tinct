#!/usr/bin/env node
/**
 * Slice S6's hand tool: open one state, optionally press keys, print page errors with their stacks and an
 * expression's value, and save a screenshot. Not part of any check.
 *
 *   node scripts/reader-states/s6-probe.mjs F301 --base http://127.0.0.1:3210/reader [--keys ArrowRight] [--eval "…"] [--out file.png]
 */
import { chromium } from '@playwright/test'

const args = process.argv.slice(2)
const id = args[0]
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const base = option('--base', 'http://127.0.0.1:3210/reader')
const keys = option('--keys', '').split(',').filter(Boolean)
const expr = option('--eval', '')
const out = option('--out', `/tmp/s6-${id}.png`)
const html = await (await fetch(`${base}?state=${id}`)).text()
const match = html.match(/window\.__tinctFixture = (\{.*?\})<\/script>/)
const fixture = match ? JSON.parse(match[1]) : {}
const vp = fixture.viewport || { width: 1440, height: 900, scale: 1 }
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.scale || 1, serviceWorkers: 'block',
  hasTouch: /phone|tablet/.test(String(fixture.layout)), locale: 'en-US', timezoneId: 'UTC' })
const page = await context.newPage()
page.on('pageerror', error => console.log('PAGE ERROR', error.message, '\n', String(error.stack).split('\n').slice(0, 6).join('\n')))
await page.goto(`${base}?state=${id}`)
await page.waitForSelector('html[data-state-ready], html[data-state-error]', { timeout: 30000 }).catch(() => console.log('not ready'))
for (const key of keys) { await page.keyboard.press(key); await page.waitForTimeout(800) }
await page.waitForTimeout(Number(option('--wait', '1500')))
if (expr) console.log(JSON.stringify(await page.evaluate(expr), null, 1))
console.log('state error:', await page.evaluate(() => document.documentElement.getAttribute('data-state-error')))
await page.screenshot({ path: out })
await browser.close()
