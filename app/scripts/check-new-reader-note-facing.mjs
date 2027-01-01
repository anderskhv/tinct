#!/usr/bin/env node
/** The final lines of Letter 1 face Letter 2. A note on either side belongs
 * to its own passage. Local build, isolated device, canned answer only. */
import assert from 'node:assert/strict'
import path from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) throw Error('Run the facing-note regression on a local dist only.')
const { origin, close } = await serveDist(path.resolve('dist'))
const safari = process.argv.includes('--webkit')
const browser = await (safari ? webkit : chromium).launch({ headless: true, args: safari ? [] : ['--mute-audio'] })
try {
  const context = await readerContext(browser, origin, { viewport: { width: 1470, height: 805 },
    init: { handoff: handoffAt('frankenstein', 1, 0, 0, 'original-en') } })
  let asks = 0
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => {
    const text = ++asks === 1 ? 'First reply. ' + 'Walton writes to his sister about the journey. '.repeat(24) : 'Second reply.'
    const chunk = { type: 'content_block_delta', delta: { type: 'text_delta', text } }
    return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' },
      body: 'data: ' + JSON.stringify(chunk) + '\n\ndata: {"type":"message_stop"}\n\n' })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(origin + '/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1')
  await readerReady(page)
  const facing = page.locator('.lab-book-col-next [data-chapter="2"] [data-testid="lab-opening-word"]').first()
  for (let i = 0; i < 7 && !await facing.isVisible(); i++) {
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1200)
  }
  assert(await facing.isVisible(), 'The left letter must face the opening of the second')
  const note = page.locator('.nr-note-card:visible')
  const editor = note.locator('.nr-note-input')
  const field = note.locator('.nr-note-ask-inline textarea')
  const thread = note.locator('.nr-note-turns')
  page.setDefaultTimeout(7500)
  await page.mouse.click(496, 607)
  await editor.pressSequentially('Walton is writing a letter.')
  await note.locator('[data-tool="ask"]').click()
  for (const [question, response] of [['What is he thinking?', 'First reply.'], ['Why?', 'Second reply.']]) {
    await field.fill(question)
    await field.press('Enter')
    await thread.getByText(response, { exact: false }).last().waitFor()
    await page.waitForTimeout(350)
    assert(!(await thread.innerText()).includes("Reader's note:"), 'Context must not duplicate the note')
    assert(await thread.evaluate((el, text) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n; (n = walker.nextNode());) {
        if (!n.textContent.includes(text)) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        // The note and its thread scroll as one part, the field pinned under it (Anders, 1 Jan 2027): seen in that part.
        const line = range.getClientRects()[0], box = (el.closest('.nr-note-scroll') ?? el).getBoundingClientRect()
        return line && line.top >= box.top - 1 && line.bottom <= box.bottom + 1
      }
      return false
    }, response), 'First line of each reply is in the scrolled view')
    const box = await note.boundingBox()
    assert(box && box.y > 0 && box.y + box.height <= 805, 'Card stays in the viewport')
  }
  assert.equal(asks, 2)
  await note.locator('[data-testid="nr-card-close"]').click()
  await note.waitFor({ state: 'hidden' })
  await page.mouse.click(1318, 162)
  await editor.pressSequentially('The next letter.')
  await note.locator('[data-testid="nr-card-close"]').click()
  await note.waitFor({ state: "hidden" })
  const right = page.locator('[data-testid="nr-margin-number"].is-right')
  await right.waitFor()
  const marks = await page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]'))
  assert.deepEqual(marks.map(m => [m.chapterNumber, m.note]), [[1, 'Walton is writing a letter.'], [2, 'The next letter.']])
  await right.click()
  assert.equal((await editor.innerText()).trim(), 'The next letter.')
  assert(await facing.isVisible(), 'The same pair of letters remains on screen')
  assert.deepEqual(errors, [])
  console.log('✓ Two visible replies, one request each, and a distinct right-hand note saved and reopened on Letter 2')
} finally {
  await browser.close()
  close()
}
