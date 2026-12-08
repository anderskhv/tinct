#!/usr/bin/env node
/**
 * The new page sets the book as today's page does (docs/design/reader-redesign/build/TESTS.md § 7, S1 row): cases of
 * check-shakespeare-layout, check-hyphenation-hardening and check-page-break-lines, with the switch on.
 *   - a play has no initial (DATA.md § 1; frame F344), and its speeches keep their speakers
 *   - verse keeps its lines: every line of a play's verse begins a line of its own
 *   - a page of prose ends on a filled line unless a paragraph ends there (justified, the last line reaches the
 *     column's right edge), on the spread and the phone page
 *   - no word is cut by the page's edge: every word of the page lies inside its column
 * Built dist served on 127.0.0.1; every other host stubbed; headless.
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

async function open({ phone, book, chapter, paragraph = 0 }) {
  const context = await readerContext(browser, origin, { phone, init: { handoff: handoffAt(book, chapter, paragraph) } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${phone ? 'layout=phone' : 'layout=desktop&view=two-page'}&sharedReader=1&newReader=1&book=${book}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1500)
  return { context, page, errors }
}

// What a page's columns hold: for each painted column, its box, its last line's box and whether a paragraph ends there.
const pageLines = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"]')]
  .filter(column => !column.closest('[aria-hidden="true"]') && column.getBoundingClientRect().width > 0)
  .map(column => {
    const box = column.getBoundingClientRect()
    const words = [...column.querySelectorAll('[data-testid="lab-word"], .lab-hearing-word')].filter(word => word.getBoundingClientRect().width > 0)
    const last = words[words.length - 1]
    const lastRect = last ? [...last.getClientRects()].pop() : null
    const paragraph = last?.closest('[data-testid="nr-paragraph"], .lab-hearing-line')
    const lastLineRight = lastRect ? Math.max(...words.filter(word => Math.abs([...word.getClientRects()].pop().bottom - lastRect.bottom) < 2).map(word => [...word.getClientRects()].pop().right)) : null
    const outside = words.filter(word => { const r = word.getBoundingClientRect(); return r.right > box.right + 2 || r.left < box.left - 2 }).length
    const continues = !!paragraph && (paragraph.classList.contains('is-continued') || paragraph.dataset.nrContinues === 'true' || !(paragraph.textContent || '').trim().match(/[.!?”’"—:;)]\s*$/))
    return { left: box.left, right: box.right, lastLineRight, continues, outside, words: words.length }
  }))

for (const phone of [false, true]) {
  const where = phone ? 'phone' : 'spread'
  {
    const { context, page, errors } = await open({ phone, book: 'hamlet', chapter: 1 })
    const play = await page.evaluate(() => ({
      initial: !!document.querySelector('[data-testid="nr-initial"]'),
      head: !!document.querySelector('[data-testid="nr-chapter-head"]'),
      speakers: document.querySelectorAll('.lab-verse-speaker, .lab-speech-run').length,
    }))
    ok(`${where}: a play opens with its head and no initial (F344)`, play.head && !play.initial, play)
    ok(`${where}: the play's speeches keep their speakers`, play.speakers > 0, play)
    const verse = await page.evaluate(() => {
      const lines = [...document.querySelectorAll('[data-testid="nr-text"] :is(.lab-verse-line, .lab-verse-speaker)')].filter(line => !line.closest('[aria-hidden="true"]') && line.getBoundingClientRect().width > 0)
      const columnLeft = line => line.closest('[data-testid="nr-text"]').getBoundingClientRect().left
      const offsets = lines.map(line => Math.round(line.getClientRects()[0].left - columnLeft(line)))
      // Each line of verse begins a line of its own: below the line before it (a shared half-line may be indented).
      const own = list => list.every((line, i) => i === 0 || line.getClientRects()[0].top >= [...list[i - 1].getClientRects()].pop().top + 4)
      const ownLine = own(lines.filter(line => line.classList.contains('lab-verse-line'))) && own(lines.filter(line => line.classList.contains('lab-verse-speaker')))
      return { lines: lines.length, offsets: offsets.slice(0, 12), ownLine }
    })
    ok(`${where}: verse keeps its lines: every line begins a line of its own`, verse.lines > 0 && verse.ownLine, verse)
    ok(`${where} (play): no page error`, errors.length === 0, errors)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ phone, book: 'moby-dick', chapter: 1, paragraph: 4 })
    const columns = await pageLines(page)
    ok(`${where}: every word of the page lies inside its column`, columns.length > 0 && columns.every(column => column.outside === 0), columns)
    ok(`${where}: a page of prose ends on a filled line unless its paragraph ends there`,
      columns.every(column => !column.continues || (column.lastLineRight !== null && column.lastLineRight >= column.right - 3)), columns)
    ok(`${where} (prose): no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// A chapter's opening page on the spread holds no line below its column: the page map is measured with the head the
// page paints. With production's hyphenation, and with hyphenation off on painted and measured text alike, as the
// state page sets it (STATE-PAGE.md § 3 `hyphenation`; QUESTIONS.md Q-S1-15).
const NO_HYPHENS = ':is([data-testid="nr-text"], .lab-page-measure, .lab-native-page-flow) :is(.lab-hearing-line, .lab-hearing-line *), [data-testid="nr-text"] { -webkit-hyphens: manual !important; hyphens: manual !important; }'
for (const hyphens of [true, false]) {
  for (const chapter of [1, 2, 3]) {
    const label = `spread, chapter ${chapter}'s opening page${hyphens ? '' : ', hyphenation off'}`
    const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', chapter, 0) } })
    if (!hyphens) await context.addInitScript(rule => {
      document.addEventListener('DOMContentLoaded', () => { const style = document.createElement('style'); style.textContent = rule; document.head.append(style) })
    }, NO_HYPHENS)
    const page = await context.newPage()
    await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1&book=moby-dick`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForTimeout(1500)
    const columns = await page.evaluate(() => {
      const head = [...document.querySelectorAll('[data-testid="nr-chapter-head"]')].find(element => !element.closest('[aria-hidden="true"]') && element.getBoundingClientRect().height > 0)
      const column = head?.closest('[data-testid="nr-text"]')
      if (!column) return null
      const box = column.getBoundingClientRect()
      const words = [...column.querySelectorAll('.lab-hearing-word')].filter(word => word.getBoundingClientRect().width > 0)
      const lowest = Math.max(...words.map(word => [...word.getClientRects()].pop().bottom))
      return { chapter: head.dataset.chapter, columnBottom: box.bottom, lowest: Math.round(lowest * 10) / 10, words: words.length }
    })
    ok(`${label}: no line below its column`, !!columns && columns.words > 0 && columns.lowest <= columns.columnBottom + 0.5, columns)
    await context.close()
  }
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
