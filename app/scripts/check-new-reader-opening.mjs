#!/usr/bin/env node
/**
 * The new reader's book opening (owner ruling 9 Dec 2026, item 11 option A; DESIGN-RULES.md 15.1–15.3; MOTION.md
 * M-01, M-02): from the library's shelf into the reader, on the state page server (scripts/reader-states/serve.mjs).
 *
 *   1. The hand-off, pixel for pixel: the motion is held (the test hold of newReader/opening/openingRun.ts), shown at
 *      its last frame, then let go. The last frame of the overlay and the first frame of the reader alone must be the
 *      same picture, at 1440 × 900 and 390 × 844 (2×), Light and Dark: at most 3 % of pixels differ by more than 16
 *      levels (the board's inside is drawn in a 3D layer, where glyph edges are antialiased a little differently) and
 *      at most 0.3 % by more than 96 (nothing moved or missing; QUESTIONS.md Q-OR1-16). The book lands where the ruling says: on the spread the title page (no cover) facing chapter 1; on the
 *      phone the title page, its edition pills and difficulty, the front matter after it, then chapter 1 (owner ruling
 *      10 Dec 2026: "Phone opening is missing the pages where you select edition, people and ideas etc"). Nothing is written as a place while the overlay is up. On the phone the first frame is the
 *      shelf's cover in its place, and the book stands in the middle at its own shape before it opens (leather book step
 *      6, Anders 16 Dec 2026; it replaces the 10 Dec full-screen cover).
 *      In the margin reader and Compare (owner ruling 10 Dec 2026) the book settles in onto the reader's own layout, its
 *      bar above, the title page's sheet over the next page's, never a two-page spread; no cover motion there for now.
 *   1b. The desktop's two-page view is Book mode (Anders, 16 Dec 2026, leather book; the design's S.fromlib / S.open):
 *      the library flies the cover to the closed book, the reader opens it itself (board, endpaper, flyleaf) and rests on
 *      the endpaper facing the title page; a page turn turns the flyleaf onto chapter 1, paging back turns it back
 *      (`bookMode`). It replaces the desk's M-01 cover swing and its hold.
 *   1c. A fresh desktop reader (no layout stored) lands with the two-page opening (owner ruling, Anders, 10 Dec 2026:
 *      "make the standard desktop mode two page spread"); nothing is stored for it.
 *   1d. A late reader (proposed change to rule 15.1a, 10 Dec 2026): ready over 1.5 s after the tap, the cover still opens on the
 *      phone and the spread; ready past 4 s, the book settles in (c).
 *   1e. A whole-book card from Book mode's title page and back: after the Primer is closed, paging back from the first
 *      page brings the title page back live (data-nr-fly "flyleaf", its links shown and working), no place written;
 *      with and without reduced motion (release 3 regression, 17 Dec 2026).
 *   2. A book already begun opens at its place: no opening, no title page at any moment, the saved chapter on screen.
 *   3. The switch off: the library writes no opening and the reader draws none.
 *   4. Reduced motion: a cross-fade, no cover motion.
 *   5. Frame timing, report only: requestAnimationFrame deltas while the board swings, in real time.
 *   7. The second desktop opening (D12, 17 Dec 2026; the standard one since 23 Dec, ?opening=1 the one before): the phases in order, no frame without the
 *      book at lift-off, the library's picture dissolving only once the board opens, the reader's spread at the end;
 *      off without the switch; reduced motion; a late reader and one too late.
 *   8. Scroll mode's opening from the shelf (the standard one since 23 Dec 2026; the design's S.fromlib 'scroll'): in real time, the
 *      phases in order, the library's picture whole until the rollers appear and dissolving once the book lies open, the reader at
 *      rest in Scroll at the head of the book and the same picture as with the switch off; stepped a frame at a time,
 *      lift-off from the cover's rectangle, no jump between any two frames, no flash, the last animated frame the reader
 *      at rest; off without the switch; reduced motion; a late reader and one too late.
 *
 *   node scripts/check-new-reader-opening.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/opening]
 *
 * Exit 1 on any failed check (the timing never fails it).
 */
// The opening that changes page (the one Scroll, a phone and ?openingFrame=0 have). The reader over the library: check-new-reader-frame.mjs.
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { CHARACTER_GALLERY_OFFERED } from './lib/characterGallery.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = option('--out', 'artifacts/new-reader/opening')
fs.mkdirSync(OUT, { recursive: true })
const BOOK = 'frankenstein'
const results = []
// A late reader is one that is laid out after the book has flown and landed, and before the give-up (6 s): with each of
// its bundles arriving this late it is laid out a little over 4 s after the first frame, in Book mode and in Scroll mode.
const LATE_READER_MS = { scroll: 1800 }
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) })

/**
 * A fresh browser profile with the new reader on, the spread chosen for the book (or, with `chosen: false`, no layout
 * stored at all), a theme, and optionally a place.
 */
async function open({ view, theme = 'light', hold = null, reduced = false, switchOn = true, place = null, chosen = true, book = BOOK }) {
  const desk = view !== 'phone'
  const layout = !chosen ? null : view === 'margin' ? 'margin' : view === 'compare' ? 'compare' : 'two-page'
  const context = await browser.newContext({
    viewport: desk ? { width: 1440, height: 900 } : { width: 390, height: 844 }, deviceScaleFactor: desk ? 1 : 2,
    hasTouch: !desk, isMobile: !desk, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC', reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  await context.addInitScript(([book, theme, hold, switchOn, place, layout]) => {
    try {
      if (location.pathname === '/library' && !sessionStorage.getItem('check-opening')) {
        sessionStorage.setItem('check-opening', '1')
        localStorage.setItem('tinct:new-reader', switchOn ? '1' : '0') // off is said out loud: the new reader is the default
        if (layout) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [book]: layout }))
        if (theme !== 'light') localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, darkMode: theme === 'dark' }))
        if (place) localStorage.setItem('tinct-lab-position', JSON.stringify(place))
      }
      if (location.pathname === '/reader') {
        if (hold != null) window.__tinctOpeningHold = { readyAt: hold }
        window.__raf = []
        const tick = t => { window.__raf.push(t); requestAnimationFrame(tick) }
        requestAnimationFrame(tick)
        // Every moment the title page or the front matter is in the page (resume: never).
        window.__titleSeen = false
        const seen = () => { if (document.querySelector('[data-testid="nr-title-page"], [data-nr-front]')) window.__titleSeen = true }
        new MutationObserver(seen).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-nr-front'] })
      }
    } catch { /* storage is optional */ }
  }, [book, theme, hold, switchOn, place, layout])
  const page = await context.newPage()
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort())
  await page.goto(`${BASE}/library?sharedReader=1${switchOn ? '&newReader=1&openingFrame=0' : ''}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(800)
  return { page, desk, close: () => context.close() }
}
/** The book's cover where the reader would tap it: the hero's, or (a returning reader's desk) any of its covers on screen. */
async function tapHero(page, desk) {
  const at = await page.evaluate(book => {
    const seen = c => { const b = c.getBoundingClientRect(); return b.width > 20 && b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('button, a') === c.closest('button, a') }
    const c = [document.querySelector('#hero-book canvas'), ...document.querySelectorAll(`canvas[data-book="${book}"]`)].find(c => c && c.dataset.book === book && seen(c))
    const b = (c || document.querySelector('#hero-book canvas')).getBoundingClientRect()
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, shelf: { x: b.x, y: b.y, w: b.width, h: b.height } }
  }, BOOK)
  if (desk) await page.mouse.click(at.x, at.y); else await page.touchscreen.tap(at.x, at.y)
  await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 20000 })
  return at.shelf
}
const frames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
const visible = (page, selector) => page.evaluate(sel => [...document.querySelectorAll(sel)].some(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight }), selector)
const placeOf = page => page.evaluate(book => { try { return JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.[book] ?? null } catch { return null } }, BOOK)

/** Fractions of pixels whose largest channel differs by more than each of `levels`, computed in a blank page's canvas. */
async function differ(a, b, levels = [16, 96]) {
  const blank = await browser.newPage()
  const share = await blank.evaluate(async ([a, b, levels]) => {
    const load = src => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src })
    const [ia, ib] = await Promise.all([load(a), load(b)])
    const pixels = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data }
    const pa = pixels(ia), pb = pixels(ib)
    const n = levels.map(() => 0)
    for (let i = 0; i < pa.length; i += 4) {
      const d = Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2]))
      levels.forEach((level, k) => { if (d > level) n[k]++ })
    }
    return n.map(count => count / (pa.length / 4))
  }, [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`, levels])
  await blank.close()
  return share
}

/**
 * Book mode on the desktop's leather book (Anders, 16 Dec 2026; docs/design/leather-book-2026-12-11/delight, the design's
 * S.fromlib and S.open): the library flies the cover to the reader's closed book and the reader opens the book itself,
 * board, endpaper and flyleaf (newReader/delight/readerOpening.ts). The overlay only fades the library's picture away
 * once the closed book is drawn; the board swings; the book rests on the marbled endpaper facing the title page (on the
 * right-hand page), chapter 1 under the flyleaf; a page turn turns the flyleaf onto a blank page | chapter 1, and paging
 * back from there turns it back over the endpaper. The M-01 cover swing these checks held before is replaced by it.
 */
async function bookMode(page, name, file) {
  await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
  const trace = await page.evaluate(() => ({ ...window.__tinctOpeningLast, control: undefined }))
  check(`${name}: Book mode: the library's picture fades and the reader opens the book itself`, trace.view === 'spread' && trace.mode === 'fade' && !trace.settled, JSON.stringify(trace))
  // The library stays on screen, the book lifted and at rest, until this page has painted (25 Dec 2026).
  check(`${name}: the library hands over with no still picture of itself`, !trace.viewTransition)
  const placeDuring = await placeOf(page)
  const fly = () => page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly ?? null)
  const endpaper = () => page.evaluate(() => { const p = document.querySelector('.nr-delight-fx .pastedown'); return !!p && getComputedStyle(p).display !== 'none' })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'flyleaf' && document.querySelector('.nr-delight-fx'), null, { timeout: 20000 })
  await page.waitForTimeout(2200)
  fs.writeFileSync(path.join(OUT, `${file}-endpaper.png`), await page.screenshot())
  const title = await page.evaluate(() => { const r = document.querySelector('[data-testid="nr-front-landing"] [data-testid="nr-title-page"]')?.getBoundingClientRect(); return r ? { x: r.x, w: r.width } : null })
  check(`${name}: rests on the marbled endpaper facing the title page, the title page on the right-hand page`, await endpaper() && !!title && title.x >= 1440 / 2 - 2
    && await visible(page, '[data-testid="nr-front-landing"] [data-testid="nr-title-page"]'), JSON.stringify(title))
  check(`${name}: chapter 1 waits under the flyleaf`, !(await visible(page, '[data-testid="nr-chapter-head"]')))
  check(`${name}: the top bar is there, quiet (the book does not move when it comes back)`, await visible(page, '[data-testid="nr-header"]'))
  check(`${name}: no place written while the opening was up`, placeDuring === null && (await placeOf(page)) === null, JSON.stringify(await placeOf(page)))
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(1500)
  fs.writeFileSync(path.join(OUT, `${file}-first.png`), await page.screenshot())
  check(`${name}: the page turn turns the flyleaf onto a blank page | chapter 1`, (await fly()) === 'first' && !(await endpaper()) && await visible(page, '[data-testid="nr-chapter-head"]'), JSON.stringify(await fly()))
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(2000)
  check(`${name}: paging back from chapter 1 turns the flyleaf back over the endpaper`, (await fly()) === 'flyleaf' && await endpaper() && !(await visible(page, '[data-testid="nr-chapter-head"]')), JSON.stringify(await fly()))
}

// 1. The hand-off, held and let go.
for (const [view, theme] of [['desk', 'light'], ['desk', 'dark'], ['phone', 'light'], ['phone', 'dark']]) {
  const name = `${view} ${theme}`
  // The phone's reader is taken as ready at 400 ms after the first frame (its page shows from 930 ms: step 6).
  // The desk is Book mode (the reader opens the book itself, on its own clock): nothing to hold.
  const { page, desk, close } = await open({ view, theme, hold: view === 'phone' ? 400 : null })
  try {
    const shelf = await tapHero(page, desk)
    if (desk) { await bookMode(page, name, `${view}-${theme}`); await close(); continue }
    await page.waitForFunction(() => window.__tinctOpeningLast?.landsAt != null || window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
    const trace = await page.evaluate(() => ({ ...window.__tinctOpeningLast, control: undefined }))
    check(`${name}: the cover opens (not settled)`, trace.mode === 'cover' && !trace.settled && trace.landsAt != null, JSON.stringify(trace))
    check(`${name}: the library hands over with a view transition`, trace.viewTransition === true)
    if (trace.landsAt == null) { await close(); continue }
    const placeDuring = await placeOf(page)
    if (view === 'phone') {
      // Leather book step 6 (Anders, 16 Dec 2026, PROPOSAL.md § 4; replaces the 10 Dec full-screen cover): the book lifts
      // from the card at its own 2:3 shape to the middle of the screen, then opens (S.phonemorph; its every frame is held
      // to the reference by scripts/check-new-reader-phone-opening.mjs).
      const book = () => page.evaluate(() => { const r = document.querySelector('#nr-opening .pho .bk')?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null })
      const near = (a, b, tolerance) => !!a && !!b && ['x', 'y', 'w', 'h'].every(k => Math.abs(a[k] - b[k]) <= tolerance)
      await page.evaluate(() => window.__tinctOpeningLast.control.seek(0))
      await frames(page)
      const first = await book()
      check(`${name}: the first frame is the shelf's cover, in the same place`, near(first, shelf, 1), JSON.stringify({ shelf, first }))
      await page.evaluate(() => window.__tinctOpeningLast.control.seek(1350 - 520))
      await frames(page)
      const lifted = await book()
      const w = Math.min(390 * .8, 844 * .66 * shelf.w / shelf.h), middle = { x: (390 - w) / 2, y: (844 - w * shelf.h / shelf.w) / 2 - 844 * .02, w, h: w * shelf.h / shelf.w }
      check(`${name}: the book stands in the middle at its own shape before it opens (step 6)`, near(lifted, middle, 1), JSON.stringify({ lifted, middle }))
      fs.writeFileSync(path.join(OUT, `${view}-${theme}-lifted.png`), await page.screenshot())
    }
    await page.evaluate(t => window.__tinctOpeningLast.control.seek(t), trace.landsAt)
    await frames(page)
    const last = await page.screenshot()
    fs.writeFileSync(path.join(OUT, `${view}-${theme}-last-frame.png`), last)
    await page.evaluate(() => window.__tinctOpeningLast.control.land())
    await frames(page)
    const landed = await page.screenshot()
    fs.writeFileSync(path.join(OUT, `${view}-${theme}-landed.png`), landed)
    // The board's inside is the reader's own left half drawn in the turning board's 3D layer: only its glyphs' edges may be
    // antialiased a little differently. Nothing may move or be missing (more than 96 levels: at most 0.3 % of pixels).
    const [faint, moved] = await differ(last, landed)
    check(`${name}: the last frame of the motion is the reader (≤ 3 % of pixels differ at all, ≤ 0.3 % by more than 96 levels)`, faint <= 0.03 && moved <= 0.003,
      `${(faint * 100).toFixed(2)} % / ${(moved * 100).toFixed(2)} %`)
    check(`${name}: the overlay has gone`, !(await page.evaluate(() => !!document.getElementById('nr-opening') || document.documentElement.hasAttribute('data-nr-book-opening'))))
    if (desk) {
      check(`${name}: lands on the title page facing chapter 1, no cover`, await visible(page, '[data-testid="nr-front-landing"] [data-testid="nr-title-page"]')
        && await visible(page, '[data-testid="nr-chapter-head"]') && !(await visible(page, '.nr-front-cover, .nr-front img')))
    } else {
      // Owner ruling 10 Dec 2026: the phone lands on the title page (edition pills, difficulty), not on chapter 1.
      // The front matter lies over the reader (chapter 1 is laid out under it), so "on screen" is what stands at the page's middle.
      const front = () => page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.nr-front.is-page'))
      check(`${name}: lands on the title page with its edition pills, not on chapter 1 (owner ruling 10 Dec 2026)`, await visible(page, '[data-testid="nr-title-page"]') && await front())
      // Paging forward goes from the title page straight into chapter 1: the front-matter pages are gone on every surface
      // (Anders, 16 Dec 2026, leather book step 3; Introduction and Structure are the whole-book Primer, People the Character gallery).
      let turns = 0
      while (turns < 40 && await front()) {
        await page.touchscreen.tap(360, 422)
        await page.waitForTimeout(450)
        turns++
      }
      check(`${name}: paging forward from the title page reaches chapter 1 in one turn, no front matter (leather step 3; ${turns} turns)`, turns === 1 && !(await front()) && await visible(page, '[data-testid="nr-chapter-head"]'))
    }
    check(`${name}: no top bar on the landing`, !(await visible(page, '[data-testid="nr-header"]')))
    check(`${name}: no place written while the opening was up`, placeDuring === null && (await placeOf(page)) === null, JSON.stringify(await placeOf(page)))
  } catch (error) {
    check(`${name}: ran`, false, String(error).slice(0, 300))
  }
  await close()
}

// 1b. The margin reader and Compare (owner ruling 10 Dec 2026: the reader's own layout, the front matter two pages one
//     under the other; prototype of the owner's motion of the same day, MOTION M-02a): a stack of sheets lands on the
//     title page's sheet, rests, and its front sheet turns over the spine with a curl, onto the title page's sheet with
//     the next page's under it, under the reader's bar; never a spread.
for (const [view, theme] of [['margin', 'light'], ['margin', 'dark'], ['compare', 'light']]) {
  const name = `${view} ${theme}`
  const { page, desk, close } = await open({ view, theme, hold: 400 })
  try {
    await page.context().addInitScript(() => {
      if (location.pathname !== '/reader') return
      window.__spreadSeen = false
      const look = () => { if (document.querySelector('.nr-front.is-spread, [data-testid="nr-front-landing"]')) window.__spreadSeen = true }
      new MutationObserver(look).observe(document, { subtree: true, childList: true })
    })
    await tapHero(page, desk)
    await page.waitForFunction(() => window.__tinctOpeningLast?.landsAt != null || window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
    const trace = await page.evaluate(() => ({ ...window.__tinctOpeningLast, control: undefined }))
    // Leather book step 5 (Anders, 16 Dec 2026; openingRun.ts): the margin reader is Scroll mode, which unrolls the scroll
    // itself; the library's stack of sheets is not drawn there (the shelf gives way to the room). Compare keeps the stack.
    const scroll = view === 'margin'
    if (scroll) check(`${name}: Scroll mode: the shelf gives way to the room, no stack of sheets (leather step 5)`, trace.view === 'sheet' && trace.mode === 'settle' && trace.landsAt == null, JSON.stringify(trace))
    else check(`${name}: the stack lands and its front sheet turns (not settled)`, trace.view === 'sheet' && trace.mode === 'cover' && !trace.settled && trace.landsAt != null, JSON.stringify(trace))
    check(`${name}: the library hands over with a view transition`, trace.viewTransition === true)
    const placeDuring = await placeOf(page)
    if (scroll) {
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null && !document.documentElement.hasAttribute('data-nr-book-opening'), null, { timeout: 30000 }).catch(() => {})
      await page.waitForFunction(() => { const r = document.querySelector('[data-testid="lab-root"]'); return r?.getAttribute('data-nr-scroll') === '1' && !r.hasAttribute('data-nr-scroll-open') }, null, { timeout: 30000 }).catch(() => {})
      const state = await page.evaluate(() => ({ layout: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout'), scroll: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-scroll'), spreadSeen: window.__spreadSeen }))
      fs.writeFileSync(path.join(OUT, `${view}-${theme}-landed.png`), await page.screenshot())
      check(`${name}: lands in Scroll mode in the reader's own layout (margin), no two-page spread at any moment`, state.layout === 'margin' && state.scroll === '1' && state.spreadSeen === false, JSON.stringify(state))
      check(`${name}: the overlay has gone`, !(await page.evaluate(() => !!document.getElementById('nr-opening') || document.documentElement.hasAttribute('data-nr-book-opening'))))
      check(`${name}: no place written while the opening was up`, placeDuring === null, JSON.stringify(placeDuring))
      await close(); continue
    }
    if (trace.landsAt == null) { await close(); continue }
    const box = () => page.evaluate(() => { const r = document.querySelector('[data-nr-opening-ground="sheet"]')?.getBoundingClientRect(); return r ? [r.x, r.y, r.width, r.height].map(v => Math.round(v * 10) / 10) : null })
    const seek = async t => { await page.evaluate(t => window.__tinctOpeningLast.control.seek(t), t); await frames(page) }
    // It lands on the title page's sheet and rests there before the turn.
    await seek(600)
    const resting = await box()
    await seek(trace.swing - trace.t0 - 10)
    const beforeTurn = await box()
    check(`${name}: the stack rests on the title page's sheet before its front sheet turns`, !!resting && JSON.stringify(resting) === JSON.stringify(beforeTurn)
      && Math.abs(resting[0] - 104) <= 1 && Math.abs(resting[1] - 92) <= 1, JSON.stringify({ resting, beforeTurn }))
    // Mid-turn the sheet curls: its strips stand at different angles (the free edge leads), not one flat board.
    await seek(trace.swing - trace.t0 + 280)
    const widths = await page.evaluate(() => [...document.querySelectorAll('[data-nr-opening-strip]')].map(strip => strip.firstElementChild.getBoundingClientRect().width))
    check(`${name}: mid-turn the front sheet curls`, widths.length >= 8 && Math.max(...widths) - Math.min(...widths) > 6, JSON.stringify(widths.map(w => Math.round(w))))
    await seek(trace.landsAt)
    const last = await page.screenshot()
    fs.writeFileSync(path.join(OUT, `${view}-${theme}-last-frame.png`), last)
    await page.evaluate(() => window.__tinctOpeningLast.control.land())
    await frames(page)
    const landed = await page.screenshot()
    const [faint, moved] = await differ(last, landed)
    check(`${name}: the last frame of the motion is the reader (≤ 3 % of pixels differ at all, ≤ 0.3 % by more than 96 levels)`, faint <= 0.03 && moved <= 0.003,
      `${(faint * 100).toFixed(2)} % / ${(moved * 100).toFixed(2)} %`)
    check(`${name}: the overlay has gone`, !(await page.evaluate(() => !!document.getElementById('nr-opening') || document.documentElement.hasAttribute('data-nr-book-opening'))))
    const state = await page.evaluate(() => {
      const box = el => { const r = el?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null }
      const sheets = [...document.querySelectorAll('[data-front-surface="sheet"] [data-testid="nr-front-sheet"]')]
      return { layout: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout'), sheets: sheets.map(s => ({ kind: s.dataset.sheet, ...box(s) })),
        title: !!document.querySelector('[data-front-surface="sheet"] [data-testid="nr-title-page"]'), next: !!document.querySelector('[data-front-surface="sheet"] [data-testid="nr-intro-flow"]'),
        spreadSeen: window.__spreadSeen }
    })
    fs.writeFileSync(path.join(OUT, `${view}-${theme}-landed.png`), await page.screenshot())
    check(`${name}: lands in the reader's own layout (${view}), no two-page spread at any moment`, state.layout === view && state.spreadSeen === false, JSON.stringify(state))
    // Leather book step 3 (Anders, 16 Dec 2026): the front-matter pages are gone on every surface, so the title page's sheet
    // stands alone (owner ruling 10 Dec 2026 had the next front-matter page under it); chapter 1 follows in the reader.
    check(`${name}: the title page's sheet alone, no front-matter page under it (leather step 3)`, state.title && !state.next && state.sheets.length === 1
      && state.sheets[0].kind === 'title' && Math.abs(state.sheets[0].x - 104) <= 1, JSON.stringify(state.sheets))
    check(`${name}: the reader's bar stands above the front matter`, await visible(page, '[data-testid="nr-header"]'))
    // Owner ruling 10 Dec 2026: on the front matter the bar names the section the reader is in.
    const barChapter = await page.evaluate(() => document.querySelector('[data-testid="nr-header-chapter"]')?.textContent?.trim() ?? null)
    check(`${name}: the bar reads "Introduction" on the front matter, not chapter 1`, barChapter === 'Introduction', JSON.stringify(barChapter))
    check(`${name}: no place written while the opening was up`, placeDuring === null && (await placeOf(page)) === null, JSON.stringify(await placeOf(page)))
  } catch (error) {
    check(`${name}: ran`, false, String(error).slice(0, 300))
  }
  await close()
}

// 1c. A fresh desktop reader, no layout stored (owner ruling, Anders, 10 Dec 2026: "make the standard desktop mode two
//     page spread"): the cover opens onto the spread, the title page facing chapter 1, and no layout is stored for it.
{
  const name = 'fresh desk light'
  const { page, desk, close } = await open({ view: 'desk', chosen: false })
  try {
    await tapHero(page, desk)
    await bookMode(page, name, 'fresh-desk-light')
    const trace = await page.evaluate(() => ({ ...window.__tinctOpeningLast, control: undefined }))
    if (trace.landsAt != null) {
      await page.evaluate(t => window.__tinctOpeningLast.control.seek(t), trace.landsAt)
      await frames(page)
      const last = await page.screenshot()
      await page.evaluate(() => window.__tinctOpeningLast.control.land())
      await frames(page)
      const landed = await page.screenshot()
      fs.writeFileSync(path.join(OUT, 'fresh-desk-light-landed.png'), landed)
      const [faint, moved] = await differ(last, landed)
      check(`${name}: the last frame of the motion is the reader`, faint <= 0.03 && moved <= 0.003, `${(faint * 100).toFixed(2)} % / ${(moved * 100).toFixed(2)} %`)
    }
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 }).catch(() => {})
    const state = await page.evaluate(book => ({ layout: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout'),
      stored: (() => { try { return JSON.parse(localStorage.getItem('tinct:reader-desktop-layout') || 'null')?.[book] ?? null } catch { return 'damaged' } })() }), BOOK)
    check(`${name}: lands in the two-page spread (Book mode)`, state.layout === 'spread', JSON.stringify(state))
    check(`${name}: no layout stored for a reader who never chose`, state.stored === null, JSON.stringify(state))
  } catch (error) {
    check(`${name}: ran`, false, String(error).slice(0, 300))
  }
  await close()
}

// 1d. A late reader (proposed change to rule 15.1a, 10 Dec 2026, pending the owner): once the cover motion has started,
//     the closed book waits for the reader and the board still swings, until 4 s after the tap; a reader later still
//     settles in (c). The reader is made late by holding back its chapter's text.
for (const [view, delay, expect] of [['phone', 1300, 'cover'], ['desk', 1300, 'book'], ['phone', 4100, 'late']]) {
  const name = expect === 'late' ? `late reader, ${view}, its text held until ${delay} ms after the tap` : `late reader, ${view}, its text ${delay} ms late`
  const { page, desk, close } = await open({ view })
  try {
    // The chapter's text is held back: by `delay` ms from its request for the cover cases; for the ceiling case until
    // `delay` ms after the tap, so the reader is ready past 4 s but before the opening gives up (6 s).
    let tapAt = Infinity
    await page.context().route(/\/data\/editions-chapters\//, async route => {
      const wait = expect === 'late' ? Math.max(0, tapAt + delay - Date.now()) : delay
      await new Promise(resolve => setTimeout(resolve, wait))
      await route.continue()
    })
    tapAt = await page.evaluate(() => Date.now())
    await tapHero(page, desk)
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
    const trace = await page.evaluate(() => { const t = window.__tinctOpeningLast; return { ...t, control: undefined, readyEpoch: t.ready == null ? null : performance.timeOrigin + t.ready } })
    const readyAfter = trace.readyEpoch == null ? null : Math.round(trace.readyEpoch - tapAt)
    if (expect === 'book') {
      // Book mode (leather book, 16 Dec 2026): the library's picture waits for the reader's closed book, then fades.
      check(`${name}: ready ${readyAfter} ms after the tap, over 1.5 s, and the library's picture waits for the closed book (Book mode)`, readyAfter > 1500 && trace.mode === 'fade' && !trace.settled,
        JSON.stringify({ mode: trace.mode, settled: trace.settled, readyAfter }))
    } else if (expect === 'cover') {
      check(`${name}: ready ${readyAfter} ms after the tap, over 1.5 s, and the cover still opens`, readyAfter > 1500 && trace.mode === 'cover' && !trace.settled && trace.swing != null,
        JSON.stringify({ mode: trace.mode, settled: trace.settled, readyAfter }))
    } else {
      check(`${name}: ready ${readyAfter} ms after the tap, past 4 s, and the phone's book, at rest in the middle, still opens (Anders, 26 Dec 2026)`, readyAfter > 4000 && trace.mode === 'cover' && !trace.settled && trace.swing != null,
        JSON.stringify({ mode: trace.mode, settled: trace.settled, readyAfter }))
    }
    check(`${name}: the overlay has gone`, !(await page.evaluate(() => !!document.getElementById('nr-opening') || document.documentElement.hasAttribute('data-nr-book-opening'))))
  } catch (error) {
    check(`${name}: ran`, false, String(error).slice(0, 300))
  }
  await close()
}

// 1e. A whole-book card from Book mode's title page, then back to it (release 3 regression, 17 Dec 2026): the Primer
//     opened from the title page and closed leaves the reader on the book's first page; paging back from there brings the
//     title page back live, at rest (data-nr-fly "flyleaf"), its links working. In 4b's first build the flyController
//     waited in "back" for a leaf it had dropped with the landing: the title page came back hidden and its links dead.
//     Nothing is written as a place throughout. With and without reduced motion.
for (const reduced of [false, true]) {
  const name = `desk light, Primer and back${reduced ? ', reduced motion' : ''}`
  const { page, desk, close } = await open({ view: 'desk', reduced })
  try {
    await page.route('**/api/**', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"stubbed"}' }))
    // The whole-book line is offered once the reader has used the selection actions (as in check-added-books-new-design).
    await page.evaluate(() => localStorage.setItem('tinct:selection-actions-used', '1'))
    await tapHero(page, desk)
    const lab = () => page.evaluate(() => { const r = document.querySelector('[data-testid="lab-root"]'); return { fly: r?.dataset.nrFly ?? null, chapter: r?.getAttribute('data-chapter') ?? null } })
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'flyleaf', null, { timeout: 30000 })
    await page.waitForTimeout(2200)
    const primer = page.locator('[data-testid="nr-front-landing"] [data-testid="nr-title-page"] [data-testid="nr-primer-line-primer"]').first()
    await primer.waitFor({ state: 'visible', timeout: 10000 })
    await primer.click()
    const body = page.locator('[data-testid="lab-book-primer-body"]').first()
    await body.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})
    check(`${name}: the title page's Primer link opens the Primer`, await body.isVisible().catch(() => false))
    await page.keyboard.press('Escape')
    await body.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(600)
    const closed = await lab()
    check(`${name}: closing the Primer keeps the reader in chapter 1, no place written`, closed.chapter === '1' && (await placeOf(page)) === null, JSON.stringify({ ...closed, place: await placeOf(page) }))
    await page.keyboard.press('ArrowLeft')
    await page.waitForTimeout(2500)
    const back = await lab()
    const links = await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-front-landing"] [data-testid="nr-title-page"] .nr-tp-link')].map(el => {
      const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return { id: el.getAttribute('data-testid'), shown: r.width > 0 && getComputedStyle(el).visibility !== 'hidden' && Number(getComputedStyle(el).opacity) > 0.5, hit: !!hit && (hit === el || el.contains(hit)) }
    }))
    fs.writeFileSync(path.join(OUT, `primer-back${reduced ? '-reduced' : ''}.png`), await page.screenshot())
    check(`${name}: paging back from the first page brings the title page back at rest (data-nr-fly "flyleaf")`, back.fly === 'flyleaf'
      && await visible(page, '[data-testid="nr-front-landing"] [data-testid="nr-title-page"]'), JSON.stringify(back))
    check(`${name}: the title page's links are shown and take the pointer`, links.length > 0 && links.every(l => l.shown && l.hit), JSON.stringify(links))
    const gallery = page.locator('[data-testid="nr-front-landing"] [data-testid="nr-title-page"] [data-testid="nr-primer-line-characters"]').first()
    if (CHARACTER_GALLERY_OFFERED) {
      if (await gallery.isVisible().catch(() => false)) await gallery.click({ timeout: 3000 }).catch(() => {})
      const people = page.locator('[data-testid="lab-book-characters"]').first()
      await people.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {})
      check(`${name}: its Character gallery link opens the gallery`, await people.isVisible().catch(() => false))
    } else check(`${name}: no Character gallery link while it is hidden (Anders, 25 Dec 2026)`, await gallery.count() === 0)
    check(`${name}: still no place written`, (await placeOf(page)) === null, JSON.stringify(await placeOf(page)))
  } catch (error) {
    check(`${name}: ran`, false, String(error).slice(0, 300))
  }
  await close()
}

// 2. A book already begun opens at its place: no opening, no title page.
{
  const now = Date.now() - 60000
  const placeAt = { bookId: BOOK, headerBook: BOOK, chapterNumber: 3, sequentialChapter: 3, paragraphIndex: 2, wordIndex: 0, pageIndex: 0, primaryEditionKey: 'modern-en', readerMode: 'read', updatedAt: now, deviceId: 'check-device', rev: 1 }
  const record = { books: { [BOOK]: placeAt }, finished: {}, owner: null, hidden: {}, lastSettledBookId: BOOK, lastSettledAt: now, updatedAt: now, deviceId: 'check-device' }
  const { page, close } = await open({ view: 'desk', place: record })
  try {
    // A returning reader's desk: the book and its Continue.
    await page.locator('.rt-continue:visible, #read-featured:visible').first().click({ timeout: 30000 })
    await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 20000 })
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-chapter') && document.querySelector('[data-testid="nr-chapter-head"], [data-testid="nr-text"]'), null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1500)
    const state = await page.evaluate(() => ({ chapter: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-chapter'), title: window.__titleSeen, opening: !!window.__tinctOpeningLast, record: sessionStorage.getItem('tinct:opening') }))
    check('resume: opens at the saved place (chapter 3)', state.chapter === '3', JSON.stringify(state))
    check('resume: no opening motion and no title page at any moment', !state.opening && !state.title && !state.record, JSON.stringify(state))
  } catch (error) {
    check('resume: ran', false, String(error).slice(0, 300))
  }
  await close()
}

// 3. The switch off: no opening is written or drawn.
{
  const { page, desk, close } = await open({ view: 'desk', switchOn: false })
  try {
    await tapHero(page, desk).catch(() => {})
    await page.waitForTimeout(1500)
    const state = await page.evaluate(() => ({ record: sessionStorage.getItem('tinct:opening'), overlay: !!document.getElementById('nr-opening'), trace: !!window.__tinctOpeningLast, nr: document.documentElement.getAttribute('data-new-reader') }))
    check('switch off: no opening hand-off and no overlay', !state.record && !state.overlay && !state.trace && state.nr !== '1', JSON.stringify(state))
  } catch (error) {
    check('switch off: ran', false, String(error).slice(0, 300))
  }
  await close()
}

// 4. Reduced motion: a cross-fade.
{
  const { page, desk, close } = await open({ view: 'desk', reduced: true })
  try {
    await tapHero(page, desk)
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
    const trace = await page.evaluate(() => ({ ...window.__tinctOpeningLast, control: undefined }))
    check('reduced motion: a cross-fade, no cover motion', trace.mode === 'fade' && trace.swing == null, JSON.stringify(trace))
    check('reduced motion: lands on the title page facing chapter 1', await visible(page, '[data-testid="nr-front-landing"]'))
  } catch (error) {
    check('reduced motion: ran', false, String(error).slice(0, 300))
  }
  await close()
}

// 6. Triage of 11 Dec 2026. Bug 14: the Bible has no landing, so the opening must leave at once instead of waiting for
//    its 6 s give-up (OPENING_GIVE_UP_MS) on a page that was ready in under a second. And the return after a glance:
//    a book opened from the library and left without a turn comes back on the page that was seen, not the one after it
//    (the Bible came back at Genesis 1:9, Frankenstein a page into its letter).
/** A book's cover on the library's shelves, scrolled into view and clicked; resolves once the reader's URL commits. */
async function tapBook(page, book) {
  const cover = page.locator(`canvas[data-book="${book}"]`).first()
  await cover.scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  const box = await cover.boundingBox()
  const tappedAt = Date.now()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 20000 })
  return tappedAt
}
/** The first and last chapter word on each page in view (the title page has none). */
const pagesInView = page => page.evaluate(() => {
  const seen = el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(el).visibility !== 'hidden' }
  const words = [...document.querySelectorAll('[data-testid="lab-word"]')].filter(seen)
  const key = w => w ? { p: Number(w.dataset.paragraphIndex), w: Number(w.dataset.wordIndex) } : null
  const left = words.filter(w => w.getBoundingClientRect().left < innerWidth / 2), right = words.filter(w => w.getBoundingClientRect().left >= innerWidth / 2)
  return { chapter: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-chapter') ?? null, flyleaf: document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly ?? null, first: key(words[0]),
    left: left.length ? [key(left[0]), key(left.at(-1))] : null, right: right.length ? [key(right[0]), key(right.at(-1))] : null }
})
const textOnScreen = () => !document.getElementById('nr-opening') && !document.documentElement.hasAttribute('data-nr-book-opening')
  && document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true'
  && [...document.querySelectorAll('[data-testid="nr-text"], [data-testid="nr-chapter-head"]')].some(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 })
for (const book of ['bible', BOOK]) {
  const name = `${book} first opening, two-page view`
  const { page, close } = await open({ view: 'desk', book, chosen: false })
  try {
    const tappedAt = await tapBook(page, book)
    await page.waitForFunction(textOnScreen, null, { timeout: 30000, polling: 25 })
    const shownAfter = Date.now() - tappedAt
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 }).catch(() => {})
    const trace = await page.evaluate(() => { const t = window.__tinctOpeningLast; return t ? { mode: t.mode, ready: t.ready != null, settled: t.settled ?? null, overlayMs: t.end != null && t.t0 != null ? Math.round(t.end - t.t0) : null } : null })
    if (book === 'bible') {
      // The give-up is 6 s; a reader that is ready in about a second must not be hidden behind it (triage bug 14).
      // (Under 1 s on a desktop; the bound leaves a slow runner room and still sits far below the give-up.)
      // Book mode (Anders, 16 Dec 2026): the library's flight (S.fromlib, 500 → 1520 ms of the design's clock, 1020 ms)
      // comes before the navigation, so the bound from the tap carries it; the overlay's own bound is unchanged.
      const flight = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches) ? 1020 : 0
      check(`${name}: the opening leaves without waiting for its 6 s give-up; text on screen in ${shownAfter} ms (< ${4000 + flight} ms, the library's flight ${flight} ms included)`,
        shownAfter < 4000 + flight && !!trace && trace.overlayMs !== null && trace.overlayMs < 4000, JSON.stringify({ shownAfter, trace }))
    } else {
      console.log(`  ${name}: text on screen ${shownAfter} ms after the tap (control, report only) ${JSON.stringify(trace)}`)
    }
    await page.waitForTimeout(2500)
    const seen = await pagesInView(page)
    const placeBefore = await page.evaluate(book => { try { return JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.[book] ?? null } catch { return null } }, book)
    // Back to the library without turning a page, and the same cover again.
    await page.goBack()
    await page.waitForURL(/\/library/, { waitUntil: 'commit', timeout: 20000 })
    await page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1200)
    if (book === BOOK && seen.flyleaf === 'flyleaf' && placeBefore === null) {
      const action = await page.locator('#read-featured').innerText()
      check('a glance at the title page keeps Read on the featured book', action.trim() === 'Read', action)
    }
    await tapBook(page, book)
    await page.waitForFunction(textOnScreen, null, { timeout: 30000, polling: 25 })
    await page.waitForTimeout(2500)
    const back = await pagesInView(page)
    const same = (a, b) => !!a && !!b && a.p === b.p && a.w === b.w
    const firstSeen = seen.right?.[0] ?? seen.first
    // Book mode: a first opening rests on the title page, chapter 1 under the flyleaf (no words in view); it comes back there.
    const flyleaf = await page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly ?? null)
    if (!firstSeen && seen.chapter === '1' && seen.flyleaf === 'flyleaf') {
      check(`${book} glance and return: no place was written by the glance (the return comes from the reading log)`, placeBefore === null, JSON.stringify(placeBefore))
      check(`${book} glance and return: Book mode, it comes back on the title page it was opened on (the flyleaf, chapter 1)`, back.chapter === '1' && flyleaf === 'flyleaf', JSON.stringify({ seen, back, flyleaf }))
      await close()
      continue
    }
    const backPages = [back.left, back.right].filter(Boolean)
    check(`${book} glance and return: no place was written by the glance (the return comes from the reading log)`, placeBefore === null, JSON.stringify(placeBefore))
    check(`${book} glance and return: it comes back on the page that was seen, chapter ${seen.chapter}, from ${JSON.stringify(firstSeen)}`,
      back.chapter === seen.chapter && backPages.some(pair => same(pair[0], firstSeen)), JSON.stringify({ seen, back }))
  } catch (error) {
    check(`${name}: ran`, false, String(error).slice(0, 300))
  }
  await close()
}

// 7. The second desktop opening (D12, Anders 17 Dec 2026), behind ?opening=2 on top of the new reader's switch
//    (newReader/opening/openingTwo.ts): the library navigates at the tap, the reader's page flies the book from the
//    card's own place, the library's picture stays behind it until the board opens and dissolves only then, and it ends
//    on the reader's spread. Without the switch none of it runs. Reduced motion keeps the cross-fade. For a reader that
//    is late the book settles and lies still, and its board then opens from rest (Anders, 31 Dec 2026: the book that
//    breathed while it waited read as "a jump at the end"); one that is too late (OPENING_GIVE_UP_MS) is simply shown.
{
  /** Every frame of the reader's page: is a book drawn (the shelf's card or the flying book), and the library's picture. */
  const watch = () => {
    if (location.pathname !== '/reader') return
    window.__two = []
    const tick = now => {
      const shelf = document.querySelector('[data-nr-opening-shelf]')
      const lift = document.querySelector('#nr-opening .flybook')?.parentElement
      // The board's swing (delight/readerOpening.ts, baked): how far the book has glided (0 closed, 1 open) at u of its time.
      const wrap = document.getElementById('nr-opening') ? null : document.querySelector('.lab[data-new-reader="1"] .lab-page-wrap')
      const swing = wrap?.getAnimations().find(a => a.playState === 'running' && Number(a.effect?.getComputedTiming().duration) > 0)
      const glide = swing && wrap.offsetWidth > 0 ? { u: Number(swing.currentTime) / Number(swing.effect.getComputedTiming().duration), frac: 1 + (parseFloat(getComputedStyle(wrap).translate) || 0) / (wrap.offsetWidth / 4) } : null
      window.__two.push({
        now, stage: !!document.getElementById('nr-opening'), card: !!document.querySelector('[data-nr-opening-card]'), fly: !!document.querySelector('#nr-opening .flybook'),
        shelf: shelf ? shelf.getAttribute('data-nr-opening-shelf') : null, opacity: shelf ? Number(getComputedStyle(shelf).opacity) : null,
        lift: lift ? getComputedStyle(lift).transform : null, glide,
      })
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }
  const openTwo = async (options, { two = true, slow = 0 } = {}) => {
    const opened = await open({ view: 'desk', ...options })
    await opened.page.context().addInitScript(watch)
    await opened.page.route('**/api/**', route => route.fulfill({ status: 404, body: '' }))
    // A slow reader: its own bundles arrive late (the opening's head script is not among them).
    // A preload can collapse a whole network round trip. Hold only the app entry
    // until the independent head script lands, so this case always exercises the wait.
    if (slow === 'after-landing') {
      await opened.page.route(/\/assets\/index-[^/]+\.js(\?|$)/, async route => {
        if (new URL(route.request().frame().url()).pathname === '/reader') {
          await opened.page.waitForFunction(() => window.__tinctOpeningLast?.landed != null, null, { timeout: 5500 })
          await opened.page.waitForTimeout(660)
        }
        await route.continue().catch(() => {})
      })
    } else if (slow) await opened.page.route(/\/assets\/(?!reader-(?:opening|boot)-)[^/]+\.js(\?|$)/, async route => { if (/\/reader/.test(route.request().frame().url())) await new Promise(r => setTimeout(r, slow)); await route.continue().catch(() => {}) })
    { await opened.page.goto(`${BASE}/library?sharedReader=1&newReader=1&openingFrame=0${two ? '' : '&opening=1'}`, { waitUntil: 'domcontentloaded' }); await opened.page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {}); await opened.page.waitForTimeout(800) }
    return opened
  }
  const traceOf = page => page.evaluate(() => ({ ...window.__tinctOpeningLast, control: undefined }))
  const onSpread = page => page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'flyleaf' && !document.getElementById('nr-opening') && !document.querySelector('[data-nr-opening-shelf]'))

  // On: the phases in order.
  {
    const { page, desk, close } = await openTwo({})
    try {
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
      await page.screenshot({ path: path.join(OUT, 'two-handover.png') })
      await page.waitForTimeout(450)
      await page.screenshot({ path: path.join(OUT, 'two-swing.png') })
      await page.waitForFunction(() => !document.querySelector('[data-nr-opening-shelf]'), null, { timeout: 8000 }).catch(() => {})
      await page.waitForTimeout(600)
      await page.screenshot({ path: path.join(OUT, 'two-end.png') })
      const t = await traceOf(page), seen = await page.evaluate(() => window.__two)
      check('opening 2: flight, landing, hand-over and end in order', t.mode === 'fade' && t.t0 <= t.flight && t.flight < t.landed && t.landed <= t.handover && t.handover <= t.end + 50, JSON.stringify({ ...t, rest: Math.round(t.handover - t.landed) }))
      const before = seen.filter(s => s.stage && s.now >= t.t0 + 20 && s.now < t.landed)
      check('opening 2: no frame without the book from the tap to the landing', before.length > 10 && before.every(s => s.card || s.fly), `${before.filter(s => !s.card && !s.fly).length} of ${before.length} frames empty`)
      check('opening 2: the library\'s picture stays whole until the board opens', seen.filter(s => s.shelf === 'over').length > 10 && seen.every(s => s.shelf !== 'over' || s.opacity === 1) && seen.every(s => s.opacity == null || s.opacity === 1 || s.now >= t.handover - 20))
      const fading = seen.filter(s => s.shelf === 'under' && s.opacity > 0 && s.opacity < 1)
      check('opening 2: it dissolves gradually once the board opens (about 0.9 s: the 520 ms swing, then the room)', fading.length > 10 && fading.at(-1).now - t.handover > 750 && fading.at(-1).now - t.handover < 2200, `${fading.length} frames, last ${fading.length ? Math.round(fading.at(-1).now - t.handover) : '-'} ms after the hand-over`)
      check('opening 2: ends on the reader\'s spread, endpaper facing the title page', await onSpread(page) && await visible(page, '[data-testid="nr-front-landing"]'))
      check('opening 2: no place written', await placeOf(page) == null)
      console.log(`  opening 2 (report only): flight ${Math.round(t.landed - t.flight)} ms, rest on the closed cover ${Math.round(t.handover - t.landed)} ms, waited ${!!t.waited}`)
    } catch (error) {
      check('opening 2: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // Off (?opening=1): the opening every reader had before 23 Dec 2026, kept by the library for this device.
  {
    const { page, desk, close } = await openTwo({}, { two: false })
    try {
      const kept = await page.evaluate(() => localStorage.getItem('tinct:opening-version'))
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
      const t = await traceOf(page), seen = await page.evaluate(() => window.__two)
      check('opening 2 off: no flight on the reader\'s page, no library picture kept', kept === '1' && t.flight == null && seen.every(s => !s.fly && s.shelf == null), JSON.stringify(t))
    } catch (error) {
      check('opening 2 off: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // Reduced motion with the switch on: the cross-fade.
  {
    const { page, desk, close } = await openTwo({ reduced: true })
    try {
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
      const t = await traceOf(page), seen = await page.evaluate(() => window.__two)
      check('opening 2, reduced motion: a short cross-fade, no flight', t.mode === 'fade' && t.flight == null && t.swing == null && seen.every(s => !s.fly && s.shelf == null), JSON.stringify(t))
      check('opening 2, reduced motion: lands on the title page facing chapter 1', await visible(page, '[data-testid="nr-front-landing"]'))
    } catch (error) {
      check('opening 2, reduced motion: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // A machine that draws two frames a second, with a reader that is late too. The book must land before the overlay goes (Linux WebKit in CI, 23 Dec 2026: cut in mid-flight to a white page).
  {
    const { page, desk, close } = await openTwo({}, { slow: 9000 })
    try {
      await page.context().addInitScript(() => {
        if (location.pathname !== '/reader') return
        const frame = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = done => document.querySelector('#nr-opening .flybook') ? window.setTimeout(() => done(performance.now()), 500) : frame(done)
      })
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 40000 })
      const t = await traceOf(page)
      check('opening 2, two frames a second: the book lands before the give-up ends the opening', t.landed != null && t.end >= t.landed && t.end - t.t0 < 19000,
        JSON.stringify({ landed: t.landed == null ? null : Math.round(t.landed - t.t0), end: Math.round(t.end - t.t0) }))
    } catch (error) {
      check('opening 2, two frames a second: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // The reader is up but its book is not made yet (a slow iPad): past the give-up the closed book still waits, for leaving
  // would show an empty page (25 Dec 2026: the overlay left after 6 s, the reader's book came 11 s later).
  {
    const { page, desk, close } = await openTwo({})
    try {
      await page.route(/\/assets\/flyController-[^/]+\.js(\?|$)/, async route => { await new Promise(r => setTimeout(r, 9000)); await route.continue().catch(() => {}) })
      await page.context().addInitScript(() => {
        if (location.pathname !== '/reader') return
        window.__empty = 0
        const look = () => {
          const lab = document.querySelector('.lab')
          if (lab && !document.getElementById('nr-opening') && (lab.dataset.nrFly === 'pending' || (!lab.dataset.nrFly && lab.dataset.nrFlyBoot === 'pending'))) window.__empty++
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      })
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 40000 })
      const t = await traceOf(page)
      await page.waitForFunction(() => document.querySelector('.lab')?.dataset.nrFly === 'flyleaf', null, { timeout: 20000 })
      const empty = await page.evaluate(() => window.__empty)
      check('opening 2, the reader\'s book not made yet: the closed book waits for it, never an empty page', empty === 0 && t.waited === true && t.handover != null && t.end - t.t0 > 7500, JSON.stringify({ empty, end: Math.round(t.end - t.t0), handover: t.handover != null }))
    } catch (error) {
      check('opening 2, the reader\'s book not made yet: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // A late reader: the book settles on the table and lies still, then opens from rest. Too late: the overlay goes and the
  // reader is shown. (Until 31 Dec 2026 the book breathed while it waited, rising 6 px and back: Anders saw it as "a jump
  // at the end ... whilst it's doing that you're sorta just left waiting". These two checks asserted that motion.)
  for (const [name, slow] of [['late', 'after-landing'], ['too late', 9000]]) {
    const { page, desk, close } = await openTwo({}, { slow })
    try {
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 40000 })
      const t = await traceOf(page), seen = await page.evaluate(() => window.__two)
      const waiting = seen.filter(s => s.fly && s.now > t.landed + 20 && s.now < (t.handover ?? t.end) - 20)
      // Frame to frame: the landed book does not rise again or move at all while it waits.
      const moved = waiting.filter((s, i) => i > 0 && s.lift !== waiting[i - 1].lift).length
      if (name === 'late') {
        check('opening 2, a late reader: the book lands and lies still until the reader is ready (no hop), then opens', t.waited === true && waiting.length > 10 && moved === 0 && (t.handover != null || t.end - t.t0 > 5500), JSON.stringify({ waited: t.waited, frames: waiting.length, moved, rest: t.handover && Math.round(t.handover - t.landed) }))
        // From rest: in the first 30 % of its time the book has glided less than 3/4 of that share of its way (the board
        // that goes on with a flight's motion, for a reader ready in time, has glided about its share or more).
        const early = seen.filter(s => s.glide && s.glide.u > 0 && s.glide.u <= .3)
        const jolt = early.filter(s => s.glide.frac > .75 * s.glide.u + .01)
        // A busy page can paint no frame in that time (the reader settles under the board): then it is only reported.
        if (early.length) check('opening 2, a late reader: the board opens from rest, no jump out of the stillness', jolt.length === 0, JSON.stringify({ samples: early.length, jolt: jolt.map(s => s.glide), first: early[0].glide }))
        else console.log('! opening 2, a late reader: no frame in the first 30 % of the board\'s swing to judge its start by (reported)')
      } else {
        check('opening 2, a reader too late: the overlay leaves at the give-up, the book still on the table', t.handover == null && t.end - t.t0 > 5500 && t.end - t.t0 < 7500 && moved === 0, JSON.stringify({ ms: Math.round(t.end - t.t0), frames: waiting.length, moved }))
      }
      // The state asserted, not a fixed wait: the board has opened and the library's picture has finished dissolving
      // (1.5 s from the hand-over; a fixed 1.5 s wait raced it on CI).
      await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'flyleaf' && !document.getElementById('nr-opening') && !document.querySelector('[data-nr-opening-shelf]'), null, { timeout: 30000 }).catch(() => {})
      await page.waitForTimeout(300)
      check(`opening 2, a reader ${name}: ends on the reader's spread`, await onSpread(page) && await visible(page, '[data-testid="nr-front-landing"]'))
    } catch (error) {
      check(`opening 2, a reader ${name}: ran`, false, String(error).slice(0, 300))
    }
    await close()
  }
}

// 8. Scroll mode's opening from the shelf behind ?opening=2 (PROPOSAL.md § 3 "Opening from the library (`scroll`
//    variant)", the design's S.fromlib 'scroll'; newReader/opening/scrollFlight.ts, delight/scrollMode.ts `handedOpen`):
//    the reader's page flies the book from the tapped cover to the top of the sheet, where it tips back onto the top
//    roller's axis; the rollers appear and grow, and the lower roller unrolls the sheet. The library's picture stays
//    whole behind it until the rollers appear, then dissolves over 1.5 s. Checked twice: in real time (phases, timing,
//    a late reader, one too late, reduced motion, the switch off), and stepped a frame at a time with every animation
//    held (16.67 ms a step: each frame's geometry, no jump between any two, no flash, and the last frame against the
//    reader at rest).
{
  const watch = () => {
    if (location.pathname !== '/reader') return
    window.__sc = []
    window.__scSample = now => {
      const q = s => document.querySelector(s), cs = e => getComputedStyle(e)
      const fw = q('[data-nr-scroll-flight-book]'), bk = fw?.querySelector('.flybook'), lift = bk?.parentElement
      const top = q('.nr-scroll-layer > .nr-roller.is-top'), un = q('.nr-scroll-layer > .nr-roller.is-unroll'), cur = q('.nr-scroll-curtain')
      const shelf = q('img[data-nr-opening-shelf]'), cp = q('[data-nr-scroll-curtain-picture]'), head = q('.nr-header')
      const r = e => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height] }
      return {
        now, stage: !!q('#nr-opening'), card: !!q('[data-nr-opening-card]'), fly: !!bk, flyO: fw ? Number(cs(fw).opacity) : null, bk: r(bk), lift: lift ? cs(lift).transform : null,
        top: r(top), topO: top ? Number(cs(top).opacity) : null, un: r(un), cur: r(cur), shelf: shelf ? shelf.getAttribute('data-nr-opening-shelf') : null,
        shelfO: shelf ? Number(cs(shelf).opacity) : null, cpO: cp ? Number(cs(cp).opacity) : null, head: head ? Number(cs(head).opacity) : null,
        open: !!q('.lab[data-nr-scroll-open]'), scroll: !!q('.lab[data-nr-scroll]'),
      }
    }
    const tick = now => { window.__sc.push(window.__scSample(now)); requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
    // Every inline style written on the page, and when (the motion is the compositor's: none while it plays).
    window.__scStyle = []
    new MutationObserver(list => { for (const m of list) window.__scStyle.push({ now: performance.now(), on: `${m.target.nodeName.toLowerCase()}.${String(m.target.className?.baseVal ?? m.target.className).split(' ')[0]}` }) }).observe(document.documentElement, { attributes: true, attributeFilter: ['style'], subtree: true })
  }
  /** Every animation of the reader's page held; `__step(dt)` moves them all on by dt (as the offline video is made). */
  const stepper = () => {
    if (location.pathname === '/library') { try { delete window.PageSwapEvent } catch { /* no view transition */ } }
    if (location.pathname !== '/reader') return
    const el = new Map(), held = new WeakSet(), over = new WeakSet(), P = Animation.prototype, pause = P.pause, anim = Element.prototype.animate
    P.pause = function () { held.add(this); return pause.call(this) }
    P.play = function () { held.delete(this); if (!el.has(this)) el.set(this, 0); return pause.call(this) }
    Element.prototype.animate = function (k, o) { const a = anim.call(this, k, o); pause.call(a); el.set(a, 0); return a }
    window.__step = dt => {
      for (const a of document.getAnimations()) if (!el.has(a) && !over.has(a)) { el.set(a, 0); try { pause.call(a) } catch { /* gone */ } }
      for (const [a, e] of el) {
        if (held.has(a)) continue
        if (a.playState === 'idle' || a.playState === 'finished') { el.delete(a); continue }
        const n = e + dt, end = a.effect?.getComputedTiming().endTime
        try { if (Number.isFinite(end) && n >= end) { el.delete(a); over.add(a); a.finish() } else { el.set(a, n); a.currentTime = n } } catch { el.delete(a) }
      }
    }
  }
  const openScroll = async (options, { two = true, slow = 0, stepped = false } = {}) => {
    const opened = await open({ view: 'margin', ...options })
    await opened.page.context().addInitScript(watch)
    if (stepped) await opened.page.context().addInitScript(stepper)
    await opened.page.route('**/api/**', route => route.fulfill({ status: 404, body: '' }))
    if (slow) await opened.page.route(/\/assets\/(?!reader-(?:opening|boot)-)[^/]+\.js(\?|$)/, async route => { if (/\/reader/.test(route.request().frame().url())) await new Promise(r => setTimeout(r, slow)); await route.continue().catch(() => {}) })
    { await opened.page.goto(`${BASE}/library?sharedReader=1&newReader=1&openingFrame=0${two ? '' : '&opening=1'}`, { waitUntil: 'domcontentloaded' }); await opened.page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {}); await opened.page.waitForTimeout(800) }
    return opened
  }
  const traceOf = page => page.evaluate(() => ({ ...window.__tinctOpeningLast, control: undefined }))
  /** At rest in Scroll mode at the head of the book: the scroll drawn, the title page's sheet on it, nothing left over. */
  const atRest = page => page.evaluate(() => {
    const root = document.querySelector('[data-testid="lab-root"]'), sc = root?.querySelector('[data-testid="continuous-reader"]')
    const top = document.querySelector('.nr-scroll-layer > .nr-roller.is-top'), b = top?.getBoundingClientRect()
    return {
      scroll: root?.getAttribute('data-nr-scroll') === '1' && root?.dataset.nrLayout === 'margin', open: !!root?.hasAttribute('data-nr-scroll-open'), scrollTop: sc ? sc.scrollTop : null,
      left: ['#nr-opening', '[data-nr-opening-shelf]', '.nr-scroll-curtain', '.nr-roller.is-unroll', '[data-nr-scroll-flight-book]'].filter(s => document.querySelector(s)),
      flight: document.documentElement.hasAttribute('data-nr-scroll-flight') || document.documentElement.hasAttribute('data-nr-book-opening'),
      roller: b ? [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] : null, rollerO: top ? getComputedStyle(top).opacity : null,
      header: getComputedStyle(document.querySelector('.nr-header')).opacity, title: !!document.querySelector('.nr-front.is-sheet [data-testid="nr-title-page"], .nr-front.is-sheet .nr-tp'),
      kept: sessionStorage.getItem('tinct:desk-shelf'),
    }
  })
  const rested = r => r.scroll && !r.open && r.scrollTop === 0 && r.left.length === 0 && !r.flight && r.rollerO === '1' && r.header === '1' && r.title && r.kept == null
  const settled = page => page.waitForFunction(() => { const root = document.querySelector('[data-testid="lab-root"]'); return root?.getAttribute('data-nr-scroll') === '1' && !root.hasAttribute('data-nr-scroll-open') && !document.getElementById('nr-opening') && !document.querySelector('[data-nr-opening-shelf]') }, null, { timeout: 30000 })
  let restPicture = null

  // Off (?opening=1), as before 23 Dec 2026 (the library dims to the room, the reader unrolls the scroll itself).
  {
    const { page, desk, close } = await openScroll({}, { two: false })
    try {
      const kept = await page.evaluate(() => localStorage.getItem('tinct:opening-version'))
      await tapHero(page, desk)
      const desk0 = await page.evaluate(() => sessionStorage.getItem('tinct:desk-shelf'))
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
      await settled(page)
      await page.waitForTimeout(500)
      const t = await traceOf(page), seen = await page.evaluate(() => window.__sc), rest = await atRest(page)
      check('scroll opening off: no flight, no library picture kept, no curtain, the unroll as before', kept === '1' && desk0 == null && t.mode === 'settle' && t.flight == null && t.scroll == null && seen.every(s => !s.fly && s.shelf == null && s.cur == null) && seen.some(s => s.un), JSON.stringify(t))
      check('scroll opening off: ends in Scroll at the head of the book', rested(rest), JSON.stringify(rest))
      restPicture = await page.screenshot()
      fs.writeFileSync(path.join(OUT, 'scroll-off-rest.png'), restPicture)
    } catch (error) {
      check('scroll opening off: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // On, in real time: the phases in order and their timing.
  {
    const { page, desk, close } = await openScroll({})
    try {
      const shelf = await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
      await settled(page)
      await page.waitForTimeout(500)
      const t = await traceOf(page), seen = await page.evaluate(() => window.__sc), rest = await atRest(page)
      const tip = t.scroll?.tip ?? NaN, rollers = tip + 290
      check('scroll opening: flight, hand-over, tip and end in order', t.mode === 'settle' && t.view === 'sheet' && t.t0 <= t.flight && t.flight <= t.handover && t.handover <= tip + 20 && tip < t.end && t.end - tip > 300 && t.end - tip < 700, JSON.stringify({ ...t, flightToTip: Math.round(tip - t.flight), tipToEnd: Math.round(t.end - tip) }))
      const flown = seen.filter(s => s.stage && s.now >= t.t0 + 20 && s.now < tip)
      check('scroll opening: no frame without the book from the tap to the tip', flown.length > 10 && flown.every(s => s.card || s.fly), `${flown.filter(s => !s.card && !s.fly).length} of ${flown.length} frames empty`)
      const first = seen.find(s => s.fly)
      const off = first ? Math.max(Math.abs(first.bk[0] - shelf.x), Math.abs(first.bk[1] - shelf.y), Math.abs(first.bk[2] - shelf.w), Math.abs(first.bk[3] - shelf.h)) : NaN
      // The lift's first frames only raise the shadow (the book starts to move 120 ms in): a frame or two late it is still there.
      check('scroll opening: the book lifts from the tapped cover\'s own rectangle', off <= 2.5, `${off.toFixed(2)} px off the cover`)
      const whole = seen.filter(s => s.shelf && s.now < rollers - 34)
      check('scroll opening: the library\'s picture stays whole until the rollers appear', whole.length > 10 && whole.every(s => s.shelfO === 1 && (s.cpO == null || s.cpO === 1)), `${whole.filter(s => s.shelfO !== 1).length} of ${whole.length} frames changed`)
      const fading = seen.filter(s => s.shelf === 'under' && s.shelfO > 0 && s.shelfO < 1)
      const steps = fading.slice(1).map((s, i) => ({ d: fading[i].shelfO - s.shelfO, dt: s.now - fading[i].now }))
      check('scroll opening: it dissolves gradually as the scroll opens (1.5 s from the rollers\' first frame, never a jump)', fading.length > 30 && fading[0].now >= rollers - 34 && fading.at(-1).now - rollers > 1200 && fading.at(-1).now - rollers < 1700 && steps.every(s => s.d > -1e-6 && s.d <= .0014 * s.dt + .01), `${fading.length} frames, ${fading.length ? Math.round(fading[0].now - rollers) : '-'} to ${fading.length ? Math.round(fading.at(-1).now - rollers) : '-'} ms after the rollers' first frame, largest step ${Math.max(...steps.map(s => s.d)).toFixed(3)}`)
      check('scroll opening: the picture over the sheet dissolves with the one behind it', seen.every(s => s.cpO == null || s.shelfO == null || s.shelf !== 'under' || Math.abs(s.cpO - s.shelfO) < .02))
      const topIn = seen.find(s => s.topO > 0), gone = seen.find(s => s.now > tip && !s.fly)
      check('scroll opening: the rollers appear as the book goes into them', !!topIn && topIn.now >= rollers - 20 && topIn.now <= rollers + 120 && !!gone && gone.now - tip > 380 && gone.now - tip < 560, JSON.stringify({ rollers: topIn && Math.round(topIn.now - tip), bookGone: gone && Math.round(gone.now - tip) }))
      const run = seen.filter(s => s.un && s.now > tip + 510 && s.un[1] < 900)
      check('scroll opening: the lower roller runs down the sheet and off the screen', run.length > 30 && run.every((s, i) => i === 0 || s.un[1] >= run[i - 1].un[1] - .01) && run.at(-1).un[1] > 850, `${run.length} frames`)
      // From the tip's first frame to the end of the unroll (1650 ms later) nothing writes a style on the scroll, the sheet
      // or the book: the frames are the compositor's. (The overlay leaving, 410 ms in, takes its own nodes away.)
      const wrote = (await page.evaluate(() => window.__scStyle)).filter(w => w.now > tip + 20 && w.now < tip + 1650 && /nr-roller|nr-scroll|lab-page-wrap|nr-front|flybook|nr-header|continuous-reader/.test(w.on))
      check('scroll opening: no style is written during the motion (no frame is drawn by script)', wrote.length === 0, wrote.length ? `${wrote.length} writes: ${[...new Set(wrote.map(w => w.on))].join(', ')}` : '')
      check('scroll opening: ends in Scroll at the head of the book, title page on the sheet', rested(rest), JSON.stringify(rest))
      check('scroll opening: no place written', await placeOf(page) == null)
      const end = await page.screenshot()
      fs.writeFileSync(path.join(OUT, 'scroll-on-rest.png'), end)
      if (restPicture) {
        const [any, far] = await differ(restPicture, end, [8, 48])
        check('scroll opening: at rest it is the reader the switch-off opening leaves, pixel for pixel', any <= .0005 && far === 0, `${(any * 100).toFixed(3)} % of pixels differ by more than 8 levels, ${(far * 100).toFixed(3)} % by more than 48`)
      }
      console.log(`  scroll opening (report only): in time for the reference's tip ${!!t.scroll?.inTime}, flight to tip ${Math.round(tip - t.flight)} ms (750 in the reference), waited ${!!t.waited}`)
    } catch (error) {
      check('scroll opening: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // On, stepped a frame at a time: every animation is held and moved on by 16.67 ms, as the offline video is made.
  {
    const { page, desk, close } = await openScroll({}, { stepped: true })
    try {
      const shelf = await tapHero(page, desk)
      await page.waitForFunction(() => window.__step && document.getElementById('nr-opening'), null, { timeout: 20000 })
      const log = [], shots = new Map(), props = []
      const luma = async png => { const blank = await browser.newPage(); const v = await blank.evaluate(async src => { const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = src }); const c = document.createElement('canvas'); c.width = 360; c.height = 225; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 360, 225); const d = x.getImageData(0, 0, 360, 225).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; return s / (d.length / 4) }, `data:image/png;base64,${png.toString('base64')}`); await blank.close(); return v }
      let done = 0
      for (let k = 0; k < 420 && done < 4; k++) {
        const s = await page.evaluate(() => new Promise(r => { window.__step(1000 / 60); requestAnimationFrame(() => requestAnimationFrame(() => r({ ...window.__scSample(0), end: window.__tinctOpeningLast?.end ?? null }))) }))
        log.push(s)
        // The opening's own animations (the book, the rollers, the sheet, the curtain, the picture, the bar): their properties.
        if (k % 10 === 5) for (const p of await page.evaluate(() => [...new Set(document.getAnimations().filter(a => a.effect?.target?.matches?.('[data-nr-scroll-flight-book], [data-nr-scroll-flight-book] *, .nr-scroll-layer *, .lab-page-wrap[data-nr-surface], .nr-front.is-sheet, img[data-nr-opening-shelf], .nr-header')).flatMap(a => a.effect.getKeyframes().flatMap(f => Object.keys(f))))].filter(p => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)))) if (!props.includes(p)) props.push(p)
        const under = s.shelf === 'under', before = log.at(-2)
        // Pictures: either side of the hand-over, every fourth frame (for a flash), and the last frames.
        if (k % 4 === 0 || (under && before && before.shelf !== 'under') || (!under && s.shelf === 'over') || (s.scroll && s.un && s.un[1] > 900) || (s.scroll && !s.open)) shots.set(k, await page.screenshot())
        if (s.scroll && !s.open && s.shelf == null && s.end != null) done++
      }
      const at = i => log[i]
      const flyFrom = log.findIndex(s => s.fly), handed = log.findIndex(s => s.shelf === 'under'), topFrom = log.findIndex(s => s.topO > 0), flyTo = log.findLastIndex(s => s.fly), openTo = log.findLastIndex(s => s.open)
      check('scroll opening, stepped: it ran to the reader at rest', flyFrom >= 0 && handed >= 0 && topFrom > flyFrom && flyTo > topFrom && openTo > flyTo && done >= 4, JSON.stringify({ frames: log.length, flyFrom, handed, topFrom, flyTo, openTo }))
      // 1. Lift-off: the first frame of the book is the cover's own rectangle; no frame without one.
      const f0 = at(flyFrom).bk
      check('scroll opening, stepped: lift-off from the cover\'s exact rectangle, no frame without the book', log.slice(0, flyTo).every(s => !s.stage || s.card || s.fly) && Math.max(Math.abs(f0[0] - shelf.x), Math.abs(f0[1] - shelf.y), Math.abs(f0[2] - shelf.w), Math.abs(f0[3] - shelf.h)) <= .6, JSON.stringify({ book: f0.map(v => Math.round(v * 100) / 100), cover: shelf }))
      // 2. Continuity: the largest step between two frames, and the largest change of step (a pop is a step unlike its neighbours).
      const series = (pick, from, to) => log.slice(from, to + 1).map(pick).filter(v => v != null)
      const worst = v => ({ step: Math.max(0, ...v.slice(1).map((x, i) => Math.abs(x - v[i]))), jolt: Math.max(0, ...v.slice(2).map((x, i) => Math.abs(x - 2 * v[i + 1] + v[i]))) })
      // The flight (to the tip's start, 45 frames in): the book's centre and size.
      const tipAt = flyFrom + 45
      const cx = worst(series(s => s.bk && s.bk[0] + s.bk[2] / 2, flyFrom, tipAt)), cy = worst(series(s => s.bk && s.bk[1] + s.bk[3] / 2, flyFrom, tipAt)), bw = worst(series(s => s.bk && s.bk[2], flyFrom, tipAt))
      check('scroll opening, stepped: the flight glides (no step unlike its neighbours)', cx.step < 30 && cy.step < 30 && cx.jolt < 3 && cy.jolt < 3 && bw.jolt < 2, JSON.stringify({ cx, cy, bw }))
      // (The rollers grow from the book's width in 220 ms, the design's: their step changes by up to 53 px a frame.)
      // The tip: the book's top edge goes to the roller's axis and its depth closes; the join with the flight is smooth.
      const topEdge = worst(series(s => s.bk && s.flyO > .5 ? s.bk[1] : null, tipAt - 3, flyTo)), joinX = worst(series(s => s.bk && s.bk[0] + s.bk[2] / 2, tipAt - 4, tipAt + 4)), joinY = worst(series(s => s.bk && s.bk[1], tipAt - 4, tipAt + 4))
      check('scroll opening, stepped: the tip joins the flight without a jump', joinX.jolt < 3 && joinY.jolt < 3 && topEdge.step < 16, JSON.stringify({ joinX, joinY, topEdge }))
      const flyO = worst(series(s => s.flyO, flyFrom, flyTo)), topO = worst(series(s => s.topO, topFrom - 2, openTo)), topW = worst(series(s => s.top && s.top[2], topFrom, openTo)), unY = worst(series(s => s.un && s.un[1], topFrom, openTo))
      check('scroll opening, stepped: book into roller, the rollers\' growth and the unroll are continuous', flyO.step <= .18 && topO.step <= .18 && topW.step < 150 && topW.jolt < 60 && unY.step < 40 && unY.jolt < 3.5, JSON.stringify({ flyO, topO, topW, unY }))
      const both = log.filter(s => s.fly && s.flyO > 0 && s.topO > 0).length
      check('scroll opening, stepped: the book and the roller are on screen together as one becomes the other', both >= 3, `${both} frames`)
      // 4. The library's picture: whole until the rollers' first frame, then a dissolve with no step over 2 %.
      const sh = series(s => s.shelfO, 0, log.length - 1), shW = worst(sh), firstFade = log.findIndex(s => s.shelfO != null && s.shelfO < 1), lastShelf = log.findLastIndex(s => s.shelf != null)
      check('scroll opening, stepped: the picture is whole until the rollers appear, then dissolves over 1.5 s', firstFade >= topFrom - 1 && firstFade <= topFrom + 2 && shW.step <= .025 && lastShelf - firstFade >= 85 && lastShelf - firstFade <= 92 && log.every(s => s.cpO == null || s.shelfO == null || Math.abs(s.cpO - s.shelfO) < 1e-6), JSON.stringify({ firstFade, topFrom, frames: lastShelf - firstFade, largestStep: shW.step }))
      check('scroll opening, stepped: the sheet is covered exactly to the lower roller\'s axis on every frame', log.filter(s => s.un && s.cur).length > 100 && log.every(s => !s.un || !s.cur || Math.abs(s.cur[1] - (s.un[1] + s.un[3] / 2)) < .01))
      // 5. Nothing outside where it belongs: the book never over the reader's bar, the rollers never wider than at rest.
      // (Over the library's picture the book flies as the design flies it; the reader's bar is not there yet.)
      // Past edge-on (83 of its 86 degrees) the book has no face to draw (its back is not drawn): measured up to there.
      const flown = log.slice(flyFrom, flyTo + 1).filter(s => s.bk), edgeOn = flown.indexOf(flown.reduce((a, b) => (b.bk[3] < a.bk[3] ? b : a)))
      const faces = flown.slice(0, edgeOn + 1), bookTop = Math.min(...faces.map(s => s.bk[1])), underBar = Math.min(900, ...faces.filter(s => s.shelf === 'under' && s.head > 0).map(s => s.bk[1])), restRoller = at(log.length - 1).top
      check('scroll opening, stepped: the book stays under the bar and the rollers within their place at rest', bookTop >= 0 && underBar >= 56 && log.every(s => (!s.top || (s.top[0] >= restRoller[0] - .01 && s.top[0] + s.top[2] <= restRoller[0] + restRoller[2] + .01)) && (!s.un || (s.un[0] >= restRoller[0] - .01 && s.un[0] + s.un[2] <= restRoller[0] + restRoller[2] + .01))), JSON.stringify({ bookTop: Math.round(bookTop * 10) / 10, bookTopOnceTheBarShows: Math.round(underBar * 10) / 10, restRoller }))
      // 7. Only transform and opacity are animated, and nothing writes a style while it plays.
      check('scroll opening, stepped: every animation is transform and opacity only', props.length > 0 && props.every(p => p === 'transform' || p === 'opacity'), props.join(', '))
      // 3. No flash: either side of the hand-over the same picture; no frame's brightness unlike its neighbours'; none blank.
      const keys = [...shots.keys()].sort((a, b) => a - b)
      const pair = keys.find(k => at(k).shelf === 'under' && shots.has(k - 1))
      if (pair != null) {
        const [any, far] = await differ(shots.get(pair - 1), shots.get(pair), [12, 64])
        check('scroll opening, stepped: the picture going under the reader changes nothing on screen', any <= .002 && far === 0, `${(any * 100).toFixed(3)} % of pixels over 12 levels, ${(far * 100).toFixed(3)} % over 64`)
      } else check('scroll opening, stepped: the picture going under the reader changes nothing on screen', false, 'no pair of frames across the hand-over')
      const every4 = keys.filter(k => k % 4 === 0), lumas = []
      for (const k of every4) lumas.push(await luma(shots.get(k)))
      const dl = lumas.slice(1).map((v, i) => Math.abs(v - lumas[i])), jl = lumas.slice(2).map((v, i) => Math.abs(v - 2 * lumas[i + 1] + lumas[i]))
      check('scroll opening, stepped: no flash and no blank frame (brightness of every fourth frame)', lumas.length > 40 && Math.min(...lumas) > 20 && Math.max(...lumas) < 238 && Math.max(...dl) < 32 && Math.max(...jl) < 9, JSON.stringify({ frames: lumas.length, min: Math.round(Math.min(...lumas)), max: Math.round(Math.max(...lumas)), largestStep: Number(Math.max(...dl).toFixed(1)), largestChangeOfStep: Number(Math.max(...jl).toFixed(1)) }))
      // 6. The last animated frame against the reader at rest.
      const lastOpen = keys.filter(k => at(k).open).at(-1), firstRest = keys.find(k => k > openTo)
      if (lastOpen != null && firstRest != null) {
        // Nothing moves: no pixel differs by more than 4 levels of 255 (a layer drawn with and without its animation differs by 1 or 2).
        const [any, some, far] = await differ(shots.get(lastOpen), shots.get(firstRest), [0, 4, 16])
        check('scroll opening, stepped: the last animated frame is the reader at rest, pixel for pixel', some === 0 && far === 0, `${(any * 100).toFixed(2)} % of pixels differ by 1 to 4 levels, none by more (frames ${lastOpen} and ${firstRest})`)
        fs.writeFileSync(path.join(OUT, 'scroll-stepped-last.png'), shots.get(lastOpen)); fs.writeFileSync(path.join(OUT, 'scroll-stepped-rest.png'), shots.get(firstRest))
      } else check('scroll opening, stepped: the last animated frame is the reader at rest, pixel for pixel', false, 'frames missing')
      check('scroll opening, stepped: ends in Scroll at the head of the book', rested(await atRest(page)), JSON.stringify(await atRest(page)))
    } catch (error) {
      check('scroll opening, stepped: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // Reduced motion with the switch on: the short cross-fade, no flight, no unroll.
  {
    const { page, desk, close } = await openScroll({ reduced: true })
    try {
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
      await settled(page)
      await page.waitForTimeout(300)
      const t = await traceOf(page), seen = await page.evaluate(() => window.__sc), rest = await atRest(page)
      check('scroll opening, reduced motion: a short cross-fade, no flight, no unroll', t.mode === 'fade' && t.flight == null && t.scroll == null && t.end - t.t0 < 1500 && seen.every(s => !s.fly && s.shelf == null && !s.un && s.cur == null), JSON.stringify(t))
      check('scroll opening, reduced motion: ends in Scroll at the head of the book', rested(rest), JSON.stringify(rest))
    } catch (error) {
      check('scroll opening, reduced motion: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // A late reader: the book lands at the top of the sheet and keeps moving until the scroll is made, then tips. Too
  // late (OPENING_GIVE_UP_MS): the overlay leaves and the reader unrolls the scroll over its own room.
  for (const [name, slow] of [['late', LATE_READER_MS.scroll], ['too late', 9000]]) {
    const { page, desk, close } = await openScroll({}, { slow })
    try {
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 40000 })
      const t = await traceOf(page)
      await settled(page)
      await page.waitForTimeout(500)
      const seen = await page.evaluate(() => window.__sc), rest = await atRest(page)
      const waiting = seen.filter(s => s.fly && s.now > t.landed + 50 && s.now < (t.scroll?.tip ?? t.end) - 250)
      const moved = waiting.filter((s, i) => i > 0 && s.lift !== waiting[i - 1].lift).length
      if (name === 'late') {
        const tip = t.scroll?.tip ?? NaN, fading = seen.filter(s => s.shelf === 'under' && s.shelfO > 0 && s.shelfO < 1)
        check('scroll opening, a late reader: the book keeps moving at the top of the sheet until the scroll is made, then tips', t.waited === true && t.scroll?.inTime === false && waiting.length > 10 && moved > waiting.length * .8 && tip > t.landed && t.end - tip > 300 && t.end - tip < 700, JSON.stringify({ waited: t.waited, frames: waiting.length, moved, landedToTip: Math.round(tip - t.landed) }))
        check('scroll opening, a late reader: the picture stays whole while it waits and dissolves from the rollers\' first frame', seen.every(s => s.shelfO == null || s.shelfO === 1 || s.now >= tip + 290 - 34) && fading.length > 30, `${fading.length} frames of the dissolve`)
      } else {
        check('scroll opening, a reader too late: the overlay leaves at the give-up, the book still moving', t.scroll == null && t.end - t.t0 > 5500 && t.end - t.t0 < 7500 && moved > waiting.length * .8, JSON.stringify({ ms: Math.round(t.end - t.t0), frames: waiting.length, moved }))
      }
      check(`scroll opening, a reader ${name}: ends in Scroll at the head of the book`, rested(rest), JSON.stringify(rest))
    } catch (error) {
      check(`scroll opening, a reader ${name}: ran`, false, String(error).slice(0, 300))
    }
    await close()
  }
}

// 5. Frame timing (report only): rAF deltas from the swing's start to the landing, in real time.
for (const view of ['desk', 'phone']) {
  const { page, desk, close } = await open({ view })
  try {
    await tapHero(page, desk)
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
    const timing = await page.evaluate(() => {
      const t = window.__tinctOpeningLast
      const span = (from, to) => { const s = window.__raf.filter(x => x >= from - 1 && x <= to + 1); const d = s.slice(1).map((x, i) => x - s[i]); return { frames: s.length, dropped: d.reduce((n, x) => n + Math.max(0, Math.round(x / (1000 / 60)) - 1), 0), max: d.length ? Math.round(Math.max(...d)) : null } }
      return { mode: t.mode, readyAfterFirstFrame: t.ready && Math.round(t.ready - t.t0), swing: t.swing ? span(t.swing, t.end) : null, whole: span(t.t0, t.end) }
    })
    console.log(`  timing ${view} (report only): ${JSON.stringify(timing)}`)
  } catch (error) {
    console.log(`  timing ${view}: not measured (${String(error).slice(0, 120)})`)
  }
  await close()
}

await browser.close()
const failed = results.filter(result => !result.ok).length
console.log(`${results.length - failed} of ${results.length}`)
process.exit(failed ? 1 : 0)
