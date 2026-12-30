#!/usr/bin/env node
/**
 * The leather book on the desktop (owner, Anders, 11 Dec 2026; docs/design/leather-book-2026-12-11/handoff/HANDOFF.md,
 * "Gates"): only the physical book changes. On the state page server (scripts/reader-states/serve.mjs).
 *
 *   1. Readability (DESIGN-RULES.md 2.10). With the text hidden (visibility only, so nothing moves), the paper under
 *      every text column is read off the built page and its WCAG contrast with the theme's ink is set against the flat
 *      paper's (--nr-paper): the change, over the whole column and over its worst 24 px band, must be within 2 %.
 *      Spread, Compare and the margin reader in Book, Light, White, Dark and e-ink, at 1440 × 900.
 *   2. The textures: leather-grain.webp and paper-grain.webp are separate requests made only after
 *      .lab[data-nr-settled="true"], on the desktop's spread, Compare and margin reader in Book, Light and White; never
 *      on a phone, a tablet, in Dark or e-ink. Nothing shifts when they arrive (no layout-shift entry after settle).
 *   3. The turning leaf is the same paper: during a turn on the spread and in Compare the leaf's pages carry the
 *      grain. Frame times and long tasks during 600 ms turns (six a round, Book, 1440 × 900) are printed; with
 *      --before, three rounds on each build, interleaved (six more when unclear), and the grain must add no long frames
 *      (frames over 33 ms and over 20 ms within the noise of such a count, or the 95th percentile within 4 ms), no
 *      processor time (median of a turn ≤ before × 1.15 + 3 ms) and no long-task time (≤ before × 1.25 + 50 ms).
 *   3b. With --before: CPU time to the ready mark (TESTS.md V3), median of fifteen interleaved loads on each build, for the
 *      spread, Compare and the margin reader: after ≤ before × 1.05 + 15 ms (the textures come after settle).
 *   4. With --before <base>: nothing else moved. Every case below is shot on both builds:
 *        - the desktop's spread, Compare and margin reader (and its front matter) in Book, Light, White, Dark and
 *          e-ink at 1440 × 900 and 1280 × 800: identical outside the book's own surfaces (the board, the page block,
 *          the margin reader's sheets and their band), and identical everywhere once those surfaces are stripped of
 *          their backgrounds in both (so every glyph stands on the same pixel); Dark and e-ink identical in full;
 *        - the phone, the phone held sideways, the tablet upright and lying flat, in every theme: identical in full.
 *      Run it where the change is the book's look alone (CI: when the pull request changes newReader/realism/).
 *
 *   node scripts/check-new-reader-leather.mjs --after http://127.0.0.1:3210 [--before http://127.0.0.1:3211]
 *        [--out artifacts/new-reader/leather] [--only gates|contrast|diff|turns|ready]
 *
 * Exit 1 on any failed check.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { atRest, frames as drawn, until } from './lib/waits.mjs'
import { reportOnly } from './lib/reportOnly.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const strip = base => base && base.replace(/\/(reader|library)$/, '').replace(/\/$/, '')
const AFTER = strip(option('--after', option('--base', 'http://127.0.0.1:3210')))
const BEFORE = strip(option('--before', ''))
const OUT = option('--out', 'artifacts/new-reader/leather')
const ONLY = option('--only', '')
fs.mkdirSync(OUT, { recursive: true })
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }
// Report only (Anders, 29 Dec 2026; DECISIONS.md): a turn's frame times against the base build, and the pictures against
// the base build outside the book's words. A failure is shown on the run and in its summary, with both pictures named,
// and the run goes on. The words themselves still fail: the stripped diff (every glyph on its pixel) on the desktop and,
// since the full picture of a phone, a phone held sideways and a tablet lying flat only reports, on those too.
// "Identical outside the book's surfaces" reports; the page number stays guarded by check-new-reader-page-foot.mjs.
const report = (name, ok, detail = '', pictures = []) => {
  console.log(`${ok ? '✓' : '!'} ${name}${ok ? '' : ' (report only)'}${detail ? ` — ${detail}` : ''}`)
  if (!ok) reportOnly(`Leather: ${name}`, `${detail}${pictures.length ? `${detail ? '; ' : ''}pictures: ${pictures.join(', ')}` : ''}`)
}

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) })

// The themes: e-ink is Light with the e-ink profile (F320, F322).
const THEMES = [
  { name: 'book', query: 'theme=book' },
  { name: 'light', query: 'theme=light' },
  { name: 'white', query: 'theme=white' },
  { name: 'dark', query: 'theme=dark' },
  { name: 'eink', query: 'theme=light&eink=1' },
]
const GRAINED = new Set(['book', 'light', 'white'])
// One fixture per layout (states.json): the spread and Compare at page 2 of Moby-Dick chapter 1, the margin reader in
// chapter 1 and on its front matter, and the handhelds.
const DESKTOP = [
  { layout: 'spread', state: 'F021' },
  { layout: 'compare', state: 'F323' },
  { layout: 'margin', state: 'F019' },
  { layout: 'margin-front', state: 'F017' },
]
const HANDHELD = [
  { layout: 'phone', state: 'F025', viewport: { width: 390, height: 844 }, scale: 2 },
  { layout: 'phone-sideways', state: 'F026', viewport: { width: 844, height: 390 }, scale: 1 },
  { layout: 'tablet-upright', state: 'F032', viewport: { width: 1024, height: 1366 }, scale: 1 },
  { layout: 'tablet-flat', state: 'F034', viewport: { width: 1366, height: 1024 }, scale: 1 },
]
const SIZES = [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]
const TEXTURE = /(pages-shade|board-shade|leather-grain|paper-grain)[^/]*\.webp/

/** Opens a state with a theme at a window; returns the page once it is settled and still. */
async function open(base, { state, theme, viewport, scale = 1, touch = false, trace = false, css = '', motion = 'no-preference' }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, hasTouch: touch, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC', colorScheme: 'light', reducedMotion: motion })
  if (css) {
    await context.addInitScript(text => {
      const add = () => { const style = document.createElement('style'); style.dataset.check = 'geometry'; style.textContent = text; document.head.append(style) }
      if (document.head) add(); else document.addEventListener('DOMContentLoaded', add)
    }, css)
  }
  const host = new URL(base).host
  const requests = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.protocol === 'data:' || url.protocol === 'blob:' || url.host === host) return route.continue()
    return route.abort()
  })
  if (trace) {
    await context.addInitScript(() => {
      window.__leather = { settledAt: null, shifts: [] }
      new MutationObserver(() => {
        const root = document.querySelector('.lab[data-new-reader="1"]')
        if (root && root.dataset.nrSettled === 'true' && window.__leather.settledAt === null) window.__leather.settledAt = performance.now()
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-nr-settled'], childList: true })
      try {
        new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__leather.shifts.push({ at: entry.startTime, value: entry.value }) })
          .observe({ type: 'layout-shift', buffered: true })
      } catch { /* no layout shift API */ }
    })
  }
  const page = await context.newPage()
  page.on('request', request => { if (TEXTURE.test(request.url())) requests.push({ url: request.url().replace(/^.*\//, ''), at: null }) })
  await page.goto(`${base}/reader?state=${state}&${theme.query}`, { waitUntil: 'load', timeout: 60000 })
  await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 60000 })
  const error = await page.evaluate(() => document.documentElement.dataset.stateError || null)
  if (error) throw new Error(`${state} ${theme.name}: state page error ${error}`)
  await page.waitForFunction(() => document.querySelector('.lab[data-new-reader="1"][data-nr-settled="true"]'), null, { timeout: 30000 }).catch(() => {})
  if (!touch && theme.name !== 'eink') {
    await page.waitForFunction(() => {
      const root = document.querySelector('.lab[data-new-reader="1"]')
      const layout = root?.getAttribute('data-nr-layout')
      if (layout !== 'spread' && layout !== 'compare') return true
      const book = root?.querySelector('.nr-book')
      return !book || book.getAttribute('data-nr-plate') === 'ready'
    }, null, { timeout: 15000 }).catch(() => {})
  }
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready
    for (const animation of document.getAnimations()) {
      const end = animation.effect && animation.effect.getComputedTiming().endTime
      if (Number.isFinite(end)) animation.finish()
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  await still(page)
  return { context, page, requests }
}

/**
 * The page as it stays: what a picture of it may be taken of. A fixed 400 ms stood here. What is waited for is the
 * thing itself:
 *   - Scroll's opening has ended (data-nr-scroll-open is gone: the unroll runs on the reader's own clock, so finishing
 *     the page's CSS animations does not end it, and its curl is still fading over the sheet's top edge);
 *   - every image the page paints is there: the <img>s decoded, and each file a background or mask of the reader names
 *     loaded (the leather and paper grain are asked for only after settle);
 *   - no finite animation or transition is running, and two frames have been drawn since.
 */
async function still(page) {
  await until('Scroll to finish unrolling (data-nr-scroll-open gone)', () => page.evaluate(() => !document.querySelector('.lab[data-nr-scroll-open]')), Boolean, { timeout: 30000 })
  await until('every texture the page paints to have loaded and every image to be decoded', () => page.evaluate(async () => {
    const urls = new Set()
    const take = value => { for (const match of String(value || '').matchAll(/url\((["']?)(.*?)\1\)/g)) if (match[2] && !match[2].startsWith('data:')) urls.add(new URL(match[2], document.baseURI).href) }
    for (const element of document.querySelectorAll('.lab, .lab *')) {
      for (const pseudo of [null, '::before', '::after']) {
        const style = getComputedStyle(element, pseudo)
        if (pseudo && style.content === 'none') continue
        // Not drawn, so not asked for: the CSS book's drawings once the plate has taken over (display: none). Their
        // rules arrive after the first page (realism/paper.lazy.css, 18 Dec 2026), which may be after the plate.
        if (style.display === 'none' || !element.getClientRects().length) continue
        take(style.backgroundImage); take(style.maskImage || style.webkitMaskImage)
      }
    }
    // A texture is looked up, not asked for again: a second request would count in "fetched as files, after settle".
    const loaded = new Set(performance.getEntriesByType('resource').filter(entry => entry.responseEnd > 0).map(entry => entry.name))
    const failed = [...urls].filter(url => !loaded.has(url)).map(url => url.replace(/^.*\//, ''))
    await Promise.all([...document.images].filter(image => image.currentSrc && image.getClientRects().length).map(image => image.decode().catch(() => { failed.push(image.currentSrc.replace(/^.*\//, '')) })))
    return { painted: urls.size, failed }
  }), seen => seen.failed.length === 0, { timeout: 30000, every: 200 })
  await atRest(page, null, { timeout: 30000 })
  await drawnAfresh(page)
}

/**
 * The two builds' pictures for the diff are taken with reduced motion (18 Dec 2026, PR #1151, the only open change to
 * newReader/realism/, so the only one this diff ran on). With motion, Scroll's unroll scales and clips the sheet as it
 * opens, and what the browser keeps of those frames leaves 7 to 13 000 px one level off under the top roller (y 88 to
 * 106) in a different set of margin frames each run: that PR's build against itself failed so, 2 runs of 7 here and
 * every run in CI, the redraw below notwithstanding. With reduced motion the reader opens Scroll in place (delight/
 * index.ts: arrive 'none'), so there is no unroll to leave anything. Both builds are shot the same way and every check
 * and threshold is as before; the opening's motion keeps its own checks (turns, the opening frames).
 */
const STILL = 'reduce'

/**
 * Scroll's sheet drawn again from nothing, where the unroll opened it. CI, 17 Dec 2026 (PR #1151): 7 to 120 px one
 * level off under the top roller (y 88 to 106, the sheet's width), in a different set of margin frames each run. Not
 * a page still moving: this build against itself does the same under load (8 of 107 checks), each landing's picture
 * stands unchanged for seconds with the same boxes and styles as every other, and yet six landings gave six pictures.
 * What differs is what the browser kept of the frames it drew while the unroll scaled and clipped the sheet; how
 * many it drew depends on the machine's load. Hiding and showing the reader does not redraw it; one px of window
 * width and back does (the reader lays the sheet out again, as on any resize), and every landing then gives the same
 * picture. Only on a page the unroll opened; the reader must report ready and stand still again before the picture.
 */
async function drawnAfresh(page) {
  if (!(await page.evaluate(() => !!document.querySelector('.lab[data-nr-scroll="1"][data-nr-scroll-arrive="unroll"]')))) return
  const size = page.viewportSize()
  if (!size) return
  const sized = width => until(`the window to be ${width} px wide and the reader ready in it`, () => page.evaluate(() => ({ width: innerWidth, ready: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-reader-ready') ?? null })), seen => seen.width === width && seen.ready !== 'false')
  await page.setViewportSize({ width: size.width + 1, height: size.height })
  await sized(size.width + 1)
  await drawn(page, 2)
  await page.setViewportSize(size)
  await sized(size.width)
  await atRest(page, null, { timeout: 30000 })
}

/** The pointer at the top of the window lights the top bar: wait for the bar to say so, then for the page to be still. */
async function lightBar(page) {
  await page.mouse.move(2, 2)
  await until('the top bar to light with the pointer at the top', () => page.evaluate(() => document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet') ?? null), quiet => quiet !== 'true')
  await still(page)
}

/** The page-turn buttons of the desktop's spread and Compare (their tabs, owner, Anders, 12 & 14 Dec 2026), in CSS px. */
async function buttonRects(page) {
  return page.evaluate(() => [...document.querySelectorAll('.lab-page-turn-btn')].map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0).map(r => [r.left - 4, r.top - 4, r.width + 8, r.height + 8]))
}

/** The book's own surfaces, in CSS px: the board, plate canvas + drop-shadow, page block, sheets, and buttons. */
async function bookRects(page) {
  const geo = (() => { const g = JSON.parse(fs.readFileSync(new URL('../src/lab/newReader/realism/plate.json', import.meta.url), 'utf8')); return [g.size[1], g.pages[1], g.pages[3]] })()
  return page.evaluate(geo => {
    const out = []
    const add = (r, l, t, rr, b) => { if (r.width > 0 && r.height > 0) out.push([r.left - l, r.top - t, r.width + l + rr, r.height + t + b]) }
    for (const el of document.querySelectorAll('.lab-page-turn-btn')) add(el.getBoundingClientRect(), 4, 4, 4, 4)
    // Cast shadows on the room, in both builds. This is the one place a pixel may legitimately differ, so it is the one
    // place the mask is widened, by exactly each shadow's reach and no more. A canvas or CSS blur has sigma = blur / 2
    // and is invisible (under half a level of 255, in every channel) beyond z = 3 sigma from its edge: its value there is
    // 0.5 * erfc(z / sqrt 2) * 255 * alpha = 0.34 * alpha levels. Measured on Dark, the base's shade still lifts a pixel by
    // one level at 2.97 sigma, so 3 sigma is the smallest round bound that holds; the plate's alpha .16 layer needs less.
    //  - the base build's CSS drop shadow, realism/styles.css `12px 38px 76px -10px`, alpha .75: reach 3 * 38 = 114 px
    //    from its shape (the board shrunk by the 10 px spread, shifted 12 px right and 38 px down), so 92 px to the left,
    //    66 above, 116 to the right and 142 below the cloth board;
    //  - the plate's third, faint wide layer (STEPS.md step 5) `[blur r*4, offsetY r*.5, alpha .16]`, r = shadowReach from
    //    the plate's own formula (bookPlate.computeShadowReach): 3 * 2r = 6r on every side, less or plus the r*.5 offset.
    // Each side takes the wider of the two. With the plate and the shadows stripped nothing differs anywhere (the
    // "stripped" check below), so a glyph or a bar that moved would still fail; only faint room shade is excused.
    const [GH, gy0, gy1] = geo
    const pageH = document.querySelector('.nr-book')?.getBoundingClientRect().height || 0
    const r = Math.max(4, 14 + 3 - ((GH - gy1) / (gy1 - gy0)) * pageH - 2)
    const third = { l: 6 * r, t: 6 * r - r * 0.5, rt: 6 * r, b: 6 * r + r * 0.5 }
    const base = { l: 92, t: 66, rt: 116, b: 142 }
    const shade = { l: Math.max(base.l, third.l), t: Math.max(base.t, third.t), rt: Math.max(base.rt, third.rt), b: Math.max(base.b, third.b) }
    for (const el of document.querySelectorAll('.nr-cloth')) add(el.getBoundingClientRect(), shade.l + 1, shade.t + 1, shade.rt + 1, shade.b + 1)
    for (const el of document.querySelectorAll('.nr-book')) add(el.getBoundingClientRect(), 48, 28, 48, 54)
    for (const el of document.querySelectorAll('.book-scroll-chapter, .nr-front-sheet, .nr-end-page.is-sheet')) add(el.getBoundingClientRect(), 8, 7, 2, 2)
    return out
  }, geo)
}

// Hides every background, canvas plate, and shadow of the book's surfaces, in both builds: what is left must be identical.
const STRIP = `.nr-book-plate { display: none !important; visibility: hidden !important; }
  .nr-cloth, .nr-cloth::after, .nr-block, .nr-block::before, .nr-block::after, .nr-book::before, .nr-book::after,
  .nr-page, .nr-page-shade, .book-scroll-chapter::before, .book-scroll-chapter::after, .nr-front-sheet::before,
  .nr-front-sheet::after, .nr-end-page.is-sheet, .lab-page-turn-btn, .lab-page-turn-btn::before { background: none !important; box-shadow: none !important; -webkit-mask: none !important; mask: none !important; }
  .lab-page-turn-btn svg { visibility: hidden !important; }
  .nr-ghost { display: none !important; }`

async function shoot(page, file) {
  await page.screenshot({ path: file, animations: 'disabled', caret: 'hide' })
  return file
}

// Anders, 22 Dec: Book gains fullscreen and single notes use Longhand.
// Derive cuts from the actual glyphs, never the toolbar, a whole margin or
// the buttons' hit areas. Only a verified change from the previous design
// earns a cut. Once the base includes it, the full pixel comparison resumes.
async function furniture(page) {
  return page.evaluate(() => {
    const rect = el => {
      if (!el) return null
      const { x, y, width, height } = el.getBoundingClientRect()
      return [x, y, width, height]
    }
    const bar = document.querySelector('.nr-header.is-desktop .nr-header-icons')
    const icon = key => bar?.querySelector('.nr-header-' + key)
    const full = icon('fullscreen')
    const aa = icon('aa')
    const shape = el => el && getComputedStyle(el).visibility === 'visible' &&
      getComputedStyle(el).opacity === '1' ? [...el.querySelectorAll('path')].map(p => p.getAttribute('d')) : []
    const notes = [...document.querySelectorAll('.nr-margin-number[data-kind="note"]:not(.is-stacked)')].map(el => {
      const pen = el.querySelector('svg.nr-longhand')
      const range = document.createRange()
      range.selectNodeContents(el)
      return { id: el.dataset.anchor, number: el.dataset.number, box: rect(el), text: el.textContent.trim(),
        ink: rect(pen ?? range), paths: shape(pen) }
    })
    return { edition: rect(icon('edition')), label: icon('edition')?.textContent,
      play: rect(icon('play')), aa: rect(aa), aaText: aa?.textContent, aaFont: aa && getComputedStyle(aa).font, menu: rect(icon('t')), full: rect(full),
      glyph: rect(full?.querySelector('svg')), paths: shape(full), notes }
  })
}

function changedInk(name, old, now) {
  if (!name.startsWith('spread-') && !name.startsWith('tablet-flat-')) return []
  // Anders, 23 Dec 2026: "lets disable full screen mode for now".
  check(name + ': Book has no fullscreen button and retains its single notes',
    !now.full && now.notes.length > 0 && now.notes.length === old.notes.length)
  const cuts = []
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  if (!old.full && now.full) {
    const shifted = (a, b, by) => a && same([a[0] - by, ...a.slice(1)], b)
    const [x, y, w, h] = now.full
    const touch = name.startsWith('tablet-flat-')
    const exact = shifted(old.play, now.play, touch ? 46 : 11.5) && shifted(old.aa, now.aa, touch ? 48 : 23)
      && old.aaText === 'Aa' && now.aaText === 'Aa' && old.aaFont === now.aaFont
      && old.label === now.label && shifted(old.edition, now.edition, touch ? 44 : 0)
      && same(old.menu, now.menu) && w === 44 && h === 44
      && x >= now.aa[0] + now.aa[2] && x + w <= now.menu[0]
      && same(now.glyph, [x + 14, y + 14, 16, 16])
      && same(now.paths, ['M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'])
    check(name + ': Play and Aa move by their specified amounts, fullscreen sits between Aa and t', exact,
      exact ? '' : JSON.stringify({ old, now }))
    if (exact) {
      cuts.push(old.play, now.play, now.glyph)
      // Compare the entire translated Aa, including one pixel of serif
      // overhang on either side, in movedControls below.
      for (const [x, y, w, h] of [old.aa, now.aa]) cuts.push([x - 1, y, w + 2, h])
      if (touch) cuts.push(old.edition, now.edition)
    }
  }
  for (const mark of old.notes) {
    const pen = now.notes.find(item => item.id === mark.id && item.number === mark.number)
    if (mark.paths.length) continue
    const [x, y, w, h] = mark.box
    const exact = mark.text === mark.number && !!pen && !pen.text && same(mark.box, pen.box)
      && same(pen.ink, [x + (w - 21) / 2, y + (h - 21) / 2, 21, 21])
      && same(pen.paths, ['M1 22Q14 19 22 8C27 1 16 5 11 16C6 27 17 21 20 17C17 22 21 22 30 18', 'M17 9Q8 17 12 22M20 17Q18 21 22 21'])
    check(name + ': Longhand on note ' + mark.number + ' at its unchanged anchor', exact, exact ? '' : JSON.stringify({ mark, pen }))
    if (exact) cuts.push(mark.ink, pen.ink)
  }
  return cuts
}

// All three touch controls move by whole pixels. Compare every pixel of
// each at its new position as well as the surrounding unshifted screenshot.
async function movedControls(name, files, details) {
  const crop = (file, [x, y, w, h], overhang) => {
    const left = Math.floor(x) - overhang, top = Math.floor(y)
    return sharp(file).extract({ left, top, width: Math.ceil(x + w) + overhang - left, height: Math.ceil(y + h) - top })
      .ensureAlpha().raw().toBuffer()
  }
  for (const key of ['edition', 'play', 'aa']) {
    const overhang = key === 'aa' ? 1 : 0
    const a = await crop(files.before, details.before[key], overhang)
    const b = await crop(files.after, details.after[key], overhang)
    report(name + ': ' + key + ' is pixel-identical in its new position', a.equals(b), '', [files.before, files.after])
  }
}

async function raw(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

/** Pixels that differ (any channel, any amount), outside the masked rectangles (CSS px × scale). */
async function diff(fileA, fileB, masks = [], scale = 1) {
  const a = await raw(fileA), b = await raw(fileB)
  if (a.width !== b.width || a.height !== b.height) return { differ: -1, size: `${a.width}x${a.height} vs ${b.width}x${b.height}` }
  const masked = new Uint8Array(a.width * a.height)
  for (const [x, y, w, h] of masks) {
    const x0 = Math.max(0, Math.floor(x * scale)), y0 = Math.max(0, Math.floor(y * scale))
    const x1 = Math.min(a.width, Math.ceil((x + w) * scale)), y1 = Math.min(a.height, Math.ceil((y + h) * scale))
    for (let yy = y0; yy < y1; yy++) masked.fill(1, yy * a.width + x0, yy * a.width + x1)
  }
  let differ = 0, compared = 0, box = null
  for (let i = 0, p = 0; p < a.width * a.height; p++, i += 4) {
    if (masked[p]) continue
    compared++
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) {
      differ++
      const x = p % a.width, y = (p - x) / a.width
      box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y]
    }
  }
  return { differ, compared, maskedPct: Math.round(1000 * (1 - compared / (a.width * a.height))) / 10, box }
}

// ── 1. Readability: contrast under the text (rule 2.10) ──────────────────────────────────────────────────────────
const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (x, y) => { const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05) }
const parseRgb = text => (text.match(/[\d.]+/g) || []).slice(0, 3).map(Number)

if (!ONLY || ONLY === 'gates' || ONLY === 'contrast') {
  const contrastRows = []
  for (const layout of DESKTOP.slice(0, 3)) {
    for (const theme of THEMES) {
      const { context, page } = await open(AFTER, { state: layout.state, theme, viewport: SIZES[0] })
      const info = await page.evaluate(() => {
        const root = document.querySelector('.lab[data-new-reader="1"]')
        const style = getComputedStyle(root)
        const probe = document.createElement('div')
        document.body.append(probe)
        const colour = name => { probe.style.color = style.getPropertyValue(name).trim(); return getComputedStyle(probe).color }
        // The page's own flat paper: the Book theme's page on the desktop is brighter than the theme's --nr-paper (12 Dec 2026).
        const out = { paper: colour('--nr-paper'), page: style.getPropertyValue('--nr-page-paper').trim() ? colour('--nr-page-paper') : null, ink: colour('--nr-ink'), columns: [] }
        probe.remove()
        const sheet = document.createElement('style')
        // The ink goes (its colour, its underlines, its marks, the initials' drawings); the paper and every box stay.
        sheet.textContent = '.lab-page-wrap[data-nr-surface] *, .continuous-reader * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; text-shadow: none !important; outline-color: transparent !important; }'
          + ' :is(.lab-passage, .continuous-reader) * { background-color: transparent !important; background-image: none !important; border-color: transparent !important; box-shadow: none !important; }'
          + ' :is(.lab-passage, .continuous-reader) :is(svg, img, canvas) { visibility: hidden !important; }'
        document.head.append(sheet)
        try { CSS.highlights && CSS.highlights.clear() } catch { /* no highlight registry */ }
        // Under the bar, and inside the margin reader's top and foot fades, the paper is not what the reader reads on.
        const bar = document.querySelector('[data-testid="nr-header"]')?.getBoundingClientRect()
        const top = Math.max(bar ? bar.bottom : 0, 0) + 40, foot = innerHeight - 60
        for (const column of document.querySelectorAll('[data-testid="nr-text"]')) {
          const r = column.getBoundingClientRect()
          const x0 = Math.max(0, r.left), y0 = Math.max(top, r.top), x1 = Math.min(innerWidth, r.right), y1 = Math.min(foot, r.bottom)
          if (x1 - x0 > 40 && y1 - y0 > 40 && !column.closest('.nr-leaf-layer')) out.columns.push([Math.round(x0) + 2, Math.round(y0) + 2, Math.round(x1 - x0) - 4, Math.round(y1 - y0) - 4])
        }
        return out
      })
      await page.waitForTimeout(100)
      const file = path.join(OUT, `contrast-${layout.layout}-${theme.name}.png`)
      await shoot(page, file)
      const img = await raw(file)
      const paper = parseRgb(info.page || info.paper), ink = parseRgb(info.ink)
      const flat = contrast(paper, ink)
      // A page paper of its own is never a loss of contrast: the ink against it is at least what it was against the theme's paper.
      if (info.page) check(`2.10 ${layout.layout} ${theme.name}: the page's own paper gives the ink at least the contrast of the theme's paper`, flat >= contrast(parseRgb(info.paper), ink), `${flat.toFixed(2)}:1 against ${contrast(parseRgb(info.paper), ink).toFixed(2)}:1`)
      let worstMean = 0, worstBand = 0
      for (const [x, y, w, h] of info.columns) {
        // The column's mean colour, and the mean colour of each 24 px band across it (the falloff, the gutter).
        const bands = []
        for (let bx = x; bx + 24 <= x + w; bx += 12) bands.push([bx, 0, 0, 0, 0])
        const sum = [0, 0, 0]; let n = 0
        for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
          const i = (yy * img.width + xx) * 4
          sum[0] += img.data[i]; sum[1] += img.data[i + 1]; sum[2] += img.data[i + 2]; n++
          for (const band of bands) if (xx >= band[0] && xx < band[0] + 24) { band[1] += img.data[i]; band[2] += img.data[i + 1]; band[3] += img.data[i + 2]; band[4]++ }
        }
        const mean = sum.map(v => v / n)
        const change = contrast(mean, ink) / flat - 1
        if (Math.abs(change) > Math.abs(worstMean)) worstMean = change
        for (const band of bands) {
          const c = contrast([band[1] / band[4], band[2] / band[4], band[3] / band[4]], ink) / flat - 1
          if (Math.abs(c) > Math.abs(worstBand)) worstBand = c
        }
      }
      const pct = v => `${(v * 100).toFixed(2)} %`
      contrastRows.push({ layout: layout.layout, theme: theme.name, columns: info.columns.length, mean: pct(worstMean), band: pct(worstBand) })
      check(`2.10 ${layout.layout} ${theme.name}: ink/paper contrast moves at most 2 % on the text columns`, info.columns.length > 0 && Math.abs(worstMean) <= 0.02 && Math.abs(worstBand) <= 0.02,
        `${info.columns.length} column(s); column mean ${pct(worstMean)}, worst 24 px band ${pct(worstBand)} (flat ${flat.toFixed(2)}:1)`)
      await context.close()
    }
  }
  fs.writeFileSync(path.join(OUT, 'contrast.json'), JSON.stringify(contrastRows, null, 1))
}
if (!ONLY || ONLY === 'gates') {

  // ── 2. The textures wait for settle; nothing shifts; none on a handheld or in e-ink ────────────────────────────────
  for (const layout of DESKTOP.slice(0, 3)) {
    for (const theme of THEMES) {
      const { context, page, requests } = await open(AFTER, { state: layout.state, theme, viewport: SIZES[0], trace: true })
      const timing = await page.evaluate(() => ({
        settledAt: window.__leather.settledAt,
        shifts: window.__leather.shifts,
        textures: performance.getEntriesByType('resource').filter(entry => /(pages-shade|board-shade|leather-grain|paper-grain)[^/]*\.webp/.test(entry.name)).map(entry => ({ name: entry.name.replace(/^.*\//, ''), at: Math.round(entry.startTime) })),
        leaf: null,
      }))
      const isSpread = layout.layout === 'spread' || layout.layout === 'compare'
      const expected = theme.name === 'eink'
        ? 0
        : isSpread
          // The plate's photographs, and on White and Paper the theme's paper tile laid on the plate (18 Dec 2026).
          ? (theme.name === 'dark' ? 1 : 3)
          : (GRAINED.has(theme.name) ? 2 : 0)
      const early = timing.textures.filter(entry => timing.settledAt === null || entry.at < timing.settledAt)
      const shiftAfter = timing.shifts.filter(entry => timing.settledAt !== null && entry.at >= timing.settledAt).reduce((s, e) => s + e.value, 0)
      check(`textures ${layout.layout} ${theme.name}: ${expected ? `${expected} plate/grain asset(s) fetched as files, after settle` : 'no texture fetched'}`,
        timing.textures.length === expected && early.length === 0 && (expected === 0 || requests.length === expected),
        `settled at ${timing.settledAt === null ? '—' : Math.round(timing.settledAt)} ms; ${JSON.stringify(timing.textures)}`)
      check(`textures ${layout.layout} ${theme.name}: no layout shift after settle`, shiftAfter === 0, `layout shift after settle ${shiftAfter}`)
      await context.close()
    }
  }
  for (const hand of HANDHELD) {
    for (const theme of [THEMES[0], THEMES[1]]) {
      const { context, page } = await open(AFTER, { state: hand.state, theme, viewport: hand.viewport, scale: hand.scale, touch: true })
      const textures = await page.evaluate(() => performance.getEntriesByType('resource').filter(entry => /(pages-shade|board-shade|leather-grain|paper-grain)[^/]*\.webp/.test(entry.name)).map(entry => entry.name.replace(/^.*\//, '')))
      // The phone's page is the theme's paper stock (owner feedback 18 Dec 2026): its one tile and nothing else. The
      // phone held sideways and an Android tablet's page keep the cloth book and the plain paper; the tablet held
      // sideways reads the desktop's leather book (Anders, 25 Dec 2026: "its pages lack transparency and texture"). The page turn draws the same tile
      // on its sheets (slidePaper.ts, 24 Dec): a second read of one file, from the cache on the live site (this server
      // sends no-store), so the files are counted, not the reads.
      if (hand.layout === 'phone') check(`textures ${hand.layout} ${theme.name}: the paper tile and nothing else (the handheld keeps the cloth book)`, new Set(textures).size === 1 && /^paper-grain/.test(textures[0]), JSON.stringify(textures))
      else if (hand.layout === 'tablet-flat' && theme.name !== 'dark') check(`textures ${hand.layout} ${theme.name}: the leather book's paper and shade`, textures.some(name => /^paper-grain/.test(name)) && textures.some(name => /^pages-shade/.test(name)), JSON.stringify(textures))
      else check(`textures ${hand.layout} ${theme.name}: none fetched (the handheld keeps the cloth book)`, textures.length === 0, `${textures.length} texture request(s)`)
      await context.close()
    }
  }
}

// ── 3. The page turn: the leaf on the same paper; frame times ──────────────────────────────────────────────────────
async function turns(base, layout, label) {
  const theme = THEMES[0]
  const { context, page } = await open(base, { state: layout.state, theme, viewport: SIZES[0] })
  await page.mouse.move(720, 470)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  const busy = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value * 1000
  const out = []
  let leafGrain = null
  // One key a turn, as a reader's: four spreads to the chapter's end, into the next chapter, and back again.
  for (let i = 0; i < 10; i++) {
    const key = i < 5 ? 'ArrowRight' : 'ArrowLeft'
    const from = await busy()
    const sample = await page.evaluate(async key => {
      const longTasks = []
      const observer = new PerformanceObserver(list => { for (const entry of list.getEntries()) longTasks.push(Math.round(entry.duration)) })
      try { observer.observe({ type: 'longtask', buffered: false }) } catch { /* none */ }
      const frames = []
      let last = null, running = true, grain = null
      const tick = t => {
        if (last !== null) frames.push(t - last)
        last = t
        if (grain === null) {
          const copy = document.querySelector('.nr-leaf-layer .nr-strip .nr-page')
          if (copy) grain = getComputedStyle(copy).backgroundImage
        }
        if (running) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      await new Promise(resolve => requestAnimationFrame(resolve))
      document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      await new Promise(resolve => setTimeout(resolve, 750))
      running = false
      observer.disconnect()
      return { frames, longTasks, grain }
    }, key)
    if (sample.grain !== null && leafGrain === null) leafGrain = sample.grain
    sample.busy = await busy() - from
    out.push(sample)
    await page.waitForTimeout(300)
  }
  await context.close()
  const frames = out.flatMap(s => s.frames).sort((a, b) => a - b)
  const q = p => frames.length ? Math.round(frames[Math.min(frames.length - 1, Math.floor(p * frames.length))] * 10) / 10 : null
  const summary = {
    label, layout: layout.layout, turns: out.length, frames: frames.length,
    medianMs: q(0.5), p95Ms: q(0.95), maxMs: frames.length ? Math.round(frames[frames.length - 1] * 10) / 10 : null,
    over20: frames.filter(f => f > 20).length, over33: frames.filter(f => f > 33.4).length,
    longTasks: out.flatMap(s => s.longTasks), leafGrain: Boolean(leafGrain && /paper-grain/.test(leafGrain)),
  }
  Object.defineProperty(summary, 'raw', { value: frames, enumerable: false })
  Object.defineProperty(summary, 'busy', { value: out.map(s => s.busy), enumerable: false })
  console.log(`  turns ${label} ${layout.layout}: ${JSON.stringify(summary)}`)
  return summary
}

if (!ONLY || ONLY === 'turns' || ONLY === 'gates') {
  const rows = []
  const pool = list => {
    const busy = list.flatMap(r => r.busy).sort((x, y) => x - y)
    const frames = list.flatMap(r => r.raw).sort((x, y) => x - y)
    const q = p => frames.length ? Math.round(frames[Math.min(frames.length - 1, Math.floor(p * frames.length))] * 10) / 10 : null
    return { turns: list.reduce((n, r) => n + r.turns, 0), busyMs: Math.round(busy[busy.length >> 1] * 10) / 10, frames: frames.length, medianMs: q(0.5), p95Ms: q(0.95), p99Ms: q(0.99), maxMs: q(1),
      over20: frames.filter(f => f > 20).length, over33: frames.filter(f => f > 33.4).length,
      longTasks: list.flatMap(r => r.longTasks), longTaskMs: list.flatMap(r => r.longTasks).reduce((x, y) => x + y, 0) }
  }
  for (const layout of DESKTOP.slice(0, 2)) {
    // Rounds of six turns, before and after interleaved, so the machine's load falls on both alike.
    const before = [], after = []
    // Each build goes first in every other round. Eighteen turns hold a handful of long frames, so their count is mostly
    // luck (25 Dec 2026: the same build against itself differed as much as before and after; CI said 1 against 5, then
    // 13 against 8). A miss is therefore measured again, once, with six more rounds, and judged on all of them.
    const measure = async rounds => {
      for (let i = 0; i < rounds; i++) {
        const round = after.length + 1
        const pair = [[BEFORE, before, 'before'], [AFTER, after, 'after']].filter(([base]) => base)
        for (const [base, list, label] of round % 2 ? pair : pair.reverse()) list.push(await turns(base, layout, `${label} r${round}`))
      }
    }
    // Two standard deviations of the difference between two such counts.
    const within = (now, then) => now <= then + Math.max(3, Math.ceil(then * 0.25), Math.ceil(2 * Math.sqrt(2 * then)))
    const fine = (a, b) => within(a.over33, b.over33) && (a.p95Ms <= b.p95Ms + 4 || within(a.over20, b.over20)) && a.busyMs <= b.busyMs * 1.15 + 3
    await measure(BEFORE ? 3 : 1)
    if (BEFORE && !fine(pool(after), pool(before))) { console.log(`  turns ${layout.layout}: unclear, six more rounds`); await measure(6) }
    const a = pool(after)
    check(`turn ${layout.layout}: the turning leaf is the grained paper`, after.every(r => r.leafGrain === true))
    if (BEFORE) {
      const b = pool(before)
      rows.push({ layout: layout.layout, before: b, after: a })
      console.log(`  turns ${layout.layout} pooled: before ${JSON.stringify(b)}\n  turns ${layout.layout} pooled: after  ${JSON.stringify(a)}`)
      // The grain adds no long frames, and no work: the processor time of a turn hardly varies, so it is the sharper measure.
      report(`turn ${layout.layout}: no more long frames than the base build (over 33 ms, and over 20 ms or p95: within the noise of the count)`,
        within(a.over33, b.over33) && (a.p95Ms <= b.p95Ms + 4 || within(a.over20, b.over20)), `before ${b.over33}, ${b.over20} / p95 ${b.p95Ms} ms, after ${a.over33}, ${a.over20} / p95 ${a.p95Ms} ms`)
      report(`turn ${layout.layout}: a turn takes no more processor time (median: after ≤ before × 1.15 + 3 ms)`, a.busyMs <= b.busyMs * 1.15 + 3, `before ${b.busyMs} ms, after ${a.busyMs} ms`)
      report(`turn ${layout.layout}: no more long-task time than the base build (after ≤ before × 1.25 + 50 ms)`, a.longTaskMs <= b.longTaskMs * 1.25 + 50,
        `before ${b.longTaskMs} ms ${JSON.stringify(b.longTasks)}, after ${a.longTaskMs} ms ${JSON.stringify(a.longTasks)}`)
    } else {
      rows.push({ layout: layout.layout, after: a })
      console.log(`  turns ${layout.layout} (report only without --before): ${JSON.stringify(a)}`)
    }
  }
  fs.writeFileSync(path.join(OUT, 'turns.json'), JSON.stringify(rows, null, 1))
}

// ── 3b. Ready time (TESTS.md V3): CPU time to the ready mark, the base build against this one ─────────────────────────
async function readyCost(base, layout, theme) {
  const context = await browser.newContext({ viewport: SIZES[0], serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' })
  const host = new URL(base).host
  await context.route('**/*', route => { const url = new URL(route.request().url()); return url.protocol === 'data:' || url.protocol === 'blob:' || url.host === host ? route.continue() : route.abort() })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  const start = Date.now()
  await page.goto(`${base}/reader?state=${layout.state}&${theme.query}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForFunction(() => document.querySelector('.lab[data-new-reader="1"][data-reader-ready="true"]'), null, { polling: 'raf', timeout: 60000 })
  const { metrics } = await cdp.send('Performance.getMetrics')
  const wall = Date.now() - start
  const metric = name => metrics.find(m => m.name === name)?.value ?? 0
  const out = { cpuMs: Math.round(metric('TaskDuration') * 1000), scriptMs: Math.round(metric('ScriptDuration') * 1000), layoutMs: Math.round(metric('LayoutDuration') * 1000), wallMs: wall }
  await context.close()
  return out
}
if (BEFORE && (!ONLY || ONLY === 'ready')) {
  const rows = []
  const median = list => { const v = [...list].sort((x, y) => x - y); return v[Math.floor(v.length / 2)] }
  for (const layout of DESKTOP.slice(0, 3)) {
    const samples = { before: [], after: [] }
    for (let i = 0; i < 15; i++) {
      samples.before.push(await readyCost(BEFORE, layout, THEMES[0]))
      samples.after.push(await readyCost(AFTER, layout, THEMES[0]))
    }
    const sum = side => ({ cpuMs: median(samples[side].map(s => s.cpuMs)), scriptMs: median(samples[side].map(s => s.scriptMs)), layoutMs: median(samples[side].map(s => s.layoutMs)), wallMs: median(samples[side].map(s => s.wallMs)) })
    const b = sum('before'), a = sum('after')
    rows.push({ layout: layout.layout, before: b, after: a, samples })
    check(`V3 ${layout.layout}: CPU time to the ready mark does not rise (median of 15 interleaved loads; after ≤ before × 1.05 + 15 ms)`, a.cpuMs <= b.cpuMs * 1.05 + 15,
      `before ${JSON.stringify(b)}, after ${JSON.stringify(a)}`)
  }
  fs.writeFileSync(path.join(OUT, 'ready.json'), JSON.stringify(rows, null, 1))
}

// ── 4. Nothing else moved (with --before) ────────────────────────────────────────────────────────────────────────
/**
 * Where the spread's book stands (DESIGN-RULES.md 5.2) is a layout decision, gated by its own checks
 * (check-new-reader-desktop-book.mjs P1, the Compare assertions, check-new-reader-chat-talk-place.mjs). This diff
 * compares the book's look, so the base build is shot with this build's book geometry: the spread's --nr-book-y,
 * --nr-book-h, --nr-foot-gap and page margins (--nr-page-pad-top, --nr-page-pad-bottom), read off this build, are set
 * on the base build's spread and Compare (not in full
 * screen or on the title page's landing, which centre the book). Where both builds agree it changes nothing.
 * (Owner, Anders, 16 Dec 2026: "slightly closer to the bottom, slightly further from the top"; ERRATA.md.)
 */
async function geometryOf(base) {
  const { context, page } = await open(base, { state: DESKTOP[0].state, theme: THEMES[0], viewport: SIZES[0] })
  const tokens = await page.evaluate(() => {
    const root = document.querySelector('.lab[data-new-reader="1"]')
    const style = root && getComputedStyle(root)
    return Object.fromEntries(['--nr-book-y', '--nr-book-h', '--nr-foot-gap', '--nr-page-pad-top', '--nr-page-pad-bottom'].map(name => [name, style?.getPropertyValue(name).trim() ?? '']))
  })
  await context.close()
  return tokens
}
/**
 * The themes of 18 Dec 2026 (owner feedback, fb18-paper: White, Paper and Dark, every stored theme read as one of them;
 * Paper's ink; Dark neutral grey; ERRATA.md) are a decision of their own, gated by check-new-reader-paper.mjs and the
 * frames. This diff compares the book's look, so the base build is shot in this build's theme colours: every colour
 * token (--nr-*, a colour or gradient, no picture) read off this build's page and reader in the same case is set on the
 * base build's page and reader. Where both builds agree it changes nothing; geometry, pictures and everything else are still compared.
 */
async function themeOf(base, { state, theme, viewport, scale = 1, touch = false, css = '' }) {
  const { context, page } = await open(base, { state, theme, viewport, scale, touch, css, motion: STILL })
  const declared = await page.evaluate(() => Object.fromEntries([['html', document.documentElement], ['lab', document.querySelector('.lab[data-new-reader="1"]')]].map(([key, root]) => {
    if (!root) return [key, '']
    const style = getComputedStyle(root), out = []
    for (let i = 0; i < style.length; i++) {
      const name = style[i]
      if (!name.startsWith('--nr-')) continue
      const value = style.getPropertyValue(name).trim()
      if (!value || /url\(/.test(value) || !/^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|color-mix\(|(radial|linear)-gradient\()/i.test(value)) continue
      out.push(`${name}: ${value} !important;`)
    }
    // The theme's own ground (Light reads as White since 18 Dec 2026, a ground that is no token).
    out.push(`background-color: ${style.backgroundColor} !important;`)
    return [key, out.join(' ')]
  })))
  // The room and its lamp: Light reads as White, whose room has no warm lamp (18 Dec 2026).
  const room = await page.evaluate(() => {
    const el = document.querySelector('.lab[data-new-reader="1"] .nr-room')
    if (!el) return ''
    const lamp = getComputedStyle(el, '::after').backgroundImage
    return `html[data-new-reader="1"] .lab[data-new-reader="1"] .nr-room { background-color: ${getComputedStyle(el).backgroundColor} !important; }` +
      (/url\(/.test(lamp) ? '' : `\nhtml[data-new-reader="1"] .lab[data-new-reader="1"] .nr-room::after { background-image: ${lamp} !important; }`)
  })
  await context.close()
  // On the page (its desk is painted from the root's tokens) and on the reader.
  return `${declared.html ? `html[data-new-reader="1"] { ${declared.html} }` : ''}\n${declared.lab ? `html[data-new-reader="1"] .lab[data-new-reader="1"] { ${declared.lab} }` : ''}\n${room}`
}
// The phone's paper stock (owner feedback 18 Dec 2026, fb18-paper; ERRATA.md): its tile is gated by
// check-new-reader-paper.mjs. Here this build's phone page is shot flat in the theme's paper (the tile's mean), so the
// rest of the phone is compared with the base build in full.
const flatPhone = `html[data-new-reader="1"] .lab[data-new-reader="1"][data-nr-layout="phone"] .nr-room { --nr-phone-paper: var(--nr-paper) !important; background: var(--nr-paper) !important; }
html[data-new-reader="1"] .lab[data-new-reader="1"][data-nr-layout="phone"] .nr-front.is-page::before { background: var(--nr-paper) !important; }`
/**
 * Cases whose reference is shot from this build (owner rulings of 18 Dec 2026, fb18-paper: White is neutral, its ground
 * and its fold's shade; Dark is fully greyscale, its tone and the bar's edition label #989898; ERRATA.md). The before
 * picture is this build's own with the same CSS as the after picture, so these compare against this release.
 */
const OWN_REFERENCE = new Set(['margin-dark-1440x900', 'margin-dark-1280x800', 'phone-light', 'tablet-flat-light', 'tablet-flat-dark',
  // The tablet held sideways has the desktop's book since 25 Dec 2026 (Anders: "the book looks too small"), e-ink at its size.
  'tablet-flat-book', 'tablet-flat-white', 'tablet-flat-eink'])
const ownReference = name => OWN_REFERENCE.has(name)
if (BEFORE && (!ONLY || ONLY === 'diff')) {
  const shots = path.join(OUT, 'shots')
  fs.mkdirSync(shots, { recursive: true })
  const rows = []
  const geometry = await geometryOf(AFTER)
  const declared = Object.entries(geometry).filter(([, value]) => value).map(([name, value]) => `${name}: ${value};`).join(' ')
  // Running heads stand only in Compare since 16 Dec 2026 (owner: "we should actually cut these top headers, except for
  // compare mode"; DESIGN-RULES 5.1): the base build's are taken away too, outside Compare, so glyphs are compared alike.
  const noHeads = `html[data-new-reader="1"] .lab[data-new-reader="1"]:not([data-nr-layout="compare"]) .nr-running-head { display: none !important; }`
  // Leather book step 3 (Anders, 16 Dec 2026: "remove the rule under the chapter title, everywhere"): the base build's
  // rule goes too, so the lines under a chapter head stand where this build sets them.
  const noRule = `html[data-new-reader="1"] .nr-head-rule { display: none !important; }`
  // Scroll (the margin reader's layout here), owner ruling 18 Dec 2026 on this diff's margin cases ("Ok yes that is a good
  // call"; ERRATA.md): the top roller scrolls away mid-book, the sheet casts a soft shade on its left, and the words the
  // roller and its fade covered show. In both builds the rollers, their curls and fade, the window's top fade (a mask) and
  // the sheet's side drawings and its cast shadow are
  // taken away, so the words and everything else on the sheet are compared alike.
  // On the front matter the first sheet now starts at the top roller's axis (same ruling): the band between the top bar
  // and the base build's sheet top (y 56 to 96, where the roller lay) is covered alike in both builds; nothing in it is text.
  const rollerBand = `html[data-new-reader="1"] body::after { content: ''; position: fixed; left: 0; right: 0; top: 56px; height: 40px; background: #808080; z-index: 2147483000; pointer-events: none; }`
  const noRollers = `html[data-new-reader="1"] .lab[data-new-reader="1"][data-nr-layout="margin"] :is(.nr-roller, .nr-scroll-curl, .nr-scroll-head) { display: none !important; }
  html[data-new-reader="1"] .lab[data-new-reader="1"][data-nr-layout="margin"] :is(.book-scroll-chapter, .continuous-reader-window)::before { content: none !important; }
  html[data-new-reader="1"] .lab[data-new-reader="1"][data-nr-layout="margin"] :is(.book-scroll-chapter, .continuous-reader-window)::after { box-shadow: none !important; }
  html[data-new-reader="1"] .lab[data-new-reader="1"][data-nr-layout="margin"] .lab-page-wrap[data-nr-surface] { -webkit-mask-image: none !important; mask-image: none !important; }`
  // Owner feedback 18 Dec 2026 (fb18-margin; ERRATA.md): a saved AI card's passage is not underlined at rest, in every
  // layout; the base build's underline goes too, so the glyphs are compared alike (above the base's
  // .lab-hearing-line rule, which outranks a plain selector). Notes keep theirs in both builds.
  const noAiLine = `html[data-new-reader="1"] .lab[data-new-reader="1"] :is([data-nr-ai], .nr-ai-first):not([data-nr-ai-open])${':not([data-leather-x])'.repeat(6)} { background-image: none !important; }`
  // F017, F019, F026: the base already ships the approved One Ink CSS,
  // but only enables it in the opening spread. Apply that exact setting
  // to the two Moby-Dick headings on the reference side (ERRATA, 20 Dec).
  // Keep the text, metrics and pixels of both books independently checked.
  const setReferenceHeads = page => page.evaluate(() => {
    for (const head of document.querySelectorAll('.nr-chapter-head:not([data-opening-ink])')) {
      const name = head.querySelector('.nr-head-name')
      if (!/^(Loomings|The Carpet-Bag)\.?$/i.test(name?.textContent?.trim() ?? '')) continue
      for (const line of head.querySelectorAll('.nr-head-chapter, .nr-head-name')) {
        const span = document.createElement('span')
        span.append(...line.childNodes)
        line.append(span)
      }
      head.dataset.openingInk = 'margin'
      head.style.setProperty('--nr-name-scale', '2.75')
    }
  })
  const beforeCss = `${declared ? `html[data-new-reader="1"] .lab[data-new-reader="1"]:is([data-nr-layout="spread"], [data-nr-layout="compare"]):not([data-fullscreen="true"]):not([data-nr-front="tail"]) { ${declared} }` : ''}\n${noHeads}\n${noRule}`
  console.log(`  the base build is shot with this build's book geometry: ${declared || '(none read)'}`)
  for (const size of SIZES) {
    for (const layout of DESKTOP) {
      for (const theme of THEMES) {
        const name = `${layout.layout}-${theme.name}-${size.width}x${size.height}`
        const files = {}, details = {}
        let masks = [], tabs = []
        for (const [side, base] of [['before', ownReference(name) ? AFTER : BEFORE], ['after', AFTER]]) {
          const { context, page } = await open(base, { state: layout.state, theme, viewport: size, css: `${layout.layout.startsWith('margin') ? noRollers : ''}\n${layout.layout === 'margin-front' ? rollerBand : ''}\n${side === 'before' && !ownReference(name) ? `${beforeCss}\n${noAiLine}\n${await themeOf(AFTER, { state: layout.state, theme, viewport: size })}` : ''}`, motion: STILL })
          if (side === 'before' && !ownReference(name) && layout.layout.startsWith('margin')) await setReferenceHeads(page)
          // F017 (Anders, 21 Dec): omit only the retired tip in the historical
          // reference. Keep every other pixel in the comparison, including its space.
          if (layout.layout === 'margin-front') {
            const tip = page.locator('[data-testid="nr-first-hint"]')
            if (side === 'before') await tip.evaluateAll(nodes => nodes.forEach(node => { node.style.visibility = 'hidden' }))
            else check(`${name}: no first-visit tip on the desktop sheet`, await tip.count() === 0)
          }
          // Leather step 3 (ruling 10): an opening lands with the top bar quiet; the pointer at the top lights it, so both
          // builds are shot with the bar lit, as the base build lands.
          await lightBar(page)
          details[side] = await furniture(page)
          files[side] = await shoot(page, path.join(shots, `${name}-${side}.png`))
          masks = masks.concat(await bookRects(page))
          tabs = tabs.concat(await buttonRects(page))
          await page.addStyleTag({ content: STRIP })
          await atRest(page)
          files[`${side}Strip`] = await shoot(page, path.join(shots, `${name}-${side}-stripped.png`))
          // Dark has a dithered background. The same letter moved 23px lands
          // on opposite stripes. Compare its ink separately on identical paper
          // after capturing both unchanged full-frame screenshots above.
          if (layout.layout === 'spread' && !details.before.full) {
            const [x, y, w, h] = details[side].aa
            const left = Math.floor(x) - 1, top = Math.floor(y)
            details[side].aaInk = await page.screenshot({
              clip: { x: left, y: top, width: Math.ceil(x + w) + 1 - left, height: Math.ceil(y + h) - top },
              style: '.nr-header.is-desktop { background: #808080 !important; }',
              animations: 'disabled', caret: 'hide',
            })
          }
          await context.close()
        }
        const ink = changedInk(name, details.before, details.after)
        if (name.startsWith('spread-') && !details.before.full && details.after.full) {
          report(name + ': Aa including both serifs is pixel-identical on the same background', details.before.aaInk.equals(details.after.aaInk), '', [files.before, files.after])
        }
        const outside = await diff(files.before, files.after, masks)
        const stripped = await diff(files.beforeStrip, files.afterStrip, ink)
        // E-ink everywhere and Dark on the margin reader keep today's look in full; desktop spread/Compare in Dark draw
        // the boardless photographic plate (owner ruling 14 Dec 2026) and edge tabs, verified by outside + stripped diffs.
        const isSpread = layout.layout === 'spread' || layout.layout === 'compare'
        const full = (theme.name === 'eink' || (theme.name === 'dark' && !isSpread)) ? await diff(files.before, files.after, ink) : null
        if (full) report(`${name}: identical in full${ink.length ? ' outside the verified glyph changes' : ''} (${theme.name} keeps today's look)`, full.differ === 0, `${full.differ} px differ${full.box ? ` in ${full.box}` : ''}`, [files.before, files.after])
        rows.push({ name, outside, stripped, full })
        report(`${name}: identical outside the book's surfaces`, outside.differ === 0, `${outside.differ} px differ of ${outside.compared} (masked ${outside.maskedPct} %)${outside.box ? ` in ${outside.box}` : ''}`, [files.before, files.after])
        // The words themselves (every glyph on its pixel) still fail: missing, moved or cut text is never report only.
        check(`${name}: identical with the surfaces stripped (${ink.length ? 'every unchanged glyph' : 'every glyph'} on the same pixel)`, stripped.differ === 0, `${stripped.differ} px differ${stripped.box ? ` in ${stripped.box}` : ''}`)
        for (const key of ['beforeStrip', 'afterStrip']) fs.rmSync(files[key])
        // On CI only the pictures of a case that failed are kept (the report stays small).
        if (process.env.CI && outside.differ === 0 && stripped.differ === 0 && (!full || full.differ === 0)) for (const key of ['before', 'after']) fs.rmSync(files[key])
      }
    }
  }
  // Held sideways the sheet leaves 250 px of margin for a card since 24 Dec 2026 (Anders; ERRATA F026, F027): the base
  // build's sheet is set as wide, so the words are compared alike.
  const sidewaysSheet = `html[data-new-reader="1"] .lab[data-new-reader="1"][data-nr-layout="sideways"] { --nr-sheet-width: calc(100vw - 280px) !important; }`
  for (const hand of HANDHELD) {
    // An iPad held upright reads the phone reader since 16 Dec 2026 (Anders, leather-book ruling 6), where the base build
    // reads the margin reader: there is no like-for-like picture to diff. Its layout is gated by
    // check-new-reader-default-layouts.mjs and check-new-reader-touch.mjs.
    if (hand.layout === 'tablet-upright') { console.log('  tablet-upright: not diffed (the phone reader since 16 Dec 2026; the base build reads the margin reader)'); continue }
    for (const theme of THEMES) {
      const name = `${hand.layout}-${theme.name}`
      const files = {}, details = {}
      for (const [side, base] of [['before', ownReference(name) ? AFTER : BEFORE], ['after', AFTER]]) {
        // F025, 19 Dec: the approved running head and paper cover the full
        // viewport. Keep a fixed CI capture and compare every pixel, including
        // the text, instead of regenerating the reference from the candidate.
        // 24 Dec: recaptured on CI for the foot alone (y 1608-1636), which is the page number since Anders's ruling of
        // 23 Dec (ERRATA F297, F306); every other pixel was the same.
        // The fixed capture serves the full diff only: the words are still compared with the base build itself, stripped.
        const fixed = side === 'before' && ['phone-book', 'phone-white', 'phone-dark', 'phone-eink'].includes(name)
        if (fixed) {
          const ref = new URL(`../../docs/design/reader-redesign/build/compare/leather/${name}.png`, import.meta.url)
          files.before = path.join(shots, `${name}-before.png`)
          fs.copyFileSync(fileURLToPath(ref), files.before)
        }
        // The tablet held flat shows the spread: its running heads go as the desktop's do (16 Dec 2026).
        const { context, page } = await open(base, { state: hand.state, theme, viewport: hand.viewport, scale: hand.scale, touch: true, css: side === 'before' && !ownReference(name) ? `${noHeads}\n${noRule}\n${noAiLine}\n${hand.layout === 'phone-sideways' ? sidewaysSheet : ''}\n${await themeOf(AFTER, { state: hand.state, theme, viewport: hand.viewport, scale: hand.scale, touch: true, css: flatPhone })}` : flatPhone, motion: STILL })
        if (side === 'before' && hand.layout === 'phone-sideways') await setReferenceHeads(page)
        // The tablet held flat lands with its bar quiet, as the desktop spread (leather step 3): both shot lit.
        if (hand.layout === 'tablet-flat') await lightBar(page)
        if (!fixed) {
          details[side] = await furniture(page)
          files[side] = await shoot(page, path.join(shots, `${name}-${side}.png`))
        }
        // The words alone, as on the desktop: every surface stripped and the phone's paper flat on both sides. The base
        // side already hides its running head and head rule (its own CSS above); this build's are kept, so a head or rule
        // over a line of text, or a lost, cut or moved line, still fails.
        await page.addStyleTag({ content: `${STRIP}\n${flatPhone}` })
        await atRest(page)
        files[`${side}Strip`] = await shoot(page, path.join(shots, `${name}-${side}-stripped.png`))
        await context.close()
      }
      const ink = changedInk(name, details.before, details.after)
      if (hand.layout === 'tablet-flat' && !details.before.full && details.after.full) await movedControls(name, files, details)
      const full = await diff(files.before, files.after, ink)
      const stripped = await diff(files.beforeStrip, files.afterStrip, ink)
      rows.push({ name, full, stripped })
      // The words still fail (Anders, 29 Dec 2026: missing, clipped or covered text is never report only); the full
      // picture only reports.
      check(`${name}: identical with the surfaces stripped (${ink.length ? 'every unchanged glyph' : 'every glyph'} on the same pixel)`, stripped.differ === 0, `${stripped.differ} px differ${stripped.box ? ` in ${stripped.box}` : ''}${stripped.differ ? `; pictures: ${files.beforeStrip}, ${files.afterStrip}` : ''}`)
      if (process.env.CI && stripped.differ === 0) for (const key of ['beforeStrip', 'afterStrip']) fs.rmSync(files[key])
      if (process.env.CI && full.differ === 0) for (const key of ['before', 'after']) fs.rmSync(files[key])
      report(`${name}: identical in full${ink.length ? ' outside the verified glyph changes' : ''}`, full.differ === 0, `${full.differ} px differ${full.box ? ` in ${full.box}` : ''}`, [files.before, files.after])
    }
  }
  fs.writeFileSync(path.join(OUT, 'diff.json'), JSON.stringify(rows, null, 1))
}

await browser.close()
const failed = results.filter(result => !result.ok)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
