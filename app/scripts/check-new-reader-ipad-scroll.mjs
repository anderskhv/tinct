import assert from 'node:assert/strict'
import path from 'node:path'
import { chromium, devices, webkit } from 'playwright'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

assert(!REMOTE_ORIGIN, 'Only run this check against a local build')
const server = await serveDist(path.resolve(process.env.DIST || 'dist'))
const bookId = 'frankenstein'
const viewport = { width: 810, height: 986 }
const marks = [16, 18, 20].map((fromWord, index) => ({
  bookId, id: `saved-${index}`, chapterNumber: 28, editionKey: 'original-en',
  paragraphIndex: 0, endParagraphIndex: 0, fromWord, toWord: fromWord + 1,
  text: ['was', 'away', 'fury;'][index], note: `Saved note ${index + 1}`, color: 'gold', updatedAt: 1780000000000 + index,
}))

async function checkSummaryField(browser) {
  const context = await readerContext(browser, server.origin, {
    phone: true, viewport, scale: 1, userAgent: devices['iPad Pro 11'].userAgent,
    init: { handoff: { ...handoffAt(bookId, 1), firstOpening: true, resumeLatest: true } },
  })
  await context.route('**/api/lab-chapter-notes*', route => route.fulfill({
    json: { beats: [{ title: 'Opening', text: 'The narrator pauses to ask what comes next and recalls the events that led up to this moment. '.repeat(24) }, { title: 'A turn', text: 'The journey continues.' }] },
  }))
  const page = await context.newPage()
  await page.goto(`${server.origin}/reader?view=margin&newReader=1&sharedReader=1`)
  await page.locator('[data-testid="nr-title-page"]:visible [data-testid="nr-primer-line-summary"]').first().tap()
  const card = page.locator('[data-testid="nr-card"][data-kind="summary"]')
  const field = card.getByTestId('nr-card-input')
  await card.getByText('The journey continues.').first().waitFor()
  await page.waitForTimeout(500)
  await field.fill('Who is writing?')
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { value: 395, configurable: true })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await page.waitForFunction(() => {
    const input = document.querySelector('[data-testid="nr-card-input"]')
    const box = input.getBoundingClientRect()
    return input.closest('.nr-card').getBoundingClientRect().bottom <= visualViewport.height
      && box.bottom <= visualViewport.height && input.contains(document.elementFromPoint(box.left + 10, box.top + 10))
  }, null, { timeout: 4000 })
  await card.getByTestId('nr-card-close').tap()
  await card.waitFor({ state: 'hidden' })
  await context.close()
}

async function checkNewNote(browser) {
  const context = await readerContext(browser, server.origin, {
    phone: true, viewport, scale: 1, userAgent: devices['iPad Pro 11'].userAgent,
    init: { handoff: handoffAt('moby-dick', 1, 3) },
  })
  const page = await context.newPage()
  await page.goto(`${server.origin}/reader?view=margin&newReader=1&sharedReader=1`)
  await readerReady(page)
  await page.evaluate(() => document.fonts.ready)
  const root = page.locator('.lab')
  await page.waitForSelector('.lab[data-place="3:0"]')
  await page.evaluate(async () => {
    const words = [...document.querySelectorAll('.continuous-reader [data-testid="lab-word"]')]
      .map(word => word.getClientRects()[0]).filter(box => box && box.width > 8 && box.y > innerHeight * .7 && box.bottom < innerHeight - 50)
    const target = document.elementFromPoint(words[0].left + 4, words[0].top + 8)
    const press = (type, box) => target.dispatchEvent(new PointerEvent('pointer' + type, {
      bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true,
      clientX: box.left + 4, clientY: box.top + 8, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1,
    }))
    press('down', words[0])
    await new Promise(resolve => setTimeout(resolve, 720))
    press('move', words[4])
    await new Promise(resolve => setTimeout(resolve, 100))
    press('up', words[4])
  })
  await page.getByTestId('nr-selection-note').tap()
  const input = page.locator('.nr-note-input')
  const note = 'Why does the narrator go to sea?'
  await input.fill(note)
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { value: 430, configurable: true })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await page.waitForFunction(() => ['.nr-note-input', '.nr-note-tools'].every(selector => {
    const box = document.querySelector(selector).getBoundingClientRect()
    return box.top >= 0 && box.bottom <= visualViewport.height
  }), null, { timeout: 4000 })
  await page.evaluate(() => {
    delete visualViewport.height
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await page.getByTestId('nr-card-close').tap()
  await input.waitFor({ state: 'hidden' })
  await page.getByTestId('nr-margin-number').tap()
  assert.equal((await input.innerText()).trim(), note)
  assert.equal(await root.getAttribute('data-place'), '3:0')
  await context.close()
}

// A note taller than the room over the keyboard (a long note with its inline Ask open and answered, the visual viewport
// 430 px high): the card stays within the room, nothing spills out of it under the keyboard, the Ask field and the
// tools row are whole and uncovered, and every part of the card can be scrolled to (second review of #1227).
async function checkTallNote(browser) {
  const context = await readerContext(browser, server.origin, {
    phone: true, viewport, scale: 1, userAgent: devices['iPad Pro 11'].userAgent,
    init: { handoff: handoffAt('moby-dick', 1, 3) },
  })
  const answer = 'The narrator turns to the sea whenever the land grows grim. '.repeat(30)
  const stream = `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: answer } })}\n\ndata: ${JSON.stringify({ type: 'message_stop' })}\n\n`
  await context.route(/\/api\/(lab-)?chat(\?|$)/, route => route.fulfill({ status: 200, contentType: 'text/event-stream', body: stream }))
  const page = await context.newPage()
  await page.goto(`${server.origin}/reader?view=margin&newReader=1&sharedReader=1`)
  await readerReady(page)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForSelector('.lab[data-place="3:0"]')
  // The marking module arrives a moment after the reader says ready (data-nr-marking="loading" meanwhile): a press
  // made before it is there opens no bar (seen in WebKit: two presses of three, 2 Jan 2027), so the press waits for it.
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 60000 })
  await page.evaluate(async () => {
    const words = [...document.querySelectorAll('.continuous-reader [data-testid="lab-word"]')]
      .map(word => word.getClientRects()[0]).filter(box => box && box.width > 8 && box.y > innerHeight * .4 && box.bottom < innerHeight - 50)
    const target = document.elementFromPoint(words[0].left + 4, words[0].top + 8)
    const press = (type, box) => target.dispatchEvent(new PointerEvent('pointer' + type, {
      bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true,
      clientX: box.left + 4, clientY: box.top + 8, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1,
    }))
    press('down', words[0])
    await new Promise(resolve => setTimeout(resolve, 720))
    press('move', words[4])
    await new Promise(resolve => setTimeout(resolve, 100))
    press('up', words[4])
  })
  await page.getByTestId('nr-selection-note').tap()
  const card = page.locator('.nr-note-card')
  // Ask is opened in the card while the note is short, and the note then grows tall under it: since 2 Jan 2027 "Ask"
  // on a note already taller than its card opens the note as a page instead (check-new-reader-long-note.mjs), so a
  // tall note meets a thread in the card only this way round.
  await card.locator('.nr-note-input').fill('Why does the narrator go to sea?')
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { value: 430, configurable: true })
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await card.locator('[data-testid="nr-note-tool"][data-tool="ask"]').tap()
  const field = card.locator('.nr-note-ask-inline .nr-ask-input')
  await field.waitFor({ timeout: 8000 })
  await card.locator('.nr-note-input').fill('Why does the narrator go to sea, and what does the water promise him? '.repeat(24))
  await field.fill('What does the sea stand for here?')
  await field.press('Enter')
  await card.locator('.nr-note-turns').getByText(/turns to the sea/).first().waitFor({ timeout: 8000 })
  await page.waitForTimeout(800)
  const fits = () => page.evaluate(() => {
    const card = document.querySelector('.nr-note-card')
    const room = { top: (document.querySelector('[data-testid="nr-header"]')?.getBoundingClientRect().bottom ?? 0), bottom: visualViewport.height }
    const box = card.getBoundingClientRect()
    const whole = selector => {
      const el = card.querySelector(selector), r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return r.height > 0 && r.top >= box.top - .5 && r.bottom <= box.bottom + .5 && r.top >= room.top && r.bottom <= room.bottom && !!hit && el.contains(hit)
    }
    const scrolls = el => /auto|scroll/.test(getComputedStyle(el).overflowY)
    // Everything inside the card is in its box, or in a scrolling part of it that is itself in the box.
    const regions = [card, ...card.querySelectorAll('*')].filter(el => scrolls(el) && el.scrollHeight > el.clientHeight + 1)
    // Nothing outside those parts stands past the card's edges (its point, drawn by .nr-card-arrow, is meant to).
    const spills = [...card.querySelectorAll('*')]
      .filter(el => !el.closest('.nr-card-arrow') && !regions.some(region => region !== el && region.contains(el)))
      .some(el => { const r = el.getBoundingClientRect(); return r.height > 0 && (r.top < box.top - .5 || r.bottom > box.bottom + .5) })
    const reach = regions.map(el => {
      const r = el.getBoundingClientRect(), inside = r.top >= box.top - .5 && r.bottom <= box.bottom + .5
      const top = el.scrollTop; el.scrollTop = el.scrollHeight
      const end = el.scrollTop + el.clientHeight >= el.scrollHeight - 1
      el.scrollTop = 0; const start = el.scrollTop === 0; el.scrollTop = top
      // A part that gives way still shows a few lines of itself, not a sliver.
      return { cls: el.className, inside, end, start, shown: el.clientHeight >= 40 }
    })
    return { box: { top: Math.round(box.top), bottom: Math.round(box.bottom) }, room, spills, field: whole('.nr-note-ask-inline .nr-ask'), tools: whole('.nr-note-tools'),
      head: whole('.nr-card-head'), reach, ok: box.top >= room.top && box.bottom <= room.bottom + .5 && !spills && reach.every(item => item.inside && item.end && item.start && item.shown) }
  })
  const got = await fits()
  assert(got.ok, `the tall note stays in the room over the keyboard, and every part of it can be scrolled to: ${JSON.stringify(got)}`)
  assert(got.field && got.tools && got.head, `the Ask field, the tools row and the head are whole above the keyboard: ${JSON.stringify(got)}`)
  await page.evaluate(() => {
    delete visualViewport.height
    visualViewport.dispatchEvent(new Event('resize'))
  })
  await context.close()
}

async function checkRestoredWord(browser) {
  const context = await readerContext(browser, server.origin, {
    phone: true, viewport, scale: 1, userAgent: devices['iPad Pro 11'].userAgent,
    init: { handoff: handoffAt(bookId, 28, 4, 17), local: { 'tinct-lab-prefs': JSON.stringify({ view: 'margin' }) } },
  })
  const page = await context.newPage()
  await page.goto(`${server.origin}/reader?book=${bookId}&view=margin&newReader=1&sharedReader=1`)
  await readerReady(page)
  await page.evaluate(() => document.fonts.ready)
  const word = page.locator('[data-testid="nr-paragraph"][data-chapter="28"] [data-paragraph-index="4"][data-word-index="17"]').first()
  await word.waitFor()
  await page.waitForTimeout(1400)
  const before = await word.textContent()
  const saved = () => page.evaluate(id => {
    const entry = JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books?.[id]
    return entry && [entry.chapterNumber, entry.paragraphIndex, entry.wordIndex]
  }, bookId)
  const original = await saved()
  await page.getByTestId('nr-header-aa').tap()
  const slider = page.locator('[data-setting="text-size"] input')
  for (let step = 8; step <= 22; step++) {
    await slider.evaluate((el, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, step / 10)
    await page.waitForTimeout(250)
    assert.equal(await slider.inputValue(), String(step / 10))
    assert.deepEqual(await saved(), original)
  }
  await page.keyboard.press('Escape')
  for (const size of [{ width: 930, height: 768 }, viewport]) {
    await page.setViewportSize(size)
    await page.waitForTimeout(1200)
    assert.equal(await word.textContent(), before)
    assert.equal(await page.locator('.lab').getAttribute('data-place'), '4:17')
    assert.deepEqual(await saved(), original)
    assert(await word.evaluate(el => {
      const box = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
    }), `restored word out of view at ${size.width}px with the largest text`)
  }
  await context.close()
}

// Catch me up's "You are here" line counts from the reading place, the word at the top of the screen (Anders, 30 Dec
// 2026): at a chapter's top it reads "at the start", as on the computer, and mid-chapter its percent is the top word's
// share of the chapter. Scroll's own progress figure keeps counting through the last word in view (5 Nov 2026). Before
// this, the line used Scroll's figure: "Chapter 2 — The Carpet-Bag, 24% in" at the chapter's top on an 820×1180 iPad.
// The catch-up answers are stubbed: no paid request leaves the browser.
async function checkCatchUpPlace(browser) {
  const ipad = { width: 820, height: 1180 }
  const context = await readerContext(browser, server.origin, {
    phone: true, viewport: ipad, scale: 1, userAgent: devices['iPad Pro 11'].userAgent,
    init: { handoff: handoffAt('moby-dick', 2), local: { 'tinct-lab-prefs': JSON.stringify({ view: 'margin' }) } },
  })
  const asked = []
  await context.route(/\/api\/(lab-catch-up|lab-recap)(\?|$)/, route => {
    asked.push(new URL(route.request().url()).pathname)
    return route.fulfill({ json: { summary: 'Ishmael sets out for the whaling port with his carpet-bag, on a cold Saturday night in December.' } })
  })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  await page.goto(`${server.origin}/reader?book=moby-dick&view=margin&newReader=1&sharedReader=1`)
  await readerReady(page)
  await page.evaluate(() => document.fonts.ready)
  const root = page.locator('.lab')
  assert.deepEqual(await root.evaluate(el => [el.dataset.nrLayout, el.dataset.marginRoom]), ['margin', 'tablet-portrait'])
  await page.waitForSelector('.lab[data-place="0:0"]')
  await page.waitForTimeout(1200)
  // The chapter's words in reading order, the share before the reading place (the top word) and the share through the
  // last word in view (Scroll's rule), as whole percents.
  const shares = () => page.evaluate(() => {
    const lab = document.querySelector('.lab')
    const words = [...document.querySelectorAll(`[data-testid="nr-paragraph"][data-chapter="${lab.dataset.chapter}"] [data-testid="lab-word"]`)]
    const host = document.querySelector('.continuous-reader').getBoundingClientRect()
    const [p, w] = lab.dataset.place.split(':').map(Number)
    const top = words.findIndex(word => Number(word.dataset.paragraphIndex) === p && Number(word.dataset.wordIndex) === w)
    let last = -1
    words.forEach((word, index) => { const r = word.getClientRects()[0]; if (r && r.top >= host.top && r.bottom <= host.bottom) last = index })
    const share = n => Math.round(100 * n / words.length)
    return { place: lab.dataset.place, words: words.length, top: share(top), tail: share(last + 1) }
  })
  // Scroll's figure for the chapter (a tap shows the chapter's share instead of the book's).
  const scrollFigure = async () => {
    const progress = page.getByTestId('nr-scroll-progress')
    let text = await progress.innerText()
    if (!/chapter/i.test(text)) { await progress.evaluate(el => el.click()); text = await progress.innerText() }
    return Number(/(\d+)\s*%/.exec(text)[1])
  }
  const placeLine = async () => {
    // The header slides away while reading down the Scroll; the t button is pressed where it stands.
    await page.getByTestId('nr-header-t').evaluate(el => el.click())
    await page.locator('[data-testid="nr-menu-row"][data-row="catch-me-up"]').tap()
    const card = page.locator('[data-testid="nr-card"][data-kind="catch-up"]')
    const here = card.locator('[data-here="true"] .nr-catch-up-text')
    await here.waitFor()
    const line = (await here.innerText()).trim()
    await card.getByTestId('nr-card-close').tap()
    await card.waitFor({ state: 'hidden' })
    return line
  }
  const top = await shares()
  assert(top.words > 1000 && top.top === 0, `the chapter's words are laid out and the place is its first: ${JSON.stringify(top)}`)
  const topFigure = await scrollFigure()
  const topLine = await placeLine()
  assert.equal(topLine, 'Chapter 2 — The Carpet-Bag, at the start', `at the chapter's top (Scroll shows ${topFigure}%)`)
  assert(topFigure > 5 && Math.abs(topFigure - top.tail) <= 2, `Scroll's figure counts through the last word in view: ${topFigure}% vs ${JSON.stringify(top)}`)
  // A third of the way into the chapter: its word a third of the way through is scrolled near the top.
  await page.locator('.continuous-reader').evaluate(host => {
    const words = [...document.querySelectorAll('[data-testid="nr-paragraph"][data-chapter="2"] [data-testid="lab-word"]')]
    const by = words[Math.round(words.length / 3)].getBoundingClientRect().top - host.getBoundingClientRect().top - 120
    host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: by }))
    host.scrollBy(0, by)
  })
  await page.waitForFunction(() => document.querySelector('.lab').dataset.place !== '0:0')
  await page.waitForTimeout(1500)
  const mid = await shares()
  const midFigure = await scrollFigure()
  const midLine = await placeLine()
  const midPercent = Number(/, (\d+)% in$/.exec(midLine)?.[1])
  assert(mid.place !== '0:0' && mid.top > 20 && mid.top < 45 && Math.abs(midPercent - mid.top) <= 3, `mid-chapter the line counts from the top word: "${midLine}" vs ${JSON.stringify(mid)}`)
  assert(Math.abs(midFigure - mid.tail) <= 2 && midFigure - midPercent >= 10, `mid-chapter Scroll's figure still counts through the last word in view: ${midFigure}% vs ${JSON.stringify(mid)}`)
  assert(asked.length > 0, 'Catch me up asked the stubbed routes')
  console.log(browser.browserType().name(), 'Catch me up place line', JSON.stringify({ top: topLine, topFigure, mid: midLine, midFigure, shares: { top, mid } }))
  await context.close()
}

async function check(browser) {
  const context = await readerContext(browser, server.origin, {
    phone: true, viewport, scale: 1, userAgent: devices['iPad Pro 11'].userAgent,
    init: { handoff: handoffAt(bookId, 28), local: {
      'tinct-lab-prefs': JSON.stringify({ view: 'margin' }),
      'tinct-lab-highlights': JSON.stringify(marks),
      'tinct-lab-highlights-tap-cleanup-v1': '1',
    } },
  })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const ready = async () => {
    await readerReady(page)
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.continuous-reader-paper').first().waitFor()
  }
  await page.goto(`${server.origin}/reader?book=${bookId}&view=margin&newReader=1&sharedReader=1`)
  await ready()
  const paper = page.locator('.continuous-reader-paper').first()
  const paragraph = page.locator('[data-testid="nr-paragraph"][data-chapter="28"]').first()
  await paragraph.waitFor()
  const geometry = async () => {
    const box = await paper.boundingBox()
    const text = await paragraph.boundingBox()
    const { width } = page.viewportSize()
    assert(Math.abs(box.width - Math.min(750, width - 60)) < 1, `sheet ${box.width} at ${width}`)
    assert(Math.abs(text.width - Math.min(620, box.width - 88)) < 1, `text ${text.width} at ${width}`)
    for (const rect of [box, text]) assert(Math.abs(2 * rect.x + rect.width - width) < 1, 'off centre')
  }
  await geometry()
  const before = await paragraph.boundingBox()
  for (const mark of marks) {
    const button = page.locator(`[data-testid="nr-margin-number"][data-anchor="${mark.id}"]`)
    await button.tap()
    const card = page.getByTestId('nr-card')
    await card.waitFor()
    assert((await card.innerText()).includes(mark.note))
    const box = await card.boundingBox()
    assert(box.x > 0 && box.x + box.width < viewport.width && box.y > 0 && box.y + box.height < viewport.height)
    assert.deepEqual(await paragraph.boundingBox(), before)
    await card.getByTestId('nr-card-close').tap()
    await card.waitFor({ state: 'hidden' })
  }
  await page.locator('.continuous-reader').evaluate(host => {
    host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 1450 }))
    host.scrollBy(0, 1450)
  })
  const read = () => page.evaluate(id => {
    const { chapter, place } = document.querySelector('.lab').dataset
    const saved = JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books?.[id]
    const [p, w] = place.split(':')
    const word = document.querySelector(`[data-testid="nr-paragraph"][data-chapter="${chapter}"] [data-paragraph-index="${p}"][data-word-index="${w}"]`)
    const box = word?.getClientRects()[0]
    const hit = box && document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    return { chapter, place, word: word?.textContent, visible: !!hit && (hit.contains(word) || word.contains(hit)),
      saved: saved && `${saved.chapterNumber}:${saved.paragraphIndex}:${saved.wordIndex}` }
  }, bookId)
  await page.waitForFunction(() => document.querySelector('.lab').dataset.place !== '0:0')
  await page.waitForTimeout(1800)
  const anchor = await read()
  assert(anchor.visible && anchor.word)
  assert.equal(anchor.saved, `${anchor.chapter}:${anchor.place}`)
  for (const [w, h] of [[744, 1045], [768, 930], [810, 986], [820, 1086], [1024, 1272]]) {
    for (const [width, height] of [[w, h], [h, w], [w, h]]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(1000)
      if (width < height) await geometry()
      assert.deepEqual(await read(), anchor, `${width}×${height} changed place`)
    }
  }
  await page.reload()
  await ready()
  await page.waitForTimeout(1200)
  assert.deepEqual(await read(), anchor, 'reload changed place')
  await page.locator('.nr-header-pill, [data-testid="nr-header-chapter"]').first().tap()
  await page.locator('[data-testid="nr-contents-tab"][data-tab="notes"]').tap()
  await page.getByTestId('nr-entry').filter({ hasText: marks[0].note }).first().tap()
  const reopened = page.getByTestId('nr-card').filter({ hasText: marks[0].note })
  await reopened.waitFor()
  await reopened.getByTestId('nr-card-close').tap()
  await reopened.waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  console.log(browser.browserType().name(), 'old notes and saved word survived rotation and reload', anchor)
}

try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch({ headless: true, args: engine === chromium ? ['--mute-audio'] : [] })
    try { await checkCatchUpPlace(browser); await checkSummaryField(browser); await checkNewNote(browser); await checkTallNote(browser); await checkRestoredWord(browser); await check(browser) } finally { await browser.close() }
  }
} finally { server.close() }
