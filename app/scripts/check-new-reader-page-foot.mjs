#!/usr/bin/env node
/**
 * No line is cut at the foot of a page (owner, Anders, 16 Dec 2026, Philippians 1:27 on the spread: the page's last
 * visible line, "see you…", cut in half at the bottom: "not line break but cut off"). Switch on, built dist served on
 * 127.0.0.1, every other host stubbed, headless Chromium.
 *
 *   F1  on the spread and in Compare, at 1280 × 800, 1440 × 900, 1512 × 982 and 1728 × 1117, at the default text size
 *       and larger, for every page of a sample of chapters (the Bible's Philippians 1–2 and Psalm 119's first pages, with
 *       a highlight on Philippians 1:27; Moby-Dick 1 and 3 in prose): every painted word of a page's text column lies
 *       inside the page's text area. A word that reaches below the area's foot is drawn cut in half by the column's
 *       clip (or not at all), so it fails, with its page, its line and how far it reaches.
 *
 *   node scripts/check-new-reader-page-foot.mjs [--quick]
 */
import { chromium, webkit, firefox } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const QUICK = process.argv.includes('--quick')
const { origin, close } = await serveDist(dist)
const ENGINE = { chromium, webkit, firefox }[process.env.ENGINE || 'chromium']
const browser = await markInternal(await ENGINE.launch({ headless: true, ...(ENGINE === chromium ? { args: ['--mute-audio'] } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

const PHILIPPIANS_1 = 1104 // Galatians 1 is 1092 (check-new-reader-chapter-turn.mjs); Galatians and Ephesians have six chapters each
// A browser zoomed to 110 % on a Retina screen: a smaller window in CSS px at 2.2 device px each (fractional).
const ZOOMED = [{ width: 1375, height: 745, scale: 2.2 }, { width: 1260, height: 700, scale: 2.4 }]
// Safari on a Mac (owner, 16 Dec 2026: "safari full screen"): the displays' full heights, and with the toolbar (about 52 px less).
const MAC = [[1512, 982], [1728, 1117], [1470, 956], [1440, 900], [1280, 800]].flatMap(([width, height]) => [{ width, height, scale: 2 }, { width, height: height - 52, scale: 2 }])
const SIZES = process.env.MAC ? MAC.filter(z => !process.env.MAC_ONLY || `${z.width}x${z.height}` === process.env.MAC_ONLY) : process.env.ZOOMED ? ZOOMED : QUICK ? [{ width: 1280, height: 800 }, { width: 1440, height: 900 }] : [{ width: 1280, height: 800 }, { width: 1440, height: 900 }, { width: 1512, height: 982 }, { width: 1728, height: 1117 }]
const CASES = [
  { name: 'Philippians 1, verse 27 highlighted', handoff: handoffAt('bible', PHILIPPIANS_1, 0, 0, 'bsb-en'), chapter: PHILIPPIANS_1, highlight: ['Nevertheless,', 'manner'] },
  // The owner's own page (16 Dec 2026, Safari full screen): notes on verses 18 (across the page break) and 27 (at the
  // foot of the right-hand page), highlights on 9–11, 18–20, 21 and 22–24.
  { name: 'Philippians 1 with notes on 18 and 27', handoff: handoffAt('bible', PHILIPPIANS_1, 0, 0, 'bsb-en'), chapter: PHILIPPIANS_1, marks: [
    { from: 9, to: 11, color: 'sage' }, { from: 18, to: 18, color: 'sage', note: 'A note on verse 18.' }, { from: 19, to: 20, color: 'sage' },
    { from: 21, to: 21, color: 'sky' }, { from: 22, to: 24, color: 'gold' }, { from: 27, to: 27, color: 'gold', note: 'A note on verse 27.' },
  ] },
  { name: 'Philippians 2', handoff: handoffAt('bible', PHILIPPIANS_1 + 1, 0, 0, 'bsb-en'), chapter: PHILIPPIANS_1 + 1 },
  { name: 'Moby-Dick 1', handoff: handoffAt('moby-dick', 1, 0, 0, 'original-en'), chapter: 1 },
  { name: 'Moby-Dick 3', handoff: handoffAt('moby-dick', 3, 0, 0, 'original-en'), chapter: 3, maxPages: 8 },
]
// Reading settings (tinct-lab-prefs): the default, larger text, and odd values of the Aa sliders, whose line heights and
// margins are fractions of a pixel.
const VARIANTS = (QUICK ? [null, { fontSize: 1.1, lineSpacing: 1.37, margins: 1.3, paragraphSpacing: 0.33 }] : [
  null,
  { fontSize: 1.2 },
  { fontSize: 1.1, lineSpacing: 1.37, margins: 1.3, paragraphSpacing: 0.33 },
  { fontSize: 1.3, lineSpacing: 'open', margins: 'wide' },
  { fontSize: 0.9, lineSpacing: 'compact', margins: 'narrow', paragraphSpacing: 'generous' },
]).filter((_, i) => !process.env.VARIANT || String(i) === process.env.VARIANT)

/** Every painted word of the visible spread against its page's text area. */
const audit = page => page.evaluate(() => {
  const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
  const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
  if (!passage) return { cut: [], columns: 0 }
  const style = getComputedStyle(passage)
  const box = passage.getBoundingClientRect()
  // The text area: the passage's content box (its padding is the page's head and foot margins).
  const areaBottom = box.bottom - parseFloat(style.paddingBottom) - parseFloat(style.borderBottomWidth || '0')
  const cut = []
  let columns = 0, painted = 0
  for (const column of passage.querySelectorAll(':scope > .lab-book-columns > .lab-book-col')) {
    const cb = column.getBoundingClientRect()
    if (cb.width <= 0 || cb.right <= 0 || cb.left >= innerWidth) continue
    columns++
    const bottom = Math.min(areaBottom, cb.bottom)
    for (const word of column.querySelectorAll('[data-testid="lab-word"]')) {
      const s = getComputedStyle(word)
      if (s.visibility === 'hidden' || s.display === 'none') continue
      for (const r of word.getClientRects()) {
        if (r.width <= 0 || r.height <= 0) continue
        painted++
        // The glyphs' own box: a line box's lower part is leading, so a word is cut only when its box crosses the foot
        // by more than a pixel.
        if (r.bottom > bottom + 1) cut.push({ word: word.textContent.trim(), top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10, foot: Math.round(bottom * 10) / 10 })
      }
    }
  }
  return { cut, columns, painted, marks: document.querySelectorAll('[data-testid="nr-mark"]').length, notes: document.querySelectorAll('.nr-note-underline').length, folio: [...document.querySelectorAll('[data-testid^="nr-folio"]')].map(f => f.textContent).join('/') }
})

async function highlight(page, [from, to]) {
  for (let turn = 0; turn < 6; turn++) {
    const points = await page.evaluate(([from, to]) => {
      const words = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] > .lab-passage [data-testid="lab-word"]')]
        .filter(word => { const r = word.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth })
      const clean = word => word.textContent.replace(/­/g, '').trim()
      const a = words.findIndex(word => clean(word) === from)
      const b = a < 0 ? -1 : words.findIndex((word, i) => i > a && clean(word) === to)
      if (a < 0 || b < 0) return null
      const ra = words[a].getBoundingClientRect(), rb = words[b].getBoundingClientRect()
      return [ra.left + 2, ra.top + ra.height / 2, rb.right - 2, rb.top + rb.height / 2]
    }, [from, to])
    if (points) {
      await page.mouse.move(points[0], points[1])
      await page.mouse.down()
      await page.mouse.move(points[2], points[3], { steps: 8 })
      await page.mouse.up()
      await page.waitForTimeout(500)
      await page.click('[data-testid="nr-selection-highlight"]', { timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(600)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(800)
      return turn
    }
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1000)
  }
  return -1
}

/** The chapter's verse numbers, where they stand (read off the pages), and the item's marks over whole verses. */
const versesCache = new Map()
async function verseMarks(item, size) {
  if (!versesCache.has(item.chapter)) {
    const context = await readerContext(browser, origin, { viewport: size, init: { handoff: item.handoff } })
    const page = await context.newPage()
    await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForTimeout(1500)
    const words = new Map()
    for (let i = 0; i < 30; i++) {
      if (await page.evaluate(() => Number(document.querySelector('[data-testid="lab-root"]')?.dataset.chapter)) !== item.chapter) break
      for (const [key, text] of await page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] > .lab-passage [data-testid="lab-word"]')]
        .map(w => [`${w.dataset.paragraphIndex}:${w.dataset.wordIndex}`, w.textContent.replace(/\u00ad/g, '').trim()]))) words.set(key, text)
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(900)
    }
    await context.close()
    const order = [...words.keys()].map(k => k.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    // A verse number is a word of digits alone; verse n runs from its number to the word before verse n + 1.
    const starts = new Map()
    let expect = 1
    order.forEach(([p, w], i) => { if (words.get(`${p}:${w}`) === String(expect + 1) || (expect === 1 && words.get(`${p}:${w}`) === '1')) { expect = Number(words.get(`${p}:${w}`)); starts.set(expect, i) } })
    versesCache.set(item.chapter, { order, starts })
  }
  const { order, starts } = versesCache.get(item.chapter)
  return item.marks.filter(m => starts.has(m.from)).map((m, n) => {
    const a = order[starts.get(m.from)]
    const b = order[(starts.get(m.to + 1) ?? order.length) - 1]
    return { id: `check-${item.chapter}-${n}`, bookId: 'bible', editionKey: 'bsb-en', chapterNumber: item.chapter, paragraphIndex: a[0], fromWord: a[1], endParagraphIndex: b[0], toWord: b[1], color: m.color, ...(m.note ? { note: m.note } : {}), updatedAt: 1765000000000 + n }
  })
}

for (const size of SIZES) {
  for (const variant of VARIANTS) {
    for (const item of CASES.filter(c => !process.env.CASE || c.name.startsWith(process.env.CASE))) {
      const local = variant ? { 'tinct-lab-prefs': JSON.stringify({ ...variant, fontSizeExplicit: !!variant.fontSize }) } : {}
      if (item.marks) local['tinct-lab-highlights'] = JSON.stringify(await verseMarks(item, size))
      const context = await readerContext(browser, origin, { viewport: size, scale: size.scale, init: { handoff: item.handoff, local } })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
      await readerReady(page)
      await page.waitForTimeout(1500)
      const label = `F1 ${size.width} × ${size.height}${variant ? `, ${JSON.stringify(variant)}` : ''}, ${item.name}`
      if (item.highlight) {
        const turned = await highlight(page, item.highlight)
        ok(`${label}: the highlight is made`, turned >= 0, { turned })
        for (let i = 0; i < (turned >= 0 ? turned : 6); i++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(900) }
      }
      const bad = []
      let pages = 0
      for (let i = 0; i < (item.maxPages ?? 30); i++) {
        const chapter = await page.evaluate(() => Number(document.querySelector('[data-testid="lab-root"]')?.dataset.chapter))
        if (chapter !== item.chapter) break
        const found = await audit(page)
        pages++
        if (process.env.SHOTS) { console.log(`     spread ${i}: ${JSON.stringify({ marks: found.marks, notes: found.notes, folio: found.folio })}`); await page.screenshot({ path: `${process.env.SHOTS}/${size.width}x${size.height}-${i}.png` }) }
        if (found.cut.length) bad.push({ spread: i, folio: found.folio, cut: found.cut.slice(0, 4) })
        // A spread of text pages with no word painted (seen in WebKit on Linux) would pass for want of words: count it.
        if (found.columns > 0 && found.painted === 0) bad.push({ spread: i, folio: found.folio, empty: 'no word painted on a text page' })
        const end = await page.evaluate(() => !!document.querySelector('[data-testid="nr-chapter-end-block"], [data-testid="lab-next-chapter-opening"]'))
        if (end) break
        await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(900)
      }
      ok(`${label}: no line cut at the foot of any page (${pages} spreads)`, pages > 0 && bad.length === 0, bad.slice(0, 3))
      if (errors.length) ok(`${label}: no page error`, false, errors)
      await context.close()
    }
  }
}

await browser.close()
await close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
