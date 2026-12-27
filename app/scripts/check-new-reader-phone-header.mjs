#!/usr/bin/env node
/**
 * The phone's top bar puts the chapter first (owner ruling, Anders, 11 Dec 2026, on Notes from Underground, where the
 * bar read "Notes from Underground · Part…": "more 'Notes From...' and then more space for chapter"; DESIGN-RULES.md
 * 7.1, 5.4, 9.2a-phone). The order and the type stay, title · pill; the title is the part that gives way, cut with "…".
 *
 * On the state page server (scripts/reader-states/serve.mjs) with the built books and /api stubbed, in Chromium with
 * the iPhone's viewport and touch, at 390 × 844, 360 × 780, 340 × 740 and 308 × 667 (Anders's iPhone in Safari; owner ruling 11 Dec
 * 2026: the title may go down to "Notes…" so the chapter stays whole lit), Notes from Underground, Part 1, chapter 1:
 *   1. lit (the bar as the reader opens), quiet (after a page turn) and lit again (a press on the quiet bar), the pill
 *      reads "Part 1, Chapter 1" whole, and the title is cut (its text wider than its box) in the text itself, with no
 *      space or stop before its "…" (never the browser's "Notes …");
 *   2. nothing overlaps: title, dot and pill stand in that order, the pill's words end before ▶ (lit) or the bar's
 *      right margin (quiet), and the page does not scroll sideways;
 *   3. the bar does not jump: the title and the chapter's words start where they stood, lit and quiet;
 * and at 390, lit and quiet, 1 Corinthians 13 reads whole, and Candide 29's long name keeps its number ("29 · …") and
 * reads at least as far quiet as lit, without moving;
 *   4. what drops from the bar stands clear of it, on a phone and on an upright tablet, whose bar is drawn 1.5×: every
 *      button of Contents and the t menu that is on screen takes its own tap (on a tablet Search and Close lay under
 *      the bar, 27 Dec 2026).
 *
 *   node scripts/check-new-reader-phone-header.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/phone-header]
 *
 * Exit 1 on any failed check.
 */
import fs from 'node:fs'
import path from 'node:path'

const playwright = await import(process.env.PLAYWRIGHT_MODULE || '@playwright/test')
const { chromium } = playwright.chromium ? playwright : playwright.default
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = option('--out', 'artifacts/new-reader/phone-header')
fs.mkdirSync(OUT, { recursive: true })
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }

const link = (book, chapter, edition) => `${BASE}/reader?book=${book}&chapter=${chapter}&edition=${edition}&newReader=1&sharedReader=1`

/** The bar's parts as they stand: boxes in CSS px, the pill's words, whether the title is cut. */
async function bar(page) {
  return page.evaluate(() => {
    const header = document.querySelector('[data-testid="nr-header"]')
    const box = element => { if (!element) return null; const r = element.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width } }
    const title = header?.querySelector('[data-testid="nr-header-title"]')
    const label = header?.querySelector('.nr-pill-label')
    const shown = title?.getAttribute('data-shown') ?? title?.textContent ?? ''
    const canvas = document.createElement('canvas').getContext('2d')
    if (canvas && title) canvas.font = getComputedStyle(title).font
    // A subpixel overflow can trigger a CSS ellipsis while textContent and integer scrollWidth still look right.
    const name = label?.querySelector('.nr-pill-name')
    const range = document.createRange()
    if (name) range.selectNodeContents(name)
    const play = header?.querySelector('[data-testid="nr-header-play"]')
    const t = header?.querySelector('[data-testid="nr-header-t"]')
    const firstIcon = [play, t].filter(Boolean).map(box).sort((a, b) => a.left - b.left)[0] ?? null
    return {
      quiet: header?.getAttribute('data-quiet') === 'true',
      label: label?.textContent?.trim() ?? null,
      titleText: title?.textContent ?? null,
      titleCut: title ? title.scrollWidth > title.clientWidth + .5 : false,
      // What the reader sees: the cut NrHeader draws (data-shown), or the whole title.
      titleShown: title ? shown : null,
      titleFits: !!title && !!canvas && canvas.measureText(shown).width <= title.getBoundingClientRect().width,
      title: box(title),
      dot: box(header?.querySelector('[data-testid="nr-header-sep"]')),
      words: box(label),
      textFits: !!name && range.getBoundingClientRect().width <= name.getBoundingClientRect().width + .1,
      icon: firstIcon,
      window: window.innerWidth,
      scroll: document.documentElement.scrollWidth,
    }
  })
}

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
try {
  for (const [width, height] of [[390, 844], [360, 780], [340, 740], [308, 667]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
    await context.route('**/api/**', route => route.fulfill({ status: 404, body: '' }))
    const page = await context.newPage()
    await page.goto(link('notes-from-underground', 1, 'original-en'))
    await page.waitForSelector('[data-testid="nr-header"] .nr-pill-label', { timeout: 90000 })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1500)
    const states = {}
    states.lit = await bar(page)
    await page.mouse.click(width - 30, Math.round(height * .6))
    await page.waitForFunction(() => document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet') === 'true', null, { timeout: 15000 })
    await page.waitForTimeout(600)
    states.quiet = await bar(page)
    await page.screenshot({ path: path.join(OUT, `nfu-${width}-quiet.png`) })
    await page.mouse.click(Math.round(width / 2), 20)
    await page.waitForFunction(() => document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet') === 'false', null, { timeout: 15000 })
    await page.waitForTimeout(600)
    states.relit = await bar(page)
    await page.screenshot({ path: path.join(OUT, `nfu-${width}-lit.png`) })
    for (const [name, s] of Object.entries(states)) {
      const at = `${width}px ${name}`
      check(`${at}: the pill reads "Part 1, Chapter 1" whole`, s.label === 'Part 1, Chapter 1', `"${s.label}"`)
      check(`${at}: no CSS ellipsis clips the chapter name`, s.textFits)
      check(`${at}: the title gives way, cut with "…"`, s.titleText === 'Notes from Underground' && s.titleCut && /…$/.test(s.titleShown ?? ''), `"${s.titleShown}", ${s.title?.width.toFixed(1)}px`)
      check(`${at}: no space or stop before the title's "…"`, !/[\s,;:.·—–-]…$/u.test(s.titleShown ?? ''), `"${s.titleShown}"`)
      const ordered = s.title && s.dot && s.words && s.title.right <= s.dot.left + .5 && s.dot.right <= s.words.left + .5
      check(`${at}: title, dot and chapter stand in order without overlap`, !!ordered, JSON.stringify({ title: s.title, dot: s.dot, words: s.words }))
      const end = s.quiet ? s.window - 22 : (s.icon?.left ?? s.window - 22)
      check(`${at}: the chapter's words end before ${s.quiet ? 'the bar\'s margin' : '▶'}`, !!s.words && s.words.right <= end + .5, `${s.words?.right.toFixed(1)} ≤ ${end.toFixed(1)}`)
      check(`${at}: the page does not scroll sideways`, s.scroll <= s.window, `${s.scroll} ≤ ${s.window}`)
    }
    const still = ['quiet', 'relit'].every(name => Math.abs(states[name].title.left - states.lit.title.left) < .5 && Math.abs(states[name].words.left - states.lit.words.left) < 1.5)
    check(`${width}px: the bar does not jump between lit and quiet`, still, ['lit', 'quiet', 'relit'].map(n => `${n} ${states[n].title.left.toFixed(1)}/${states[n].words.left.toFixed(1)}`).join(', '))
    await context.close()
  }
  // The full first meaningful word must fit in the rendered box, not just
  // in data-shown. At 390 px the pill used to leave “Enqu” without its ellipsis.
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
    await context.route('**/api/**', route => route.fulfill({ status: 404, body: '' }))
    const page = await context.newPage()
    await page.goto(link('hume-enquiry', 1, 'original-en'))
    await page.waitForSelector('[data-testid="nr-header"] .nr-pill-label', { timeout: 90000 })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1500)
    const lit = await bar(page)
    await page.screenshot({ path: path.join(OUT, `enquiry-${width}-lit.png`) })
    await page.mouse.click(width - 30, Math.round(height * .6))
    await page.waitForFunction(() => document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet') === 'true', null, { timeout: 15000 })
    await page.waitForTimeout(600)
    const quiet = await bar(page)
    for (const state of [lit, quiet]) {
      const at = `${width}px ${state.quiet ? 'quiet' : 'lit'}`
      check(`${at}: Enquiry and the ellipsis fit in the title`, state.titleFits && /^Enquiry\b.*…$/.test(state.titleShown), JSON.stringify(state))
      check(`${at}: the chapter keeps its number and fits beside the title`, /^1 · Section\b/.test(state.label) && state.textFits &&
        state.title.right <= state.dot.left + .5 && state.dot.right <= state.words.left + .5 &&
        state.words.right <= (state.quiet ? width - 22 : state.icon.left) + .5 && state.scroll <= width, JSON.stringify(state))
    }
    check(`${width}px: Enquiry and its chapter stay put on a turn`, Math.abs(quiet.words.left - lit.words.left) < 1.5 && quiet.titleShown === lit.titleShown)
    await context.close()
  }
  for (const [book, chapter, edition, expect, name] of [
    ['bible', 1075, 'kjv-en', label => label === '1 Corinthians 13', '1 Corinthians 13 reads whole'],
    ['candide', 29, 'original-en', label => /^29 · How Candide\b/.test(label ?? ''), 'Candide 29 keeps its number and leads with its name'],
  ]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
    await context.route('**/api/**', route => route.fulfill({ status: 404, body: '' }))
    const page = await context.newPage()
    await page.goto(link(book, chapter, edition))
    await page.waitForSelector('[data-testid="nr-header"] .nr-pill-label', { timeout: 90000 })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1500)
    const s = await bar(page)
    check(`390px lit: ${name}`, expect(s.label), `"${s.label}"`)
    check(`390px lit: ${book}'s chapter words end before ▶`, !!s.words && !!s.icon && s.words.right <= s.icon.left + .5)
    await page.screenshot({ path: path.join(OUT, `${book}-390-lit.png`) })
    await page.mouse.click(360, 506)
    await page.waitForFunction(() => document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet') === 'true', null, { timeout: 15000 })
    await page.waitForTimeout(600)
    const q = await bar(page)
    check(`390px quiet: ${name}; the name reads at least as far as lit`, expect(q.label) && (q.label ?? '').length >= (s.label ?? '').length, `"${q.label}"`)
    check(`390px quiet: ${book}'s title and chapter stand where they stood lit`, Math.abs(q.title.left - s.title.left) < .5 && Math.abs(q.words.left - s.words.left) < 1.5)
    check(`390px quiet: ${book}'s chapter words end inside the bar, no sideways scroll`, q.words.right <= q.window - 22 + .5 && q.scroll <= q.window, `${q.words.right.toFixed(1)}, scroll ${q.scroll}`)
    await page.screenshot({ path: path.join(OUT, `${book}-390-quiet.png`) })
    await context.close()
  }
  for (const [width, height] of [[390, 844], [768, 1024], [820, 1180]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
    await context.route('**/api/**', route => route.fulfill({ status: 404, body: '' }))
    const page = await context.newPage()
    for (const [what, control] of [['Contents', '.nr-header-pill'], ['the t menu', '[data-testid="nr-header-t"]']]) {
      await page.goto(link('moby-dick', 4, 'original-en'))
      await page.waitForSelector('.lab[data-reader-ready="true"][data-nr-layout="phone"] [data-testid="nr-header"]', { timeout: 90000 })
      await page.waitForTimeout(1200)
      await page.locator(`[data-testid="nr-header"] ${control}`).first().tap()
      await page.waitForSelector('.nr-panel.is-drop', { timeout: 15000 })
      await page.waitForTimeout(900)
      const drop = await page.evaluate(() => {
        const panel = document.querySelector('.nr-panel.is-drop'), bar = document.querySelector('[data-testid="nr-header"]')
        const shown = [...panel.querySelectorAll('button, a, input')].map(node => ({ node, box: node.getBoundingClientRect() }))
          .filter(({ box }) => box.width && box.height && box.top + box.height / 2 >= 0 && box.top + box.height / 2 < innerHeight)
        const covered = shown.filter(({ node, box }) => {
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
          return !(hit && (node.contains(hit) || hit.contains(node) && panel.contains(hit)))
        }).map(({ node }) => (node.getAttribute('aria-label') || node.textContent || '').trim().slice(0, 30))
        return { count: shown.length, covered, top: panel.getBoundingClientRect().top, bar: bar.getBoundingClientRect().bottom }
      })
      check(`${width}×${height}: ${what} starts under the bar`, Math.abs(drop.top - drop.bar) <= 2, `${drop.top.toFixed(1)}, bar to ${drop.bar.toFixed(1)}`)
      check(`${width}×${height}: every button of ${what} takes its own tap`, drop.count > 3 && !drop.covered.length, `${drop.count} buttons${drop.covered.length ? `, covered: ${drop.covered.join(' | ')}` : ''}`)
      await page.screenshot({ path: path.join(OUT, `drop-${what.replace(/\W+/g, '-')}-${width}.png`) })
    }
    await context.close()
  }
} finally {
  await browser.close()
}
const failed = results.filter(r => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
