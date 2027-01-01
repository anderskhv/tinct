#!/usr/bin/env node
/**
 * Opening a biblical book in desktop Compare (Anders, 1 Jan 2027: "that page there shouldn't even exist.. there should
 * be one with a primer and a summary"). It showed the legacy cover: one title block ("The Bible", "Genesis", "King James
 * Version (1611)") centred across the spine, its labels in mono capitals. Now, the Bible in Compare, King James on the
 * left and Berean Standard on the right, at 1440 × 900, the book opened from Contents (Genesis, then Psalms):
 *   H1  the book's half-title stands on each page, inside its page, with its Primer · Summary; no legacy cover block,
 *       nothing crossing the spine, no monospace face
 *   H2  the half-title's italic line only where it adds to the name (Anders, 1 Jan 2027): Genesis "The First Book of
 *       Moses", Psalms none
 *   H3  the page turn forward lands on chapter 1 in both editions: its title and "Primer · Summary" on both pages, the
 *       reader's place chapter 1 at its first word
 *   H4  the same with the 3D book on (?book3d=1, Chromium) and in WebKit
 * H1 also asks that the turns' invisible tap area holds focus with no focus ring (1 Jan 2027: a 2 px ring framed the
 * whole 3D spread), that the reader's header stays and that the half-title's Primer asks for the whole book's card.
 * Built dist served on 127.0.0.1, every other host stubbed, headless, muted. Exit 1 on any failure.
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const SHOTS = process.env.COMPARE_HALF_TITLE_SHOTS || ''
const { origin, close } = await serveDist(dist)
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

const BOOKS = [
  { query: 'Genesis 1', name: 'Genesis', full: 'The First Book of Moses' },
  { query: 'Psalm 1', name: 'Psalms', full: null },
]

/** What the open spread shows: the half-titles and chapter heads by page, the cover, anything across the spine. */
const view = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const shown = el => { const b = el.getBoundingClientRect(), s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && b.right > 0 && b.left < innerWidth }
  const pages = ['is-left', 'is-right'].map(side => document.querySelector(`.nr-page.${side}`)?.getBoundingClientRect() ?? null)
  const spine = pages[0] && pages[1] && pages[0].width > 0 ? (pages[0].right + pages[1].left) / 2 : innerWidth / 2
  const sideOf = box => box.right <= spine + 1 ? 'left' : box.left >= spine - 1 ? 'right' : 'across'
  const wrap = document.querySelector('[data-testid="lab-page-wrap"]')
  // Text leaves (an element whose own text is drawn) across the spine. In the 3D book the page's real text is printed
  // onto the leaves and laid by a transform; the flat views are where this is measured.
  const across = [...(wrap?.querySelectorAll('*') ?? [])].filter(el => shown(el) && [...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()))
    .filter(el => sideOf(el.getBoundingClientRect()) === 'across').map(el => `${el.className}: ${el.textContent.trim().slice(0, 30)}`)
  const halves = [...document.querySelectorAll('[data-testid="lab-page-wrap"] > .nr-half-title')].map(el => {
    const box = el.getBoundingClientRect()
    return { side: sideOf(box), name: el.querySelector('.nr-half-title-name')?.textContent ?? null, full: el.querySelector('.nr-half-title-full')?.textContent ?? null,
      links: [...el.querySelectorAll('.nr-half-title-primer button')].map(button => button.textContent), inPage: el.classList.contains('is-left') ? 'left' : 'right' }
  })
  // The left page's head and its twin on the right (`.nr-head-chapter.is-twin`).
  const heads = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] .nr-head-chapter')]
    .filter(el => shown(el) && el.textContent.trim()).map(el => ({ side: sideOf(el.getBoundingClientRect()), text: el.textContent.trim() }))
  const lines = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] .nr-primer-line')].filter(shown)
    .map(el => ({ side: sideOf(el.getBoundingClientRect()), text: el.textContent.replace(/\s+/g, ' ').trim() }))
  const mono = [...(wrap?.querySelectorAll('*') ?? [])].filter(el => shown(el) && /mono/i.test(getComputedStyle(el).fontFamily)).map(el => el.className)
  let stored = null
  try { const record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.bible; stored = record ? { chapter: record.chapterNumber, paragraph: record.paragraphIndex, word: record.wordIndex } : null } catch { stored = null }
  return { layout: root?.dataset.nrLayout, chapter: Number(root?.dataset.chapter), place: root?.dataset.place, stored,
    coverBlock: !!document.querySelector('.lab-chapter-cover-book'),
    // The turns' invisible tap area over the book: it holds focus (the arrow keys turn) and draws nothing, no ring.
    tapArea: (() => { const area = document.querySelector('[data-testid="lab-chapter-cover"]'); if (!area) return null; const s = getComputedStyle(area)
      return { focused: document.activeElement === area, focusVisible: area.matches(':focus-visible'), outline: s.outlineStyle === 'none' || parseFloat(s.outlineWidth) === 0 ? 'none' : `${s.outlineStyle} ${s.outlineWidth}`,
        shadow: s.boxShadow, border: parseFloat(s.borderTopWidth) + parseFloat(s.borderLeftWidth), background: s.backgroundColor, before: getComputedStyle(area, '::before').content } })(),
    halves, heads, lines, across, mono }
})

async function run(engine, book3d) {
  const tag = `${engine === webkit ? 'WebKit' : 'Chromium'}${book3d ? ', 3D book' : ''}`
  const browser = await markInternal(await engine.launch({ headless: true, ...(engine === chromium ? { args: ['--mute-audio'] } : {}) }))
  const prefs = JSON.stringify({ version: 2, shared: { primaryEdition: 'kjv-en', compareEdition: 'bsb-en', compareOpen: true, compareChosen: true } })
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('bible', 501, 3, 0, 'kjv-en'),
    local: { 'tinct:new-reader': '1', 'tinct-lab-prefs': prefs, 'tinct:reader-desktop-layout': JSON.stringify({ bible: 'two-page' }) } } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1${book3d ? '&book3d=1' : ''}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2000)
  // Into Compare through Aa › Layout, as a reader does.
  await page.mouse.move(720, 8); await page.waitForTimeout(800)
  await page.click('[data-testid="nr-header-aa"]'); await page.waitForTimeout(500)
  await page.click('[data-testid="nr-option"][data-option="compare"]'); await page.waitForTimeout(800)
  await page.keyboard.press('Escape'); await page.waitForTimeout(2500)
  ok(`${tag}: Compare is open`, (await view(page)).layout === 'compare')
  for (const book of BOOKS) {
    await page.mouse.move(720, 8); await page.waitForTimeout(700)
    await page.click('[data-testid="nr-header-chapter"]'); await page.waitForTimeout(700)
    if (!await page.locator('[data-testid="nr-search-input"]').isVisible()) { await page.click('[data-testid="nr-contents-search"]'); await page.waitForTimeout(400) }
    await page.fill('[data-testid="nr-search-input"]', book.query); await page.waitForTimeout(500)
    await page.keyboard.press('Enter'); await page.waitForTimeout(3500)
    await page.mouse.move(720, 450); await page.waitForTimeout(600)
    const opened = await view(page)
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${tag.replace(/\W+/g, '-')}-${book.name}.png`) })
    const sides = opened.halves.map(half => half.side).join()
    ok(`H1 ${tag}, ${book.name}: a half-title on each page, inside its page, with Primer · Summary`,
      opened.layout === 'compare' && opened.halves.length === 2 && (book3d || sides === 'left,right') && opened.halves.every(half => half.name === book.name && half.links.join() === 'Primer,Summary'), opened.halves)
    ok(`H1 ${tag}, ${book.name}: no legacy cover block, no monospace face${book3d ? '' : ', nothing across the spine'}`,
      !opened.coverBlock && opened.mono.length === 0 && (book3d || opened.across.length === 0), { cover: opened.coverBlock, mono: opened.mono, across: opened.across })
    const area = opened.tapArea
    ok(`H1 ${tag}, ${book.name}: the tap area over the book holds focus and draws nothing (no ring, border, shadow or fill)`,
      !!area && area.focused && area.outline === 'none' && area.shadow === 'none' && area.border === 0 && area.background === 'rgba(0, 0, 0, 0)' && area.before === 'none', area)
    ok(`H2 ${tag}, ${book.name}: the italic line is ${JSON.stringify(book.full)}`, opened.halves.every(half => half.full === book.full), opened.halves.map(half => half.full))
    ok(`H1 ${tag}, ${book.name}: the reader's header stays, as on any spread`, await page.locator('[data-testid="nr-header-chapter"]').count() === 1)
    if (book.name === 'Genesis') {
      // Its Primer asks for the whole book's card (scope book:Genesis), as the spread's half-title does.
      const asked = []
      const listen = request => { if (/\/api\/lab-chapter-notes/.test(request.url())) asked.push(JSON.parse(request.postData() || '{}')) }
      page.on('request', listen)
      await page.locator('[data-testid="lab-page-wrap"] > .nr-half-title.is-left [data-testid="nr-primer-line-primer"]').click({ force: true })
      await page.waitForTimeout(2000)
      page.off('request', listen)
      ok(`H1 ${tag}, Genesis: the half-title's Primer asks for the whole book's card, and the half-title stays`,
        asked.length === 1 && asked[0].scope === 'book:Genesis' && asked[0].kind === 'primer' && (await view(page)).halves.length === 2, asked)
      await page.keyboard.press('Escape'); await page.waitForTimeout(800)
    }
    await page.keyboard.press('ArrowRight')
    // The turn is judged when its spread has settled, not after a fixed pause: in the 3D book the pages' own elements
    // are laid on the leaves by a transform after the text is printed, which took 1.2 to 1.7 s here and 3.3 to 4.4 s at
    // 4x CPU throttling (a CI runner: verify run 53157695662 read it at 2.5 s). The assertion below is unchanged.
    const turnedAt = Date.now()
    let turned = await view(page)
    while (Date.now() - turnedAt < 15000 && new Set(turned.heads.map(head => head.side)).size < 2) { await page.waitForTimeout(250); turned = await view(page) }
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${tag.replace(/\W+/g, '-')}-${book.name}-chapter-1.png`) })
    const headSides = [...new Set(turned.heads.map(head => head.side))].sort().join()
    const lineSides = [...new Set(turned.lines.filter(line => /Primer · Summary/.test(line.text)).map(line => line.side))].sort().join()
    ok(`H3 ${tag}, ${book.name}: forward lands on chapter 1, its title and Primer · Summary on both pages`,
      turned.layout === 'compare' && turned.halves.length === 0 && turned.place === '0:0' && (book3d || (headSides === 'left,right' && lineSides === 'left,right')) && turned.heads.length >= 1 && turned.lines.length >= 2,
      { place: turned.place, heads: turned.heads, lines: turned.lines })
    ok(`H3 ${tag}, ${book.name}: the stored place, if any, is the chapter's first word`, !turned.stored || (turned.stored.chapter === turned.chapter && turned.stored.paragraph === 0 && turned.stored.word === 0), turned.stored)
  }
  ok(`${tag}: no page errors`, errors.length === 0, errors)
  await browser.close()
}

try {
  await run(chromium, false)
  await run(chromium, true)
  await run(webkit, false)
} finally {
  close()
}
const failed = results.filter(pass => !pass).length
console.log(`${results.length - failed} of ${results.length} compare half-title checks passed`)
process.exit(failed ? 1 : 0)
