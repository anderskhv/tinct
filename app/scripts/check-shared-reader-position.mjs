// Private desktop reader acceptance against a local Vite server. All service/API
// calls are isolated; the exact source coordinate is checked in local memory.
// The one-chapter Margin reader: every page opens with ?bookScroll=0, since whole-book scroll is on for every
// desktop reader (13 Nov 2026; check-book-scroll.mjs covers it).
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import readerMode from './lib/readerMode.cjs'
import nrUi from './lib/newReaderUi.cjs'

// Old or new reader (lib/readerMode.cjs). Every reading-position assertion runs in both; the new reader reaches each
// place through its own controls (newReaderPath below). Reading position is never pinned to the old reader.
const NEW_READER = readerMode.newReaderChecks()

const origin = process.env.TINCT_ORIGIN || 'http://127.0.0.1:3001'
const expectedBundle = process.env.TINCT_EXPECTED_BUNDLE || ''
const output = process.env.TINCT_POSITION_OUTPUT || 'artifacts/shared-reader-position'
const browser = await markInternal(await chromium.launch({
  headless: true,
  executablePath: process.env.TINCT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--mute-audio', '--no-sandbox', '--autoplay-policy=user-gesture-required'],
}))
await fs.mkdir(output, { recursive: true })
const observations = []
const errors = []
const chapterActions = []
const macbethLines = JSON.parse(await fs.readFile('public/data/editions/macbeth-lines.json', 'utf8'))
const macbethSource = JSON.parse(await fs.readFile('public/data/editions/macbeth-original-en.json', 'utf8'))

const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce' })
const page = await context.newPage()
page.on('pageerror', error => errors.push(error.message))
const pendingRequests = new Map()
const networkEvents = []
const noteNetwork = event => { networkEvents.push(event); if (networkEvents.length > 40) networkEvents.shift() }
page.on('request', request => pendingRequests.set(request, { url: request.url(), type: request.resourceType(), started: Date.now() }))
page.on('response', response => {
  const request = response.request(), pending = pendingRequests.get(request)
  if (pending) Object.assign(pending, { status: response.status(), responseAt: Date.now() })
})
page.on('requestfinished', request => pendingRequests.delete(request))
page.on('requestfailed', request => { noteNetwork({ url: request.url(), error: request.failure()?.errorText }); pendingRequests.delete(request) })
// Leave ordinary same-origin assets on the browser's native network path.
// Intercept only fixtures and the exact release document/bundle guards;
// routing every script through continue has stalled reloads in cloud checks.
await page.route(url => url.origin !== origin || url.pathname.startsWith('/api/')
  || Boolean(expectedBundle && (url.pathname === '/reader'
    || (/^\/assets\/index-[\w-]+\.js$/.test(url.pathname) && url.pathname !== expectedBundle))), async route => {
  const url = new URL(route.request().url())
  if (url.origin !== origin) return route.abort()
  if (expectedBundle && url.pathname === '/reader') {
    const response = await route.fetch()
    const html = await response.text()
    const actual = [...html.matchAll(/\/assets\/index-[\w-]+\.js/g)].map(match => match[0])
    if (response.status() !== 200 || actual.length !== 1 || actual[0] !== expectedBundle) {
      console.error(`Position reader document serves ${JSON.stringify(actual)}, expected ${expectedBundle}`)
      return route.abort('failed')
    }
    return route.fulfill({ response })
  }
  if (expectedBundle && /^\/assets\/index-[\w-]+\.js$/.test(url.pathname) && url.pathname !== expectedBundle) return route.abort('failed')
  if (url.pathname === '/api/lab-chapter-notes') {
    chapterActions.push({ kind: 'notes', request: route.request().postDataJSON() })
    return route.fulfill({ json: { beats: [{ title: 'Fixture source', text: 'A bounded chapter note from the exact requested source.' }] } })
  }
  if (url.pathname === '/api/lab-catch-up') {
    chapterActions.push({ kind: 'catchup', request: route.request().postDataJSON() })
    return route.fulfill({ json: { summary: 'Earlier chapters only, before the reader’s current place.' } })
  }
  if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: {} })
  return route.continue()
})
await page.addInitScript(() => {
  localStorage.setItem('tinct:selection-actions-used', '1') // a returning reader: the margin's full start actions, not the first-visit hint (16 Nov 2026)
  if (!localStorage.getItem('tinct:reader-desktop-layout')) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify(Object.fromEntries(['frankenstein', 'bible', 'macbeth', 'lords-of-the-cosmos', 'fear-and-trembling'].map(id => [id, 'margin']))))
  if (!localStorage.getItem('tinct-lab-prefs')) localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'original-en', audioEdition: 'original-en', compareOpen: false, fontSize: 1, fontSizeExplicit: true }))
  if (!localStorage.getItem('tinct-lab-position')) localStorage.setItem('tinct-lab-position', JSON.stringify({
    books: { frankenstein: { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 2, sequentialChapter: 2,
      paragraphIndex: 3, wordIndex: 4, primaryEditionKey: 'original-en', updatedAt: Date.now() - 1000, deviceId: 'fixture', rev: 1 } },
    lastSettledBookId: 'frankenstein', lastSettledAt: Date.now() - 1000, finished: {},
  }))
})

const saved = bookId => page.evaluate(id => {
  const item = JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books?.[id]
  return item ? { chapter: item.sequentialChapter, paragraph: item.paragraphIndex, word: item.wordIndex } : null
}, bookId)

async function observe(label, bookId = 'frankenstein', screenshot = true) {
  const root = page.locator('.lab')
  const state = {
    label, bookId, saved: await saved(bookId),
    current: await root.evaluate(node => ({ book: node.dataset.book, chapter: node.dataset.chapter, place: node.dataset.place, continuous: node.dataset.continuousReader === 'true' })),
    window: await page.getByTestId('continuous-reader').count() ? await page.getByTestId('continuous-reader').evaluate(node => ({ top: node.scrollTop, height: node.scrollHeight, viewport: node.clientHeight, words: node.querySelectorAll('[data-testid="lab-word"]').length })) : null,
  }
  observations.push(state)
  console.log(`Position: ${label} ${JSON.stringify(state.current)}`)
  if (screenshot) await page.screenshot({ path: `${output}/${label}.png` })
  return state
}

const exactMounted = async (paragraph, word) => {
  assert.equal(await page.getByTestId('continuous-reader').locator(`[data-paragraph-index="${paragraph}"][data-word-index="${word}"]`).count() > 0, true, `source word ${paragraph}:${word} mounted`)
}
const desktopAa = async () => {
  const aa = page.getByTestId('lab-header-aa')
  await aa.waitFor({ state: 'visible' })
  const bounds = await aa.evaluate(node => {
    const box = node.getBoundingClientRect()
    return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height,
      viewportWidth: innerWidth, viewportHeight: innerHeight }
  })
  assert(bounds.width > 0 && bounds.height > 0 && bounds.left >= 0 && bounds.top >= 0
    && bounds.right <= bounds.viewportWidth && bounds.bottom <= bounds.viewportHeight,
  `desktop Aa is actually in the viewport before click: ${JSON.stringify(bounds)}`)
  return aa
}
const openSettings = async () => {
  await (await desktopAa()).click()
  assert.equal(await page.getByTestId('lab-v2-sheet').getAttribute('data-layer'), 'reading', 'Aa opens appearance and Layout')
  await page.getByTestId('lab-v2-layout-margin').waitFor()
}

// ---- The new reader: the same places, its own controls ------------------------------------------------------------
const nrAa = async () => {
  await page.mouse.move(Math.min(1300, page.viewportSize().width - 140), 20)
  const aa = page.getByTestId('nr-header-aa').first()
  await aa.waitFor({ state: 'visible' })
  const bounds = await aa.evaluate(node => {
    const box = node.getBoundingClientRect()
    return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height, viewportWidth: innerWidth, viewportHeight: innerHeight }
  })
  assert(bounds.width > 0 && bounds.height > 0 && bounds.left >= 0 && bounds.top >= 0 && bounds.right <= bounds.viewportWidth && bounds.bottom <= bounds.viewportHeight,
    `desktop Aa is actually in the viewport before click: ${JSON.stringify(bounds)}`)
  return aa
}
const nrOpenAa = async () => {
  await (await nrAa()).click()
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.superSheet === 'reading', null, { timeout: 15000 })
  await page.locator('[data-testid="nr-option"][data-option="margin"]').first().waitFor()
}
const nrLayoutIs = layout => page.waitForFunction(value => document.querySelector('.lab')?.getAttribute('data-nr-layout') === value, layout, { timeout: 30000 })
const nrLayout = async layout => {
  await nrOpenAa()
  await page.locator(`[data-testid="nr-option"][data-option="${layout}"]`).first().click()
  await nrLayoutIs(layout === 'two-page' ? 'spread' : layout)
  await nrUi.closePanels(page)
}
const nrGo = async (search, chapter = null) => {
  await page.goto(`${origin}/reader?${search}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(ch => { const root = document.querySelector('.lab'); return root?.dataset.readerReady === 'true' && (!ch || root.dataset.chapter === ch) }, chapter, { timeout: 45000 })
}
const nrSelect = async (from, to) => {
  const start = await from.boundingBox(), end = await to.boundingBox()
  assert(start && end, 'selection has measured source boxes')
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 12 })
  await page.mouse.up()
  await page.getByTestId('nr-selection-bar').waitFor({ state: 'visible' })
}

async function newReaderPath() {
  const host = page.getByTestId('continuous-reader')
  if (!process.env.SHARED_POSITION_ACTIONS_ONLY) {
    // A stored Margin choice opens the margin reader at the saved word (the stored choice wins, owner ruling 10 Dec 2026).
    await nrGo('book=frankenstein&sharedReader=1&bookScroll=0')
    await host.waitFor()
    assert.equal(await page.locator('.lab').getAttribute('data-nr-layout'), 'margin', 'a stored Margin choice opens the margin reader')
    await page.evaluate(() => document.fonts.ready)
    assert.deepEqual(await saved('frankenstein'), { chapter: 2, paragraph: 3, word: 4 })
    await exactMounted(3, 4)
    await page.waitForTimeout(600)
    assert.deepEqual(await saved('frankenstein'), { chapter: 2, paragraph: 3, word: 4 }, 'programmatic landing does not rewrite exact word')
    await observe('nr-frankenstein-resume')

    await host.hover()
    await page.mouse.wheel(0, 620)
    await page.waitForTimeout(1100)
    const down = await observe('nr-frankenstein-forward')
    assert(down.saved.paragraph > 3 || down.saved.word > 4, 'wheel down advances the source word')
    await exactMounted(down.saved.paragraph, down.saved.word)
    await page.mouse.wheel(0, -440)
    await page.waitForTimeout(1100)
    const up = await observe('nr-frankenstein-reverse')
    assert(up.saved.paragraph < down.saved.paragraph || (up.saved.paragraph === down.saved.paragraph && up.saved.word < down.saved.word), 'reverse scroll returns to earlier words')
    await exactMounted(up.saved.paragraph, up.saved.word)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await host.waitFor({ timeout: 45000 })
    await page.waitForTimeout(600)
    assert.deepEqual(await saved('frankenstein'), up.saved, 'reload preserves exact nonzero source word')
    await exactMounted(up.saved.paragraph, up.saved.word)
    await observe('nr-frankenstein-reload')

    // Typeface/viewport reflow cannot write a different saved coordinate.
    await nrOpenAa()
    await page.locator('[data-testid="nr-slider"][data-setting="text-size"] input').fill('1.3')
    await nrUi.closePanels(page)
    await page.waitForTimeout(500)
    assert.deepEqual(await saved('frankenstein'), up.saved, 'font reflow preserves word')
    await exactMounted(up.saved.paragraph, up.saved.word)
    await observe('nr-frankenstein-font')
    // A window too narrow for the margin reader shows one page of the spread (slice S7b, NEW-BEHAVIOUR.md N-05) at the
    // same word; widening it again returns to the margin reader at that word.
    await page.setViewportSize({ width: 1100, height: 760 })
    await page.waitForTimeout(1200)
    assert.deepEqual(await saved('frankenstein'), up.saved, 'viewport reflow preserves word')
    assert.equal(await page.locator(`.lab-page-wrap [data-paragraph-index="${up.saved.paragraph}"][data-word-index="${up.saved.word}"]`).count() > 0, true, 'the saved word is on the narrow window\'s page')
    await observe('nr-frankenstein-resize')
    await page.setViewportSize({ width: 1440, height: 900 })
    await nrLayoutIs('margin')
    await host.waitFor()
    await page.waitForTimeout(800)
    assert.deepEqual(await saved('frankenstein'), up.saved, 'widening again preserves word')
    await exactMounted(up.saved.paragraph, up.saved.word)
    await observe('nr-frankenstein-widen')
    await nrLayout('two-page')
    assert.deepEqual(await saved('frankenstein'), up.saved, 'Two-page receives the same semantic position')
    await observe('nr-frankenstein-spread')
    await nrLayout('margin')
    await host.waitFor()
    await exactMounted(up.saved.paragraph, up.saved.word)
    assert.deepEqual(await saved('frankenstein'), up.saved, 'Margin receives the same semantic position')
    await observe('nr-frankenstein-return-margin')

    // Genesis 50 -> Exodus 1 crosses the Bible's distinct per-book position keys, through the chapter's own end.
    await page.evaluate(() => localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'kjv-en', audioEdition: 'kjv-en', compareEdition: 'kjv-en', compareOpen: false, compareChosen: true })))
    await nrGo('book=bible&chapter=50&paragraph=2&sharedReader=1&bookScroll=0', '50')
    await host.waitFor()
    await observe('nr-genesis-50', 'genesis')
    assert.equal(await page.locator('[data-testid="lab-page-next"]:visible').count(), 0, 'scrolling Margin has no fixed page-turn footer')
    const nextChapter = page.locator('[data-testid="nr-chapter-end-next"]:visible').first()
    for (let i = 0; i < 30 && !(await nextChapter.count()); i++) {
      await host.evaluate(node => { node.scrollTop = node.scrollHeight; node.dispatchEvent(new Event('scroll', { bubbles: true })) })
      await page.waitForTimeout(250)
    }
    await nextChapter.scrollIntoViewIfNeeded()
    await nextChapter.click()
    await page.waitForFunction(() => document.querySelector('.lab')?.dataset.chapter === '51', null, { timeout: 45000 })
    await page.waitForTimeout(500)
    if (await page.getByTestId('lab-chapter-cover').isVisible().catch(() => false)) await page.keyboard.press('ArrowRight')
    await host.waitFor()
    assert.equal(await page.locator('.lab').getAttribute('data-continuous-reader'), 'true')
    await observe('nr-exodus-1', 'exodus')

    // A raised verse numeral is a source word too: a real pointer selection from it, immediate typing in Ask and in a
    // note, and the note deleted.
    await host.evaluate(node => { node.scrollTop = 0 })
    await page.waitForTimeout(300)
    await nrSelect(host.locator('.lab-verse-mark:visible').first(), host.locator('[data-testid="lab-word"]:visible').nth(10))
    await page.getByTestId('nr-selection-ask').click()
    await page.keyboard.type('When I read this passage, what does it mean?')
    assert.equal(await page.locator('textarea[data-testid="nr-card-input"]:visible').first().inputValue(), 'When I read this passage, what does it mean?', 'Ask retains uninterrupted typing focus')
    await page.screenshot({ path: `${output}/nr-verse-inline-ask.png` })
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await nrSelect(host.locator('.lab-verse-mark:visible').first(), host.locator('[data-testid="lab-word"]:visible').nth(10))
    await page.getByTestId('nr-selection-note').click()
    await page.keyboard.type('A temporary synthetic note')
    const noteField = page.locator('[data-testid="nr-card"] .nr-note-input[data-testid="nr-card-input"]:visible').first()
    assert.equal((await noteField.innerText()).trim(), 'A temporary synthetic note', 'new desktop note focuses immediately')
    await page.screenshot({ path: `${output}/nr-verse-note-focus.png` })
    await page.getByTestId('nr-card-remove').first().click()
    await page.waitForTimeout(600) // Include the note autosave debounce: deletion must remain final.
    assert.equal(await page.locator('[data-testid="nr-card"] .nr-note-input:visible').count(), 0, 'deleted note leaves no editor')
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').filter(mark => /synthetic note/.test(mark.note || '')).length), 0, 'deleted note is not restored by autosave')
    // (The old reader's "note on blank margin paper" has no counterpart: the new margin never makes a note from a click
    // on blank paper; check-new-reader-margin-cards.mjs proves no empty note is saved that way.)

    // Aa offers Compare before a second version is chosen: choose a real compatible version, read it side by side, and
    // come back to the margin reader at the same source word.
    await nrOpenAa()
    await page.locator('[data-testid="nr-option"][data-option="compare"]').first().click()
    const picker = page.getByTestId('nr-compare-picker')
    if (await picker.waitFor({ timeout: 5000 }).then(() => true, () => false)) {
      await page.locator('[data-testid="nr-compare-option"][data-option="web-en"]').first().click()
      await page.getByTestId('nr-compare-go').click()
    }
    await nrLayoutIs('compare')
    await nrUi.closePanels(page)
    assert.equal(await page.locator('.lab').getAttribute('data-compare-active'), 'true')
    const bibleBeforeCompare = await saved('exodus')
    assert.equal(bibleBeforeCompare?.chapter, 51, 'Compare keeps the Bible sub-book (Exodus 1)')
    await observe('nr-exodus-compare', 'exodus')
    await nrLayout('margin')
    await host.waitFor()
    assert.deepEqual(await saved('exodus'), bibleBeforeCompare, 'Compare round trip preserves Bible sub-book source word')
    await exactMounted(bibleBeforeCompare.paragraph, bibleBeforeCompare.word)
    await observe('nr-exodus-after-compare', 'exodus')

    // A play's lineated verse, joined poetry, a figure and a footnote stay structured in the margin reader.
    await page.evaluate(() => localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'original-en', audioEdition: 'original-en', compareOpen: false, shakespeareLayout: 'verse' })))
    await nrGo('book=macbeth&edition=original-en&chapter=1&sharedReader=1&bookScroll=0')
    await host.waitFor({ timeout: 45000 })
    await host.locator('.lab-verse-line').first().waitFor({ timeout: 15000 })
    const verseText = macbethSource.chapters[0].paragraphs[1]
    const sidecarWord = verseText.slice(0, macbethLines.chapters['1']['1'][0]).trim().split(/\s+/).length
    const verseLineStarts = await host.evaluate(node => [...node.querySelectorAll('.lab-verse-line')]
      .map(line => line.querySelector('[data-testid="lab-word"][data-paragraph-index="1"]')?.getAttribute('data-word-index'))
      .filter(Boolean).map(Number))
    assert(verseLineStarts.includes(sidecarWord), `actual Shakespeare sidecar line break at source word ${sidecarWord}`)
    await observe('nr-macbeth-verse', 'macbeth')
    await page.evaluate(() => localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'bsb-en', audioEdition: 'bsb-en', compareOpen: false })))
    await nrGo('book=bible&edition=bsb-en&chapter=629&sharedReader=1&bookScroll=0')
    await host.waitFor({ timeout: 45000 })
    // The new reader sets poetry as poetry (DESIGN-RULES.md 16.2, D-076): each half-line its own line, each word keeping
    // its source paragraph and word (the old reader joined them into prose).
    await page.waitForFunction(() => document.querySelectorAll('.continuous-reader .lab-hearing-line[data-nr-poetry]').length > 1, null, { timeout: 15000 })
    const poetry = await host.evaluate(node => [...node.querySelectorAll('.lab-hearing-line[data-nr-poetry]')].slice(0, 6)
      .map(line => [...new Set([...line.querySelectorAll('[data-testid="lab-word"]')].map(word => word.dataset.paragraphIndex))]))
    assert(poetry.some(line => line.includes('0')) && poetry.some(line => line.includes('1')), `poetry lines retain each source paragraph's coordinates: ${JSON.stringify(poetry)}`)
    await observe('nr-bsb-proverbs-poetry', 'proverbs')
    await nrGo('book=lords-of-the-cosmos&edition=original-en&chapter=2&paragraph=2&sharedReader=1&bookScroll=0')
    await host.waitFor({ timeout: 45000 })
    await page.getByTestId('lab-figure').first().waitFor()
    await observe('nr-source-figure', 'lords-of-the-cosmos')
    await page.getByTestId('lab-figure').first().click()
    await page.getByTestId('lab-figure-card').waitFor()
    await page.getByTestId('lab-figure-close').click()
    await nrGo('book=fear-and-trembling&edition=modern-en&chapter=4&paragraph=2&word=400&sharedReader=1&bookScroll=0')
    await host.waitFor({ timeout: 45000 })
    const footnote = page.getByTestId('lab-footnote-mark').first()
    await footnote.waitFor({ timeout: 20000 })
    await footnote.click()
    await page.getByTestId('lab-footnote').waitFor()
    await observe('nr-source-footnote', 'fear-and-trembling')
    await page.keyboard.press('Escape')

    // A long paragraph can be split across several bounded windows in both directions.
    await nrGo('book=frankenstein&chapter=2&paragraph=3&word=4&sharedReader=1&bookScroll=0')
    await host.waitFor({ timeout: 45000 })
    await host.hover()
    for (let step = 0; step < 6; step++) {
      await page.mouse.wheel(0, 500)
      await page.waitForTimeout(100)
      assert((await host.locator('[data-testid="lab-word"]').count()) > 0, `forward rebase ${step} retains words`)
    }
    await observe('nr-long-forward')
    for (let step = 0; step < 6; step++) {
      await page.mouse.wheel(0, -500)
      await page.waitForTimeout(100)
      assert((await host.locator('[data-testid="lab-word"]').count()) > 0, `reverse rebase ${step} retains words`)
    }
    await observe('nr-long-reverse')
  }

  // At 1280 the chapter's Primer and Catch me up are bound to their source chapter and never move the place.
  await page.setViewportSize({ width: 1280, height: 800 })
  await nrGo('book=frankenstein&edition=original-en&chapter=2&paragraph=3&word=4&sharedReader=1&bookScroll=0')
  await host.waitFor({ timeout: 45000 })
  await observe('nr-frankenstein-1280')
  await nrGo('book=frankenstein&edition=original-en&chapter=2&paragraph=0&word=0&sharedReader=1&bookScroll=0')
  await host.waitFor({ timeout: 45000 })
  await observe('nr-frankenstein-chapter-opening', 'frankenstein', false)
  const beforeActions = await saved('frankenstein')
  await page.locator('[data-testid="nr-primer-line-primer"]:visible').first().click()
  await page.waitForFunction(() => document.querySelector('[data-testid="nr-card"]'), null, { timeout: 15000 })
  await page.waitForTimeout(800)
  assert(chapterActions.some(item => item.kind === 'notes' && item.request.bookId === 'frankenstein' && item.request.chapterNumber === 2 && item.request.kind === 'primer'), 'Primer request is source/chapter-bound')
  await nrUi.closePanels(page)
  await page.keyboard.press('Escape')
  await nrUi.openTMenuRow(page, 'catch-me-up')
  await page.waitForTimeout(1500)
  assert(chapterActions.some(item => item.kind === 'catchup'), 'Catch me up asks for the chapters before this one')
  assert(chapterActions.filter(item => item.kind === 'catchup').every(item => item.request.bookId === 'frankenstein' && item.request.placeChapter === 2), 'Catch me up cannot include current or later chapter')
  await nrUi.closePanels(page)
  await page.keyboard.press('Escape')
  assert.deepEqual(await saved('frankenstein'), beforeActions, 'chapter cards never move the semantic source place')

  // Exact reported chapter and edition: Romans 2:1 starts with a raised numeral, and it selects.
  await nrGo('book=bible&edition=web-en&chapter=1048&paragraph=0&word=0&sharedReader=1&bookScroll=0', '1048')
  await host.waitFor({ timeout: 45000 })
  await nrSelect(host.locator('.lab-verse-mark:visible').first(), host.locator('[data-testid="lab-word"]:visible').nth(35))
  await page.screenshot({ path: `${output}/nr-romans-2-verse-number-selection.png` })
  await page.keyboard.press('Escape')
  // (The old margin reader's "Chapter position" slider was its left minimap, removed in the new reader:
  // DESIGN-RULES.md § 14, "The left minimap bars".)

  // The phone keeps the paged reader, with no continuous source renderer, and switches the Main version (no Compare).
  await page.setViewportSize({ width: 360, height: 780 })
  await nrGo('book=frankenstein&sharedReader=1&layout=phone')
  assert.equal(await page.locator('.lab').getAttribute('data-lab-layout'), 'phone')
  assert.equal(await host.count(), 0, 'phone keeps the paged reader')
  await observe('nr-frankenstein-phone', 'frankenstein')
  await page.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('tinct-lab-prefs') || '{}')
    prefs.shared = { ...prefs.shared, primaryEdition: 'kjv-en', audioEdition: 'kjv-en', compareEdition: 'web-en', compareOpen: true, compareChosen: true }
    localStorage.setItem('tinct-lab-prefs', JSON.stringify(prefs))
  })
  await nrGo('book=bible&edition=kjv-en&chapter=1&sharedReader=1&layout=phone')
  const offer = await nrUi.phoneEditionOffer(page)
  assert.equal(offer.compare, 0, 'the phone offers no Compare')
  assert.equal(await page.locator('.lab').getAttribute('data-compare-active'), 'false', 'a stored compare choice does not open Compare on the phone')
  const placeBefore = await saved('genesis')
  await nrUi.chooseMainEdition(page, 'web-en')
  await nrUi.chooseMainEdition(page, 'kjv-en')
  assert.equal(await host.count(), 0, 'the phone keeps the paged surface across a Main version switch')
  assert.deepEqual(await saved('genesis'), placeBefore, 'a Main version switch keeps the place')
  await observe('nr-bible-phone-read-after-switch', 'genesis')
}

try {
if (NEW_READER) await newReaderPath()
else {
if (!process.env.SHARED_POSITION_ACTIONS_ONLY) {
  await page.goto(`${origin}/reader?book=frankenstein&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  await page.getByTestId('continuous-reader').waitFor()
  await page.evaluate(() => document.fonts.ready)
  assert.deepEqual(await saved('frankenstein'), { chapter: 2, paragraph: 3, word: 4 })
  await exactMounted(3, 4)
  await page.waitForTimeout(600)
  assert.deepEqual(await saved('frankenstein'), { chapter: 2, paragraph: 3, word: 4 }, 'programmatic landing does not rewrite exact word')
  await observe('frankenstein-resume')

  const host = page.getByTestId('continuous-reader')
  await host.hover()
  await page.mouse.wheel(0, 620)
  await page.waitForTimeout(1100)
  const down = await observe('frankenstein-forward')
  assert(down.saved.paragraph > 3 || down.saved.word > 4, 'wheel down advances the source word')
  await exactMounted(down.saved.paragraph, down.saved.word)
  await page.mouse.wheel(0, -440)
  await page.waitForTimeout(1100)
  const up = await observe('frankenstein-reverse')
  assert(up.saved.paragraph < down.saved.paragraph || (up.saved.paragraph === down.saved.paragraph && up.saved.word < down.saved.word), 'reverse scroll returns to earlier words')
  await exactMounted(up.saved.paragraph, up.saved.word)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await host.waitFor({ timeout: 45000 })
  await page.waitForTimeout(600)
  assert.deepEqual(await saved('frankenstein'), up.saved, 'reload preserves exact nonzero source word')
  await exactMounted(up.saved.paragraph, up.saved.word)
  await observe('frankenstein-reload')

  // Typeface/viewport reflow cannot write a different saved coordinate.
  await openSettings()
  await page.getByTestId('lab-v2-size').fill('1.3')
  await page.getByTestId('lab-v2-sheet-close').click()
  await page.waitForTimeout(500)
  assert.deepEqual(await saved('frankenstein'), up.saved, 'font reflow preserves word')
  await exactMounted(up.saved.paragraph, up.saved.word)
  await observe('frankenstein-font')
  await page.setViewportSize({ width: 1100, height: 760 })
  await page.waitForTimeout(500)
  assert.deepEqual(await saved('frankenstein'), up.saved, 'viewport reflow preserves word')
  await exactMounted(up.saved.paragraph, up.saved.word)
  await observe('frankenstein-resize')
  await openSettings()
  await page.getByTestId('lab-v2-layout-two-page').click()
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.continuousReader !== 'true')
  assert.deepEqual(await saved('frankenstein'), up.saved, 'Two-page receives the same semantic position')
  await observe('frankenstein-classic')
  await openSettings()
  await page.getByTestId('lab-v2-layout-margin').click()
  await host.waitFor()
  await exactMounted(up.saved.paragraph, up.saved.word)
  assert.deepEqual(await saved('frankenstein'), up.saved, 'Margin receives the same semantic position')
  await observe('frankenstein-return-margin')

  // Genesis 50 -> Exodus 1 crosses the Bible's distinct per-book position keys.
  await page.evaluate(() => localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'kjv-en', audioEdition: 'kjv-en', compareEdition: 'kjv-en', compareOpen: false, compareChosen: true })))
  await page.goto(`${origin}/reader?book=bible&chapter=50&paragraph=2&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true' && document.querySelector('.lab')?.dataset.chapter === '50', null, { timeout: 45000 })
  await host.waitFor()
  await observe('genesis-50', 'genesis')
  assert.equal(await page.getByTestId('lab-page-next').count(), 0, 'scrolling Margin has no fixed page-turn footer')
  // Use the real source overview to reach the chapter's end, then the in-flow
  // chapter control. The source coordinate still crosses Genesis -> Exodus.
  const chapterMap = page.getByRole('slider', { name: 'Chapter position' })
  await chapterMap.focus()
  await page.keyboard.press('End')
  const nextChapter = host.getByRole('button', { name: 'Next chapter', exact: true })
  await nextChapter.waitFor({ state: 'attached', timeout: 10000 })
  await nextChapter.scrollIntoViewIfNeeded()
  await nextChapter.click()
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.chapter === '51', null, { timeout: 45000 })
  if (await page.getByTestId('lab-chapter-cover').isVisible().catch(() => false)) await page.keyboard.press('ArrowRight')
  await host.waitFor()
  assert.equal(await page.locator('.lab').getAttribute('data-continuous-reader'), 'true')
  await observe('exodus-1', 'exodus')

  // A raised verse numeral is a source word too. Exercise real pointer
  // selection, immediate continuous typing, and note deletion in the rail.
  await host.evaluate(node => { node.scrollTop = 0 })
  const selectVerse = async () => {
    const numeral = host.locator('.lab-verse-mark').first()
    const start = await numeral.boundingBox()
    const target = host.getByTestId('lab-word').nth(10)
    const end = await target.boundingBox()
    assert(start && end, 'verse selection has measured source boxes')
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
    await page.mouse.down()
    await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 12 })
    await page.mouse.up()
    await page.getByTestId('lab-desk-bar').waitFor({state:'visible'})
  }
  await selectVerse()
  const beforeAsk = await page.getByTestId('lab-desk-bar').boundingBox()
  await page.getByTestId('lab-dbar-ask').click()
  await page.keyboard.type('When I read this passage, what does it mean?')
  assert.equal(await page.getByTestId('lab-dbar-ask-field').inputValue(), 'When I read this passage, what does it mean?', 'Ask retains uninterrupted typing focus')
  const afterAsk = await page.getByTestId('lab-desk-bar').boundingBox()
  // The field grows with its question, a line (20px) at a time, up to three lines (Anders, 30 Oct 2026); the width stays.
  const grown = afterAsk.height - beforeAsk.height
  assert(Math.abs(beforeAsk.width-afterAsk.width)<2 && grown > -2 && grown <= 42 && Math.abs(grown - Math.round(grown/20)*20) < 2, `Ask keeps the toolbar width and grows by whole lines: ${JSON.stringify({beforeAsk, afterAsk})}`)
  await page.screenshot({path:`${output}/verse-inline-ask.png`})
  await page.keyboard.press('Escape')
  await page.getByTestId('lab-dbar-note').click()
  await page.keyboard.type('A temporary synthetic note')
  assert.equal(await page.getByRole('textbox', {name:'Highlight note'}).evaluate(field => field.value), 'A temporary synthetic note', 'new desktop note focuses immediately')
  await page.screenshot({path:`${output}/verse-note-focus.png`})
  await page.getByRole('button', {name:'Delete Note',exact:true}).click()
  assert.equal(await page.getByRole('textbox', {name:'Highlight note'}).count(), 0, 'deleted note leaves no editor')
  const marginRoom = await page.locator('.source-margin-room').boundingBox()
  const sourceFrame = await host.boundingBox()
  assert(marginRoom && sourceFrame, 'blank margin has a hit surface')
  // Blank paper: below the chapter's start card (approved mockup, Anders 9 Nov 2026), which now sits at the chapter's top.
  const cardsBottom = await page.locator('.source-margin-item').evaluateAll(nodes => Math.max(0, ...nodes.map(node => node.getBoundingClientRect().bottom)))
  await page.mouse.click(marginRoom.x + marginRoom.width / 2, Math.max(sourceFrame.y + 160, cardsBottom + 40))
  await page.keyboard.type('A note on blank paper')
  assert.equal(await page.getByRole('textbox', {name:'Highlight note'}).evaluate(field => field.value), 'A note on blank paper', 'blank margin focuses its new note')
  await page.getByRole('button', {name:'Delete Note',exact:true}).click()
  await page.waitForTimeout(600) // Include the note autosave debounce: deletion must remain final.
  assert.equal(await page.getByRole('textbox', {name:'Highlight note'}).count(), 0)
  assert.equal(await page.locator('.source-margin-item').filter({hasText:'A note on blank paper'}).count(), 0, 'deleted note is not restored by autosave')
  await page.screenshot({path:`${output}/verse-selection-note-deleted.png`})

  // Aa exposes Compare before a second version is configured. Pick a real
  // compatible version, return to Layout, then open the paired source view.
  await openSettings()
  await page.getByTestId('lab-v2-layout-compare').click()
  assert.equal(await page.getByTestId('lab-v2-sheet').getAttribute('data-layer'), 'compareEdition')
  await page.locator('[data-edition="web-en"]').click()
  assert.equal(await page.getByTestId('lab-v2-sheet').getAttribute('data-layer'), 'reading')
  await page.getByTestId('lab-v2-layout-compare').click()
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.continuousReader !== 'true')
  assert.equal(await page.locator('.lab').getAttribute('data-desktop-view'), 'compare')
  const bibleBeforeCompare = await saved('exodus')
  await observe('exodus-compare', 'exodus')
  await openSettings()
  await page.getByTestId('lab-v2-layout-margin').click()
  await host.waitFor()
  assert.deepEqual(await saved('exodus'), bibleBeforeCompare, 'Compare round trip preserves Bible sub-book source word')
  await exactMounted(bibleBeforeCompare.paragraph, bibleBeforeCompare.word)
  await observe('exodus-after-compare', 'exodus')

  // A play's lineated verse and a source figure must remain structured after
  // passing through the same continuous window component.
  await page.evaluate(() => localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'original-en', audioEdition: 'original-en', compareOpen: false, shakespeareLayout: 'verse' })))
  await page.goto(`${origin}/reader?book=macbeth&edition=original-en&chapter=1&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  await host.waitFor({ timeout: 45000 })
  await host.locator('.lab-verse-line').first().waitFor({ timeout: 15000 })
  const verseText = macbethSource.chapters[0].paragraphs[1]
  const sidecarWord = verseText.slice(0, macbethLines.chapters['1']['1'][0]).trim().split(/\s+/).length
  const verseLineStarts = await host.evaluate(node => [...node.querySelectorAll('.lab-verse-line')]
    .map(line => line.querySelector('[data-testid="lab-word"][data-paragraph-index="1"]')?.getAttribute('data-word-index'))
    .filter(Boolean).map(Number))
  assert(verseLineStarts.includes(sidecarWord), `actual Shakespeare sidecar line break at source word ${sidecarWord}`)
  await observe('macbeth-verse', 'macbeth')
  // (The chapter-end Note pill this step used to open was removed, Anders, 1 Dec 2026.)
  // BSB stores each poetic half-line as a source paragraph. The visual poem
  // joins those lines while each painted word keeps its original paragraph.
  await page.evaluate(() => localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'bsb-en', audioEdition: 'bsb-en', compareOpen: false })))
  await page.goto(`${origin}/reader?book=bible&edition=bsb-en&chapter=629&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  await host.waitFor({ timeout: 45000 })
  await page.waitForFunction(() => {
    const lines = document.querySelectorAll('.continuous-reader .lab-hearing-line')
    return [...lines].some(line => line.querySelector('[data-paragraph-index="0"]') && line.querySelector('[data-paragraph-index="1"]'))
  }, null, { timeout: 15000 })
  assert((await host.locator('.lab-prose-join [data-paragraph-index="1"]').count()) > 0, 'poetry line joins retain second source paragraph coordinates')
  await observe('bsb-proverbs-poetry', 'proverbs')
  await page.goto(`${origin}/reader?book=lords-of-the-cosmos&edition=original-en&chapter=2&paragraph=2&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  await host.waitFor({ timeout: 45000 })
  await page.getByTestId('lab-figure').first().waitFor()
  await observe('source-figure', 'lords-of-the-cosmos')
  await page.getByTestId('lab-figure').first().click()
  await page.getByTestId('lab-figure-card').waitFor()
  await page.getByTestId('lab-figure-close').click()

  // A real authored footnote sidecar belongs to Fear and Trembling's modern
  // edition. The Lords figure above is its actual catalogue image and caption.
  await page.goto(`${origin}/reader?book=fear-and-trembling&edition=modern-en&chapter=4&paragraph=2&word=400&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  await host.waitFor({ timeout: 45000 })
  const footnote = page.getByTestId('lab-footnote-mark').first()
  await footnote.waitFor({ timeout: 20000 })
  await footnote.click()
  await page.getByTestId('lab-footnote').waitFor()
  await observe('source-footnote', 'fear-and-trembling')
  await page.keyboard.press('Escape')

  // A long paragraph can be split across several bounded windows in both
  // directions without a blank reader or an invalid source coordinate.
  await page.goto(`${origin}/reader?book=frankenstein&chapter=2&paragraph=3&word=4&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  await host.waitFor({ timeout: 45000 })
  await host.hover()
  for (let step = 0; step < 6; step++) {
    await page.mouse.wheel(0, 500)
    await page.waitForTimeout(100)
    assert((await host.locator('[data-testid="lab-word"]').count()) > 0, `forward rebase ${step} retains words`)
  }
  await observe('long-forward')
  for (let step = 0; step < 6; step++) {
    await page.mouse.wheel(0, -500)
    await page.waitForTimeout(100)
    assert((await host.locator('[data-testid="lab-word"]').count()) > 0, `reverse rebase ${step} retains words`)
  }
  await observe('long-reverse')
}

  // At 1280 the bounded column, chapter cards, named menu and position tuple
  // all remain the same source, including the first chapter's Primer and a
  // later chapter's Catch me up / Recap. Every AI endpoint is a local fixture.
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${origin}/reader?book=frankenstein&edition=original-en&chapter=2&paragraph=3&word=4&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  const host = page.getByTestId('continuous-reader')
  await host.waitFor({ timeout: 45000 })
  await observe('frankenstein-1280')
  await page.goto(`${origin}/reader?book=frankenstein&edition=original-en&chapter=2&paragraph=0&word=0&sharedReader=1&bookScroll=0`, { waitUntil: 'domcontentloaded' })
  await host.waitFor({ timeout: 45000 })
  await observe('frankenstein-chapter-opening', 'frankenstein', false)
  const beforeActions = await saved('frankenstein')
  // The chapter's Primer is in its margin start card (approved mockup, Anders 9 Nov 2026), no longer beside the heading.
  await page.getByTestId('margin-start-primer').click()
  await page.locator('[data-testid="lab-chapter-notes-beat"]:visible').first().waitFor()
  assert(chapterActions.some(item => item.kind === 'notes' && item.request.bookId === 'frankenstein' && item.request.chapterNumber === 2 && item.request.kind === 'primer'), 'Primer request is source/chapter-bound')
  await host.locator('[data-testid="source-margin-item"][data-open="true"]').getByTestId('source-margin-minimise').click()
  await page.getByTestId('lab-super').click()
  await page.getByTestId('lab-super-row-catchup').click()
  await page.getByTestId('lab-catch-up-here').waitFor()
  assert((await page.getByTestId('lab-catch-up-entry').count()) > 0, 'Catch me up has prior source units')
  assert(chapterActions.filter(item => item.kind === 'catchup').every(item => item.request.bookId === 'frankenstein' && item.request.placeChapter === 2), 'Catch me up cannot include current or later chapter')
  await host.locator('[data-testid="source-margin-item"][data-open="true"]').getByTestId('source-margin-minimise').click()
  assert.deepEqual(await saved('frankenstein'), beforeActions, 'chapter cards never move the semantic source place')

  // Exact reported chapter and edition: Romans 2:1 starts with a raised numeral.
  await page.goto(`${origin}/reader?book=bible&edition=web-en&chapter=1048&paragraph=0&word=0&sharedReader=1&bookScroll=0`, {waitUntil:'domcontentloaded'})
  await host.waitFor({timeout:45000})
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true' && document.querySelector('.lab')?.dataset.chapter === '1048')
  const numeralBox = await host.locator('.lab-verse-mark').first().boundingBox()
  const verseEndBox = await host.getByTestId('lab-word').nth(35).boundingBox()
  assert(numeralBox && verseEndBox)
  await page.mouse.move(numeralBox.x + numeralBox.width / 2, numeralBox.y + numeralBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(verseEndBox.x + verseEndBox.width / 2, verseEndBox.y + verseEndBox.height / 2, {steps:12})
  await page.mouse.up()
  await page.getByTestId('lab-desk-bar').waitFor({state:'visible'})
  await page.screenshot({path:`${output}/romans-2-verse-number-selection.png`})
  await page.keyboard.press('Escape')
  await page.getByRole('slider', {name:'Chapter position'}).focus()
  await page.keyboard.press('End')
  await page.waitForFunction(() => document.querySelector('[role="slider"][aria-label="Chapter position"]')?.getAttribute('aria-valuenow') === '100')
  await page.screenshot({path:`${output}/romans-2-complete.png`})

  // The private switch leaves the known phone Read/Compare path and flag-off
  // desktop page layout available, with no continuous source renderer there.
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto(`${origin}/reader?book=frankenstein&sharedReader=1&layout=phone`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  assert.equal(await page.locator('.lab').getAttribute('data-lab-layout'), 'phone')
  assert.equal(await host.count(), 0, 'phone keeps the familiar paged React reader')
  await observe('frankenstein-phone', 'frankenstein')
  await page.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('tinct-lab-prefs') || '{}')
    prefs.shared = { ...prefs.shared, primaryEdition: 'kjv-en', audioEdition: 'kjv-en', compareEdition: 'web-en', compareOpen: true, compareChosen: true }
    localStorage.setItem('tinct-lab-prefs', JSON.stringify(prefs))
  })
  await page.goto(`${origin}/reader?book=bible&edition=kjv-en&chapter=1&sharedReader=1&layout=phone`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  await page.getByTestId('lab-super').click()
  await page.getByTestId('lab-super-row-editions').click()
  // No Compare on the phone (10 Nov 2026), even with a stored compare choice: Book settings switch the Main version.
  await page.getByTestId('lab-v2-main-edition').waitFor({ timeout: 15000 })
  assert.equal(await page.getByTestId('lab-v2-show-compare').count(), 0, 'the phone offers no Compare')
  assert.equal(await page.locator('.lab').getAttribute('data-compare-active'), 'false', 'a stored compare choice does not open Compare on the phone')
  await page.getByTestId('lab-v2-main-edition').click()
  await page.locator('[data-edition="web-en"]').click()
  await page.getByTestId('lab-v2-sheet-close').click()
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerEdition === 'web-en')
  await page.getByTestId('lab-super').click()
  await page.getByTestId('lab-super-row-editions').click()
  await page.getByTestId('lab-v2-main-edition').click()
  await page.locator('[data-edition="kjv-en"]').click()
  await page.getByTestId('lab-v2-sheet-close').click()
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerEdition === 'kjv-en')
  assert.equal(await host.count(), 0, 'the phone keeps the paged surface across a Main version switch')
  await observe('bible-phone-read-after-compare', 'genesis')
  await page.goto(`${origin}/reader?book=frankenstein&sharedReader=0`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 45000 })
  assert.equal(await page.locator('.lab').getAttribute('data-shared-reader'), null, 'public flag-off route does not enable private menu')
  assert.equal(await host.count(), 0)

}
  assert.deepEqual(errors, [], `page errors: ${errors.join('; ')}`)
  console.log(`Shared reader position check passed. ${observations.length} observations and screenshots: ${output}`)
} catch (error) {
  const network = { pending: [...pendingRequests].map(([request, item]) => ({ ...item, elapsedMs: Date.now() - item.started, timing: request.timing() })), events: networkEvents }
  console.error('Position failure network:', JSON.stringify(network))
  await fs.writeFile(`${output}/failure-network.json`, JSON.stringify(network, null, 2))
  await page.screenshot({ path: `${output}/failure.png`, timeout: 5000 }).catch(() => {})
  await fs.writeFile(`${output}/failure.json`, JSON.stringify(await page.evaluate(() => ({
    readyState: document.readyState,
    root: { ...document.querySelector('.lab')?.dataset },
    sheet: document.querySelector('[data-testid="lab-v2-sheet"]')?.outerHTML,
    prefs: Object.fromEntries(Object.keys(localStorage).filter(key => key.includes('prefs')).map(key => [key, localStorage.getItem(key)])),
  })).catch(() => ({})), null, 2))
  throw error
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ observations, chapterActions, errors }, null, 2))
  await browser.close()
}
