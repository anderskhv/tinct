#!/usr/bin/env node
/**
 * Quiz me on a selected passage, from the press to the last question (28 Dec 2026).
 * - On a page the wait shows on the bar's "more" until the questions are written, as for the other cards; nothing did.
 * - Every answer revealed and none given: the end says "3 of 3", not "0 of 0 right".
 * - "Try another quiz" sends the questions already asked, so that it asks new ones; it showed the same quiz again.
 * - A quiz kept by the earlier reader opens from its number in the margin; nothing opened.
 * The two-page book, the margin reader, the tablet both ways and the phone, with the AI answered here after a delay.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-quiz.mjs [--only <surface>]
 */
import * as playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const SURFACES = [
  { name: 'desktop-book', size: [1440, 900], view: 'two-page', page: true },
  { name: 'desktop-scroll', size: [1440, 900], view: 'margin' },
  { name: 'ipad-upright', size: [834, 1112], agent: IPAD, tablet: true },
  { name: 'ipad-sideways', size: [1194, 790], agent: IPAD, tablet: true, page: true },
  { name: 'phone', size: [390, 844], agent: IPHONE, touch: true },
].filter(surface => !only || only.includes(surface.name))
const DELAY = 1800
const quiz = n => JSON.stringify({ questions: [1, 2, 3].map(i => ({ q: `Quiz ${n}, question ${i}?`, answer: `Answer ${n}.${i}.`, why: 'Because.' })) })
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`
const at = 1766900000000
const SAVED = [{ id: 'mc_react_quiz_1766900000000', bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 2, startTimestamp: at, endTimestamp: at + 1, preview: 'Quiz me',
  messages: [{ id: 'qa0', role: 'user', content: 'Quiz me', timestamp: at, bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 2 }, { id: 'qa1', role: 'assistant', content: '1. Why does he go to sea?\nThe kept answer.', timestamp: at + 1, bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 2 }],
  card: { id: 'react_quiz_1766900000000', kind: 'quiz', chapterNumber: 1, at, u: at, text: 'kept passage', anchor: { editionKey: 'original-en', chapterNumber: 1, paragraphIndex: 2, fromWord: 3, endParagraphIndex: 2, toWord: 9 } } }]

let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const surface of SURFACES) {
    const touch = !!(surface.touch || surface.tablet), label = engine + ' · ' + surface.name
    const asked = []
    const open = async local => {
      const context = await readerContext(browser, origin, { phone: touch && engine !== 'firefox', scale: 1, userAgent: surface.agent, viewport: { width: surface.size[0], height: surface.size[1] }, init: {
        handoff: handoffAt('moby-dick', 1, 2, 0),
        local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }),
          ...(surface.view ? { 'tinct:reader-desktop-layout': JSON.stringify({ 'moby-dick': surface.view }) } : {}), ...local } } })
      if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
      await context.route('**/api/**', async route => {
        const url = new URL(route.request().url())
        if (!/^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) return route.fulfill({ status: 404, json: {} })
        asked.push(route.request().postDataJSON()?.companion)
        const text = quiz(asked.length)
        await new Promise(done => setTimeout(done, DELAY))
        await route.fulfill({ status: 200, contentType: 'text/event-stream', body: sse(text) }).catch(() => {})
      })
      const page = await context.newPage()
      await page.goto(origin + '/reader?sharedReader=1'); await readerReady(page)
      await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 }); await page.waitForTimeout(3000)
      return { context, page }
    }
    const press = async locator => { await locator.waitFor({ timeout: 8000 }); await locator[touch ? 'tap' : 'click']({ timeout: 8000 }) }
    const select = async page => {
      const at = await page.evaluate(touch => {
        const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 140 && r.bottom < innerHeight - 200 && r.left > 0 && r.right < innerWidth })
        const first = words[4], last = words[12]
        if (touch) {
          const range = document.createRange(); range.setStart(first, 0); range.setEnd(last, last.childNodes.length)
          getSelection().removeAllRanges(); getSelection().addRange(range); last.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
        }
        const a = first.getBoundingClientRect(), b = last.getBoundingClientRect()
        return [a.left + 2, a.top + a.height / 2, b.right - 2, b.top + b.height / 2]
      }, touch)
      if (!touch) { await page.mouse.move(at[0], at[1]); await page.mouse.down(); await page.mouse.move((at[0] + at[2]) / 2, at[3], { steps: 4 }); await page.mouse.move(at[2], at[3], { steps: 4 }); await page.mouse.up() }
      await page.getByTestId('nr-selection-bar').waitFor({ timeout: 8000 })
    }
    const question = page => page.getByTestId('nr-quiz-question').innerText({ timeout: 8000 })
    const action = (page, name) => press(page.locator(`[data-testid="nr-quiz-action"][data-action="${name}"]`))
    {
      const { context, page } = await open({})
      try {
        await select(page); await press(page.getByTestId('nr-selection-more').first()); await press(page.locator('[data-testid="nr-more-row"][data-row="quiz"]'))
        await page.waitForTimeout(700)
        const waiting = await page.evaluate(() => { const seen = el => { const r = el?.getBoundingClientRect(); return !!r && r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' }
          return { marked: [...document.querySelectorAll('.nr-wait-u')].some(seen), busy: document.querySelector('[data-testid="nr-selection-more"]')?.getAttribute('aria-busy') ?? null, card: seen(document.querySelector('[data-testid="nr-card"]')) } })
        say(surface.page ? waiting.marked && waiting.busy === 'true' && !waiting.card : waiting.card, label + ': the wait for the questions shows', waiting)
        await page.getByTestId('nr-quiz-question').waitFor({ timeout: 10000 })
        say(await page.getByTestId('nr-selection-bar').count() === 0 && await page.locator('.nr-wait-u').count() === 0, label + ': the bar and its wait go when the quiz stands')
        const first = await question(page)
        for (const last of [false, false, true]) { await action(page, 'show'); if (!last) await action(page, 'next') }
        const end = await page.getByTestId('nr-quiz-count').innerText()
        say(/^3 of 3$/.test(end.trim()), label + ': no score when every answer was shown', end)
        await action(page, 'again'); await page.waitForTimeout(DELAY + 1200)
        const second = await question(page).catch(() => null)
        say(asked.length === 2 && asked[1]?.asked?.length === 3 && asked[1].asked[0].q === first && !!second && second !== first, label + ': another quiz asks new questions', { asked: asked.map(item => item?.asked ?? null), first, second })
      } catch (error) { say(false, label + ': the quiz ran', String(error).slice(0, 260)); await page.screenshot({ path: '/tmp/quiz.png' }).catch(() => {}) }
      await context.close()
    }
    // An upright phone stands no numbers beside its text (rule 7.4).
    if (!surface.touch) {
      const { context, page } = await open({ 'tinct:chat-history:moby-dick': JSON.stringify(SAVED) })
      try {
        await press(page.locator('[data-testid="nr-margin-number"], [data-testid="nr-margin-note"], [data-testid="nr-paper-note"]').first())
        const card = page.locator('[data-testid="nr-card"][data-kind="quiz"]'); await card.waitFor({ timeout: 5000 }); await page.waitForTimeout(500)
        const text = await card.innerText(), box = await card.boundingBox()
        say(text.includes('The kept answer.') && box.x >= 0 && box.x + box.width <= surface.size[0] && box.y >= 0 && box.y + box.height <= surface.size[1] + 1, label + ': a kept quiz opens from its number', { text, box })
        await press(card.getByTestId('nr-card-close')); await page.waitForTimeout(400)
        say(await card.count() === 0, label + ': and closes')
      } catch (error) { say(false, label + ': the kept quiz ran', String(error).slice(0, 260)); await page.screenshot({ path: `/tmp/quiz-saved-${engine}-${surface.name}.png` }).catch(() => {}) }
      await context.close()
    }
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
