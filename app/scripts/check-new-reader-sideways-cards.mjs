/**
 * A phone held sideways: everything a reader opens from the words or from the menus stands whole on the screen, its ×
 * can be tapped, and closing it keeps the place (28 Dec 2026: Appearance, the ··· list, a note and Catch me up ran off
 * the screen, and the top bar lay over a card's ×). Turned from upright, with the top bar showing and hidden.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-sideways-cards.mjs
 */
import * as playwright from '@playwright/test'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const engines = (process.env.READER_ENGINES || 'chromium,webkit').split(',')
const SIZES = [[874, 290], [750, 296]]
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const LONG = Array.from({ length: 6 }, (_, i) => `Paragraph ${i + 1} of the answer, long enough to need scrolling on a short screen, about the passage and what it says to the reader.`).join('\n\n')
const SSE = `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: LONG } })}\n\ndata: {"type":"message_stop"}\n\n`
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
let failed = 0
const say = (ok, text) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`) }

for (const engine of engines) for (const [W, H] of engine === 'webkit' ? SIZES.slice(0, 1) : SIZES) {
  const browser = await playwright[engine].launch()
  const context = await readerContext(browser, origin, { phone: true, userAgent: IPHONE, viewport: { width: 402, height: 714 }, init: { handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'bsb-en', savedPlace: { bookId: 'bible', chapterNumber: 1181, paragraphIndex: 0, wordIndex: 0, page: 0 } } } })
  await context.route(/\/api\/(lab-chat|chat|lab-chapter-notes|lab-catch-up)/, route => /notes/.test(route.request().url())
    ? route.fulfill({ json: { beats: Array.from({ length: 6 }, (_, i) => ({ title: `Part ${i + 1}`, text: 'A sentence or two of notes about this chapter that runs on for a while.' })), cached: true } })
    : route.fulfill({ contentType: 'text/event-stream', body: SSE }))
  const page = await context.newPage()
  await page.goto(`${origin}/reader?sharedReader=1&newReader=1`)
  await readerReady(page)
  await page.waitForTimeout(1500)
  await page.setViewportSize({ width: W, height: H })
  await page.waitForSelector('.lab[data-nr-layout="sideways"] [data-testid=continuous-reader]')
  await page.waitForTimeout(3000)
  await page.evaluate(() => {
    const reader = document.querySelector('[data-testid=continuous-reader]')
    const chapter = document.querySelector('.lab').dataset.chapter
    const word = [...reader.querySelectorAll('.lab-hearing-word[data-paragraph-index="0"]')].find(w => (w.closest('[data-book-scroll-chapter]')?.dataset.bookScrollChapter ?? '') === chapter) ?? reader.querySelector('.lab-hearing-word')
    reader.scrollBy(0, word.getBoundingClientRect().top - 100)
  })
  await page.waitForTimeout(1200)
  const place = () => page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')
    const book = saved && Object.values(saved.books)[0]
    return JSON.stringify([document.querySelector('.lab').dataset.place, book && [book.chapterNumber, book.paragraphIndex, book.wordIndex], Math.round(document.querySelector('[data-testid=continuous-reader]').scrollTop)])
  })
  const barShown = () => page.evaluate(() => !document.querySelector('[data-testid=nr-header]').classList.contains('is-quiet'))
  const press = async (row, span) => {
    const [from, to] = await page.evaluate(([row, span, H]) => {
      const words = [...document.querySelectorAll('.lab-hearing-word[data-word-index]')].map(w => w.getClientRects()[0]).filter(r => r && r.width > 8 && r.top > 60 && r.bottom < H - 10)
      const at = words.findIndex(r => r.top >= row) + 2
      return [words[at], words[Math.min(at + span, words.length - 1)]].map(r => [r.left + r.width / 2, r.top + r.height / 2])
    }, [row, span, H])
    const send = (type, x, y) => page.evaluate(([type, x, y]) => {
      const on = window.__pressed = type === 'down' || !window.__pressed?.isConnected ? document.elementFromPoint(x, y) : window.__pressed
      on.dispatchEvent(new PointerEvent(`pointer${type}`, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1 }))
    }, [type, x, y])
    await send('down', ...from); await page.waitForTimeout(700)
    await send('move', ...to); await page.waitForTimeout(100)
    await send('up', ...to); await page.waitForTimeout(500)
  }
  const tap = async selector => {
    const at = await page.evaluate(selector => {
      const shown = [...document.querySelectorAll(selector)].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.top + b.height / 2 > 0 && b.top + b.height / 2 < innerHeight && b.left + b.width / 2 < innerWidth })
      const under = e => { const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!hit && (e.contains(hit) || hit.contains(e)) }
      const e = shown.find(under) ?? shown[0]
      if (!e) return null
      const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = document.elementFromPoint(x, y)
      return { x, y, own: !!hit && (e.contains(hit) || hit.contains(e)) }
    }, selector)
    if (!at) return 'nothing on screen'
    await page.touchscreen.tap(at.x, at.y)
    return at.own ? '' : 'something lies over it'
  }
  // Back up by less than the 40 px that bring the bar back: on a slow machine those count as the reader's own scroll up.
  const showBar = async on => {
    if (await barShown() === on) return
    if (on) await page.evaluate(() => { const r = document.querySelector('[data-testid=continuous-reader]'); r.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, clientX: innerWidth - 100, clientY: 10 })); r.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: innerWidth - 100, clientY: 10 })) })
    else await page.evaluate(async () => { const r = document.querySelector('[data-testid=continuous-reader]'); for (const by of [40, -20, -10]) { r.dispatchEvent(new Event('touchmove', { bubbles: true })); r.scrollBy(0, by); await new Promise(d => setTimeout(d, 60)) } })
    await page.waitForTimeout(900)
    if (await barShown() !== on) say(false, `${engine} ${W}x${H}: the top bar ${on ? 'comes' : 'goes'} when asked`)
  }
  const box = selector => page.evaluate(selector => { const e = [...document.querySelectorAll(selector)].find(e => e.getBoundingClientRect().height > 8 && getComputedStyle(e).visibility !== 'hidden'); return e ? (b => [b.left, b.top, b.right, b.bottom].map(Math.round))(e.getBoundingClientRect()) : null }, selector)
  const look = async (name, selector, open) => {
    const before = await place()
    const missed = await open()
    await page.waitForTimeout(1600)
    const b = await box(selector), where = `${engine} ${W}x${H} ${name}`
    say(!missed && !!b && b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H, `${where}: whole on the screen [${b ?? missed ?? 'absent'}]`)
    if (/^\.nr-(card|panel)/.test(selector) && b) {
      const covered = await tap(`${selector} :is(.nr-card-close, [data-testid=nr-card-close], [data-testid=nr-close])`)
      await page.waitForTimeout(900)
      const has = await page.evaluate(() => document.querySelectorAll('.nr-card, .nr-panel').length)
      if (covered !== 'nothing on screen' || selector.startsWith('.nr-card')) say(!covered && has === 0, `${where}: its × closes it and opens nothing${covered ? ` (${covered})` : ''}`)
    }
    if (await page.locator('.nr-card, .nr-panel, .nr-more, [data-testid=nr-selection-bar]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(500) }
    const after = await place()
    say(after === before, `${where}: the place is kept${after === before ? '' : ` ${before} -> ${after}`}`)
  }
  for (const bar of [false, true]) {
    const said = bar ? ' (top bar showing)' : ''
    for (const [low, row] of [['', 90], [' low', H - 100]]) {
      for (const kind of ['ask', 'explain', 'simplify']) {
        await showBar(bar)
        await look(`${kind}${low}${said}`, '.nr-card', async () => { await press(row, 2); return tap(`[data-testid=nr-selection-${kind}]`) })
      }
      await showBar(bar)
      await look(`the ··· list${low}${said}`, '.nr-more', async () => { await press(row, 2); return tap('[data-testid=nr-selection-more]') })
      await showBar(bar)
      await look(`one word${low}${said}`, '.nr-card', async () => { await press(row, 0); return (await page.locator('.nr-card').count()) ? '' : tap('[data-testid=nr-selection-explain]') })
    }
  }
  // Share as image: a few words, and every word on the screen with the three choices on (28 Dec 2026: Copy and Download
  // lay under the foot of the screen, and nothing scrolled).
  for (const [length, row, span] of [['a few words', 90, 2], ['a long passage', 0, 400]]) {
    await showBar(false)
    const before = await place(), where = `${engine} ${W}x${H} share as image, ${length}`
    await press(row, span)
    const missed = await tap('[data-testid=nr-selection-more]') || (await page.waitForTimeout(600), await page.locator('.nr-more [data-row="share-image"]').scrollIntoViewIfNeeded(), await tap('.nr-more [data-row="share-image"]'))
    await page.waitForTimeout(900)
    for (const option of await page.locator('[data-testid=nr-share-option][aria-checked=false]').all()) await option.click()
    const b = await box('.nr-share'), sheet = await page.evaluate(() => {
      const reach = e => { const b = e.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.top >= 0 && b.bottom <= innerHeight && !!hit && e.contains(hit) }
      const well = document.querySelector('.nr-share-well'), last = document.querySelector('[data-testid=nr-share-card-foot]')
      const buttons = [...document.querySelectorAll('[data-testid=nr-share-action], [data-testid=nr-share-option], .nr-share .nr-close')]
      if (well) well.scrollTop = well.scrollHeight
      const end = last?.getBoundingClientRect(), frame = well?.getBoundingClientRect()
      return { buttons: buttons.length, reached: buttons.filter(reach).length, end: !!end && end.bottom <= frame.bottom && end.top >= frame.top, room: frame && Math.round(frame.height) }
    })
    say(!missed && !!b && b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H, `${where}: whole on the screen [${b ?? missed}]`)
    say(sheet.buttons === 6 && sheet.reached === 6, `${where}: Copy, Download, the choices and × can be tapped ${JSON.stringify(sheet)}`)
    say(sheet.end && sheet.room >= 60, `${where}: the card scrolls to its end ${JSON.stringify(sheet)}`)
    const covered = await tap('.nr-share .nr-close')
    await page.waitForTimeout(900)
    say(!covered && !(await page.locator('.nr-share').count()), `${where}: its × closes it`)
    const after = await place()
    say(after === before, `${where}: the place is kept${after === before ? '' : ` ${before} -> ${after}`}`)
  }
  // The chapter's head clear of the bar.
  await page.evaluate(() => document.querySelector('[data-testid=continuous-reader]').scrollBy(0, -60))
  await page.waitForTimeout(900)
  for (const kind of ['primer', 'summary']) {
    await showBar(true)
    await look(`${kind} (top bar showing)`, '.nr-card', () => tap(`.book-scroll-chapter [data-testid=nr-primer-line-${kind}]`))
  }
  for (const [name, button] of [['Contents', 'title'], ['the editions', 'edition'], ['Appearance', 'aa'], ['the t menu', 't']]) {
    await showBar(true)
    await look(name, '.nr-panel', () => tap(`[data-testid=nr-header-${button}]`))
  }
  for (const row of ['chat', 'catch-me-up', 'book-settings', 'audio-settings', 'ai-settings']) {
    await showBar(true)
    await look(row, row === 'catch-me-up' ? '.nr-card' : '.nr-panel', async () => { const missed = await tap('[data-testid=nr-header-t]'); await page.waitForTimeout(700); return missed || tap(`[data-testid=nr-menu-row][data-row="${row}"]`) })
  }
  await showBar(false)
  await look('a note', '.nr-card', async () => { await press(H - 100, 2); return tap('[data-testid=nr-selection-note]') })
  await browser.close()
}
close()
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
