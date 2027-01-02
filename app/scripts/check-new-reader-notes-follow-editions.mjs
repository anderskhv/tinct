#!/usr/bin/env node
/**
 * Notes follow the edition, as highlights do (Anders, 1 Jan 2027: "notes need to copy over like highlights, etc..
 * between versions"). A reader's note pinned to page 1 of Genesis 1 in the Berean Standard was gone once the Bible was
 * switched to the King James: the projection (labHighlightProjection.ts) carried only notes on words.
 *
 * With the switch on, built dist served on 127.0.0.1, every other host stubbed, headless, synthetic notes only:
 *   N1  Genesis 1 in the Berean Standard with two notes: one on blank paper beside verse 1 (no words, a spot on the
 *       page) and one on the words "God created the heavens and the earth." Both are shown.
 *   N2  The reader switches to the King James through the edition control: both notes are shown, the page note beside
 *       verse 1, the passage note on verse 1's words. Nothing is written by viewing: the stored records are unchanged.
 *   N3  The page note is edited in the King James: the same record (same id) takes the text, its Berean Standard
 *       anchor and spot untouched, and no record is added.
 *   N4  The page note is deleted in the King James, then the undo line brings it back with its anchor and text.
 *   N5  Back in the Berean Standard: the edited note is shown at its own place.
 * Layouts: Book (two pages), Scroll (the margin reader), 3D (?book3d=1) and the phone. BROWSERS=chromium,webkit
 * (default both); SHOTS=<dir> saves a picture of each step.
 * Exit 1 on any failure.
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 1500) : ''}`) }
const SHOTS = process.env.SHOTS
const BROWSERS = (process.env.BROWSERS || 'chromium,webkit').split(',').filter(Boolean)
const LAYOUTS = [
  { name: 'book', phone: false, query: 'layout=desktop&view=two-page&book3d=0' },
  { name: 'scroll', phone: false, query: 'layout=desktop&view=margin&book3d=0' },
  { name: '3d', phone: false, query: 'layout=desktop&view=two-page&book3d=1' },
  { name: 'phone', phone: true, query: 'layout=phone' },
].filter(layout => !process.env.ONLY || process.env.ONLY.split(',').includes(layout.name))

const PAGE = 'qa-note-page'
const PASSAGE = 'qa-note-passage'
const at = Date.now() - 60_000
// As the reader's notes are stored: a note on blank paper beside verse 1 ("¹" is word 0), and a note on words.
const NOTES = [
  { id: PAGE, note: 'A long synthetic note on page one.', text: '', color: 'gold', bookId: 'bible', editionKey: 'bsb-en', chapterNumber: 1,
    paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 0, spreadPoint: { x: 0.93, dy: 0 }, updatedAt: at },
  // Verse 2, so that the two notes' marks stand apart in the margin (two on one line are stacked).
  { id: PASSAGE, note: 'A synthetic note on the second verse.', text: 'the earth was formless and void,', color: 'gold', inked: true, bookId: 'bible', editionKey: 'bsb-en', chapterNumber: 1,
    paragraphIndex: 1, fromWord: 2, endParagraphIndex: 1, toWord: 8, updatedAt: at },
]

const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]'))

async function chooseEdition(page, layout, key) {
  if (!layout.phone) {
    // The 3D book keeps its header out of sight until the pointer comes near it.
    await page.mouse.move(720, 60); await page.mouse.move(1200, 20)
    await page.waitForTimeout(600)
    await page.click('[data-testid="nr-header-edition"]')
  } else {
    const t = page.locator('[data-testid="nr-header-t"]').first()
    if (!await t.isVisible().catch(() => false)) { await page.mouse.click(195, 420); await page.waitForTimeout(600) }
    await t.click()
    await page.waitForTimeout(500)
    await page.locator('[data-testid="nr-menu-row"][data-row="book-settings"]').first().click({ timeout: 10000 })
    await page.waitForTimeout(400)
    await page.locator('[data-testid="nr-settings-row"][data-row="main-version"]').first().click({ timeout: 10000 })
  }
  await page.waitForTimeout(500)
  await page.locator(`[data-testid="nr-panel"] [data-edition="${key}"], [data-testid="nr-panel"] [data-option="${key}"]`).first().click({ timeout: 15000 })
  await page.waitForTimeout(400)
  if (await page.locator('[data-testid="nr-panel"]').count()) await page.keyboard.press('Escape')
  await readerReady(page)
  await page.waitForFunction(key => JSON.parse(localStorage.getItem('tinct-lab-prefs') || '{}').shared?.primaryEdition === key, key, { timeout: 15000 })
  await page.waitForTimeout(2500)
}

/** Where each note is drawn: its mark (number, column note or paper letter) beside its word, and the words it paints. */
const drawn = page => page.evaluate(({ PAGE, PASSAGE }) => {
  const visible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' }
  const anchorOf = id => [...document.querySelectorAll(`[data-testid="nr-margin-number"][data-anchor="${id}"], [data-testid="nr-margin-note"][data-anchor="${id}"], [data-testid="nr-paper-note"][data-anchor="${id}"]`)].filter(visible)
  // Verse 1's first line: its first word drawn on the page (the opening's initial stands apart).
  const first = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="0"]')].filter(visible)
    .sort((a, b) => Number(a.dataset.wordIndex) - Number(b.dataset.wordIndex))[0]
  const mid = el => { const r = el.getBoundingClientRect(); return (r.top + r.bottom) / 2 }
  const mark = anchorOf(PAGE)[0]
  const painted = [...document.querySelectorAll(`[data-testid="nr-text"] [data-highlight-id~="${PASSAGE}"]`)].filter(visible)
  const paintedText = painted.map(el => el.textContent).join(' ').replace(/\s+/g, ' ').trim()
  return {
    pageMark: anchorOf(PAGE).length, passageMark: anchorOf(PASSAGE).length + painted.length, paintedText,
    firstWord: first?.textContent ?? null,
    // The page note stands on verse 1's line (the column's cards may be pushed down by the notes above them).
    pageOffset: mark && first ? Math.round(mid(mark) - mid(first)) : null,
    markKind: mark?.dataset.testid ?? null,
  }
}, { PAGE, PASSAGE })

async function openPageNote(page, layout, id = PAGE) {
  // The margin reader's column note, the phone's letter on the paper, or the spread's number in the margin.
  const mark = page.locator(layout.name === 'scroll' ? `[data-testid="nr-margin-note"][data-anchor="${id}"]` : layout.phone ? `[data-testid="nr-paper-note"][data-anchor="${id}"]`
    : `[data-testid="nr-margin-number"][data-anchor="${id}"]`).locator('visible=true').first()
  await mark.scrollIntoViewIfNeeded()
  // The phone's letter is found by where the finger lands (the page takes the touch).
  if (layout.phone) { const box = await mark.boundingBox(); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2) } else await mark.click()
  const card = page.locator('[data-testid="nr-card"][data-kind="note"]').locator('visible=true').first()
  await card.waitFor({ timeout: 10000 })
  // The phone's sheet rises: a tap on it lands once it stands still.
  await page.waitForTimeout(800)
  return card
}

const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }) }

for (const browserName of BROWSERS) {
  const browser = await markInternal(await (browserName === 'webkit' ? webkit : chromium).launch({ headless: true, ...(browserName === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
  for (const layout of LAYOUTS) {
    const label = `${browserName} ${layout.name}`
    const context = await readerContext(browser, origin, {
      phone: layout.phone,
      init: { handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'bsb-en', savedPlace: { bookId: 'bible', chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 } } },
    })
    await context.addInitScript(notes => {
      if (sessionStorage.getItem('qa:notes-set')) return
      localStorage.setItem('tinct-lab-highlights', JSON.stringify(notes))
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ version: 2, shared: { primaryEdition: 'bsb-en' } }))
      sessionStorage.setItem('qa:notes-set', '1')
    }, NOTES)
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
      await readerReady(page)
      await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 })
      await page.waitForTimeout(2500)
      const bsb = await drawn(page)
      await shot(page, `${browserName}-${layout.name}-1-bsb`)
      ok(`${label} N1: in the Berean Standard both notes are shown`, bsb.pageMark > 0 && bsb.passageMark > 0, bsb)

      await chooseEdition(page, layout, 'kjv-en')
      const kjv = await drawn(page)
      await shot(page, `${browserName}-${layout.name}-2-kjv`)
      ok(`${label} N2: in the King James the page note is shown`, kjv.pageMark > 0, kjv)
      ok(`${label} N2: it stands beside verse 1`, kjv.pageOffset !== null && Math.abs(kjv.pageOffset) < (layout.name === 'scroll' ? 160 : 40), kjv)
      ok(`${label} N2: in the King James the passage note is shown`, kjv.passageMark > 0, kjv)
      // The wording differs, so the note lies on its whole verse (labHighlightProjection: by verse).
      if (kjv.paintedText) ok(`${label} N2: it lies on verse 2's words`, /^(2 )?And the earth was without form, and void; and darkness was upon the face of the deep\. And the Spirit of God moved upon the face of the waters\.$/.test(kjv.paintedText), kjv.paintedText)
      ok(`${label} N2: viewing wrote nothing`, JSON.stringify(await stored(page)) === JSON.stringify(NOTES))

      const card = await openPageNote(page, layout)
      const input = card.getByTestId('nr-card-input')
      await input.click()
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+End' : 'Control+End')
      await page.keyboard.type(' Edited in the King James.')
      await page.waitForTimeout(600)
      await shot(page, `${browserName}-${layout.name}-3-edit`)
      if (layout.phone) await card.getByTestId('nr-card-close').tap(); else await card.getByTestId('nr-card-close').click()
      await page.waitForFunction(() => ![...document.querySelectorAll('[data-testid="nr-card"][data-kind="note"]')].some(el => el.getBoundingClientRect().bottom > 0 && el.getBoundingClientRect().top < innerHeight), null, { timeout: 10000 })
      await page.waitForTimeout(800)
      const afterEdit = await stored(page)
      const edited = afterEdit.find(mark => mark.id === PAGE)
      ok(`${label} N3: the edit lands on the same record`, afterEdit.length === 2 && edited?.note === `${NOTES[0].note} Edited in the King James.`, afterEdit.map(mark => [mark.id, mark.note]))
      ok(`${label} N3: its anchor and spot are the Berean Standard's still`, edited && edited.editionKey === 'bsb-en' && edited.paragraphIndex === 0 && edited.fromWord === 0 && edited.toWord === 0
        && JSON.stringify(edited.spreadPoint) === JSON.stringify(NOTES[0].spreadPoint), edited)

      const again = await openPageNote(page, layout)
      await shot(page, `${browserName}-${layout.name}-3b-reopened`)
      if (layout.phone) await again.getByTestId('nr-card-remove').tap(); else await again.getByTestId('nr-card-remove').click()
      await page.waitForTimeout(600)
      const gone = await stored(page)
      ok(`${label} N4: deleting it in the King James removes the record`, !gone.some(mark => mark.note === edited?.note) && gone.length === 1, gone.map(mark => mark.id))
      const undo = page.locator('[data-testid="nr-notice-action"]').locator('visible=true').first()
      // The 3D book draws no foot line, so no undo line: the reader's Ctrl+Z (useLabHighlights undo) there.
      if (layout.name === '3d') await page.keyboard.press('Control+z')
      else {
        await undo.waitFor({ timeout: 5000 })
        if (layout.phone) await undo.tap(); else await undo.click()
      }
      await page.waitForTimeout(1200)
      const back = (await stored(page)).find(mark => mark.note === edited?.note)
      const backDrawn = await drawn(page)
      ok(`${label} N4: undo brings it back with its anchor`, !!back && back.editionKey === 'bsb-en' && back.paragraphIndex === 0 && back.fromWord === 0 && back.toWord === 0
        && JSON.stringify(back.spreadPoint) === JSON.stringify(NOTES[0].spreadPoint), back)
      // Restored under a new id when its deletion left a tombstone (labHighlightUndo): drawn again all the same.
      ok(`${label} N4: and it is drawn again in the King James`, backDrawn.pageMark > 0 || await page.locator(`[data-testid="nr-margin-number"][data-anchor="${back?.id}"], [data-testid="nr-margin-note"][data-anchor="${back?.id}"], [data-testid="nr-paper-note"][data-anchor="${back?.id}"]`).count() > 0, backDrawn)
      await shot(page, `${browserName}-${layout.name}-4-undo`)

      await chooseEdition(page, layout, 'bsb-en')
      await shot(page, `${browserName}-${layout.name}-5-bsb`)
      const id = back?.id ?? PAGE
      const home = await page.evaluate(id => [...document.querySelectorAll(`[data-anchor="${id}"]`)].filter(el => el.getBoundingClientRect().width > 0).length, id)
      ok(`${label} N5: back in the Berean Standard the edited note is shown`, home > 0, { id, home })
      {
        const text = await (await openPageNote(page, layout, id)).getByTestId('nr-card-input').innerText({ timeout: 10000 })
        ok(`${label} N5: with the King James edit`, text.includes('Edited in the King James.'), text)
        await shot(page, `${browserName}-${layout.name}-6-bsb-card`)
      }
      ok(`${label}: no page error`, errors.length === 0, errors)
    } catch (error) {
      await shot(page, `${browserName}-${layout.name}-error`)
      ok(`${label}: ran to the end`, false, String(error?.message ?? error).slice(0, 1500))
    }
    await context.close()
  }
  await browser.close()
}

close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} note-edition checks passed`)
process.exit(failed ? 1 : 0)
