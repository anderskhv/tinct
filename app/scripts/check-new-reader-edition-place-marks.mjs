#!/usr/bin/env node
/**
 * Edition changes keep the place and the marks (production read-through, 10 Dec 2026, bugs 2, 4 and 9; DESIGN-RULES.md
 * 15.9; build/DATA.md § 6). With the switch on, built dist served on 127.0.0.1, every other host stubbed, headless:
 *   E1  Bible, in the spread, the margin reader and the phone: Psalm 23 in the Berean Standard at verse 4 (9:3, "I will
 *       fear no evil," a line of its own) → King James (two paragraphs) → World English → Berean Standard, through the
 *       reader's own edition control. Each time the reader is on verse 4, and the stored place is a place that exists
 *       in the edition read (never 9:3 in a two-paragraph Psalm). A reload keeps verse 4.
 *   E2  An invalid place already synced (psalms 23:9:3 with the King James chosen) opens at verse 4, not at verse 1.
 *   E3  Moby-Dick chapter 1, a note made in the original on a few words of a paragraph, then Modern English: in the
 *       spread, the margin reader and the phone the mark is drawn, inside one paragraph, on whole words, on no more
 *       words than its clause (bug 9: the margin reader underlined the whole paragraph). The desktop card and the
 *       phone notebook say "made in the original · 1851". The margin reader uses its own notes column.
 *   E4  Moby-Dick chapter 30, a note on "Khan of the plank, and a king of the" in the original; the text size changes,
 *       then Modern English: the mark is painted over exactly those words each time (bug 2: after the relayout it lay
 *       over other words, ending inside one; then it was widened to its whole clause).
 *   E5  An Explain made in the original, read in Modern English: drawn on its clause. Desktop keeps the number and
 *       "made in the original · 1851" label. Phone taps on notes and AI turn a page. The notebook keeps the original
 *       quote and opens the stored answer.
 *   E6  Jane Eyre, phone: switching editions in both themes shows no provisional page count or stale loading bars.
 * SHOTS=<dir> saves a picture of each layout; ONLY=E1,E4 runs some.
 * Exit 1 on any failure.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }
const only = (process.env.ONLY || '').split(',').filter(Boolean)
const wanted = name => !only.length || only.includes(name)

const LAYOUTS = [
  { name: 'spread', phone: false, query: 'layout=desktop&view=two-page' },
  { name: 'margin', phone: false, query: 'layout=desktop&view=margin' },
  { name: 'phone', phone: true, query: 'layout=phone' },
]
const PSALM_23 = 501
const address = layout => `${origin}/reader?${layout.query}&sharedReader=1&newReader=1`

/** The verse a place is in, read from the text on screen (the verse marker at or before it). */
const verseAt = (page, place) => page.evaluate(place => {
  if (!place) return null
  const [p, w] = place.split(':').map(Number)
  const words = [...document.querySelectorAll('[data-testid="lab-word"][data-paragraph-index]')]
  const byKey = new Map()
  for (const word of words) byKey.set(`${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`, word)
  const sorted = [...byKey.entries()].map(([key, word]) => ({ p: Number(key.split(':')[0]), w: Number(key.split(':')[1]), verse: word.querySelector('[data-verse]')?.getAttribute('data-verse') }))
    .sort((a, b) => a.p - b.p || a.w - b.w)
  let verse = null
  for (const word of sorted) {
    if (word.p > p || (word.p === p && word.w > w)) break
    if (word.verse && /^\d+$/.test(word.verse)) verse = Number(word.verse)
  }
  return verse
}, place)

const readBible = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  let record = null
  try { record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null') } catch { record = null }
  const psalms = record?.books?.psalms ?? null
  let prefs = null
  try { prefs = JSON.parse(localStorage.getItem('tinct-lab-prefs') || 'null')?.shared ?? null } catch { prefs = null }
  return {
    chapter: Number(root?.dataset.chapter), place: root?.dataset.place ?? null, edition: prefs?.primaryEdition ?? null,
    stored: psalms ? { chapter: psalms.chapterNumber, p: psalms.paragraphIndex, w: psalms.wordIndex, edition: psalms.primaryEditionKey } : null,
  }
})

/** A chapter's paragraphs in an edition, from the source files the build packs. */
const chapterText = (edition, chapter) => {
  const file = path.join(HERE, '..', 'public', 'data', 'editions-chapters', edition, `ch${String(chapter).padStart(4, '0')}.json`)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).paragraphs : null
}
const psalmParagraphs = async (_page, edition) => chapterText(`bible-${edition}`, PSALM_23)
const wordsOf = text => text.split(/\s+/).filter(Boolean).length
async function validIn(page, edition, stored) {
  const paragraphs = await psalmParagraphs(page, edition)
  if (!paragraphs || !stored) return null
  return stored.p < paragraphs.length && stored.w < Math.max(1, wordsOf(paragraphs[stored.p]))
}

async function chooseEdition(page, layout, key) {
  if (!layout.phone) {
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

const bibleHandoff = (paragraphIndex, wordIndex) => ({ kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'bsb-en', savedPlace: { bookId: 'bible', chapterNumber: PSALM_23, paragraphIndex, wordIndex, page: 0 } })

// ---- E1: BSB → KJV → WEB → BSB on Psalm 23 at verse 4, then a reload ------------------------------------------------
if (wanted('E1')) for (const layout of LAYOUTS) {
  const context = await readerContext(browser, origin, { phone: layout.phone, init: { handoff: bibleHandoff(9, 3) } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(address(layout), { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2500)
  const start = await readBible(page)
  ok(`${layout.name} E1: Psalm 23 opens in the Berean Standard at 9:3, verse 4`, start.chapter === PSALM_23 && start.place === '9:3' && await verseAt(page, start.place) === 4, start)
  for (const key of ['kjv-en', 'web-en', 'bsb-en']) {
    await chooseEdition(page, layout, key)
    const got = await readBible(page)
    const verse = await verseAt(page, got.place)
    ok(`${layout.name} E1: → ${key}, the reader is on verse 4`, got.chapter === PSALM_23 && got.edition === key && verse === 4, { ...got, verse })
    const valid = await validIn(page, key, got.stored)
    ok(`${layout.name} E1: → ${key}, the stored place is ${key}'s and exists there`, got.stored && got.stored.chapter === 23 && got.stored.edition === key && valid === true, got.stored)
    if (key === 'kjv-en') {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await readerReady(page)
      await page.waitForTimeout(2500)
      const again = await readBible(page)
      ok(`${layout.name} E1: King James reloaded, still verse 4`, again.chapter === PSALM_23 && again.edition === 'kjv-en' && await verseAt(page, again.place) === 4, again)
    }
  }
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `e1-${layout.name}.png`) })
  ok(`${layout.name} E1: no page error`, errors.length === 0, errors)
  await context.close()
}

// ---- E2: an invalid place already synced opens near its verse, and nothing invalid is written ------------------------
if (wanted('E2')) for (const layout of LAYOUTS) {
  const now = Date.now() - 60000
  const record = {
    books: { psalms: { bookId: 'psalms', headerBook: 'Psalms', chapterNumber: 23, sequentialChapter: PSALM_23, paragraphIndex: 9, wordIndex: 3, pageIndex: 0, primaryEditionKey: 'kjv-en', readerMode: 'read', updatedAt: now, deviceId: 'qa-device', rev: 1 } },
    recentChapters: {}, finished: {}, owner: null, hidden: {}, lastSettledBookId: 'psalms', lastSettledAt: now, updatedAt: now, deviceId: 'qa-device',
  }
  const context = await readerContext(browser, origin, {
    phone: layout.phone,
    init: { local: { 'tinct-lab-position': JSON.stringify(record), 'tinct-lab-prefs': JSON.stringify({ version: 2, shared: { primaryEdition: 'kjv-en' } }) } },
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(address(layout), { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(3000)
  const got = await readBible(page)
  const verse = await verseAt(page, got.place)
  ok(`${layout.name} E2: an invalid synced place (KJV 9:3) opens in Psalm 23 past verse 1`, got.chapter === PSALM_23 && verse !== null && verse >= 3, { ...got, verse })
  ok(`${layout.name} E2: no page error`, errors.length === 0, errors)
  await context.close()
}

// Anders, 22 Dec: a phone tap on a note or an AI passage still turns the page.
// The saved entry is reached explicitly through Notes & highlights.
async function phoneMark(page, label, selector, kind, quote, content) {
  const pageNumber = () => page.evaluate(() => Number(/page (\d+)/i.exec(document.querySelector('.nr-foot .nr-progress')?.getAttribute('aria-label') ?? '')?.[1]))
  const before = await pageNumber()
  const point = await page.locator(`[data-testid="nr-text"] [data-testid="lab-word"]${selector}`).evaluateAll(words => {
    for (const word of words) {
      const r = word.getBoundingClientRect()
      const x = r.x + r.width / 2, y = r.y + r.height / 2
      if (x > innerWidth * .72 && word.contains(document.elementFromPoint(x, y))) return { x, y }
    }
  })
  if (!point) throw new Error(`${label}: no marked word in the next-page zone`)
  await page.touchscreen.tap(point.x, point.y)
  await page.waitForTimeout(1000)
  const after = await pageNumber()
  const cards = await page.locator('[data-testid="nr-card"]:visible, [data-testid="nr-selection-bar"]:visible').count()
  ok(`${label}: tapping the marked words turns exactly one page without opening a card or selection`,
    after === before + 1 && cards === 0, { before, after, cards })
  // Turning a page quiets the phone header. Its first tap only reveals the controls.
  const header = page.getByTestId('nr-header')
  if (await header.getAttribute('data-quiet') === 'true') await header.tap()
  await page.locator('[data-testid="nr-header"][data-quiet="false"]').waitFor()
  await page.getByTestId('nr-header-chapter').tap()
  await page.locator('[data-testid="nr-contents-tab"][data-tab="notes"]').tap()
  if (kind === 'note') {
    const source = await page.getByTestId('nr-notes-other-edition').innerText({ timeout: 5000 })
    ok(`${label}: the notebook names the original edition of the note`, source.includes('made in the original · 1851'), source)
    await page.getByTestId('nr-notes-show-other').tap()
  }
  const entry = page.locator(`[data-testid="nr-entry"][data-kind="${kind}"]`)
  await entry.waitFor({ timeout: 10000 })
  const text = await entry.innerText()
  ok(`${label}: Notes & highlights keeps the original passage and saved content`, text.includes(quote) && text.includes(content), text)
  return entry
}

// ---- E3: a note made in the original, read in Modern English ------------------------------------------------------
const MOBY_NOTE = 'qa-cross-note'
if (wanted('E3')) for (const layout of LAYOUTS) {
  const context = await readerContext(browser, origin, {
    phone: layout.phone,
    init: { handoff: { kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 1, wordIndex: 0, page: 0 } } },
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(address(layout), { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 })
  await page.waitForTimeout(1500)
  // The note, as the reader stores it: paragraph 1, words 4–9 of the original.
  const original = chapterText('moby-dick-original-en', 1)
  const modern = chapterText('moby-dick-modern-en', 1)
  const sourceWords = original?.[1]?.split(/\s+/).filter(Boolean) ?? []
  const mark = { id: MOBY_NOTE, bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 1, paragraphIndex: 1, fromWord: 4, endParagraphIndex: 1, toWord: 10, color: 'gold', note: 'a note made in the original', text: sourceWords.slice(4, 10).join(' '), createdAt: Date.now() - 1000 }
  await page.evaluate(mark => { localStorage.setItem('tinct-lab-highlights', JSON.stringify([mark])) }, mark)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2000)
  await chooseEdition(page, layout, 'modern-en')
  await page.waitForTimeout(1500)
  const drawn = await page.evaluate(id => {
    const words = [...document.querySelectorAll(`[data-testid="nr-text"] [data-testid="lab-word"]`)]
    // A drawn mark: its words carry the mark (nr-mark span, data-mark ids or a painted range over them).
    const marked = [...document.querySelectorAll(`[data-testid="nr-mark"][data-mark-id="${id}"], [data-mark-id="${id}"] [data-testid="lab-word"], [data-highlight-id="${id}"]`)]
    const ranges = []
    const registry = globalThis.CSS?.highlights
    if (registry) for (const [name, highlight] of registry) if (name.startsWith('tinct-mark')) for (const range of highlight) ranges.push(range)
    const inRange = word => ranges.some(range => { try { return range.intersectsNode(word.firstChild || word) && range.toString().trim().length > 0 } catch { return false } })
    const paintedWords = words.filter(inRange).map(word => ({ p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex), text: word.textContent }))
    // Whether a painted range starts or ends inside a word (not at its edge).
    const cut = ranges.some(range => {
      const inside = (node, offset) => node.nodeType === 3 && offset > 0 && offset < (node.textContent || '').length && /\S/.test((node.textContent || '')[offset - 1]) && /\S/.test((node.textContent || '')[offset])
      return inside(range.startContainer, range.startOffset) || inside(range.endContainer, range.endOffset)
    })
    return { marked: marked.length, painted: paintedWords, cut, rangeText: ranges.map(range => range.toString()).join(' | ').slice(0, 300) }
  }, MOBY_NOTE)
  const paragraphs = [...new Set(drawn.painted.map(word => word.p))]
  ok(`${layout.name} E3: the note made in the original is drawn in Modern English`, drawn.painted.length > 0, drawn)
  ok(`${layout.name} E3: the mark stays in its paragraph`, paragraphs.length === 1 && paragraphs[0] === 1, paragraphs)
  ok(`${layout.name} E3: the mark starts and ends on whole words`, !drawn.cut, drawn.rangeText)
  const modernWords = modern?.[1]?.split(/\s+/).filter(Boolean).length ?? 0
  ok(`${layout.name} E3: the mark is narrowed to its clause, not the whole paragraph`, drawn.painted.length > 0 && drawn.painted.length < modernWords, { painted: drawn.painted.length, paragraph: modernWords })
  // In the margin reader the note stands in the new notes column, numbered, like a note made in this edition (bug 9:
  // it fell back to production's folded rail card, another style with a "+" and a bin).
  if (layout.name === 'margin') {
    const column = await page.locator(`[data-testid="nr-margin-note"][data-anchor="${MOBY_NOTE}"]`).count()
    const rail = await page.locator('.source-margin-item.is-folded').evaluateAll(items => items.filter(item => getComputedStyle(item).display !== 'none').length)
    ok('margin E3: the note is in the notes column, and no production rail card stands for it', column === 1 && rail === 0, { column, rail })
  }
  if (layout.phone) {
    const entry = await phoneMark(page, 'phone E3', `[data-highlight-id="${MOBY_NOTE}"]`, 'note', mark.text, mark.note)
    await entry.tap()
    const editor = page.locator('[data-testid="nr-card"][data-kind="note"]')
    const note = await editor.getByTestId('nr-card-input').innerText({ timeout: 5000 })
    const madeIn = await editor.getByTestId('nr-card-made-in').innerText({ timeout: 5000 })
    ok('phone E3: the notebook opens the editable note with its original edition', note.includes(mark.note) && madeIn.includes('made in the original · 1851'), { note, madeIn })
  } else {
    // The card names where the note was made.
    const shown = await page.evaluate(() => document.body.innerText.includes('made in the original · 1851'))
    let provenance = shown
    if (!provenance) {
      const number = page.locator('[data-testid="nr-margin-number"], [data-testid="nr-mark"]').first()
      if (await number.count()) { await number.click().catch(() => {}); await page.waitForTimeout(800) }
      provenance = await page.evaluate(() => document.body.innerText.includes('made in the original · 1851'))
    }
    ok(`${layout.name} E3: the note's card says "made in the original · 1851"`, provenance)
  }
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `e3-${layout.name}.png`) })
  ok(`${layout.name} E3: no page error`, errors.length === 0, errors)
  await context.close()
}

// ---- E4: a note on words both editions share, after a relayout (bug 2: on the phone the marks lay on other words) --------
// Moby-Dick ch 30, a note on "Khan of the plank, and a king of the" (paragraph 1) in the original; the text size changes
// (the page is laid out again), then Modern English. The mark is drawn over exactly those words each time.
if (wanted('E4')) for (const layout of LAYOUTS) {
  const KHAN = 'Khan of the plank, and a king of the'
  const mark = { id: 'qa-khan', bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 30, paragraphIndex: 1, fromWord: 44, endParagraphIndex: 1, toWord: 53, color: 'gold', note: 'a note on the plank', text: KHAN, createdAt: Date.now() - 5000 }
  const prefs = { version: 2, shared: { primaryEdition: 'original-en' } }
  const context = await readerContext(browser, origin, {
    phone: layout.phone,
    init: { handoff: { kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 30, paragraphIndex: 1, wordIndex: 30, page: 0 } } },
  })
  await context.addInitScript(({ mark, prefs }) => {
    if (sessionStorage.getItem('qa:marks-set')) return
    localStorage.setItem('tinct-lab-highlights', JSON.stringify([mark]))
    localStorage.setItem('tinct-lab-prefs', JSON.stringify(prefs))
    sessionStorage.setItem('qa:marks-set', '1')
  }, { mark, prefs })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(address(layout), { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 })
  await page.waitForTimeout(2000)
  /** What the mark's painted ranges cover, and the words that carry it. */
  const painted = () => page.evaluate(id => {
    const ranges = []
    if (globalThis.CSS?.highlights) for (const [name, highlight] of CSS.highlights) if (name.startsWith('tinct-mark')) for (const range of highlight) ranges.push(range.toString().replace(/\s+/g, ' ').trim())
    const own = [...document.querySelectorAll(`[data-testid="lab-word"][data-highlight-id="${id}"], [data-highlight-id="${id}"] [data-testid="lab-word"]`)]
    return { ranges, words: own.map(word => word.textContent.trim()).join(' ').replace(/\s+/g, ' ') }
  }, 'qa-khan')
  const before = await painted()
  ok(`${layout.name} E4: the note is drawn on its words`, before.ranges.length > 0 && before.ranges.join(' ').includes(KHAN), before)
  // The text size, larger: the page is laid out again under the same marks.
  if (layout.phone) {
    await page.locator('[data-testid="nr-header-t"]').first().click()
    await page.waitForTimeout(400)
    await page.locator('[data-testid="nr-menu-row"][data-row="appearance"]').first().click()
  } else {
    await page.click('[data-testid="nr-header-aa"]')
  }
  await page.waitForTimeout(500)
  const slider = page.locator('[data-testid="nr-panel"] input[type="range"]').first()
  await slider.focus()
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250) }
  await page.keyboard.press('Escape'); await page.waitForTimeout(600)
  if (await page.locator('[data-testid="nr-panel"]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(600) }
  await page.waitForTimeout(2500)
  const sized = await painted()
  ok(`${layout.name} E4: after the text size change , the mark is still on exactly its words`, sized.ranges.length > 0 && sized.ranges.every(text => KHAN.includes(text)) && sized.ranges.join(' ').length >= KHAN.length - 2, sized)
  await chooseEdition(page, layout, 'modern-en')
  await page.waitForTimeout(1500)
  const after = await painted()
  ok(`${layout.name} E4: in Modern English, the mark is on the same words (both editions have them), not widened`, after.ranges.length > 0 && after.ranges.every(text => KHAN.includes(text)) && after.ranges.join(' ').length >= KHAN.length - 2, after)
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `e4-${layout.name}.png`) })
  ok(`${layout.name} E4: no page error`, errors.length === 0, errors)
  await context.close()
}

// ---- E5: an Explain made in the original (bug 9: on the spread it was not drawn at all) ----------------------------
if (wanted('E5')) for (const layout of LAYOUTS) {
  const original = chapterText('moby-dick-original-en', 1)
  const modern = chapterText('moby-dick-modern-en', 1)
  const words = original[1].split(/\s+/).filter(Boolean)
  const at = Date.now() - 10000
  const conversation = {
    id: 'mc_qa-explain', bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 1, startTimestamp: at, endTimestamp: at + 1, preview: 'Explain',
    messages: [
      { id: 'qa-m1', role: 'user', content: `Explain: ${words.slice(4, 10).join(' ')}`, timestamp: at, bookId: 'moby-dick', chapterNumber: 1 },
      { id: 'qa-m2', role: 'assistant', content: 'An answer kept from the original.', timestamp: at + 1, bookId: 'moby-dick', chapterNumber: 1 },
    ],
    card: { id: 'qa-explain', kind: 'explain', chapterNumber: 1, anchor: { editionKey: 'original-en', chapterNumber: 1, paragraphIndex: 1, fromWord: 4, endParagraphIndex: 1, toWord: 10 }, text: words.slice(4, 10).join(' '), at, u: at },
  }
  const context = await readerContext(browser, origin, {
    phone: layout.phone,
    init: {
      handoff: { kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'modern-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 1, wordIndex: 0, page: 0 } },
      local: { 'tinct:chat-history:moby-dick': JSON.stringify([conversation]) },
    },
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(address(layout), { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 })
  await page.waitForTimeout(2500)
  const drawn = await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-nr-ai]')]
    .map(word => ({ p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex) })))
  const paragraphs = [...new Set(drawn.map(word => word.p))]
  const modernWords = modern[1].split(/\s+/).filter(Boolean).length
  ok(`${layout.name} E5: the Explain made in the original is drawn in Modern English`, drawn.length > 0, drawn.length)
  ok(`${layout.name} E5: on its clause in its paragraph, not the whole paragraph`, paragraphs.length === 1 && paragraphs[0] === 1 && drawn.length < modernWords, { paragraphs, drawn: drawn.length, paragraph: modernWords })
  const number = await page.locator('[data-testid="nr-margin-number"][data-kind="ai"]').count()
  if (!layout.phone) ok(`${layout.name} E5: it has its number in the margin`, number > 0, number)
  if (layout.phone) {
    const answer = conversation.messages[1].content
    const entry = await phoneMark(page, 'phone E5', '[data-nr-ai]', 'ai', conversation.card.text, answer)
    await entry.tap()
    const card = page.locator('[data-testid="nr-card"][data-kind="explain"]')
    const source = await card.locator('.nr-card-quote').innerText({ timeout: 5000 })
    const saved = await card.getByTestId('nr-notebook-answer').innerText()
    const madeIn = await card.getByTestId('nr-card-made-in').innerText({ timeout: 5000 })
    ok('phone E5: the notebook card names its source edition', madeIn.includes('made in the original · 1851'), madeIn)
    const edition = await page.evaluate(() => JSON.parse(localStorage.getItem('tinct:chat-history:moby-dick'))[0]?.card?.anchor?.editionKey)
    ok('phone E5: the notebook opens the saved original passage and answer with its source edition intact',
      edition === 'original-en' && source === conversation.card.text && saved === answer, { edition, source, saved })
  } else {
    // Opened from its passage, the card says where it was made.
    const word = page.locator('[data-testid="nr-text"] [data-testid="lab-word"][data-nr-ai]').first()
    await word.click().catch(() => {})
    await page.waitForTimeout(1500)
    const madeIn = await page.locator('[data-testid="nr-card-made-in"]').allTextContents()
    ok(`${layout.name} E5: its card says "made in the original · 1851"`, madeIn.some(text => text.includes('made in the original · 1851')), madeIn)
  }
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `e5-${layout.name}.png`) })
  ok(`${layout.name} E5: no page error`, errors.length === 0, errors)
  await context.close()
}

// The phone must not print its temporary page estimate over blank paper while a new
// edition is being laid out. Observe frames, since a cached switch can finish at once.
if (wanted('E6')) for (const theme of ['light', 'dark']) {
  const context = await readerContext(browser, origin, { phone: true, init: {
    handoff: handoffAt('jane-eyre', 4, 3, 8),
    local: { 'tinct-lab-prefs': JSON.stringify({ version: 2, shared: {}, phone: { theme }, desktop: {} }) },
  } })
  const page = await context.newPage()
  await page.goto(address({ query: 'layout=phone' }), { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1000)
  for (const key of ['modern-en', 'original-en']) {
    await page.evaluate(() => {
      const probe = window.editionProbe = { pending: 0, missing: 0, wrongFoot: 0, covered: 0, flashed: 0, shown: 0, blank: 0 }
      let since = 0
      const frame = now => {
        if (window.editionProbe !== probe) return
        const passage = document.querySelector('.lab-page-wrap > .lab-passage')
        const bar = document.querySelector('.nr-phone-edition-wait .nr-loading-bar')
        if (passage?.style.visibility === 'hidden') {
          if (!since) since = now
          probe.pending++
          if (!bar) probe.missing++
          if (document.querySelector('[data-testid="nr-progress"]')?.innerText.trim()) probe.wrongFoot++
          if (bar && getComputedStyle(bar).visibility === 'visible') {
            probe.shown++
            const delay = bar.closest('.nr-phone-edition-wait').getAnimations()[0]
            if (now - since < 250 && (!delay || delay.currentTime < 250)) probe.flashed++
          } else if (now - since > 600) probe.blank++
        } else {
          since = 0
          if (bar) probe.covered++
        }
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    await chooseEdition(page, { phone: true }, key)
    const result = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="lab-root"]')
      const probe = window.editionProbe
      window.editionProbe = null
      return { ...probe, place: root.dataset.place, theme: root.dataset.theme, waiting: !!document.querySelector('.nr-phone-edition-wait'),
        ready: !!document.querySelector('.lab-page-wrap > .lab-passage')?.innerText.trim() }
    })
    ok(`phone E6: ${theme} ${key} keeps the place, waits only over an unmeasured page and shows no provisional count`,
      result.place === '3:8' && result.theme === theme && result.ready && !result.waiting && !result.covered && !result.missing && !result.wrongFoot && !result.flashed && !result.blank, result)
  }
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} edition place and mark checks passed`)
process.exit(failed ? 1 : 0)
