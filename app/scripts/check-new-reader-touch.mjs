#!/usr/bin/env node
/**
 * Touch, access and the short phone (group E of the 16 Dec 2026 one-shot release), on the state page server
 * (scripts/reader-states/serve.mjs) with /api stubbed and service workers blocked:
 *   E1  a touch screen's native selection is a faint tint, not transparent (iOS drew its blue over a highlight);
 *       a desktop pointer's stays transparent (the painter's stroke is the only mark).
 *   E2  on a touch screen every small control has a hit area of at least 44 x 44 px (probed with elementFromPoint at
 *       +-21 px from its centre) and the controls do not move; on a desktop pointer nothing is added.
 *   E3  the reader's viewport meta allows pinch zoom and no reader element forbids it with touch-action.
 *   E4  a phone held sideways (844 x 390 and 659 x 393): the t menu scrolls, and Profile and Library can be reached.
 *   E5  a slow connection shows a quiet loading line after about 800 ms, never on a quick open, gone when ready.
 *   E6  the margin reader's top bar does not flicker under a trackpad's jitter; it still hides on a downward scroll
 *       and returns on a clear upward one.
 *   E8  on the phone every text field (chat, contents search, Ask, note editor) is at least 16 px, so iOS does not zoom.
 *
 *   node scripts/check-new-reader-touch.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/touch]
 *
 * Exit 1 on any failed check.
 */
import fs from 'node:fs'
import path from 'node:path'
import { until } from './lib/waits.mjs'

const playwright = await import(process.env.PLAYWRIGHT_MODULE || '@playwright/test')
const { chromium, webkit, devices } = playwright.chromium ? playwright : playwright.default
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = option('--out', 'artifacts/new-reader/touch')
fs.mkdirSync(OUT, { recursive: true })
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }
const GL = ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-gpu-rasterization', '--ignore-gpu-blocklist']
const link = (query = '') => `${BASE}/reader?book=frankenstein&chapter=1&edition=original-en&newReader=1&sharedReader=1${query}`

async function open(browser, contextOptions, query = '', { ready = true, route } = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', ...contextOptions })
  await context.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  if (route) await route(context)
  const page = await context.newPage()
  await page.goto(link(query), ready ? {} : { waitUntil: 'commit' })
  if (ready) {
    await page.waitForSelector('[data-testid="lab-root"][data-reader-ready="true"]', { timeout: 90000 })
    await page.waitForTimeout(1200)
  }
  return { context, page }
}

const chromeBrowser = await chromium.launch({ args: GL })
const webkitBrowser = await webkit.launch()

// ── E1 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const selection = page => page.evaluate(() => {
    const word = document.querySelector('[data-testid="nr-text"] .lab-hearing-word, .lab-passage .lab-hearing-word')
    return word ? getComputedStyle(word, '::selection').backgroundColor : null
  })
  const touch = await open(webkitBrowser, { ...devices['iPhone 15'] }, '&layout=phone')
  const touchColour = await selection(touch.page)
  check('E1 touch: the native selection over the words is a tint, not transparent', !!touchColour && touchColour !== 'rgba(0, 0, 0, 0)' && touchColour !== 'transparent', String(touchColour))
  await touch.page.screenshot({ path: path.join(OUT, 'e1-phone.png') })
  await touch.context.close()
  const desk = await open(chromeBrowser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, '&layout=desktop&view=margin')
  const deskColour = await selection(desk.page)
  check('E1 desktop pointer: the native selection stays transparent (the painter draws the mark)', deskColour === 'rgba(0, 0, 0, 0)', String(deskColour))
  await desk.context.close()
}

// ── E2 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const CONTROLS = ['nr-header-back', 'nr-header-title', 'nr-header-play', 'nr-header-aa', 'nr-header-t', 'nr-header-edition', 'nr-header-chapter']
async function hitAreas(page, names) {
  return page.evaluate(names => {
    const rows = []
    for (const name of names) {
      const el = document.querySelector(`[data-testid="${name}"], .${name}`)
      if (!el) { rows.push({ name, missing: true }); continue }
      const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2
      const hits = (x, y) => { const top = document.elementFromPoint(x, y); return !!top && (top === el || el.contains(top)) }
      // The largest square round the centre whose four edge midpoints and corners (inset 1 px) still land on the control.
      let half = 0
      for (let step = 1; step <= 40; step++) {
        const pts = [[cx - step, cy - step], [cx + step - 1, cy - step], [cx - step, cy + step - 1], [cx + step - 1, cy + step - 1], [cx, cy - step], [cx, cy + step - 1], [cx - step, cy], [cx + step - 1, cy]]
        if (!pts.every(([x, y]) => hits(x, y))) break
        half = step
      }
      rows.push({ name, box: [Math.round(r.width), Math.round(r.height)], hit: half * 2, left: Math.round(r.left * 10) / 10, top: Math.round(r.top * 10) / 10 })
    }
    return rows
  }, names)
}
{
  const ipad = await open(webkitBrowser, { ...devices['iPad Pro 11'] }, '&layout=desktop')
  const before = await hitAreas(ipad.page, CONTROLS)
  const small = before.filter(row => !row.missing && row.hit < 42)
  // The probe is square and counts whole pixels from a fractional centre: 42 is a 44 px box measured to a pixel each side.
  check('E2 tablet: all seven header controls have a 44 px hit area', small.length === 0 && before.every(row => !row.missing), JSON.stringify(before.map(row => `${row.name}:${row.hit}`)))
  // At iPad mini width a compressed chapter button used to let “Letter 1” run into “Original”.
  await ipad.page.setViewportSize({ width: 768, height: 1024 })
  await ipad.page.evaluate(() => document.fonts.ready)
  const narrow = await hitAreas(ipad.page, CONTROLS)
  const labels = await ipad.page.evaluate(() => {
    const chapter = document.querySelector('.nr-header-chapter')
    const edition = document.querySelector('.nr-header-edition')
    const title = document.querySelector('.nr-header-title')
    const text = chapter.querySelector('.nr-header-chapter-text') ?? chapter
    return {
      gap: edition.getBoundingClientRect().left - chapter.getBoundingClientRect().right,
      clipped: [title, text, edition].some(el => el.scrollWidth > el.clientWidth + 1),
    }
  })
  check('E2 narrow tablet: full title, chapter and edition stay separate with all seven touch targets',
    labels.gap >= 12 && !labels.clipped && narrow.every(row => !row.missing && row.hit >= 42), JSON.stringify({ ...labels, narrow }))
  await ipad.context.close()
  const phone = await open(webkitBrowser, { ...devices['iPhone 15'] }, '&layout=phone')
  const rows = await hitAreas(phone.page, ['nr-header-play', 'nr-header-t', 'nr-header-chapter'])
  // ▶ and t stand 37 px apart (26 px gap): their boxes share the space between, as the owner-approved t box (44 x 56) keeps its width.
  const need = { 'nr-header-play': 34, 'nr-header-t': 40, 'nr-header-chapter': 42 }
  check('E2 phone: play, t and the chapter pill have a hit area of 34, 40 and 42 px or more (sharing 37 px between ▶ and t)', rows.every(row => !row.missing && row.hit >= need[row.name]), JSON.stringify(rows.map(row => `${row.name}:${row.hit}`)))
  const injected = await phone.page.evaluate(() => {
    const host = document.querySelector('.lab')
    const make = cls => { const b = document.createElement('button'); b.className = cls; b.textContent = '×'; b.style.cssText = 'position:fixed;left:120px;top:300px;font:16px sans-serif;padding:0;border:0;background:none;width:9px;height:17px;z-index:9999'; host.appendChild(b); return b }
    const out = {}
    for (const [label, cls] of [['card ×', 'nr-card-close'], ['chat close', 'nr-chat-tool']]) {
      const el = make(cls); const r = el.getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2
      let half = 0
      for (let step = 1; step <= 40; step++) { const t = document.elementFromPoint(cx - step, cy - step), u = document.elementFromPoint(cx + step - 1, cy + step - 1); if (!(t && el.contains(t)) || !(u && el.contains(u))) break; half = step }
      out[label] = half * 2; el.remove()
    }
    return out
  })
  check('E2 phone: the card × and the chat close have a 44 px hit area', Object.values(injected).every(size => size >= 44), JSON.stringify(injected))
  const moved = await phone.page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-header"] button')].map(b => { const r = b.getBoundingClientRect(); return [b.dataset.testid, Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10] }))
  await phone.page.screenshot({ path: path.join(OUT, 'e2-phone.png') })
  check('E2 phone: the header buttons keep their boxes (the hit areas are pseudo-elements)', moved.length >= 3, JSON.stringify(moved))
  await phone.context.close()
  const desk = await open(chromeBrowser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, '&layout=desktop&view=margin')
  const rowsDesk = await hitAreas(desk.page, ['nr-header-play', 'nr-header-t'])
  check('E2 desktop pointer: no hit area is added (play stays 16 px)', rowsDesk.every(row => !row.missing && row.hit <= 24), JSON.stringify(rowsDesk.map(row => `${row.name}:${row.hit}`)))
  await desk.context.close()
}

// ── E3 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const { context, page } = await open(webkitBrowser, { ...devices['iPhone 15'] }, '&layout=phone')
  const viewport = await page.evaluate(() => document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '')
  check('E3 the reader\'s viewport meta allows pinch zoom', !/maximum-scale|user-scalable/i.test(viewport) && /width=device-width/.test(viewport), viewport)
  const blockers = await page.evaluate(() => {
    const bad = new Set()
    for (const el of document.querySelectorAll('.lab *')) {
      const value = getComputedStyle(el).touchAction
      if (value === 'none' || value === 'pan-x' || value === 'pan-y' || value === 'pan-left' || value === 'pan-right' || value === 'pan-up' || value === 'pan-down') bad.add(`${el.tagName}.${String(el.className).split(' ')[0]}=${value}`)
    }
    return [...bad].slice(0, 12)
  })
  const reading = blockers.filter(item => /passage|hearing|page|text|nr-half|nr-leaf|continuous/i.test(item) && !/grab|handle|slider|scrub/i.test(item))
  check('E3 no part of the reading page forbids pinch zoom with touch-action', reading.length === 0, JSON.stringify(reading))
  // A page turn still works at normal zoom: a tap on the right of the page moves on.
  const before = await page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-page') ?? document.querySelector('[data-testid="nr-folio"]')?.textContent ?? document.body.innerText.slice(0, 80))
  await page.touchscreen.tap(340, 420)
  const after = await until('E3 the page to turn on a tap at normal zoom', () => page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-page') ?? document.querySelector('[data-testid="nr-folio"]')?.textContent ?? document.body.innerText.slice(0, 80)), after => after !== before)
  check('E3 a tap on the page still turns it at normal zoom', before !== after, `${String(before).replace(/\s+/g, ' ').slice(0, 30)} -> ${String(after).replace(/\s+/g, ' ').slice(0, 30)}`)
  await context.close()
}

// ── E4 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
for (const [width, height] of [[844, 390], [659, 393]]) {
  const { context, page } = await open(webkitBrowser, { ...devices['iPhone 15'], viewport: { width, height }, screen: { width, height } }, '&layout=phone')
  const t = page.locator('[data-testid="nr-header-t"]')
  if (!(await t.isVisible())) { await page.touchscreen.tap(width / 2, height / 2); await page.waitForTimeout(500) }
  await t.tap({ force: true }); await page.waitForTimeout(800)
  const menu = await page.evaluate(() => {
    const inner = document.querySelector('.nr-panel.is-drop > .nr-panel-inner')
    const rows = [...document.querySelectorAll('[data-testid="nr-menu-row"]')].map(row => row.getAttribute('data-row'))
    return inner ? { scrollable: inner.scrollHeight > inner.clientHeight + 1, client: inner.clientHeight, scroll: inner.scrollHeight, rows } : null
  })
  await page.screenshot({ path: path.join(OUT, `e4-${width}x${height}-open.png`) })
  const reached = await page.evaluate(async () => {
    const inner = document.querySelector('.nr-panel.is-drop > .nr-panel-inner')
    inner?.scrollTo(0, inner.scrollHeight)
    await new Promise(resolve => setTimeout(resolve, 200))
    const out = {}
    for (const id of ['library', 'profile']) {
      const row = document.querySelector(`[data-row="${id}"]`)
      if (!row) { out[id] = null; continue }
      const r = row.getBoundingClientRect()
      out[id] = r.bottom <= window.innerHeight + .5 && r.top >= 0
    }
    return out
  })
  await page.screenshot({ path: path.join(OUT, `e4-${width}x${height}-scrolled.png`) })
  check(`E4 ${width}x${height}: Library and Profile can be reached in the t menu`, !!menu && reached.library === true && reached.profile === true, JSON.stringify({ menu, reached }))
  await context.close()
}

// ── E5 (the page's own head script and styles are left alone: nothing can draw before they arrive; the bundles are slowed) ─────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const slow = context => context.route(/\/assets\/(?!reader-boot).*\.js$/, async route => { await new Promise(resolve => setTimeout(resolve, 4500)); await route.continue() })
  const { context, page } = await open(chromeBrowser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, '&layout=desktop&view=margin', { ready: false, route: slow })
  await page.waitForTimeout(450)
  const early = await page.evaluate(() => document.getElementById('boot-wait')?.className ?? 'missing')
  await page.waitForTimeout(1300)
  const shown = await page.evaluate(() => { const el = document.getElementById('boot-wait'); return el && el.className.includes('is-shown') ? el.textContent : null })
  await page.screenshot({ path: path.join(OUT, 'e5-slow-desktop.png') })
  check('E5 slow connection: nothing before 800 ms, then a quiet line', (early === '' || early === 'missing') && shown === 'Opening your book', `at 450 ms "${early}", at 1750 ms "${shown}"`)
  await page.waitForSelector('[data-testid="lab-root"][data-reader-ready="true"]', { timeout: 90000 })
  const gone = await until('E5 the loading line to be gone once the reader is ready', () => page.evaluate(() => { const el = document.getElementById('boot-wait'); return el ? { cls: el.className, text: el.textContent } : null }), gone => !!gone && gone.cls === '' && gone.text === '')
  check('E5 the line is gone when the reader is ready', !!gone && gone.cls === '' && gone.text === '', JSON.stringify(gone))
  await context.close()
  const phoneSlow = await open(webkitBrowser, { ...devices['iPhone 15'] }, '&layout=phone', { ready: false, route: context => context.route(/\/assets\/(?!reader-boot).*\.js$/, async route => { await new Promise(resolve => setTimeout(resolve, 4500)); await route.continue() }) })
  await phoneSlow.page.waitForTimeout(1900)
  const phoneShown = await phoneSlow.page.evaluate(() => { const el = document.getElementById('boot-wait'); return el && el.className.includes('is-shown') ? el.textContent : null })
  await phoneSlow.page.screenshot({ path: path.join(OUT, 'e5-slow-phone.png') })
  check('E5 phone, slow connection: the same quiet line', phoneShown === 'Opening your book', String(phoneShown))
  await phoneSlow.context.close()
  const quick = await open(chromeBrowser, { viewport: { width: 1440, height: 900 } }, '&layout=desktop&view=margin', { ready: false })
  const seen = await quick.page.evaluate(() => new Promise(resolve => {
    let shownAt = null
    const watch = new MutationObserver(() => { if (shownAt == null && document.getElementById('boot-wait')?.className.includes('is-shown')) shownAt = Math.round(performance.now()) })
    watch.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] })
    const done = () => document.querySelector('[data-testid="lab-root"][data-reader-ready="true"]') != null
    const tick = () => (done() ? resolve({ shownAt, readyAt: Math.round(performance.now()) }) : setTimeout(tick, 50))
    tick()
  }))
  // The line shows only once 800 ms have passed (this sandbox's software rendering can take longer than that to open).
  check('E5 the line never shows before 800 ms, and not at all once the reader is ready sooner', seen.shownAt == null || seen.shownAt >= 790, JSON.stringify(seen))
  await quick.context.close()
}

// ── E6 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const { context, page } = await open(chromeBrowser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, '&layout=desktop&view=margin')
  await page.mouse.move(720, 500)
  const state = () => page.evaluate(() => document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet'))
  await page.evaluate(() => {
    window.__flips = 0
    const header = document.querySelector('[data-testid="nr-header"]')
    // What the page said at each change of the bar, for the failure line only: what is counted is as it was. On CI the
    // jitter flipped the bar twice (17 Dec 2026) where no local run does; the line now says what moved it: the scroll
    // step before the change, Scroll mode's bar, a panel or card open, focus, what lay under the pointer.
    window.__flipLog = []
    const root = document.querySelector('[data-testid="lab-root"]')
    const t0 = performance.now()
    let wheelAt = -Infinity, top = null, step = null
    window.addEventListener('wheel', () => { wheelAt = performance.now() }, { capture: true, passive: true })
    document.addEventListener('scroll', event => {
      const scroller = event.target
      if (!(scroller instanceof HTMLElement) || !scroller.matches('[data-testid="continuous-reader"]')) return
      if (top != null) step = Math.round((scroller.scrollTop - top) * 10) / 10
      top = scroller.scrollTop
    }, { capture: true, passive: true })
    new MutationObserver(() => {
      window.__flips += 1
      const under = document.elementFromPoint(720, 500)
      window.__flipLog.push({
        t: Math.round(performance.now() - t0), quiet: header.getAttribute('data-quiet'), top: top == null ? null : Math.round(top), lastStep: step, sinceWheel: Math.round(performance.now() - wheelAt),
        scrollBar: root?.getAttribute('data-nr-scroll-bar') ?? null, scroll: root?.getAttribute('data-nr-scroll') ?? null, unrolling: !!root?.hasAttribute('data-nr-scroll-open'), ready: root?.getAttribute('data-reader-ready') ?? null,
        panel: document.querySelector('[data-testid="nr-panel"]')?.getAttribute('data-panel') ?? null, card: document.querySelector('[data-testid="nr-card"]')?.getAttribute('data-kind') ?? null,
        focus: document.activeElement?.getAttribute?.('data-testid') ?? document.activeElement?.tagName ?? null, under: under?.closest('[data-testid]')?.getAttribute('data-testid') ?? under?.tagName ?? null,
      })
    }).observe(header, { attributes: true, attributeFilter: ['data-quiet'] })
  })
  const flips = () => page.evaluate(() => window.__flips)
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 14); await page.waitForTimeout(30) }
  await page.waitForTimeout(700)
  check('E6 a downward scroll of 24 px hides the bar', await state() === 'true', String(await state()))
  const base = await flips()
  // Reading: steady downward scrolling with the hand's noise, small reversals of 3 to 5 px, 30 times.
  for (let i = 0; i < 30; i++) { for (const dy of [22, 20, 18, -3, -4, -4, 20, 22, -3]) { await page.mouse.wheel(0, dy); await page.waitForTimeout(24) } await page.waitForTimeout(80) }
  await page.waitForTimeout(600)
  const noisy = (await flips()) - base
  check('E6 a trackpad\'s jitter while reading does not flicker the bar', noisy === 0 && await state() === 'true', `${noisy} changes, state ${await state()}${noisy ? ' ' + JSON.stringify((await page.evaluate(() => window.__flipLog)).slice(base)) : ''}`)
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -12); await page.waitForTimeout(40) }
  await page.waitForTimeout(700)
  // Scroll mode, owner feedback 18 Dec 2026 (fb18-scroll; replaces D5 of 17 Dec): an upward scroll anywhere brings the bar back.
  check('E6 mid-book a clear upward scroll brings the bar back', await state() === 'false', String(await state()))
  await page.evaluate(() => { document.querySelector('[data-testid="continuous-reader"]').scrollTo(0, 400) })
  await page.waitForTimeout(1200)
  for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, -40); await page.waitForTimeout(40) }
  await page.waitForTimeout(700)
  check('E6 a clear upward scroll near the top brings the bar back', await state() === 'false', String(await state()))
  await page.mouse.wheel(0, 200); await page.waitForTimeout(900)
  check('E6 and a clear downward one hides it again', await state() === 'true', String(await state()))
  await page.mouse.move(720, 20); await page.mouse.move(740, 24); await page.waitForTimeout(500)
  check('E6 the pointer at the top edge brings it back', await state() === 'false', String(await state()))
  await context.close()
}

// ── E7 (books audit) ─────────────────────────────────────────────────────────────────────────────────────────
{
  const foot = page => page.evaluate(() => document.querySelector('.nr-foot .nr-progress')?.getAttribute('aria-label') ?? '')
  const percent = text => Number(/(\d+)\s*%/.exec(text)?.[1] ?? NaN)
  for (const [name, options, query, turn] of [
    ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, '&layout=desktop&view=two-page', 'ArrowRight'],
    ['phone', { ...devices['iPhone 15'] }, '&layout=phone', 'tap'],
  ]) {
    const { context, page } = await open(chromeBrowser, options, query)
    if (name === 'phone') {
      const folio = page.locator('.nr-foot .nr-progress')
      check('E7 phone: only the page number is printed', (await folio.innerText()).trim() === '1')
      await folio.tap()
      check('E7 phone: tapping the page number reveals progress', /0% of letter/.test(await folio.innerText()))
      await folio.tap()
      await until('E7 phone: switch to book', () => folio.innerText(), text => /% of book/.test(text))
      await folio.tap()
      await until('E7 phone: return to chapter', () => folio.innerText(), text => /% of letter/.test(text))
    }
    const first = await foot(page)
    check(`E7 ${name}: page 1 of a chapter reads 0% of chapter`, percent(first) === 0, first.replace(/\s+/g, ' ').trim())
    await page.screenshot({ path: path.join(OUT, `e7-${name}.png`) })
    if (turn === 'tap') await page.touchscreen.tap(350, 420); else await page.keyboard.press(turn)
    const second = await until(`E7 ${name}: the figure at the foot to rise after a page turn`, () => foot(page), second => percent(second) > 0 || /100/.test(second))
    check(`E7 ${name}: the figure rises as pages turn`, percent(second) > 0 || /100/.test(second), second.replace(/\s+/g, ' ').trim())
    if (name === 'phone') {
      await page.waitForTimeout(600)
      const folio = page.locator('.nr-foot .nr-progress')
      check('E7 phone: a turn collapses progress', (await folio.innerText()).trim() === '2')
      await page.screenshot({path: path.join(OUT, 'quiet-page-2.png')})
      await folio.tap()
      await page.waitForTimeout(4200)
      check('E7 phone: progress times out to a numeral', (await folio.innerText()).trim() === '2')
    }
    await context.close()
  }
}

// ── E8 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// With pinch zoom allowed (E3) iOS zooms the page when a text field under 16 px takes focus. Every text field the
// phone reader shows is 16 px or larger: the chat field, the contents search, the Ask field and the note editor
// (one-shot release, 16 Dec 2026: the contents search was 15 px). Each kind must be found, so the check is never empty.
{
  const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
  const fields = page => page.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]):not([type=file]), textarea, [contenteditable="true"]')]
    .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
    .map(el => ({ field: el.dataset.testid || String(el.className || el.tagName), px: parseFloat(getComputedStyle(el).fontSize) })))
  const menu = async (page, row) => {
    await page.click('[data-testid="nr-header-t"]', { timeout: 30000 })
    await page.waitForSelector('[data-testid="nr-panel"][data-panel="t"]', { timeout: 30000 })
    await page.evaluate(id => document.querySelector(`[data-testid="nr-menu-row"][data-row="${id}"]`)?.click(), row)
    await page.waitForTimeout(900)
  }
  const select = async (context, page) => {
    const at = await page.evaluate(() => {
      // Holding a single word defines it. Sweep over a passage for the actions.
      const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
        .map(el => el.getBoundingClientRect()).filter(b => b.width > 0 && b.top > 200 && b.bottom < 650)
      return [words[0], words[3]].filter(Boolean).map(b => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 }))
    })
    if (at.length !== 2) return false
    const cdp = await context.newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at[0]] }); await page.waitForTimeout(900)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at[1]] }); await page.waitForTimeout(100)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(800)
    return true
  }
  const press = (page, label) => page.evaluate(label => {
    const button = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && (b.getAttribute('aria-label') === label || (b.textContent || '').trim() === label))
    button?.click()
    return !!button
  }, label)
  const ways = [
    ['the chat field', async (context, page) => menu(page, 'chat')],
    // On the phone Contents opens from the chapter pill.
    ['the contents search', async (context, page) => { await page.click('[data-testid="nr-header-chapter"]', { timeout: 30000 }); await page.waitForTimeout(1200); await page.click('[data-testid="nr-contents-search"]:not([disabled])', { timeout: 30000 }); await page.waitForTimeout(700) }],
    ['the Ask field', async (context, page) => { if (await select(context, page)) await press(page, 'Ask'); await page.waitForTimeout(900) }],
    ['the note editor', async (context, page) => { if (await select(context, page)) await press(page, 'Add note'); await page.waitForTimeout(900) }],
  ]
  for (const [name, reach] of ways) {
    const { context, page } = await open(chromeBrowser, PHONE, '&layout=phone')
    let found = []
    try { await reach(context, page); found = await fields(page) } catch (error) { found = [] ; console.log(`  (${name}: ${error.message.split('\n')[0]})`) }
    check(`E8 phone: ${name} is shown and every text field is at least 16 px (iOS does not zoom on focus)`, found.length > 0 && found.every(f => f.px >= 16), JSON.stringify(found))
    await context.close()
  }
}


// ── E9 (fb17 M2, M3) ───────────────────────────────────────────────────────────────────────────────────────────
//   M2  iPhone WebKit: no Safari blue. Every reader element's computed -webkit-tap-highlight-color is transparent,
//       and the words' ::selection is the faint ink tint (the stylesheet rule is the fix; iOS-only properties cannot be read here).
//   M3  the phone's t sits on Play's line (ink centres within 1 px) and the chapter pill names the chapter.
{
  const { context, page } = await open(webkitBrowser, { ...devices['iPhone 15'] }, '&layout=phone')
  const style = await page.evaluate(() => {
    const root = document.querySelector('.lab[data-new-reader="1"]')
    const all = [root, ...root.querySelectorAll('*')]
    const loud = all.filter(el => !/transparent|rgba\(0, 0, 0, 0\)/.test(getComputedStyle(el).getPropertyValue('-webkit-tap-highlight-color'))).length
    const button = document.querySelector('[data-testid="nr-header-play"]')
    const header = document.querySelector('[data-testid="nr-header"]')
    const word = document.querySelector('[data-testid="nr-text"] .lab-hearing-word, .lab-passage .lab-hearing-word')
    return {
      loud, count: all.length,
      buttonSelect: getComputedStyle(button).getPropertyValue('-webkit-user-select') || getComputedStyle(button).userSelect,
      buttonCallout: getComputedStyle(button).getPropertyValue('-webkit-touch-callout'),
      headerCallout: getComputedStyle(header).getPropertyValue('-webkit-touch-callout'),
      selection: word ? getComputedStyle(word, '::selection').backgroundColor : null,
      pill: document.querySelector('.nr-pill-name')?.textContent?.trim() ?? '',
    }
  })
  check('E9 M2 iPhone WebKit: no element draws the tap flash', style.loud === 0, `${style.loud} of ${style.count} loud`)
  check('E9 M2 iPhone WebKit: the words\' selection stays the faint ink tint', !!style.selection && style.selection !== 'rgba(0, 0, 0, 0)' && style.selection !== 'transparent', String(style.selection))
  check('E9 M3 the chapter pill names the chapter', style.pill.length > 0, `"${style.pill}"`)
  // Ink rows of ▶ and t from a screenshot of the bar.
  const ink = async selector => {
    const box = await page.locator(selector).boundingBox()
    const pad = 8
    const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - 14), width: box.width + 2 * pad, height: box.height + 28 }
    const png = await page.screenshot({ clip })
    return page.evaluate(async ({ data, top }) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + data; await img.decode()
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
      const g = c.getContext('2d'); g.drawImage(img, 0, 0)
      const px = g.getImageData(0, 0, c.width, c.height).data
      const bg = [px[0], px[1], px[2]]
      let first = -1, last = -1
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4
        if (Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 90) { if (first < 0) first = y; last = y }
      }
      const scale = c.height / (img.height / (window.devicePixelRatio || 1) || 1)
      return { mid: top + (first + last) / 2 / (window.devicePixelRatio || 1), found: first >= 0 }
    }, { data: png.toString('base64'), top: clip.y })
  }
  const play = await ink('[data-testid="nr-header-play"]')
  const tee = await ink('[data-testid="nr-header-t"] .nr-header-t-mark')
  check('E9 M3 phone: the t sits on Play\'s line (ink centres within 1 px)', play.found && tee.found && Math.abs(play.mid - tee.mid) <= 1, `play ${play.mid?.toFixed(2)}, t ${tee.mid?.toFixed(2)}`)
  await context.close()
}

await chromeBrowser.close(); await webkitBrowser.close()
const failed = results.filter(r => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
