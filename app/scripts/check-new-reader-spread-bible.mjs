#!/usr/bin/env node
/**
 * The spread's folios, pairing and chapter figure, and the Bible's chapter openings, as the production read-through of
 * 10 Dec 2026 found them (docs/design/reader-redesign/progress/acceptance/READ-THROUGH.md, bugs 5, 6, 7, 8, 10, 11).
 * Switch on, built dist served on 127.0.0.1, every other host stubbed, headless, 1440 x 900.
 *
 *   F1  reading on through Moby-Dick 37 → 43 by page turns, the folios run on by one: every spread is N / N + 1 with N
 *       even, and each turn adds 2, across every chapter change (bug 6: 260 → 266, 274 → 270, 295 → 304)
 *   F2  every chapter's last spread reads "100% of chapter", whichever page it ends on (bug 8: 95 %, 78 %, 59 %)
 *   F3  a page keeps its folio: back one spread and on again, and a spread → margin → spread round trip, show the same
 *       folios; after an edition change (whose place may stand on the right-hand page) the round trip keeps the page
 *       on its side (bug 7)
 *   F4  turned back from a chapter's first page, the chapter before shows its last spread, the left page even
 *   F5  a chapter opened directly in a new tab shows the folios it had when turned to (read-through 2, bug 6: Moby-Dick
 *       42 was 294/295 turned to from 37 and 322/323 opened directly)
 *   B1  a Bible chapter's initial draws its first letter once: no visible text before the first word's second letter
 *       (Psalm 23 BSB "Psalm of David.", Genesis 1 KJV "n the beginning", Psalm 23 WEB "Psalm by David."; bug 5)
 *   B2  no "<<" or ">>" is drawn, in the World English Bible or in its Compare column (bug 10)
 *   B3  a psalm's verse lines are set left, with their hanging indent, and the lines beside the initial clear it (bug 11)
 *   B4  Compare's folios are whole (bug 10: "1,("): since the owner's ruling of 11 Dec 2026 the same folio stands at the
 *       foot of both pages (it was one folio under the gutter)
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

async function open(handoff, { view = 'two-page' } = {}) {
  const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 }, init: { handoff } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=${view}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1800)
  return { context, page, errors }
}

const spread = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const visible = element => { const b = element.getBoundingClientRect(); return b.width > 0 && b.left >= 0 && b.right <= innerWidth }
  const words = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] > .lab-passage [data-testid="lab-word"]')].filter(visible)
  const left = document.querySelector('.nr-page.is-left')?.getBoundingClientRect()
  const tag = word => word && `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`
  const onLeft = words.filter(word => left && word.getBoundingClientRect().left < left.right)
  const onRight = words.filter(word => left && word.getBoundingClientRect().left >= left.right)
  const number = text => text == null ? null : Number(text.replace(/,/g, ''))
  return {
    chapter: Number(root?.dataset.chapter), place: root?.dataset.place,
    left: number(document.querySelector('[data-testid="nr-folio-left"]')?.textContent ?? null),
    right: number(document.querySelector('[data-testid="nr-folio-right"]')?.textContent ?? null),
    leftFirst: tag(onLeft[0]), rightFirst: tag(onRight[0]), rightWords: onRight.map(tag),
    percent: /(\d+)%/.exec(document.querySelector('[data-testid="nr-progress"]')?.textContent ?? '')?.[1] ?? null,
    end: !!document.querySelector('[data-testid="nr-chapter-end-block"], [data-testid="lab-next-chapter-opening"]'),
  }
})

const layout = async (page, which) => {
  await page.click('[data-testid="nr-header-aa"]')
  await page.waitForTimeout(500)
  await page.click(`[data-testid="nr-option"][data-option="${which}"]`)
  await page.waitForTimeout(800)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(2500)
}

// ---- F1, F2: reading on through six chapters ----
{
  const { context, page, errors } = await open(handoffAt('moby-dick', 37, 0, 0, 'original-en'))
  const seen = [await spread(page)]
  for (let i = 0; i < 36 && seen[seen.length - 1].chapter < 43; i++) {
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1300)
    seen.push(await spread(page))
  }
  const pairs = seen.map(s => [s.chapter, s.left, s.right])
  ok('F1: every spread reads N / N + 1 with N even on the left', seen.every(s => Number.isInteger(s.left) && s.left % 2 === 0 && (s.right == null || s.right === s.left + 1)), pairs)
  const steps = seen.slice(1).map((s, i) => s.left - seen[i].left)
  ok('F1: each page turn adds 2 to the folios, across every chapter change', steps.every(step => step === 2), { steps, pairs })
  ok('F1: the turns reached chapter 43', seen[seen.length - 1].chapter >= 43, pairs.slice(-2))
  const lastSpreads = seen.filter((s, i) => seen[i + 1] && seen[i + 1].chapter !== s.chapter)
  ok('F2: every chapter\'s last spread reads 100% of chapter', lastSpreads.length >= 5 && lastSpreads.every(s => s.percent === '100'), lastSpreads.map(s => [s.chapter, s.left, s.percent]))
  ok('F1, F2: no page errors', errors.length === 0, errors)

  // F5: the same spreads reached another way on this device show the same folios (read-through 2, bug 6: chapter 42's
  // first spread was 294/295 turned to from 37 and 322/323 opened directly). A new tab of the same browser opens 42 at
  // its start, then 40 at its start.
  for (const chapter of [42, 40]) {
    const turned = seen.find(s => s.chapter === chapter)
    const direct = await context.newPage()
    direct.on('pageerror', error => errors.push(error.message))
    await direct.addInitScript(handoff => { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)) }, handoffAt('moby-dick', chapter, 0, 0, 'original-en'))
    await direct.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(direct)
    await direct.waitForTimeout(1800)
    const opened = await spread(direct)
    ok(`F5: chapter ${chapter} opened directly shows the folios it had when turned to`, !!turned && opened.chapter === chapter && opened.left === turned.left && opened.right === turned.right,
      { turned: turned && [turned.chapter, turned.left, turned.right], opened: [opened.chapter, opened.left, opened.right] })
    await direct.close()
  }
  ok('F5: no page errors', errors.length === 0, errors)
  await context.close()
}

// ---- F3, F4: a page keeps its number and its side ----
{
  const { context, page, errors } = await open(handoffAt('moby-dick', 42, 0, 0, 'original-en'))
  for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1300) }
  const before = await spread(page)
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(1300)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1300)
  const again = await spread(page)
  ok('F3: back one spread and on again, the same folios', again.left === before.left && again.leftFirst === before.leftFirst, { before: [before.left, before.leftFirst], again: [again.left, again.leftFirst] })
  await layout(page, 'margin')
  await layout(page, 'two-page')
  const round = await spread(page)
  ok('F3: spread → margin → spread keeps the spread and its folios', round.left === before.left && round.leftFirst === before.leftFirst && round.rightFirst === before.rightFirst,
    { before: [before.left, before.leftFirst, before.rightFirst], after: [round.left, round.leftFirst, round.rightFirst] })
  ok('F3: no page errors', errors.length === 0, errors)
  await context.close()

}
{
  // The read-through's steps (S8, S9): Modern English in chapter 42, then spread → margin → spread. The edition change
  // keeps the place, which may now stand on the right-hand page; the round trip must keep that page on the right.
  const { context, page, errors } = await open(handoffAt('moby-dick', 42, 0, 0, 'original-en'))
  for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1300) }
  await page.click('[data-testid="nr-header-edition"]')
  await page.waitForTimeout(600)
  await page.click('[data-testid="nr-edition-row"][data-edition="modern-en"]')
  await page.waitForTimeout(3500)
  await page.keyboard.press('Escape').catch(() => {})
  await page.waitForTimeout(800)
  const modern = await spread(page)
  await layout(page, 'margin')
  await layout(page, 'two-page')
  const back = await spread(page)
  const side = s => s.rightWords.includes(s.place) ? 'right' : s.leftFirst && s.place ? 'left' : null
  ok('F3: after an edition change and spread → margin → spread the place keeps its page, its side and its folio (bug 7)',
    back.place === modern.place && side(back) === side(modern) && back.leftFirst === modern.leftFirst && back.left === modern.left && back.left % 2 === 0,
    { modern: [modern.place, side(modern), modern.left, modern.leftFirst], back: [back.place, side(back), back.left, back.leftFirst] })
  ok('F3: no page errors (edition change)', errors.length === 0, errors)
  await context.close()
}
{
  const { context, page, errors } = await open(handoffAt('moby-dick', 42, 0, 0, 'original-en'))
  const start = await spread(page)
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(2600)
  const end = await spread(page)
  ok('F4: turned back, the chapter before shows its last spread, left page even, one below the chapter after', end.chapter === 41 && end.end && end.left % 2 === 0 && Math.max(end.left, end.right ?? 0) <= start.left && end.percent === '100',
    { start: [start.chapter, start.left], end: [end.chapter, end.left, end.right, end.percent] })
  ok('F4: no page errors', errors.length === 0, errors)
  await context.close()
}

// ---- B1-B4: Bible chapter openings ----
/** The first text drawn on the chapter's first page: text nodes inside hidden or zero-size boxes are not drawn. */
const opening = page => page.evaluate(() => {
  const line = document.querySelector('.lab-page-wrap[data-nr-surface] .lab-book-col:first-child .lab-hearing-line')
  let text = ''
  const walk = node => {
    if (text.length > 24) return
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement
      const style = parent && getComputedStyle(parent)
      if (style && style.display !== 'none' && parseFloat(style.fontSize) > 0 && style.visibility !== 'hidden') text += node.textContent
      return
    }
    if (node.nodeType === Node.ELEMENT_NODE && getComputedStyle(node).display === 'none') return
    node.childNodes.forEach(walk)
  }
  if (line) walk(line)
  const page = document.querySelector('.lab-page-wrap[data-nr-surface]')
  return { initial: document.querySelector('[data-testid="nr-initial"]')?.dataset.letter ?? null, text: text.replace(/\s+/g, ' ').trim(), brackets: /<<|>>/.test(page?.innerText ?? '') }
})

for (const [label, chapter, edition, starts] of [
  ['Psalm 23, Berean Standard', 501, 'bsb-en', 'Psalm of David.'],
  ['Genesis 1, King James', 1, 'kjv-en', 'n the beginning'],
  ['Psalm 23, World English', 501, 'web-en', 'Psalm by David.'],
  ['Psalm 121, Berean Standard', 599, 'bsb-en', 'song of ascents.'],
]) {
  const { context, page, errors } = await open(handoffAt('bible', chapter, 0, 0, edition))
  const seen = await opening(page)
  ok(`B1: ${label}: the initial ${seen.initial} is drawn once, the page goes on "${starts}"`, !!seen.initial && seen.text.startsWith(starts), seen)
  ok(`B2: ${label}: no superscription brackets drawn`, !seen.brackets, seen)
  if (edition === 'bsb-en' && chapter !== 1) {
    const verse = await page.evaluate(() => {
      const initial = document.querySelector('[data-testid="nr-initial"]')?.getBoundingClientRect()
      const lines = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] .lab-hearing-line[data-nr-poetry]')].slice(0, 8)
      return {
        aligns: [...new Set(lines.map(line => getComputedStyle(line).textAlign))],
        indents: lines.slice(3).map(line => parseFloat(getComputedStyle(line).textIndent)),
        beside: lines.slice(0, 3).filter(line => { const word = line.querySelector('[data-testid="lab-word"]:not(:empty)'); const box = word?.getBoundingClientRect(); return box && initial && box.top < initial.bottom }).map(line => {
          const words = [...line.querySelectorAll('[data-testid="lab-word"]')].map(word => word.getBoundingClientRect()).filter(box => box.width > 0)
          return Math.round(Math.min(...words.map(box => box.left)) - initial.right)
        }),
      }
    })
    ok(`B3: ${label}: verse lines set left with a hanging indent, the lines beside the initial clear it`,
      verse.aligns.length === 1 && verse.aligns[0] === 'left' && verse.indents.every(indent => indent < 0) && verse.beside.length > 0 && verse.beside.every(gap => gap >= 0), verse)
  }
  if (edition === 'bsb-en' && chapter === 501) {
    await layout(page, 'compare')
    const compare = await page.evaluate(() => {
      const column = document.querySelector('[data-testid="lab-compare-col"]')
      // Hit-testing follows the clip: each folio's last figure must be the folio, not the page beside it. The book is
      // furniture (no pointer events), so they are lent to it for the test.
      const whole = folio => {
        const box = folio?.getBoundingClientRect()
        const range = document.createRange()
        if (folio) range.selectNodeContents(folio)
        const text = range.getBoundingClientRect()
        const lent = [folio, folio?.closest('.nr-page'), folio?.closest('.nr-book')].filter(Boolean)
        lent.forEach(element => { element.style.pointerEvents = 'auto' })
        const hit = !!box && document.elementsFromPoint(text.right - 2, text.top + text.height / 2).includes(folio)
        lent.forEach(element => { element.style.pointerEvents = '' })
        return hit
      }
      const folio = document.querySelector('[data-testid="nr-folio-left"]')
      const folioRight = document.querySelector('[data-testid="nr-folio-right"]')
      const hit = whole(folio) && whole(folioRight)
      // The text drawn: a letter set at size 0 (the initial's) is not drawn.
      let drawn = ''
      const walk = node => {
        if (drawn.length > 24) return
        if (node.nodeType === Node.TEXT_NODE) { const style = getComputedStyle(node.parentElement); if (style.display !== 'none' && parseFloat(style.fontSize) > 0) drawn += node.textContent; return }
        if (node.nodeType === Node.ELEMENT_NODE && getComputedStyle(node).display === 'none') return
        node.childNodes.forEach(walk)
      }
      if (column) walk(column)
      return { brackets: /<<|>>/.test(column?.innerText ?? ''), start: drawn.replace(/\s+/g, ' ').trim().slice(0, 24), folio: folio?.textContent, folioRight: folioRight?.textContent, hit }
    })
    ok('B2: Compare: the World English column draws no brackets, and its initial letter once', !compare.brackets && /^Psalm by David/.test(compare.start), compare)
    ok('B4: Compare: the same folio at the foot of both pages, each whole (owner ruling 11 Dec 2026)', !!compare.folio && compare.folio === compare.folioRight && compare.hit === true, compare)
  }
  ok(`B: ${label}: no page errors`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
