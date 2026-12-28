#!/usr/bin/env node
/**
 * The title page's Summary is one summary of the whole book (Anders, 18 Dec 2026: "Shouldn't summary be for total
 * book and not per chapter? And pre generated?"; he picked "generate by book and store"). Before it, the link opened
 * Catch me up's timeline over the whole book: one request per range of chapters, each under a "Chapter 1 – Chapter
 * 16" heading.
 *
 * On the spread, in Scroll and on the phone, at a library book's first opening (its title page):
 *   1. the title page's Summary sends ONE request: `/api/lab-chapter-notes`, kind `end`, scope `whole`, from the
 *      book's first chapter; nothing goes to `/api/lab-catch-up`;
 *   2. the answer is one card, "<book> · Summary", its paragraphs as written, with no range headings, no timeline;
 *   3. while the answer is on its way no card stands on the spread (wait, then rise); Scroll shows its loading bar; the
 *      phone's card stands at once with its stars (Anders, 25 Dec 2026);
 *   4. a failure (the first try and its silent retry) is the card's own notice with Try again, and Try again asks once more; the old timeline never opens;
 *   5. the same reader's second press sends nothing (the card is on the device);
 *   6. the chapter's own Summary under its head still asks for the chapter (no `scope`), its own card.
 * And with the new reader off, the same link's place in the old reader (the start actions' Summary) still opens the
 * old timeline (check-new-reader-off.mjs covers the old reader in full).
 *
 * Built dist served on 127.0.0.1; every /api/ route stubbed; service workers blocked. No AI call leaves the machine.
 *
 *   node scripts/check-new-reader-book-summary.mjs   (BOOK_SUMMARY_SHOTS=<dir> for screenshots)
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI routes itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const BOOK = 'frankenstein'
const EDITION = 'original-en'
const manifest = JSON.parse(fs.readFileSync(path.join(dist, 'data', 'editions-chapters', `${BOOK}-${EDITION}`, 'manifest.json'), 'utf8'))
const FIRST = manifest.chapters[0].number
const SHOTS = process.env.BOOK_SUMMARY_SHOTS
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })

const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }

const WHOLE = [
  { title: 'Frankenstein', text: 'WHOLE-ONE Frankenstein is a novel told in letters and confessions about a student who makes a living man and abandons him.' },
  { title: 'Frankenstein', text: 'WHOLE-TWO The creature learns to speak in hiding, is driven off by everyone who sees him, and kills those his maker loves.' },
  { title: 'Frankenstein', text: 'WHOLE-THREE Victor dies on the ice chasing him, and the creature goes north to burn himself.' },
]
const CHAPTER = [{ title: 'A letter north', text: 'CHAPTER-SUMMARY Walton writes to his sister from St. Petersburgh.' }]

async function readerOn(layout, { newReader = true, fail = 0, delay = 0 } = {}) {
  const context = await readerContext(browser, origin, { phone: layout.phone, viewport: layout.viewport })
  await context.addInitScript(([id, first, view, on]) => {
    try {
      if (sessionStorage.getItem('check-book-summary')) return
      sessionStorage.setItem('check-book-summary', '1')
      if (on) localStorage.setItem('tinct:new-reader', '1')
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }))
      if (view) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [id]: view }))
      // The library's first opening of a book (labReaderHandoff.ts): its title page.
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: id, primaryEditionKey: 'original-en', resumeLatest: true, firstOpening: true,
        savedPlace: { bookId: id, chapterNumber: first, paragraphIndex: 0, wordIndex: 0, page: 0 } }))
    } catch { /* storage is optional */ }
  }, [BOOK, FIRST, layout.view ?? null, newReader])
  const state = { notes: [], catchUp: 0, other: [], failing: fail }
  await context.route('**/api/**', async route => {
    const url = new URL(route.request().url())
    if (/\/api\/lab-chapter-notes$/.test(url.pathname)) {
      let body = {}
      try { body = route.request().postDataJSON() ?? {} } catch {}
      state.notes.push(body)
      if (delay) await new Promise(resolve => setTimeout(resolve, delay))
      if (state.failing > 0) { state.failing -= 1; return route.fulfill({ status: 502, json: { error: 'Notes unavailable' } }) }
      return route.fulfill({ status: 200, json: { beats: body.scope ? WHOLE : CHAPTER, kind: body.kind, chapterNumber: body.chapterNumber, through: null, source: 'model', ...(body.scope ? { scope: body.scope } : {}) } })
    }
    if (/\/api\/lab-catch-up/.test(url.pathname)) { state.catchUp += 1; return route.fulfill({ status: 200, json: { entries: {} } }) }
    state.other.push(url.pathname)
    return route.fulfill({ status: 404, json: { error: 'stubbed' } })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?sharedReader=1${layout.query ? `&layout=${layout.query}` : ''}&newReader=${newReader ? 1 : 0}`, { waitUntil: 'domcontentloaded' })
  return { context, page, state, errors }
}
const titleSummary = page => page.locator('[data-testid="nr-title-page"]:visible [data-testid="nr-primer-line-summary"]').first()
const CARD = '[data-testid="nr-card"][data-kind="summary"]'
const cardHas = (page, text, timeout = 15000) => page.waitForFunction(({ selector, text }) => [...document.querySelectorAll(selector)].some(el => el.textContent.includes(text) && getComputedStyle(el).visibility !== 'hidden'), { selector: CARD, text }, { timeout }).then(() => true, () => false)
const closeCard = async page => {
  const x = page.locator('[data-testid="nr-card-close"]:visible').first()
  const scrim = page.locator('[data-testid="nr-card-scrim"]').first()
  if (await x.count()) await x.click()
  else if (await scrim.count()) await scrim.click({ position: { x: 20, y: 140 } })
  else await page.keyboard.press('Escape')
  await page.locator('[data-testid="nr-card"]').first().waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(400)
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }) }

{
  const { page, context } = await readerOn({ phone: true, viewport: { width: 844, height: 390 } })
  const title = page.locator('[data-nr-layout="sideways"] [data-testid="nr-title-page"]:visible').first()
  await title.waitFor({ timeout: 45000 })
  for (const kind of ['primer', 'summary']) {
    const link = title.getByTestId(`nr-primer-line-${kind}`)
    await link.tap()
    const card = page.locator(`[data-testid="nr-card"][data-kind="${kind}"]`)
    const x = card.getByTestId('nr-card-close')
    await x.waitFor({ timeout: 15000 })
    await shot(page, `sideways-${kind}`)
    const closed = await x.tap({ timeout: 5000 }).then(() => true, () => false)
    ok(`sideways: ${kind} opens above the title and its close button works`, closed)
    if (!closed) await page.keyboard.press('Escape')
    await card.waitFor({ state: 'detached' })
    ok(`sideways: ${kind} returns to the title`, await link.isVisible())
  }
  await context.close()
}

const LAYOUTS = [
  { name: 'spread', query: 'desktop&view=two-page', view: 'two-page', quiet: true },
  // The margin reader waits, then rises too (owner feedback 18 Dec 2026, fb18-margin: its loading bar is gone).
  { name: 'scroll', query: 'desktop&view=margin', view: 'margin', quiet: true },
  { name: 'phone', query: 'phone', phone: true, quiet: true },
]
for (const layout of LAYOUTS) {
  const tag = layout.name
  // ── 1–3, 5, 6: the whole book's card ─────────────────────────────────────────────────────────────────────────
  const reader = await readerOn(layout, { delay: 1200 })
  const link = titleSummary(reader.page)
  if (!await link.waitFor({ state: 'visible', timeout: 45000 }).then(() => true, () => false)) { ok(`${tag}: the title page shows its Summary link`, false); await reader.context.close(); continue }
  await reader.page.waitForTimeout(600)
  await link.click()
  // 3. While it is on its way.
  await reader.page.waitForTimeout(500)
  const waiting = await reader.page.evaluate(selector => {
    const card = document.querySelector(selector)
    return { card: !!card, stars: !!card?.querySelector('.nr-stars'), bar: !!document.querySelector('[data-testid="nr-card-load"]'), holder: !!document.querySelector('[data-testid="nr-card-holder"]'), timeline: !!document.querySelector('.lab-catch-up, [data-testid="lab-catch-up-sheet"], [data-testid="nr-catch-up"]') }
  }, CARD)
  ok(`${tag}: while the answer is on its way ${layout.phone ? 'the card stands with its stars' : layout.quiet ? 'no card stands (wait, then rise)' : 'the margin shows its loading bar'}`,
    layout.phone ? waiting.card && waiting.stars && !waiting.timeline : layout.quiet ? !waiting.card && waiting.holder && !waiting.timeline : waiting.card && waiting.bar && !waiting.timeline, waiting)
  await shot(reader.page, `${tag}-wait`)
  const drawn = await cardHas(reader.page, 'WHOLE-ONE')
  await reader.page.waitForTimeout(500)
  // 1. One request, for the whole book.
  const request = reader.state.notes[0]
  ok(`${tag}: ONE request, kind end, scope whole, from the first chapter (${FIRST})`, reader.state.notes.length === 1 && request?.scope === 'whole' && request?.kind === 'end' && request?.chapterNumber === FIRST && request?.bookId === BOOK && request?.editionKey === EDITION, reader.state.notes)
  ok(`${tag}: nothing is asked of Catch me up`, reader.state.catchUp === 0, reader.state.catchUp)
  // 2. One card, its paragraphs as written, no range headings.
  const seen = await reader.page.evaluate(selector => {
    const cards = [...document.querySelectorAll(selector)]
    const card = cards[0]
    return {
      cards: cards.length,
      label: card?.querySelector('[data-testid="nr-card-label"]')?.textContent ?? '',
      paragraphs: [...(card?.querySelectorAll('[data-testid="nr-card-answer"] p') ?? [])].map(p => p.textContent),
      headings: [...(card?.querySelectorAll('h1, h2, h3, h4, h5, [class*="unit"], [class*="range"], [data-testid*="catch-up"]') ?? [])].map(el => el.textContent),
      text: card?.querySelector('[data-testid="nr-card-answer"]')?.textContent ?? '',
      timeline: !!document.querySelector('.lab-catch-up, [data-testid="lab-catch-up-sheet"], [data-testid="nr-catch-up"]'),
      placement: card?.className ?? '',
    }
  }, CARD)
  ok(`${tag}: the answer is drawn as one card`, drawn && seen.cards === 1, seen.cards)
  ok(`${tag}: labelled "Frankenstein · Summary"`, seen.label.replace(/⁂\s*/, '').trim().toLowerCase() === 'frankenstein · summary', seen.label)
  ok(`${tag}: three paragraphs as written`, seen.paragraphs.length === 3 && seen.paragraphs.every((p, i) => p === WHOLE[i].text), seen.paragraphs)
  ok(`${tag}: no headings, no chapter ranges, no timeline`, seen.headings.length === 0 && !/Chapter \d+\s*[–-]\s*Chapter \d+/.test(seen.text) && !seen.timeline, { headings: seen.headings, timeline: seen.timeline })
  ok(`${tag}: the title page stays in place under its Summary`, await link.isVisible())
  await shot(reader.page, `${tag}-card`)

  // 5. The same reader's second press: from the device, nothing sent. The End's link is the same card; here the
  // t menu has no whole-book Summary, so the title page is reopened by reloading the book's first opening.
  await closeCard(reader.page)
  ok(`${tag}: closing the Summary returns directly to the title`, await link.isVisible() && !await reader.page.locator(CARD).count())
  await reader.page.evaluate(() => sessionStorage.removeItem('check-book-summary'))
  await reader.page.reload({ waitUntil: 'domcontentloaded' })
  const again = titleSummary(reader.page)
  if (await again.waitFor({ state: 'visible', timeout: 45000 }).then(() => true, () => false)) {
    await reader.page.waitForTimeout(600)
    await again.click()
    ok(`${tag}: a second press reopens the card without a request`, await cardHas(reader.page, 'WHOLE-THREE') && reader.state.notes.length === 1, reader.state.notes.length)
    await closeCard(reader.page)
  } else ok(`${tag}: the title page shows its Summary link again`, false)

  // 6. The chapter's own Summary keeps the chapter's scope.
  // The title now remains open when its aid closes. Turn from it as a reader does.
  for (let turn = 0; turn < 12 && await again.isVisible(); turn++) {
    await reader.page.keyboard.press('ArrowRight')
    await reader.page.waitForTimeout(600)
  }
  await reader.page.waitForTimeout(750)
  const head = reader.page.locator(`[data-testid="nr-chapter-head"][data-chapter="${FIRST}"]:visible [data-testid="nr-primer-line-summary"]`).first()
  if (await head.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false)) {
    const before = reader.state.notes.length
    await head.click()
    const chapterDrawn = await cardHas(reader.page, 'CHAPTER-SUMMARY')
    const chapter = reader.state.notes[before]
    ok(`${tag}: the chapter's own Summary is unchanged (kind end, no scope, its chapter)`, chapterDrawn && reader.state.notes.length === before + 1 && chapter && !('scope' in chapter) && chapter.kind === 'end' && chapter.chapterNumber === FIRST, reader.state.notes.slice(before))
    const chapterLabel = await reader.page.locator(`${CARD} [data-testid="nr-card-label"]`).first().textContent().catch(() => '')
    ok(`${tag}: and its card is the chapter's ("Summary", no book name)`, !/frankenstein/i.test(chapterLabel), chapterLabel)
  } else ok(`${tag}: the first chapter's head shows its Summary link`, false)
  ok(`${tag}: no page error`, reader.errors.length === 0, reader.errors)
  await reader.context.close()

  // ── 4: a failure is the card's notice with Try again; never the old timeline ─────────────────────────────────
  // Two failures: the card's first try and its one silent retry (owner, 18 Dec 2026, fb18-margin's NR_NOTES_RETRY_MS).
  const failing = await readerOn(layout, { fail: 2 })
  const failLink = titleSummary(failing.page)
  if (!await failLink.waitFor({ state: 'visible', timeout: 45000 }).then(() => true, () => false)) { ok(`${tag}: the title page shows its Summary link (failure run)`, false); await failing.context.close(); continue }
  await failing.page.waitForTimeout(600)
  await failLink.click()
  const retry = failing.page.locator(`${CARD} [data-testid="nr-card-retry"], ${CARD} button`).filter({ hasText: /try again/i }).first()
  const noticed = await retry.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false)
  ok(`${tag}: a failed generation shows the card's notice with Try again`, noticed && failing.state.notes.length === 2 && failing.state.catchUp === 0, { requests: failing.state.notes.length, catchUp: failing.state.catchUp })
  await shot(failing.page, `${tag}-failure`)
  if (noticed) {
    await retry.click()
    ok(`${tag}: Try again asks once more and the summary stands`, await cardHas(failing.page, 'WHOLE-ONE') && failing.state.notes.length === 3 && failing.state.notes[2]?.scope === 'whole' && failing.state.catchUp === 0, failing.state.notes.length)
  }
  ok(`${tag}: no page error (failure run)`, failing.errors.length === 0, failing.errors)
  await failing.context.close()
}

// ── The old reader keeps its sheet: the phone's start actions' Summary is the timeline over the whole book ─────────
{
  const old = await readerOn({ name: 'old phone', query: 'phone', phone: true }, { newReader: false })
  const summary = old.page.locator('[data-testid="margin-book-summary"], [data-testid="phone-book-summary"], [data-testid="lab-start-book-summary"]').first()
  await old.page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 }).catch(() => {})
  await old.page.waitForTimeout(1500)
  const isOld = await old.page.evaluate(() => !document.querySelector('.lab[data-new-reader="1"]'))
  ok('old reader: the switch off draws the old reader', isOld)
  if (await summary.count()) {
    await summary.click()
    await old.page.waitForTimeout(2500)
    ok('old reader: its whole-book Summary still asks Catch me up, never the whole-book card', old.state.catchUp > 0 && !old.state.notes.some(body => body.scope === 'whole'), { catchUp: old.state.catchUp, notes: old.state.notes })
  } else {
    ok('old reader: no request names the whole-book scope', !old.state.notes.some(body => body.scope === 'whole'), old.state.notes)
  }
  await old.context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
