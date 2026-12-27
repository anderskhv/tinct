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
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

async function open({ phone, book, chapter, paragraph = 0, edition = 'original-en' }) {
  const context = await readerContext(browser, origin, { phone, init: { handoff: handoffAt(book, chapter, paragraph, 0, edition) } })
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
      // The words that do not fit a line hang 1em under it (Anders, 27 Dec 2026), and the line itself starts at the margin.
      const hangs = lines.filter(line => line.matches('.lab-verse-line')).every(line => {
        const style = getComputedStyle(line), em = parseFloat(style.fontSize), pad = parseFloat(style.paddingLeft), indent = parseFloat(style.textIndent)
        return Math.abs(pad - em) < 0.5 && Math.abs(pad + indent) < 0.5
      })
      return { hangs, lines: lines.length, offsets: offsets.slice(0, 12), ownLine }
    })
    ok(`${where}: verse keeps its lines: every line begins a line of its own`, verse.lines > 0 && verse.ownLine, verse)
    if (phone) ok('phone verse: words that do not fit a line hang 1em under it', verse.hangs, verse)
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

// A word can fit in the column yet be concealed by its engraved initial.
// Exercise a numbered label and a standalone opening word in CI. For a
// catalogue review --catalogue extends this to all available defaults.
const catalogue = JSON.parse(readFileSync(path.join(dist, 'lab/catalogue.json'), 'utf8')).books
const allOpenings = process.argv.includes('--catalogue')
const samples = ['sonnets', 'poetics']
const titles = allOpenings ? catalogue : samples.map(id => catalogue.find(book => book.id === id))
const letters = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}]/gu, '')
for (const { id, defaultEditionKey: edition, discoveryAvailable } of titles) {
  if (!edition && !discoveryAvailable && !samples.includes(id)) {
    console.log(`Held from discovery, no reading edition: ${id}`)
    continue
  }
  if (!edition) throw new Error(`No default reading edition for ${id}`)
  const pack = path.join(dist, 'data/editions-chapters', id + '-' + edition, 'p0001.json')
  const chapter = existsSync(pack) ? JSON.parse(readFileSync(pack, 'utf8')).chapters[1]
    : JSON.parse(readFileSync(path.join(dist, 'data/editions', id + '-' + edition + '.json'), 'utf8')).chapters[0]
  const source = letters(chapter.paragraphs.slice(0, 10).join(' '))
  for (const phone of [false, true]) {
    const { context, page, errors } = await open({ phone, book: id, chapter: chapter.number, edition })
    const label = `${phone ? 'phone' : 'spread'}, ${id} ${edition}`
    const seen = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="lab-root"]')
      const head = [...root.querySelectorAll('[data-testid="nr-chapter-head"]')].find(el =>
        el.offsetWidth && !el.closest('[aria-hidden="true"]') && el.closest('[data-testid="nr-text"]'))
      if (!head) return null
      const initial = head.querySelector('.nr-initial[data-letter]')
      const rect = initial?.getBoundingClientRect()
      const column = head.closest('[data-testid="nr-text"]')
      const words = [...column.querySelectorAll('[data-testid="lab-word"], [data-testid="lab-opening-word"]')]
        .filter(el => el.getBoundingClientRect().width > 0 && !el.closest('[aria-hidden="true"]'))
      // A hyphenated word may have two fragments. Its union can span the initial even when neither fragment does.
      const collision = rect && words.find(word => [...word.getClientRects()].some(r =>
        r.left < rect.right && r.right > rect.left && r.top < rect.bottom && r.bottom > rect.top))
      return { book: root.dataset.bookId, edition: root.dataset.readerEdition, chapter: head.dataset.chapter,
        first: words.slice(0, 5).map(w => w.textContent).join(' '), initial: initial?.dataset.letter, collision: collision?.textContent }
    })
    const prefix = letters(seen?.first ?? '')
    // A standalone “I” is printed entirely by its initial. Other first words retain the letter in their text.
    const matches = prefix && (source.startsWith(prefix) || (seen.initial && source.startsWith(letters(seen.initial) + prefix)))
    ok(`${label}: first words match the source`, !!matches && seen.book === id && seen.edition === edition
      && Number(seen.chapter) === chapter.number && !errors.length, { seen, errors })
    ok(`${label}: no word under the initial`, !!seen && !seen.collision, seen?.collision)
    await context.close()
  }
}

// A Berean half-line remains individually addressable inside the same visual paragraph.
{
  const { context, page, errors } = await open({ phone: true, book: 'bible', chapter: 658, edition: 'bsb-en' })
  const joined = await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index]')]
      .filter(word => !word.closest('[aria-hidden="true"]') && word.getBoundingClientRect().width > 0)
    const first = words[0]?.closest('p')
    return {
      prose: !!first && !first.hasAttribute('data-nr-poetry'),
      indexes: [...new Set(words.filter(word => word.closest('p') === first).map(word => Number(word.dataset.paragraphIndex)))],
      agur: first?.textContent.includes('Agur'),
    }
  })
  ok('phone Berean Proverbs 30 joins the opening verses in prose with their source anchors',
    joined.prose && joined.agur && [0, 1, 2, 3, 4].every(i => joined.indexes.includes(i)) && errors.length === 0, { joined, errors })
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
