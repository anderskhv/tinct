#!/usr/bin/env node
/**
 * The docked spread breaks every line where the full-size page breaks it (DESIGN-RULES.md 10.4a: "the words on each
 * page never change"; `app/src/lab/newReader/core/nrBookDock.ts`).
 *
 * With chat docked on the spread each line of book text is drawn by a stand-in line built from the real text's
 * measured words. A word the browser broke across two lines (at an em dash, an en dash, a hyphen, a slash, a soft
 * hyphen) must be cut exactly where the browser cut it: F184 drew "miles of them-" and then "—leagues" over
 * "Inlanders" (11 Dec 2026), because the cut was put one letter early and a hyphen added.
 *
 *   L1  on every spread from Moby-Dick chapter 1 on (several chapters, through the page turn), each docked stand-in
 *       line starts and ends with the same word as the line the undocked page shows there. The undocked lines are read
 *       with the caret (`caretRangeFromPoint` at each line's ends), not with the stand-ins' own measuring, and a soft
 *       hyphen at a line's end counts as the "-" the browser draws;
 *   L2  the same on a spread whose words are joined by em and en dashes (left page) and hard hyphens (right page), so
 *       the runs break lines after dashes and hyphens on any machine's fonts and cannot pass vacuously;
 *   L3  no two stand-in words on a line overlap;
 *   L4  the same with soft hyphens (left page; the browser draws a "-") and zero-width spaces (right page; no "-").
 *
 * Reduced motion docks at once, so each spread is read undocked, docked, and undocked again before the page turns.
 * Every route is canned on the state page (scripts/reader-states/serve.mjs) and `/api` is stubbed: no AI call.
 *
 *   node scripts/check-new-reader-dock-lines.mjs [--base http://127.0.0.1:3210/reader] [--spreads 14]
 */
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210/reader')
const SPREADS = Number(option('--spreads', '14'))
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce' })
const page = await context.newPage()
await page.route('**/api/**', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"stubbed"}' }))
const errors = []
page.on('pageerror', error => errors.push(error.message))
await page.goto(`${BASE}?state=F184`)
await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
await page.waitForTimeout(800)

/** The foot of the box that clips a column (lines below it are off the page, drawn in neither state). */
const CLIP = `column => {
  let foot = Infinity
  for (let at = column; at; at = at.parentElement) if (getComputedStyle(at).overflowY !== 'visible') foot = Math.min(foot, at.getBoundingClientRect().bottom)
  return foot
}`

/** The undocked page's lines, per text column: the first and last word of each, read with the caret. */
const truth = () => page.evaluate(clip => {
  const clipFoot = eval(clip)
  const columns = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface="spread"] .lab-book-col')]
    .filter(column => !column.closest('.nr-leaf-layer') && getComputedStyle(column).position !== 'static')
  const range = document.createRange()
  return columns.map(column => {
    // The column's text as one string, and where each text node starts in it.
    const nodes = []
    let text = ''
    const walker = document.createTreeWalker(column, NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.parentElement?.closest('svg, .nr-dock-lines, .nr-initial') || getComputedStyle(node.parentElement).visibility === 'hidden'
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    })
    // Text in another block (the next paragraph, a heading) is a word of its own: a line break between them.
    const blocks = new Map()
    const blockOf = element => {
      for (let at = element; at && at !== column; at = at.parentElement) {
        if (!blocks.has(at)) blocks.set(at, !/^inline/.test(getComputedStyle(at).display))
        if (blocks.get(at)) return at
      }
      return column
    }
    let block = null
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const own = blockOf(node.parentElement)
      if (block && own !== block) text += '\n'
      block = own
      nodes.push({ node, at: text.length })
      text += node.nodeValue
    }
    // A caret in an element (a button's label is hit as the button) stands before the first text node after it.
    const offset = (node, at) => {
      const hit = nodes.find(entry => entry.node === node)
      if (hit) return hit.at + at
      const point = document.createRange()
      point.setStart(node, at)
      return nodes.find(entry => point.comparePoint(entry.node, 0) >= 0)?.at ?? null
    }
    // A letter drawn elsewhere (the drawn initial's ::first-letter) has no box: it is not on the line.
    const drawn = index => {
      const entry = nodes.findLast(item => item.at <= index)
      range.setStart(entry.node, index - entry.at)
      range.setEnd(entry.node, index - entry.at + 1)
      return [...range.getClientRects()].some(rect => rect.width > .1)
    }
    // The line boxes: every text node's fragments, one per line, joined by their middles.
    const boxes = []
    for (const { node } of nodes) {
      if (!/\S/.test(node.nodeValue)) continue
      range.selectNodeContents(node)
      for (const rect of range.getClientRects()) {
        if (rect.width < 1 || rect.height < 1) continue
        const middle = rect.top + rect.height / 2
        const line = boxes.find(box => Math.abs(box.middle - middle) < 4)
        if (line) { line.left = Math.min(line.left, rect.left); line.right = Math.max(line.right, rect.right) }
        else boxes.push({ middle, left: rect.left, right: rect.right })
      }
    }
    const foot = clipFoot(column)
    boxes.sort((a, b) => a.middle - b.middle)
    boxes.splice(0, boxes.length, ...boxes.filter(box => box.middle < foot))
    const space = /[\s]/
    return boxes.map(box => {
      const start = document.caretRangeFromPoint(box.left + .5, box.middle)
      const end = document.caretRangeFromPoint(box.right - .5, box.middle)
      let from = start ? offset(start.startContainer, start.startOffset) : null
      let to = end ? offset(end.startContainer, end.startOffset) : null
      if (from == null || to == null) return null
      while (from < text.length && (space.test(text[from]) || !drawn(from))) from++
      while (to > from && space.test(text[to - 1])) to--
      // A word ends at a space or at the line's end.
      let first = ''
      for (let i = from; i < to && !space.test(text[i]); i++) first += text[i]
      let last = ''
      for (let i = to - 1; i >= from && !space.test(text[i]); i--) last = text[i] + last
      // The browser draws a hyphen at a soft hyphen it breaks at, and none at a zero-width space.
      const soft = last.endsWith('­'), zero = last.endsWith('​') || text[to] === '​'
      if (soft) last = `${last}-`
      const clean = word => word.replace(/[­​]/g, '')
      return { first: clean(first), last: clean(last), ...(soft ? { soft } : {}), ...(zero ? { zero } : {}) }
    }).filter(Boolean)
  })
}, CLIP)

/** The docked stand-in lines, per text column: the first and last word of each (adjacent spans are one word). */
const standIns = () => page.evaluate(clip => {
  const clipFoot = eval(clip)
  const columns = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface="spread"] .lab-book-col')]
    .filter(column => !column.closest('.nr-leaf-layer') && getComputedStyle(column).position !== 'static')
  return columns.map(column => [...column.querySelectorAll(':scope > .nr-dock-lines > .nr-dock-line')].filter(line => {
    const box = line.getBoundingClientRect()
    return box.top + box.height / 2 < clipFoot(column)
  }).map(line => {
    const spans = [...line.querySelectorAll('.nr-dock-w')].map(span => ({ text: span.textContent, left: parseFloat(span.style.left), width: span.offsetWidth }))
      .sort((a, b) => a.left - b.left)
    const words = []
    let overlap = null
    for (const [i, span] of spans.entries()) {
      const before = spans[i - 1]
      const gap = before ? span.left - (before.left + before.width) : Infinity
      if (before && gap < -1.5) overlap = `${before.text} | ${span.text}`
      if (before && gap < 1) words[words.length - 1] += span.text
      else words.push(span.text)
    }
    return { first: words[0] ?? '', last: words[words.length - 1] ?? '', overlap }
  }))
}, CLIP)

const breaks = { dash: 0, hyphen: 0, soft: 0, zero: 0 }
const runs = {}
/** Read the spread undocked, dock it, compare its stand-in lines with the undocked lines, and close chat again. */
async function spread(run, index) {
  const record = runs[run] ??= { compared: 0, mismatches: [], overlaps: [], relaid: null }
  const chapter = await page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.chapter)
  const before = await truth()
  await page.keyboard.press('c')
  await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 30000 })
  await page.waitForFunction(() => document.querySelectorAll('.lab-page-wrap .nr-dock-line').length > 0, null, { timeout: 30000 })
  await page.waitForTimeout(150)
  const docked = await standIns()
  const during = await truth()
  // Only the horizontal squeeze differs docked; the words of each line must not.
  const words = columns => JSON.stringify(columns.map(column => column.map(line => `${line.first} … ${line.last}`)))
  if (words(during) !== words(before)) record.relaid = { spread: index, before: words(before).slice(0, 300), during: words(during).slice(0, 300) }
  for (const [c, lines] of before.entries()) {
    const drawn = docked[c] ?? []
    for (const [i, line] of lines.entries()) {
      if (/[—–]$/.test(line.last)) breaks.dash++
      if (/\p{L}-$/u.test(line.last) && !line.soft && lines[i + 1] && /^\p{L}/u.test(lines[i + 1].first)) breaks.hyphen++
      if (line.soft) breaks.soft++
      if (line.zero) breaks.zero++
    }
    if (drawn.length !== lines.length) { record.mismatches.push({ chapter, spread: index, column: c, lines: lines.length, standIns: drawn.length }); continue }
    for (const [i, line] of lines.entries()) {
      record.compared++
      if (drawn[i].first !== line.first || drawn[i].last !== line.last) record.mismatches.push({ chapter, spread: index, column: c, line: i, page: `${line.first} … ${line.last}`, docked: `${drawn[i].first} … ${drawn[i].last}` })
      if (drawn[i].overlap) record.overlaps.push({ chapter, spread: index, column: c, line: i, words: drawn[i].overlap })
    }
  }
  await page.click('[data-testid="nr-chat-close"]')
  await page.waitForSelector('[data-testid="nr-chat"]', { state: 'detached', timeout: 30000 })
  await page.waitForTimeout(150)
}

// L1-L3: the book as it is, spread after spread.
for (let index = 0; index < SPREADS; index++) {
  await spread('book', index)
  await page.click('[data-testid="lab-page-next"]')
  await page.waitForTimeout(1100)
}
const chapters = await page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.chapter)

// Break opportunities put into the text of F184's first spread before docking (fonts differ between machines, so the
// book alone may break few lines at a dash on one of them):
//  - L2: words joined by em and en dashes on the left page and by hard hyphens on the right, so lines break there;
//  - L4: soft hyphens (the browser draws a "-") in the left page's long words and zero-width spaces (no "-") in the
//    right page's.
async function markedSpread(run, mark) {
  await page.goto(`${BASE}?state=F184`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await page.waitForTimeout(800)
  await page.evaluate(mark => {
    const columns = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface="spread"] .lab-book-col')]
      .filter(column => !column.closest('.nr-leaf-layer') && getComputedStyle(column).position !== 'static')
    for (const [c, column] of columns.entries()) {
      const walker = document.createTreeWalker(column, NodeFilter.SHOW_TEXT)
      const nodes = []
      for (let node = walker.nextNode(); node; node = walker.nextNode()) if (!node.parentElement.closest('button, .nr-initial, svg')) nodes.push(node)
      let n = 0
      for (const node of nodes) {
        node.nodeValue = mark === 'dashes'
          // Each word is its own element: every other space between them is joined, wherever it stands (every one would
          // push the page's last lines off the page).
          ? node.nodeValue.replace(/ +/g, space => n++ % 2 ? space : c === 0 ? (n % 4 === 1 ? '\u2014' : '\u2013') : '-')
          : node.nodeValue.replace(/\p{L}{7,}/gu, word => word.replace(/(\p{L}{3})(?=\p{L}{3})/gu, `$1${c === 0 ? '\u00ad' : '\u200b'}`))
      }
    }
  }, mark)
  await page.waitForTimeout(400)
  await spread(run, 0)
}
await markedSpread('dashes', 'dashes')
await markedSpread('marked', 'soft')

const book = runs.book
ok('dock L1: each docked line starts and ends with the undocked line\'s words', book.compared > 300 && book.mismatches.length === 0, { compared: book.compared, mismatches: book.mismatches.slice(0, 8), count: book.mismatches.length })
ok('dock L1: docking lays nothing out again (the real text\'s lines are the same docked)', book.relaid === null, book.relaid ?? undefined)
ok('dock L1: the run crosses into later chapters', Number(chapters) >= 2, { lastChapter: chapters })
const dashes = runs.dashes
ok('dock L2: on pages whose words are joined by dashes and hyphens the docked lines break as the page does', dashes.compared > 30 && dashes.mismatches.length === 0 && dashes.overlaps.length === 0 && dashes.relaid === null,
  { compared: dashes.compared, mismatches: dashes.mismatches.slice(0, 8), overlaps: dashes.overlaps.slice(0, 4) })
ok('dock L2: the runs have lines broken after an em or en dash and after a hard hyphen', breaks.dash >= 3 && breaks.hyphen >= 2, breaks)
ok('dock L3: no two stand-in words on a line overlap', book.overlaps.length === 0, book.overlaps.slice(0, 8))
const marked = runs.marked
ok('dock L4: at soft hyphens and zero-width spaces the docked lines break as the page does', marked.compared > 30 && marked.mismatches.length === 0 && marked.overlaps.length === 0 && marked.relaid === null,
  { compared: marked.compared, mismatches: marked.mismatches.slice(0, 8), overlaps: marked.overlaps.slice(0, 4) })
ok('dock L4: the page broke lines at both', breaks.soft >= 2 && breaks.zero >= 2, breaks)
ok('dock: no page error', errors.length === 0, errors)

await context.close()
await browser.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
