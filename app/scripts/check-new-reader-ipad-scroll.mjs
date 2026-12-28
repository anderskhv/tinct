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
    try { await checkSummaryField(browser); await checkNewNote(browser); await checkRestoredWord(browser); await check(browser) } finally { await browser.close() }
  }
} finally { server.close() }
