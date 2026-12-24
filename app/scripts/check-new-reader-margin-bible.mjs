#!/usr/bin/env node
/**
 * The margin reader opens a Bible chapter (Berean Standard) at its first word on that chapter, as the production
 * read-through of 11 Dec 2026 found it did not (docs/design/reader-redesign/progress/acceptance/READ-THROUGH-2.md, bugs
 * A, B and F).
 * Switch on, built dist served on 127.0.0.1, every other host stubbed, headless, 1440 x 900 (F1: a 390 x 844 phone).
 *
 *   A1  the spread at Psalm 23 · 0:0, Aa → Margin: Psalm 23's heading stands at the top of the view (not the Psalms
 *       title and Psalm 1), the chapter at the reading line is Psalm 23, and after a scroll step the place stored on
 *       this device is still Psalm 23 (bug A: the first scroll stored Psalm 1, chapter 479)
 *   A2  the margin reader at Psalm 40, contents → search "Psalm 23" → Enter: the same; and again from further down
 *       Psalm 23 (the read-through searched from the psalm it was in: the place became 0:0, the page stayed)
 *   A3  the margin reader opened at Psalm 23 · 0:0, and reloaded there: the same
 *   A4  a sideways phone crosses from Psalm 150 to Proverbs without a legacy cover and can reveal the menu
 *   B1  the prose of Psalm 23 retains every source line and clears the initial (bug B: "he LORD")
 *   F1  the phone at text size 1.4 sets the paragraph beside the initial ragged (bug F: "he     next     morning"); at
 *       the default size it stays justified
 *
 * Verse 1's number is hidden (the initial opens the chapter) and is the chapter's word 0:0: the reader measured that
 * word, which draws nothing, and its rect is the top of the document (sharedReader/wordBox.ts).
 */
import { checkBereanProse } from './lib/checkBereanProse.mjs'
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }
const PSALM_23 = 501
const PSALM_40 = 518

async function open(handoff, view) {
  const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 }, init: { handoff } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=${view}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1800)
  return { context, page, errors }
}

/** What the margin reader shows: the chapter whose sheet holds the reading line, where Psalm 23's heading stands. */
const view = page => page.evaluate(want => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const host = document.querySelector('[data-testid="continuous-reader"]')
  if (!host) return { margin: false, layout: root?.dataset.nrLayout ?? null }
  const box = host.getBoundingClientRect()
  const line = box.top + Math.min(box.height * .24, 140)
  const sheets = [...host.querySelectorAll('[data-book-scroll-chapter]')]
  const atLine = sheets.find(sheet => { const b = sheet.getBoundingClientRect(); return b.top <= line && b.bottom > line })
  const head = host.querySelector(`[data-book-scroll-chapter="${want}"] [data-testid="nr-head-chapter"]`)
  let stored = null
  try { stored = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.psalms ?? null } catch { stored = null }
  return {
    margin: true, chapter: Number(root?.dataset.chapter), place: root?.dataset.place ?? null,
    atLine: atLine ? Number(atLine.dataset.bookScrollChapter) : null,
    head: head?.textContent?.trim() ?? null, headTop: head ? Math.round(head.getBoundingClientRect().top - box.top) : null,
    viewHeight: Math.round(box.height), stored: stored && { chapter: stored.sequentialChapter, paragraph: stored.paragraphIndex, word: stored.wordIndex },
  }
}, PSALM_23)

/** Psalm 23 at its top: its heading in the top part of the view, its sheet at the reading line, the header's chapter. */
const atPsalm23 = seen => seen.margin && seen.chapter === PSALM_23 && seen.atLine === PSALM_23 && /psalm 23/i.test(seen.head ?? '')
  && seen.headTop != null && seen.headTop >= 0 && seen.headTop < seen.viewHeight * .4

/** One wheel step on the text, as the read-through's: the place it stores must be the chapter on screen. */
async function scrollStep(page) {
  await page.mouse.move(560, 520)
  await page.mouse.wheel(0, 120)
  await page.waitForTimeout(1600)
  return view(page)
}

const layout = async (page, which) => {
  await page.click('[data-testid="nr-header-aa"]')
  await page.waitForTimeout(500)
  await page.click(`[data-testid="nr-option"][data-option="${which}"]`)
  await page.waitForTimeout(800)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(2500)
}

// ---- A1: Aa → Margin from the spread at Psalm 23 · 0:0, then a scroll step ----
{
  const { context, page, errors } = await open(handoffAt('bible', PSALM_23, 0, 0, 'bsb-en'), 'two-page')
  await layout(page, 'margin')
  const landed = await view(page)
  ok('A1: Aa → Margin at Psalm 23 · 0:0: Psalm 23 at the top of the view', atPsalm23(landed), landed)
  await page.waitForTimeout(3000)
  const later = await view(page)
  ok('A1: still Psalm 23 at the top 3 s later', atPsalm23(later), later)
  const scrolled = await scrollStep(page)
  ok('A1: after a scroll step the reader and the stored place are Psalm 23', scrolled.chapter === PSALM_23 && scrolled.atLine === PSALM_23 && scrolled.stored?.chapter === PSALM_23, scrolled)
  ok('A1: no page errors', errors.length === 0, errors)
  await context.close()
}

// ---- A2: contents search "Psalm 23" → Enter, from Psalm 40 and from further down Psalm 23; A3: a reload there; B1 ----
{
  const { context, page, errors } = await open(handoffAt('bible', PSALM_40, 0, 0, 'bsb-en'), 'margin')
  const start = await view(page)
  ok('A2: the margin reader opens Psalm 40 at its top', start.margin && start.chapter === PSALM_40 && start.atLine === PSALM_40, start)
  const search = async () => {
    // The header hides while the reader scrolls; the pointer at the top of the window brings it back.
    await page.mouse.move(720, 8)
    await page.waitForTimeout(700)
    await page.click('[data-testid="nr-header-chapter"]')
    await page.waitForTimeout(600)
    if (!await page.locator('[data-testid="nr-search-input"]').isVisible()) {
      await page.click('[data-testid="nr-contents-search"]')
      await page.waitForTimeout(400)
    }
    await page.fill('[data-testid="nr-search-input"]', 'Psalm 23')
    await page.waitForTimeout(400)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(3000)
    return view(page)
  }
  const searched = await search()
  ok('A2: from Psalm 40, search "Psalm 23" → Enter: Psalm 23 at the top of the view', atPsalm23(searched), searched)
  const scrolled = await scrollStep(page)
  ok('A2: after a scroll step the reader and the stored place are Psalm 23', scrolled.chapter === PSALM_23 && scrolled.atLine === PSALM_23 && scrolled.stored?.chapter === PSALM_23, scrolled)
  // Further down the psalm (its place past the first verse), the same search goes back to its first word.
  await page.mouse.wheel(0, 300)
  await page.waitForTimeout(1600)
  const down = await view(page)
  ok('A2: scrolled on into Psalm 23, its place moves past the first words', down.chapter === PSALM_23 && down.place !== '0:0', down)
  const again = await search()
  ok('A2: from within Psalm 23, search "Psalm 23" → Enter: Psalm 23 at the top of the view, its place 0:0', atPsalm23(again) && again.place === '0:0', again)
  const after = await scrollStep(page)
  ok('A2: after a scroll step the stored place is Psalm 23', after.chapter === PSALM_23 && after.atLine === PSALM_23 && after.stored?.chapter === PSALM_23, after)

  ok('A2: no page errors', errors.length === 0, errors)
  await context.close()
}

// ---- A3: the margin reader opened at Psalm 23 · 0:0, then reloaded; B1 ----
{
  const { context, page, errors } = await open(handoffAt('bible', PSALM_23, 0, 0, 'bsb-en'), 'margin')
  const opened = await view(page)
  ok('A3: the margin reader opened at Psalm 23 · 0:0: Psalm 23 at the top of the view, the stored place 0:0', atPsalm23(opened) && opened.place === '0:0'
    && opened.stored?.chapter === PSALM_23 && opened.stored?.paragraph === 0 && opened.stored?.word === 0, opened)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2500)
  const reloaded = await view(page)
  ok('A3: reloaded: Psalm 23 at the top of the view', atPsalm23(reloaded) && reloaded.place === '0:0', reloaded)
  const afterReload = await scrollStep(page)
  ok('A3: after a scroll step the reader and the stored place are Psalm 23', afterReload.chapter === PSALM_23 && afterReload.atLine === PSALM_23 && afterReload.stored?.chapter === PSALM_23, afterReload)

  // Check both entries. A mouse click can clear :focus-visible even if focus
  // revealed the hidden bar. Keyboard entry must visibly focus the current row.
  const trigger = page.getByTestId('nr-header-chapter')
  await trigger.focus()
  await trigger.click()
  const current = page.locator(`[data-testid="nr-contents-row"][data-chapter="${PSALM_23}"][aria-current="true"]`)
  await current.waitFor({ state: 'visible' })
  await page.keyboard.press('Escape')
  await page.getByTestId('nr-panel').waitFor({ state: 'hidden' })
  ok('A3: Escape returns focus to the chapter', await trigger.evaluate(el => el === document.activeElement))
  await page.keyboard.press('Enter')
  await current.waitFor({ state: 'visible' })
  ok('A3: Enter visibly focuses the current psalm', await current.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'))
  await page.keyboard.press('Escape')
  await page.getByTestId('nr-panel').waitFor({ state: 'hidden' })

  const prose = await checkBereanProse(page, dist, PSALM_23, true)
  ok('B1: every source line of Psalm 23 is present and joined as prose', prose.joined && prose.mismatch === -1, prose)
  ok('B1: every line beside the initial clears it', prose.clear, prose)
  ok('A3, B1: no page errors', errors.length === 0, errors)
  await context.close()
}

// A4: the sideways phone already has the next biblical book's own title in its scroll.
// The old cover instead removed the header, the reading surface and the book's two aids.
{
  const context = await readerContext(browser, origin, { phone: true, viewport: { width: 852, height: 393 },
    init: { handoff: handoffAt('bible', 628, 0, 0, 'bsb-en') } })
  await context.route('**/api/**', route => route.fulfill({ status: 404, json: {} }))
  const page = await context.newPage()
  await page.goto(origin + '/reader?view=margin&sharedReader=1&newReader=1')
  await readerReady(page)
  const root = page.getByTestId('lab-root')
  const host = page.getByTestId('continuous-reader')
  const next = host.locator('[data-book-scroll-chapter="628"] [data-testid="nr-chapter-end-next"]')
  await next.waitFor({ state: 'visible', timeout: 8000 })
  ok('A4: the phone is reading Psalm 150 in landscape Scroll', await root.getAttribute('data-nr-layout') === 'sideways')
  await next.tap()
  await page.waitForSelector('[data-testid="lab-root"][data-chapter="629"]', { timeout: 8000 })
  await readerReady(page)
  const title = host.getByTestId('nr-half-title')
  await title.waitFor({ state: 'visible', timeout: 5000 })
  ok('A4: Proverbs opens in Scroll at its first word with its own heading and aids',
    await root.getAttribute('data-place') === '0:0' && await title.getByTestId('nr-half-title-name').innerText() === 'Proverbs'
    && await title.getByRole('button', { name: /Primer/i }).isVisible() && await title.getByRole('button', { name: /Summary/i }).isVisible()
    && !await root.evaluate(el => el.classList.contains('is-frontispiece')))
  if (await page.getByTestId('nr-header').getAttribute('data-quiet') === 'true') await page.touchscreen.tap(420, 10)
  await page.locator('[data-testid="nr-header"][data-quiet="false"]').waitFor({ timeout: 5000 })
  await page.getByTestId('nr-header-t').tap()
  await page.getByTestId('nr-menu-row').first().waitFor({ state: 'visible', timeout: 5000 })
  ok('A4: the title page keeps a working menu without moving the reader', await root.getAttribute('data-chapter') === '629'
    && await root.getAttribute('data-place') === '0:0')
  await context.close()
}

// ---- F1: the phone at large text sets the lines beside the initial ragged; at the default size they stay justified ----
for (const [size, align] of [[1.4, 'left'], [1, 'justify']]) {
  const context = await readerContext(browser, origin, { phone: true, init: { handoff: handoffAt('moby-dick', 31, 0, 0, 'modern-en'),
    local: { 'tinct-lab-prefs': JSON.stringify({ fontSize: size, fontSizeExplicit: true }) } } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2500)
  const first = await page.evaluate(() => {
    const initial = document.querySelector('[data-testid="nr-initial"]')?.getBoundingClientRect()
    const line = document.querySelector('.nr-chapter-head.has-initial ~ .lab-book-columns .lab-hearing-line, .nr-chapter-head.has-initial ~ .lab-hearing-stage > .lab-hearing-line')
    const words = line ? [...line.querySelectorAll('[data-testid="lab-word"]')].map(word => word.getBoundingClientRect()).filter(box => box.width > 0) : []
    return { initial: !!initial, align: line ? getComputedStyle(line).textAlign : null, beside: !!initial && words.some(box => box.top < initial.bottom && box.left >= initial.right) }
  })
  ok(`F1: phone, text size ${size}: the paragraph beside the initial is set ${align === 'left' ? 'ragged' : 'justified'}`, first.initial && first.beside && first.align === align, first)
  ok(`F1: phone, text size ${size}: no page errors`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
