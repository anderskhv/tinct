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
 *   7. The second desktop opening behind ?opening=2 (D12, 17 Dec 2026): the phases in order, no frame without the
 *      book at lift-off, the library's picture dissolving only once the board opens, the reader's spread at the end;
 *      off without the switch; reduced motion; a late reader and one too late.
 *
 *   node scripts/check-new-reader-opening.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/opening]
 *
 * Exit 1 on any failed check (the timing never fails it).
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = option('--out', 'artifacts/new-reader/opening')
fs.mkdirSync(OUT, { recursive: true })
const BOOK = 'frankenstein'
const results = []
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
        if (switchOn) localStorage.setItem('tinct:new-reader', '1')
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
  await page.goto(`${BASE}/library?sharedReader=1${switchOn ? '&newReader=1' : ''}`, { waitUntil: 'domcontentloaded' })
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
  check(`${name}: the library hands over with a view transition`, trace.viewTransition === true)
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
for (const [view, delay, expect] of [['phone', 1300, 'cover'], ['desk', 1300, 'book'], ['phone', 4100, 'settle']]) {
  const name = expect === 'settle' ? `late reader, ${view}, its text held until ${delay} ms after the tap` : `late reader, ${view}, its text ${delay} ms late`
  const { page, desk, close } = await open({ view })
  try {
    // The chapter's text is held back: by `delay` ms from its request for the cover cases; for the ceiling case until
    // `delay` ms after the tap, so the reader is ready past 4 s but before the opening gives up (6 s).
    let tapAt = Infinity
    await page.context().route(/\/data\/editions-chapters\//, async route => {
      const wait = expect === 'settle' ? Math.max(0, tapAt + delay - Date.now()) : delay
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
      check(`${name}: ready ${readyAfter} ms after the tap, past the 4 s ceiling, and the book settles in (c)`, readyAfter > 4000 && trace.mode === 'settle' && /4 s/.test(trace.settled || '') && trace.swing == null,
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
    if (await gallery.isVisible().catch(() => false)) await gallery.click({ timeout: 3000 }).catch(() => {})
    const people = page.locator('[data-testid="lab-book-characters"]').first()
    await people.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {})
    check(`${name}: its Character gallery link opens the gallery`, await people.isVisible().catch(() => false))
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
//    on the reader's spread. Without the switch none of it runs. Reduced motion keeps the cross-fade. A reader that is
//    late finds the book still moving, and one that is too late (OPENING_GIVE_UP_MS) is simply shown.
{
  /** Every frame of the reader's page: is a book drawn (the shelf's card or the flying book), and the library's picture. */
  const watch = () => {
    if (location.pathname !== '/reader') return
    window.__two = []
    const tick = now => {
      const shelf = document.querySelector('[data-nr-opening-shelf]')
      const lift = document.querySelector('#nr-opening .flybook')?.parentElement
      window.__two.push({
        now, stage: !!document.getElementById('nr-opening'), card: !!document.querySelector('[data-nr-opening-card]'), fly: !!document.querySelector('#nr-opening .flybook'),
        shelf: shelf ? shelf.getAttribute('data-nr-opening-shelf') : null, opacity: shelf ? Number(getComputedStyle(shelf).opacity) : null,
        lift: lift ? getComputedStyle(lift).transform : null,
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
    if (slow) await opened.page.route(/\/assets\/(?!reader-(?:opening|boot)-)[^/]+\.js(\?|$)/, async route => { if (/\/reader/.test(route.request().frame().url())) await new Promise(r => setTimeout(r, slow)); await route.continue().catch(() => {}) })
    if (two) { await opened.page.goto(`${BASE}/library?sharedReader=1&newReader=1&opening=2`, { waitUntil: 'domcontentloaded' }); await opened.page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {}); await opened.page.waitForTimeout(800) }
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
      check('opening 2: it dissolves gradually once the board opens (about 1.5 s)', fading.length > 10 && fading.at(-1).now - t.handover > 1000 && fading.at(-1).now - t.handover < 2200, `${fading.length} frames, last ${fading.length ? Math.round(fading.at(-1).now - t.handover) : '-'} ms after the hand-over`)
      check('opening 2: ends on the reader\'s spread, endpaper facing the title page', await onSpread(page) && await visible(page, '[data-testid="nr-front-landing"]'))
      check('opening 2: no place written', await placeOf(page) == null)
      console.log(`  opening 2 (report only): flight ${Math.round(t.landed - t.flight)} ms, rest on the closed cover ${Math.round(t.handover - t.landed)} ms, waited ${!!t.waited}`)
    } catch (error) {
      check('opening 2: ran', false, String(error).slice(0, 300))
    }
    await close()
  }
  // Off: the library keeps the opening every reader has.
  {
    const { page, desk, close } = await openTwo({}, { two: false })
    try {
      const kept = await page.evaluate(() => localStorage.getItem('tinct:opening-version'))
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 30000 })
      const t = await traceOf(page), seen = await page.evaluate(() => window.__two)
      check('opening 2 off: no flight on the reader\'s page, no library picture kept', kept == null && t.flight == null && seen.every(s => !s.fly && s.shelf == null), JSON.stringify(t))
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
  // A late reader: the book keeps moving on the table, then opens. Too late: the overlay goes and the reader is shown.
  for (const [name, slow] of [['late', 700], ['too late', 9000]]) {
    const { page, desk, close } = await openTwo({}, { slow })
    try {
      await tapHero(page, desk)
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 40000 })
      const t = await traceOf(page), seen = await page.evaluate(() => window.__two)
      const waiting = seen.filter(s => s.fly && s.now > t.landed + 50 && s.now < (t.handover ?? t.end) - 250)
      const moved = new Set(waiting.map(s => s.lift)).size
      if (name === 'late') {
        check('opening 2, a late reader: the book keeps moving until the reader is ready, then opens', t.waited === true && waiting.length > 10 && moved > waiting.length * .8 && (t.handover != null || t.end - t.t0 > 5500), JSON.stringify({ waited: t.waited, frames: waiting.length, moved, rest: t.handover && Math.round(t.handover - t.landed) }))
      } else {
        check('opening 2, a reader too late: the overlay leaves at the give-up', t.handover == null && t.end - t.t0 > 5500 && t.end - t.t0 < 7500 && moved > waiting.length * .8, JSON.stringify({ ms: Math.round(t.end - t.t0), frames: waiting.length, moved }))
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
