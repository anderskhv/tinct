#!/usr/bin/env node
/**
 * The phone's last lines stay put through a page turn, and nothing below the page is another shade (owner, 11 Dec
 * 2026, iPhone Safari: "the last lines appearing and disappearing"; "bottom should be same color as the rest").
 *
 * On iOS Safari 100vh is the large viewport (toolbars retracted), taller than the window the reader sees. The phone's
 * text block was sized from 100vh, so every page was laid out a few lines too tall; the reader's after-paint check
 * then cut each page back as it landed, the slide (NrPageSlide) having already copied it whole: lines showed through
 * the turn and vanished as it ended, and the cut left blank lines at the foot. The emulators have 100vh equal to the
 * window, which is why check-new-reader-exact-turns.mjs and check-new-reader-phone-turn.mjs never saw it. Here the
 * browser's viewport is the large one (393 × 760) while the window and the visual viewport report the visible one
 * (393 × 659), as Safari does with both toolbars shown.
 *
 * For Romeo and Juliet 1.4 (EB Garamond, 1.0), Notes from Underground 1 and Moby-Dick 1, four turns forward and one
 * back, each turn:
 *   1. the slide's incoming page, halfway and at its last frame, shows exactly the lines of the page that settles;
 *   2. the page that settles is the page the map laid out: no after-paint cut (layout trace `paint-shrink`) on any page;
 *   3. its last line clears the foot (24 px above the bar, LAB_OVERFLOW_CLEAR_PX) and the text block ends inside the
 *      visible window.
 * Once more for Romeo and Juliet with the hidden layout 60 px taller than the page, so pages are cut as they land
 * (the after-paint correction for font rounding): 1 must hold all the same (the slide copies the new page after it).
 * Then, per theme (light, white, book, dark): the window below the shell (Safari's toolbar and the home indicator
 * stand there) and the shell's foot are the page's paper, pixel for pixel, and so is `theme-color`. Playwright cannot
 * set env(safe-area-inset-bottom); the band between the visible window and the large viewport is the inset's place.
 *
 * Built dist, every /api/ and every other host stubbed; headless. Engines: chromium, and webkit with
 * TINCT_PHONE_WEBKIT=1. Run: npm run build && node scripts/check-new-reader-phone-lastline.mjs [--out dir]
 */
import { chromium, devices, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, serveDist } from './lib/newReaderDist.mjs'

// With TINCT_ORIGIN (newReaderDist) this reaches the live site: its traffic is marked as ours.
const { markInternal } = createRequire(import.meta.url)('./lib/internalTraffic.cjs')

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const args = process.argv.slice(2)
const OUT = args.includes('--out') ? args[args.indexOf('--out') + 1] : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-phone-lastline: ${error.message}`); process.exit(2) })
const engines = [['chromium', chromium], ...(process.env.TINCT_PHONE_WEBKIT === '1' ? [['webkit', webkit]] : [])]
const LARGE = 760
const VISIBLE = 659
const CLEAR = 24
const BOOKS = [
  ['romeo-and-juliet', 5, { fontSize: 1.0, fontFamily: 'garamond' }],
  ['notes-from-underground', 1, {}],
  ['moby-dick', 1, {}],
]
// The after-paint cut is still the reader's last word on a page (font rounding): with the hidden layout made 60 px
// taller than the page, pages are cut as they land, and the slide must still show the page that stays.
const FORCED_CUTS = '.lab-native-page-measure { inset: 0 0 -60px 0 !important; height: auto !important; }'
const RUNS = [...BOOKS.map(([book, chapter, appearance]) => ({ book, chapter, appearance })),
  { book: 'romeo-and-juliet', chapter: 5, appearance: { fontSize: 1.0, fontFamily: 'garamond' }, css: FORCED_CUTS }]
const THEMES = ['light', 'white', 'book', 'dark']
const TURNS = ['next', 'next', 'next', 'next', 'previous']
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

async function phoneContext(browser, init) {
  const { defaultBrowserType: _ignored, ...phone } = devices['iPhone 13']
  const context = await browser.newContext({ ...phone, viewport: { width: 393, height: LARGE }, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    // Every /api/ answered here, as the local server answers it: nothing reaches a live API.
    if (url.origin === origin && url.pathname.startsWith('/api/')) return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ handoff, appearance, visible }) => {
    // Safari with both toolbars shown: the window and the visual viewport are the visible height; 100vh is not.
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => visible })
    if (window.VisualViewport) Object.defineProperty(VisualViewport.prototype, 'height', { configurable: true, get: () => visible })
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:handoff-set')) {
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ version: 2, shared: {}, phone: { fontSizeExplicit: appearance.fontSize != null, ...appearance }, desktop: {} }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    // Every slide is held at its start the moment its copies are in (NrPageSlide), and counted; the check then shows
    // it at the frames it names.
    window.__nrSlides = 0
    const slideAnimations = () => document.getAnimations().filter(animation => animation.effect?.target?.classList?.contains('nr-slide-page'))
    const holdSlides = () => {
      const layer = (document.querySelector('.nr-slide-layer.is-lifted') ?? document.querySelector('.nr-slide-layer'))
      if (!layer) { requestAnimationFrame(holdSlides); return }
      new MutationObserver(() => {
        const running = slideAnimations()
        if (running.length < 2 || running.every(animation => animation.playState === 'paused')) return
        running.forEach(animation => animation.pause())
        window.__nrSlides += 1
      }).observe(layer, { childList: true })
    }
    requestAnimationFrame(holdSlides)
    // The lines of a page (book text), by their bottom edge, those inside `clip` marked shown.
    window.__nrLines = (root, clip) => {
      const rows = new Map()
      for (const word of root.querySelectorAll('.lab-hearing-word, [data-word-index]')) {
        if (word.querySelector('[data-word-index]')) continue
        const box = [...word.getClientRects()].find(rect => rect.width > 0 && rect.height > 0)
        if (!box) continue
        const key = Math.round(box.bottom)
        if (!rows.has(key)) rows.set(key, [])
        rows.get(key).push(word.textContent)
      }
      return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([bottom, words]) => ({ bottom, text: words.join(' '), shown: bottom <= clip + 0.5 }))
    }
    window.__nrState = () => {
      const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
      const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
      const bar = document.querySelector('[data-testid="lab-bottom-chrome"]')?.getBoundingClientRect().top ?? 0
      const layer = (document.querySelector('.nr-slide-layer.is-lifted') ?? document.querySelector('.nr-slide-layer'))
      const copies = layer ? [...layer.querySelectorAll(':scope > .nr-slide-page')] : []
      const layerClip = copies.length ? Math.min(layer.getBoundingClientRect().bottom, bar) : 0
      const shown = lines => lines.filter(line => line.shown).map(line => line.text)
      const page = passage ? window.__nrLines(passage, Math.min(wrap.getBoundingClientRect().bottom, bar)) : []
      const line = parseFloat(getComputedStyle(passage?.querySelector('.lab-hearing-line') ?? document.body).lineHeight) || 0
      return {
        bar: Math.round(bar), wrapBottom: Math.round(wrap?.getBoundingClientRect().bottom ?? 0), line,
        page: shown(page), lastBottom: page.length ? page[page.length - 1].bottom : 0, hidden: page.filter(l => !l.shown).map(l => l.text),
        incoming: copies[1] ? shown(window.__nrLines(copies[1], layerClip)) : null,
      }
    }
  }, { handoff: init.handoff, appearance: init.appearance ?? {}, visible: VISIBLE })
  if (init.css) await context.addInitScript(css => document.addEventListener('DOMContentLoaded', () => { const style = document.createElement('style'); style.textContent = css; document.head.append(style) }), init.css)
  return context
}

const trace = page => page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem('tinct-layout-trace') || '{}').e || [] } catch { return [] } })

for (const [name, engine] of engines) {
  const browser = await markInternal(await engine.launch({ headless: true, args: name === 'chromium' ? ['--mute-audio'] : [] }))
  for (const { book, chapter, appearance, css } of RUNS) {
    const context = await phoneContext(browser, { handoff: handoffAt(book, chapter), appearance, css })
    const page = await context.newPage()
    await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1&layoutTrace=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForTimeout(2500)
    const label = `${name} ${book} ${chapter}${css ? ' (pages cut as they land)' : ''}`
    const open = await page.evaluate(() => window.__nrState())
    if (!css) ok(`${label}: the text block ends inside the visible window, above the foot`, open.wrapBottom <= open.bar && open.bar <= VISIBLE, open)
    for (const [index, direction] of TURNS.entries()) {
      const before = await page.evaluate(() => window.__nrSlides)
      await page.keyboard.press(direction === 'next' ? 'ArrowRight' : 'ArrowLeft')
      // A turn from a chapter's opening may wait (at most 3 s) for the page it lands on to be laid out (7.1c).
      const held = await page.waitForFunction(count => window.__nrSlides > count, before, { timeout: 5000 }).then(() => true, () => false)
      const slides = held ? await page.evaluate(() => document.getAnimations().filter(animation => animation.effect?.target?.classList?.contains('nr-slide-page')).length) : 0
      const frames = []
      for (const at of [160, 319]) {
        await page.evaluate(time => document.getAnimations().forEach(animation => { if (animation.effect?.target?.classList?.contains('nr-slide-page')) { animation.pause(); animation.currentTime = time } }), at)
        await page.waitForTimeout(40)
        frames.push(await page.evaluate(() => window.__nrState()))
        if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-${book}${css ? "-cut" : ""}-${index + 1}-slide-${at}.png`) })
      }
      await page.evaluate(() => document.getAnimations().forEach(animation => { try { animation.finish() } catch { /* done */ } }))
      await page.waitForTimeout(900)
      const settled = await page.evaluate(() => window.__nrState())
      if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-${book}${css ? "-cut" : ""}-${index + 1}-settled.png`) })
      const turn = `${label} turn ${index + 1} (${direction})`
      ok(`${turn}: the slide ran`, slides === 2, { slides })
      for (const [at, frame] of [[160, frames[0]], [319, frames[1]]]) {
        ok(`${turn}: the slide's incoming page at ${at} ms shows the lines of the page that stays`, JSON.stringify(frame.incoming) === JSON.stringify(settled.page),
          { slide: frame.incoming?.slice(-3), settled: settled.page.slice(-3), slideLines: frame.incoming?.length, settledLines: settled.page.length })
      }
      ok(`${turn}: the last line clears the foot and no line lies under it`, settled.lastBottom <= settled.bar - CLEAR && settled.hidden.length === 0, settled)
    }
    const peels = (await trace(page)).filter(entry => entry.k === 'paint-shrink' && entry.changed)
    if (css) ok(`${label}: pages were cut as they landed (the case this run is for)`, peels.length > 0, { peels: peels.length })
    else ok(`${label}: no page is cut after it lands (the map's pages fit the window)`, peels.length === 0, { peels: peels.length, first: peels[0] })
    await context.close()
  }

  // Nothing below the text is another shade: the window under the shell, the shell's foot, theme-color.
  for (const theme of THEMES) {
    const context = await phoneContext(browser, { handoff: handoffAt('notes-from-underground', 1), appearance: { theme } })
    const page = await context.newPage()
    await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForTimeout(1500)
    const colours = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="lab-root"]')
      const paper = getComputedStyle(root).backgroundColor
      return { paper, html: getComputedStyle(document.documentElement).backgroundColor, body: getComputedStyle(document.body).backgroundColor,
        meta: document.querySelector('meta[name="theme-color"]')?.content ?? '', shellBottom: Math.round(root.getBoundingClientRect().bottom),
        lastInk: Math.max(0, ...[...document.querySelectorAll('.lab-page-wrap[data-nr-surface] > .lab-passage .lab-hearing-word')].map(word => word.getBoundingClientRect().bottom)) }
    })
    const rgb = text => (text.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number)
    const hex = text => /^#[0-9a-f]{6}$/i.test(text) ? [1, 3, 5].map(i => parseInt(text.slice(i, i + 2), 16)) : rgb(text)
    const paper = rgb(colours.paper)
    // White and Paper carry the paper stock on the phone (owner feedback 18 Dec 2026: the same stock as the book): a
    // pixel of the page is the theme's paper within the tile's own depth, 12 levels; Dark and e-ink are flat (2 levels).
    const STOCK = theme === 'dark' || /eink/.test(theme) ? 2 : 12
    // The screen from a line under the last text to the foot of the large viewport, one row in four: inside the
    // shell clear of the page's fold at its edges (realism, rule 7.13) and of the foot's progress line in the middle;
    // under the shell, where Safari's toolbar and the home indicator stand, the whole width.
    const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 393, height: LARGE } })
    const { data, info } = await sharp(shot).raw().toBuffer({ resolveWithObject: true })
    const scale = info.width / 393
    const at = (x, y) => { const i = (Math.floor(y * scale) * info.width + Math.floor(x * scale)) * info.channels; return [data[i], data[i + 1], data[i + 2]] }
    const off = []
    for (let y = Math.ceil(colours.lastInk) + 8; y < LARGE; y += 4) {
      for (const x of y < colours.shellBottom ? [40, 80, 313, 353] : [40, 120, 196, 273, 353]) {
        const pixel = at(x, y)
        if (pixel.some((value, c) => Math.abs(value - paper[c]) > STOCK)) off.push({ x, y, pixel })
      }
      // At the screen's edges the page's fold shades the paper (rule 7.13): under the shell it runs on as it is just
      // above the shell's foot, with no band.
      if (y >= colours.shellBottom) {
        for (const x of [2, 391]) {
          const pixel = at(x, y), page = at(x, colours.shellBottom - 4)
          if (pixel.some((value, c) => Math.abs(value - page[c]) > STOCK)) off.push({ x, y, pixel, page })
        }
      }
    }
    if (OUT) fs.writeFileSync(path.join(OUT, `${name}-colour-${theme}.png`), shot)
    ok(`${name} ${theme}: below the text, to the foot of the screen, is the page's paper ${colours.paper}`, off.length === 0, { off: off.slice(0, 4), count: off.length, ...colours })
    ok(`${name} ${theme}: the window and theme-color are the page's paper`,
      JSON.stringify(rgb(colours.html)) === JSON.stringify(paper) && JSON.stringify(rgb(colours.body)) === JSON.stringify(paper) && JSON.stringify(hex(colours.meta)) === JSON.stringify(paper), colours)
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
