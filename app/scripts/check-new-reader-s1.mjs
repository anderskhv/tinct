#!/usr/bin/env node
/**
 * Slice S1's accessibility and speed checks on its surfaces (docs/design/reader-redesign/build/TESTS.md § 5, § 6, § 7
 * S1 row): A1, A2, A4, A6, A9, A10 and V2, V3, V4, V9, with the switch on, in the spread, the margin reader and the
 * phone page. Built dist served gzipped on 127.0.0.1; every other host stubbed; headless.
 *   A1  every visible control of the bar, the chapter head and end and the foot has a name
 *   A2  the bar's panel controls carry aria-expanded (false at rest, true while their panel is open)
 *   A4  after Tab the focused control matches :focus-visible and draws the focus ring token
 *   A6  reduced motion: a page turn on the spread cross-fades (no transform animation longer than 1 ms)
 *   A9  one main; the bar is a banner or a labelled navigation
 *   A10 the DOM order of a page's paragraphs is the reading order
 *   V2  switch on: extra gzip bytes of JS and CSS before data-reader-ready ≤ 120 KB
 *   V3  (report only until the load-time pass; V3_ENFORCE=1 enforces) navigation start → data-reader-ready: switch on ≤ switch off × 1.10 (medians of 15 strictly interleaved off/on
 *       loads after 2 warm-up pairs; every sample printed)
 *   V4  page turn: key press → first frame of the turn within 100 ms; no long task over 50 ms during the turn
 *   V9  the initials table is one request of at most 100 KB gzip; the cloth needs none; the initial's box is
 *       reserved before its drawing (the chapter opening does not move when it arrives)
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): V4's long tasks over 50 ms in a turn, V2's 120 KB and V9's one file.
import { softCheck } from './lib/reportOnly.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const LAYOUTS = [
  { name: 'spread', phone: false, query: 'layout=desktop&view=two-page' },
  { name: 'margin', phone: false, query: 'layout=desktop&view=margin' },
  { name: 'phone', phone: true, query: 'layout=phone' },
]
const address = (layout, on = true) => `${origin}/reader?${layout.query}&sharedReader=1&newReader=${on ? 1 : 0}`

async function open(layout, options = {}) {
  const context = await readerContext(browser, origin, { phone: layout.phone, init: { handoff: handoffAt('moby-dick', 1, options.paragraph ?? 0) }, reducedMotion: options.reducedMotion })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(address(layout, options.on ?? true), { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1200)
  return { context, page, errors }
}

for (const layout of LAYOUTS) {
  const { context, page, errors } = await open(layout)

  // A1
  const unnamed = await page.evaluate(() => {
    const scope = '[data-testid="nr-header"], [data-testid="nr-chapter-head"], [data-testid="nr-chapter-end-block"], [data-testid="nr-progress"]'
    const controls = [...document.querySelectorAll(scope)].flatMap(part => [...part.querySelectorAll('button, [role=button], a[href], input, [role=slider], [role=tab], [role=menuitem]')])
    const visible = controls.filter(control => { const r = control.getBoundingClientRect(); const s = getComputedStyle(control); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' })
    const name = control => (control.getAttribute('aria-label') || (control.getAttribute('aria-labelledby') ? document.getElementById(control.getAttribute('aria-labelledby'))?.textContent : '') || control.textContent || '').trim()
    return { count: visible.length, unnamed: visible.filter(control => !name(control)).map(control => control.outerHTML.slice(0, 120)) }
  })
  ok(`${layout.name} A1: every visible control of the bar, head, end and foot has a name`, unnamed.count > 0 && unnamed.unnamed.length === 0, unnamed)

  // A2
  const expanded = await page.evaluate(() => Object.fromEntries(['nr-header-title', 'nr-header-chapter', 'nr-header-edition', 'nr-header-aa', 'nr-header-t']
    .map(id => [id, document.querySelector(`[data-testid="${id}"]`)?.getAttribute('aria-expanded') ?? 'absent'])))
  ok(`${layout.name} A2: the bar's panel controls say they are closed`, Object.values(expanded).every(value => value === 'false' || value === 'absent') && expanded['nr-header-chapter'] === 'false' && expanded['nr-header-t'] === 'false', expanded)
  await page.click('[data-testid="nr-header-t"]')
  await page.waitForTimeout(600)
  const tOpen = await page.getAttribute('[data-testid="nr-header-t"]', 'aria-expanded')
  ok(`${layout.name} A2: t says it is open while its menu is`, tOpen === 'true', tOpen)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)

  // A9
  const landmarks = await page.evaluate(() => {
    const header = document.querySelector('[data-testid="nr-header"]')
    const role = header ? (header.getAttribute('role') || (header.tagName === 'HEADER' && !header.closest('article, aside, main, nav, section') ? 'banner' : header.tagName.toLowerCase())) : null
    return { mains: document.querySelectorAll('main, [role="main"]').length, header: role, label: header?.getAttribute('aria-label') ?? null, textInControl: !!document.querySelector('button [data-testid="nr-paragraph"], a [data-testid="nr-paragraph"]') }
  })
  ok(`${layout.name} A9: one main; the bar is a banner or a labelled navigation; no book text inside a control`, landmarks.mains === 1 && (landmarks.header === 'banner' || (landmarks.header === 'navigation' && !!landmarks.label)) && !landmarks.textInControl, landmarks)

  // A10
  const order = await page.evaluate(() => {
    const painted = [...document.querySelectorAll('[data-testid="nr-paragraph"]')].filter(p => !p.closest('[aria-hidden="true"]'))
    const keys = painted.map(p => [Number(p.dataset.chapter), Number(p.dataset.paragraph)])
    const sorted = keys.every((key, i) => i === 0 || key[0] > keys[i - 1][0] || (key[0] === keys[i - 1][0] && key[1] >= keys[i - 1][1]))
    return { count: keys.length, sorted, first: keys.slice(0, 4) }
  })
  ok(`${layout.name} A10: the page's paragraphs stand in reading order in the DOM`, order.count > 0 && order.sorted, order)

  // A4
  await page.mouse.click(5, 450)
  let focusRing = null
  for (let i = 0; i < 6 && !focusRing; i++) {
    await page.keyboard.press('Tab')
    focusRing = await page.evaluate(() => {
      const active = document.activeElement
      if (!active || !active.closest('[data-testid="nr-header"], [data-testid="nr-chapter-head"]')) return null
      const s = getComputedStyle(active)
      return { id: active.getAttribute('data-testid') || active.className, visible: active.matches(':focus-visible'), outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, shadow: s.boxShadow }
    })
  }
  const ringToken = await page.evaluate(() => getComputedStyle(document.querySelector('.lab[data-new-reader="1"]')).getPropertyValue('--nr-focus-ring').trim())
  ok(`${layout.name} A4: a focused control of the bar shows the focus ring`, !!focusRing && focusRing.visible && (focusRing.outline.includes('solid') || focusRing.shadow !== 'none'), { focusRing, ringToken })

  ok(`${layout.name}: no page error`, errors.length === 0, errors)
  await context.close()
}

// A6 and V4, on the spread
{
  const spread = LAYOUTS[0]
  const { context, page } = await open(spread, { reducedMotion: 'reduce', paragraph: 3 })
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(60)
  const motion = await page.evaluate(() => document.getAnimations().map(a => ({ name: a.animationName || a.constructor.name, length: a.effect?.getComputedTiming().endTime, keyframes: a.effect?.getKeyframes?.().map(k => Object.keys(k).filter(p => !['offset', 'easing', 'composite', 'computedOffset'].includes(p))).flat() })))
  const transforms = motion.filter(a => a.keyframes?.includes('transform') && a.length > 1)
  const fade = motion.some(a => a.keyframes?.includes('opacity') && a.length >= 150)
  ok('spread A6: reduced motion turns the page by a cross-fade, no transform animation longer than 1 ms', transforms.length === 0 && fade, motion)
  await context.close()
}
{
  const spread = LAYOUTS[0]
  const { context, page } = await open(spread, { paragraph: 3 })
  const timing = await page.evaluate(async () => {
    const longTasks = []
    const observer = new PerformanceObserver(list => { for (const entry of list.getEntries()) longTasks.push(entry.duration) })
    try { observer.observe({ type: 'longtask', buffered: false }) } catch { /* no long tasks API */ }
    const before = document.querySelector('[data-testid="nr-folio-left"]')?.textContent
    const start = performance.now()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    let firstFrame = null
    for (let i = 0; i < 30 && firstFrame === null; i++) {
      await new Promise(resolve => requestAnimationFrame(resolve))
      if (document.querySelector('.nr-leaf-layer > *') || document.querySelector('[data-testid="nr-folio-left"]')?.textContent !== before) firstFrame = performance.now() - start
    }
    await new Promise(resolve => setTimeout(resolve, 700))
    observer.disconnect()
    return { firstFrame, longTasks }
  })
  ok('spread V4: key press → first frame of the turn within 100 ms', timing.firstFrame !== null && timing.firstFrame <= 100, timing)
  softCheck(timing.longTasks.every(duration => duration <= 50), 'S1 spread V4: no long task over 50 ms during the turn', timing.longTasks)
  await context.close()
}

// V2, V9: one load each way with its responses read. Reading bodies is DevTools traffic during the load, so these
// loads are not timed; V3 times loads of its own.
{
  const spread = LAYOUTS[0]
  const sizesOf = async on => {
    const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', 1, 0) } })
    const page = await context.newPage()
    const sizes = []
    let ready = false
    page.on('response', async response => {
      const url = response.url()
      if (ready || !/\.(js|css|json)(\?|$)/.test(url)) return
      const headers = await response.allHeaders().catch(() => ({}))
      const body = await response.body().catch(() => Buffer.alloc(0))
      sizes.push({ url: url.replace(origin, ''), gzip: headers['content-encoding'] === 'gzip' ? (await import('node:zlib')).gzipSync(body).length : body.length })
    })
    await page.goto(address(spread, on), { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    ready = true
    await context.close()
    return sizes
  }
  const sizesOff = await sizesOf(false), sizesOn = await sizesOf(true)
  const sum = list => list.filter(entry => /\.(js|css)(\?|$)/.test(entry.url)).reduce((total, entry) => total + entry.gzip, 0)
  const extra = sum(sizesOn) - sum(sizesOff)
  softCheck(extra <= 120 * 1024, 'S1 V2: switch on, extra gzip JS and CSS before data-reader-ready ≤ 120 KB', { extraKB: Math.round(extra / 102.4) / 10 })
  const initials = sizesOn.filter(entry => /initials/i.test(entry.url))
  ok('V9: the initials table is requested, at most 100 KB gzip', initials.length >= 1 && initials.reduce((sum, file) => sum + file.gzip, 0) <= 100 * 1024, initials)
  softCheck(initials.length === 1, 'S1 V9: the initials table is one request', initials)
  ok('V9: the cloth needs no request of its own', !sizesOn.some(entry => /cloth/i.test(entry.url)), sizesOn.filter(entry => /cloth/i.test(entry.url)))
}

// V3: navigation start → data-reader-ready, switch on against switch off. The ratio sat at its limit and flipped on
// runner noise (×1.05 and ×1.11 on two main runs one CSS rule apart), so: strictly interleaved off, on, off, on in
// fresh contexts (cold cache, as before), the first V3_WARMUP pairs thrown away, then V3_PAIRS pairs; medians compared.
// The page stamps performance.now() when the attribute turns "true", so the poll for readiness adds nothing.
{
  const spread = LAYOUTS[0]
  const V3_WARMUP = 2, V3_PAIRS = 15
  const timeToReady = async on => {
    const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', 1, 0) } })
    await context.addInitScript(() => {
      new MutationObserver((records, observer) => {
        if (records.some(record => record.target.dataset?.readerReady === 'true' && record.target.dataset.testid === 'lab-root')) {
          window.__v3ReadyAt = performance.now()
          observer.disconnect()
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-reader-ready'] })
    })
    const page = await context.newPage()
    await page.goto(address(spread, on), { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    // Mounted already ready (no attribute change to observe): fall back to the time the poll saw it.
    const time = await page.evaluate(() => window.__v3ReadyAt ?? -performance.now())
    await context.close()
    return time
  }
  const samples = { off: [], on: [] }
  let polled = 0
  for (let i = 0; i < V3_WARMUP + V3_PAIRS; i++) {
    for (const side of ['off', 'on']) {
      const time = await timeToReady(side === 'on')
      if (time < 0) polled++
      if (i >= V3_WARMUP) samples[side].push(Math.abs(time))
    }
  }
  const sorted = list => [...list].sort((a, b) => a - b)
  const median = list => { const s = sorted(list), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
  const trimmedMean = list => { const s = sorted(list), cut = Math.floor(s.length / 5); const kept = s.slice(cut, s.length - cut); return kept.reduce((a, b) => a + b, 0) / kept.length }
  const ms = list => list.map(time => Math.round(time))
  console.log(`     V3 samples, ms, in run order after ${V3_WARMUP} warm-up pairs${polled ? ` (${polled} loads timed by the poll)` : ''}:`)
  console.log(`       off ${ms(samples.off).join(' ')}`)
  console.log(`       on  ${ms(samples.on).join(' ')}`)
  const on = median(samples.on), off = median(samples.off)
  const ratio = on / off
  // The gap in ms is printed beside the ratio: the switch's cost looks nearly constant, so the ratio moves with the runner's speed.
  const gap = on - off, pairedGap = median(samples.on.map((time, i) => time - samples.off[i]))
  console.log(`     V3 medians on ${Math.round(on)} ms, off ${Math.round(off)} ms, gap ${Math.round(gap)} ms (median of pair differences ${Math.round(pairedGap)} ms), ×${ratio.toFixed(3)}; trimmed means (20 %) ×${(trimmedMean(samples.on) / trimmedMean(samples.off)).toFixed(3)}`)
  // Owner ruling 9 Dec 2026: slower load is accepted while the design is finished; the trimming pass afterwards brings
  // it back under ×1.10 and turns enforcement on again (V3_ENFORCE=1). Until then V3 reports, it does not fail the run.
  const v3Label = `V3: navigation start → data-reader-ready, switch on ≤ switch off × 1.10 (median of ${V3_PAIRS} interleaved pairs)`
  const v3Detail = { onMs: Math.round(on), offMs: Math.round(off), gapMs: Math.round(gap), ratio: Math.round(ratio * 1000) / 1000 }
  if (process.env.V3_ENFORCE === '1') ok(v3Label, on <= off * 1.10, v3Detail)
  else console.log(`  ${on <= off * 1.10 ? 'PASS' : 'OVER (report only, owner ruling 9 Dec 2026)'} ${v3Label} ${JSON.stringify(v3Detail)}`)
}
{
  // The initial's box is reserved before its drawing arrives: the opening is laid out with the drawing's square.
  const spread = LAYOUTS[0]
  const { context, page } = await open(spread)
  const box = await page.evaluate(() => {
    const initial = document.querySelector('[data-testid="nr-initial"]')
    const r = initial?.getBoundingClientRect()
    // 71 px, × 1.1 on a window at least 860 px high (DESIGN-RULES 2.9a; owner ruling 9 Dec 2026, owner round 1).
    const side = 71 * (window.innerHeight >= 860 ? 1.1 : 1)
    return r ? { width: r.width, height: r.height, side, drawn: !!initial.querySelector('svg') } : null
  })
  ok('V9: the initial stands in its square on the spread (71 px, × 1.1 on a window at least 860 px high), drawn', !!box && Math.abs(box.width - box.side) < 1 && Math.abs(box.height - box.side) < 1 && box.drawn, box)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
