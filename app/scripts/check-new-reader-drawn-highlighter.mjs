#!/usr/bin/env node
/**
 * The new reader's highlighter is the drawn one, and it keeps its own handling of verse numbers (owner feedback
 * 18 Dec 2026: "the highlighting in the new design feels more artificial than the one in the old design… the new one
 * gets verse numbers right when it highlights tho, dont wanna lose that", then "lets do the drawn highlighter that also
 * gets the verse numbers right. btw lets have black verse numbers not blue in our texts").
 *
 * Since 16 Dec 2026 the new reader cut each stroke flat at its words (the 8px cut of the layer), so a highlight read as
 * a stack of rectangles. The stroke's ends are now drawn inside the fragment (careHighlight.ts `hug`): the same leaning,
 * bowed ends as the reader with the switch off, with nothing past the words (the ruling of 16 Dec 2026 stands).
 *
 * Seeds five highlights (one per colour) in the Bible (WEB, Zechariah 7): one starts on a verse number (a word of its
 * own in the line) and one runs across verse numbers and a paragraph break. Asserts, with the switch on:
 *   D1  drawn, not flat: every stroke is production's careful-hand stroke; its whole outline lies inside the layer's
 *       cut (the cut removes nothing of it) and reaches the fragment's edges; ends lean both ways; on the picture, the
 *       ink's edge at an end stands at a different x near the top of the band than near its foot, and no ink shows
 *       past the words. In the spread, the margin reader and on the phone; Light and Dark.
 *   D2  deterministic: every stroke (outline, grain, place) is the same after a reload, after a page turn there and
 *       back, and (the margin reader) after the window was resized and set back; in the spread, whose pages may break
 *       at another line after a resize, every highlight keeps the seeds of its fragments.
 *   D3  verse numbers in a highlight, as before: the number's word has no box of its own; one stroke runs through the
 *       space before the number, the number and the words after it; the raised number does not raise or grow the band;
 *       a highlight that starts on a verse number starts at the number.
 *   D4  verse numbers are the text's own ink in every theme (not the accent), inside a highlight and outside.
 *   D5  e-ink keeps its flat fills: no stroke is drawn.
 * Built dist, every /api/ and every other host stubbed; service workers blocked. Engines: chromium, and webkit with
 * TINCT_WEBKIT=1 (there without the picture, the page turn and the resize).
 * Run: npm run build && node scripts/check-new-reader-drawn-highlighter.mjs [--shots <dir>]
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const shotsAt = process.argv.indexOf('--shots')
const SHOTS = shotsAt > 0 ? path.resolve(process.argv[shotsAt + 1]) : null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-drawn-highlighter: ${error.message}`); process.exit(2) })
const engines = [['chromium', chromium], ...(process.env.TINCT_WEBKIT === '1' ? [['webkit', webkit]] : [])]
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

const BOOK = 'bible', EDITION = 'web-en', CHAPTER = 918 // Zechariah 7: prose, verse numbers in the line
const LAYOUTS = {
  spread: { query: 'layout=desktop&view=two-page', viewport: { width: 1440, height: 900 } },
  margin: { query: 'layout=desktop&view=margin', viewport: { width: 1440, height: 900 } },
  phone: { query: 'layout=phone', phone: true },
}

async function open(browser, layout, { theme = 'light', eink = false, highlights = [] } = {}) {
  const at = LAYOUTS[layout]
  const context = await readerContext(browser, origin, {
    phone: !!at.phone, viewport: at.viewport, deviceScaleFactor: 2,
    init: { handoff: handoffAt(BOOK, CHAPTER, 0, 0, EDITION), local: { 'tinct-lab-highlights': JSON.stringify(highlights), 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark', ...(layout === 'margin' ? { view: 'margin' } : {}) }) } },
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${at.query}&sharedReader=1&newReader=1${eink ? '&eink=1' : ''}`, { waitUntil: 'domcontentloaded' })
  await settled(page)
  return { context, page, errors }
}

async function settled(page) {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
}

/** In the page: every visible stroke, by highlight, in the order drawn. */
const strokes = () => [...document.querySelectorAll('[data-testid="nr-text"] .lab-highlight-stroke')].filter(layer => layer.getBoundingClientRect().width > 0 && !layer.closest('.nr-leaf-layer')).map(layer => {
  const line = layer.closest('.lab-hearing-line'), id = layer.dataset.highlightId
  const r = layer.getBoundingClientRect(), outline = layer.querySelector('path')
  const ink = outline.getBoundingClientRect()
  // The cut as [top, right, bottom, left], from the computed `inset(0px 8px)`.
  const sides = /inset\(([^)]*)\)/.exec(getComputedStyle(layer).clipPath)?.[1].split(/\s+/).map(parseFloat) ?? null
  const inset = sides && [sides[0], sides[1] ?? sides[0], sides[2] ?? sides[0], sides[3] ?? sides[1] ?? sides[0]]
  const words = [...line.querySelectorAll('[data-testid="lab-word"], [data-fragment-word]')].filter(word => word.dataset.highlightId === id || word.closest(`[data-highlight-id="${id}"]`))
  // The words of this stroke's own row: those whose boxes share its band.
  const mid = (r.top + r.bottom) / 2
  const row = words.flatMap(word => [...word.getClientRects()]).filter(box => box.top < mid && box.bottom > mid && box.width > 0)
  const d = outline.getAttribute('d')
  const m = /^M([-\d.e]+),\S+ C\S+ \S+ ([-\d.e]+),\S+ Q\S+ ([-\d.e]+),\S+ C\S+ \S+ ([-\d.e]+),/.exec(d)?.slice(1).map(Number) ?? []
  return {
    id, paragraph: line.getAttribute('data-paragraph-index') ?? words[0]?.dataset.paragraphIndex ?? null,
    d, grain: [...layer.querySelectorAll('feTurbulence')].map(t => `${t.getAttribute('baseFrequency')}:${t.getAttribute('seed')}`).join('|'),
    at: `${layer.style.left}|${layer.style.top}`, filtered: !!layer.querySelector('g[filter]'), gradients: layer.querySelectorAll('linearGradient').length,
    inset, layer: { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height },
    ink: { left: ink.left, right: ink.right },
    text: row.length ? { left: Math.min(...row.map(box => box.left)), right: Math.max(...row.map(box => box.right)) } : null,
    lean: m.length === 4 ? { start: m[0] - m[3], end: m[1] - m[2] } : null,
    fontSize: parseFloat(getComputedStyle(line).fontSize),
  }
})
const signature = list => list.map(s => `${s.id}@${s.at}#${s.grain}#${s.d}`)

/** Where the ink of one end shows on the picture: the page with its strokes, less the page without them, the text
 * hidden in both. Returns, near the top and near the foot of the band, how far from the text's edge the ink starts
 * (device pixels, positive inside the words), and how many inked pixels lie past the edge. */
async function endOnPicture(page, stroke, side) {
  const edge = side === 'start' ? stroke.text.left : stroke.text.right
  const clip = { x: Math.round(edge) - 12, y: Math.round(stroke.layer.top), width: 24, height: Math.round(stroke.layer.height) }
  const hide = await page.addStyleTag({ content: '[data-testid="nr-text"] .lab-hearing-line { color: transparent !important; } [data-testid="nr-text"] .lab-hearing-line * { color: transparent !important; text-decoration-color: transparent !important; border-color: transparent !important; }' })
  const withInk = (await page.screenshot({ clip })).toString('base64')
  const off = await page.addStyleTag({ content: '.lab-highlight-stroke { visibility: hidden !important; }' })
  const without = (await page.screenshot({ clip })).toString('base64')
  await off.evaluate(node => node.remove()); await hide.evaluate(node => node.remove())
  return page.evaluate(async ({ withInk, without, side, edgeAt }) => {
    const read = async png => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob())
      const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height })
      const g = canvas.getContext('2d'); g.drawImage(bitmap, 0, 0)
      return { w: bitmap.width, h: bitmap.height, data: g.getImageData(0, 0, bitmap.width, bitmap.height).data }
    }
    const a = await read(withInk), b = await read(without)
    const inked = (x, y) => { const i = (y * a.w + x) * 4; return Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > 14 }
    // The text's edge in the picture's device pixels.
    const edge = Math.round(edgeAt * (a.w / 24))
    // How far inside the words the ink starts in a band of rows: the median over the band.
    const depth = (from, to) => {
      const found = []
      for (let y = Math.round(a.h * from); y < Math.round(a.h * to); y++) {
        let x = side === 'start' ? 0 : a.w - 1
        while (x >= 0 && x < a.w && !inked(x, y)) x += side === 'start' ? 1 : -1
        if (x >= 0 && x < a.w) found.push(side === 'start' ? x - edge : edge - 1 - x)
      }
      found.sort((p, q) => p - q)
      return found.length ? found[found.length >> 1] : null
    }
    let past = 0
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (inked(x, y) && (side === 'start' ? x < edge - 2 : x > edge + 1)) past++
    return { top: depth(0.2, 0.34), foot: depth(0.66, 0.8), past }
  }, { withInk, without, side, edgeAt: edge - clip.x })
}

for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless: true, ...(name === 'chromium' && process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) })

  // Where verse 2's number stands in the first paragraph (a word of its own), read from the page itself.
  const probe = await open(browser, 'spread')
  const verse = await probe.page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="0"]')]
    const numbered = words.filter(word => word.querySelector('.lab-verse-mark:not(.nr-verse-first)')).map(word => Number(word.dataset.wordIndex))
    return { numbered, count: Math.max(...words.map(word => Number(word.dataset.wordIndex))) + 1 }
  })
  await probe.context.close()
  ok(`${name}: the fixture's first paragraph holds verse numbers in the line`, verse.numbered.length >= 3, verse)
  const v2 = verse.numbered[0]
  const mark = (id, color, paragraph, from, endParagraph, to) => ({ id, bookId: BOOK, editionKey: EDITION, chapterNumber: CHAPTER, paragraphIndex: paragraph, fromWord: from, endParagraphIndex: endParagraph, toWord: to, color, updatedAt: 1 })
  const highlights = [
    mark('drawn-gold', 'gold', 0, v2, 0, v2 + 6),            // starts on verse 2's number (a word of its own)
    mark('drawn-rose', 'rose', 0, v2 + 9, 1, 14),            // across verse numbers and the paragraph break
    mark('drawn-sage', 'sage', 1, 24, 1, 48),
    mark('drawn-sky', 'sky', 2, 3, 2, 40),
    mark('drawn-lavender', 'lavender', 2, 50, 2, 54),
  ]
  const IDS = highlights.map(h => h.id)

  for (const layout of ['spread', 'margin', 'phone']) {
    for (const theme of ['light', 'dark']) {
      const label = `${name} ${layout} ${theme}`
      const { context, page, errors } = await open(browser, layout, { theme, highlights })
      // D1 subtracts two screenshots. The photographed paper must already
      // be present in both, or its entire edge is counted as highlighter.
      if (layout === 'spread' && theme === 'light') await page.waitForSelector('.nr-book[data-nr-plate="ready"]')
      const drawn = await page.evaluate(strokes)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-${layout}-${theme}.png`) })
      const flat = await page.evaluate(() => document.querySelectorAll('[data-testid="nr-text"] .lab-highlight-fill, [data-testid="nr-text"] .lab-highlight-seam').length)
      const seen = IDS.filter(id => drawn.some(s => s.id === id))
      // The spread shows the whole of the seeded passage; the sheet and the phone at least its first three marks.
      ok(`${label} D1: the seeded highlights are drawn as strokes, none as a flat fill`, seen.length >= (layout === 'spread' ? 5 : 3) && flat === 0 && drawn.every(s => s.filtered && s.gradients === 2), { seen, flat, strokes: drawn.length })
      // The cut is there (nothing can show past the words) and removes nothing of the outline: the ends that show are
      // the drawn ones. A fragment under 30px keeps a body and may be cut (careHighlight.ts).
      const wide = drawn.filter(s => s.layer.right - s.layer.left - 16 >= 30)
      const cut = wide.filter(s => !s.inset || s.inset[1] !== 8 || s.inset[3] !== 8 || s.ink.left < s.layer.left + 8 - 0.05 || s.ink.right > s.layer.right - 8 + 0.05)
      ok(`${label} D1: every stroke's outline lies whole inside its cut (the ends are drawn, not cut)`, wide.length > 0 && cut.length === 0, cut.slice(0, 3))
      const short = wide.filter(s => s.ink.left > s.layer.left + 8 + 0.5 || s.ink.right < s.layer.right - 8 - 0.5)
      ok(`${label} D1: every stroke reaches the first and last letter it paints`, short.length === 0, short.slice(0, 3))
      const past = drawn.filter(s => s.text && (Math.max(s.ink.left, s.layer.left + 8) < s.text.left - 0.75 || Math.min(s.ink.right, s.layer.right - 8) > s.text.right + 0.75))
      ok(`${label} D1: no stroke shows past its words`, past.length === 0, past.slice(0, 3).map(s => ({ id: s.id, ink: s.ink, text: s.text })))
      const leans = wide.flatMap(s => s.lean ? [s.lean.start, s.lean.end] : [])
      ok(`${label} D1: the ends lean, some forward and some back`, leans.length >= 8 && leans.some(l => l > 0.5) && leans.some(l => l < -0.5) && leans.filter(l => Math.abs(l) > 0.3).length >= leans.length * 0.6, { ends: leans.length, leaning: leans.filter(l => Math.abs(l) > 0.3).length })

      // On the picture: the ends that lean by 1.5px or more in the drawing stand at different x near the top and the
      // foot of the band, and no ink shows past the words.
      if (name === 'chromium') {
        const picked = wide.filter(s => s.text && s.lean && Math.abs(s.lean.start) >= 1.5 && s.layer.top > 80 && s.layer.bottom < (LAYOUTS[layout].viewport?.height ?? 844) - 80).slice(0, 4)
        const pictures = []
        for (const stroke of picked) pictures.push({ id: stroke.id, lean: +stroke.lean.start.toFixed(2), ...(await endOnPicture(page, stroke, 'start')) })
        const slanted = pictures.filter(p => p.top !== null && p.foot !== null && Math.abs(p.top - p.foot) >= 2 && Math.sign(p.top - p.foot) === Math.sign(p.lean))
        ok(`${label} D1: on the picture a leaning end is slanted the way it was drawn, not a vertical cut`, picked.length >= 2 && slanted.length === picked.length, pictures)
        ok(`${label} D1: on the picture no ink shows past the words`, pictures.every(p => p.past === 0), pictures)
      }

      // D3: verse numbers inside a highlight.
      const verses = await page.evaluate(ids => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => ids.includes(word.dataset.highlightId) && word.querySelector('.lab-verse-mark:not(.nr-verse-first)') && word.getBoundingClientRect().width > 0 && !word.closest('.nr-leaf-layer')).map(word => {
        const number = word.querySelector('.lab-verse-mark'), line = word.closest('.lab-hearing-line'), id = word.dataset.highlightId
        // The verse number is a word of its own (the number alone); the words before and after it are its neighbours.
        const n = number.getBoundingClientRect(), mid = (word.getBoundingClientRect().top + word.getBoundingClientRect().bottom) / 2
        const all = [...line.querySelectorAll('[data-testid="lab-word"]')], at = all.indexOf(word)
        const onRow = neighbour => neighbour && neighbour.dataset.highlightId === id ? [...neighbour.getClientRects()].filter(r => r.width > 0 && r.top < mid && r.bottom > mid) : []
        const before = onRow(all[at - 1]).pop() ?? null, after = onRow(all[at + 1])[0] ?? null
        const layers = [...line.querySelectorAll(`.lab-highlight-stroke[data-highlight-id="${id}"]`)].map(layer => layer.getBoundingClientRect()).filter(r => r.top < mid && r.bottom > mid)
        const through = layers.filter(r => r.left + 8 <= n.left + 0.75 && r.right - 8 >= n.right - 0.75)
        return {
          id, number: number.textContent, box: getComputedStyle(word).backgroundColor, numberBox: getComputedStyle(number).backgroundColor,
          strokesOnRow: layers.length, through: through.length,
          // The stroke that covers the number also covers the word before it on the same row (the space between them)
          // and the word after it (the number's fixed room).
          joinsBefore: before ? through.some(r => r.left + 8 <= before.left + 0.75) : null,
          joinsAfter: after ? through.some(r => r.right - 8 >= after.right - 0.75 || r.right - 8 >= after.left + 4) : null,
          startsAtNumber: through.length ? +(through[0].left + 8 - n.left).toFixed(2) : null,
          band: through.length ? +through[0].height.toFixed(2) : null, fontSize: parseFloat(getComputedStyle(line).fontSize),
          centre: through.length ? +((through[0].top + through[0].bottom) / 2 - mid).toFixed(2) : null,
        }
      }), IDS)
      const clear = c => c === 'rgba(0, 0, 0, 0)' || c === 'transparent'
      ok(`${label} D3: highlighted verse numbers are on the page`, verses.length >= 2, verses)
      ok(`${label} D3: a verse number in a highlight has no box of its own`, verses.every(v => clear(v.box) && clear(v.numberBox)), verses.filter(v => !clear(v.box) || !clear(v.numberBox)))
      ok(`${label} D3: one stroke runs through the number`, verses.every(v => v.strokesOnRow === 1 && v.through === 1), verses.filter(v => v.strokesOnRow !== 1 || v.through !== 1))
      ok(`${label} D3: the stroke covers the space before the number and the room after it (it joins the words on both sides)`, verses.some(v => v.joinsBefore === true) && verses.some(v => v.joinsAfter === true) && verses.every(v => v.joinsBefore !== false && v.joinsAfter !== false), verses.filter(v => v.joinsBefore === false || v.joinsAfter === false))
      // The band is the handoff's 1.18 em plus the SVG's 4px, centred on the line's text 0.04 em low: the raised number neither lifts nor grows it.
      ok(`${label} D3: the raised number does not lift or grow the band`, verses.every(v => Math.abs(v.band - (v.fontSize * 1.18 + 4)) < 0.6 && Math.abs(v.centre - v.fontSize * 0.04) < 1), verses.map(v => ({ number: v.number, band: v.band, want: +(v.fontSize * 1.18 + 4).toFixed(2), centre: v.centre })))
      const opens = verses.find(v => v.id === 'drawn-gold')
      ok(`${label} D3: a highlight that starts on a verse number starts at the number`, !!opens && opens.joinsBefore === null && Math.abs(opens.startsAtNumber) <= 0.75, opens ?? verses.map(v => `${v.id}:${v.number}`))

      // D2: deterministic.
      const first = signature(drawn)
      await page.reload({ waitUntil: 'domcontentloaded' }); await settled(page)
      const reloaded = signature(await page.evaluate(strokes))
      ok(`${label} D2: every stroke is the same after a reload`, first.length > 0 && JSON.stringify(reloaded) === JSON.stringify(first), { before: first.length, after: reloaded.length, firstDifference: first.findIndex((s, i) => s !== reloaded[i]) })
      // The turn and the resize are judged in Chromium (WebKit's reload is; its page turn and its layout after a
      // resize are other checks' matter: check-new-reader-exact-turns.mjs, check-new-reader-narrow-window.mjs).
      if (layout === 'spread' && name === 'chromium') {
        await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1600)
        await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(1600)
        const turned = signature(await page.evaluate(strokes))
        ok(`${label} D2: every stroke is the same after a page turn there and back`, JSON.stringify(turned) === JSON.stringify(first), { before: first.length, after: turned.length, firstDifference: first.findIndex((s, i) => s !== turned[i]) })
      }
      if (layout !== 'phone' && name === 'chromium') {
        const size = LAYOUTS[layout].viewport
        await page.setViewportSize({ width: size.width - 160, height: size.height }); await page.waitForTimeout(1200)
        await page.setViewportSize(size); await page.waitForTimeout(1600)
        const after = await page.evaluate(strokes)
        if (layout === 'margin') {
          const resized = signature(after)
          const differs = first.map((s, i) => [s, resized[i]]).filter(([x, y]) => x !== y).map(([x, y]) => ({ was: x.slice(0, 160), is: (y ?? '').slice(0, 160) }))
          ok(`${label} D2: every stroke is the same after the window was resized and set back`, JSON.stringify(resized) === JSON.stringify(first), { before: first.length, after: resized.length, differs: differs.slice(0, 3) })
        } else {
          // The spread lays its pages out again around the reader's place, and a page can come back broken at another
          // line (the fragments are then other fragments). What may never change is the hand: each fragment of a
          // highlight is drawn from the highlight's id and the fragment's number, so the grain's seeds of every
          // highlight run in the same order as before.
          const seeds = list => Object.fromEntries(IDS.map(id => [id, list.filter(s => s.id === id).map(s => s.grain.replace(/[\d.]+ 0\.55:/, ''))]))
          const was = seeds(drawn), is = seeds(after)
          const changed = IDS.filter(id => { const n = Math.min(was[id].length, is[id].length); return n === 0 || JSON.stringify(was[id].slice(0, n)) !== JSON.stringify(is[id].slice(0, n)) })
          ok(`${label} D2: after the window was resized and set back every highlight is drawn by the same hand (the same seeds, fragment by fragment)`, changed.length === 0 && after.every(s => s.filtered), { changed, was, is })
        }
      }
      ok(`${label}: no page error`, errors.length === 0, errors)
      await context.close()
    }
  }

  // D4: verse numbers in the text's own ink, in every theme.
  for (const [layout, themes] of [['spread', ['light', 'book', 'white', 'dark']], ['margin', ['light', 'dark']], ['phone', ['light', 'dark']]]) {
    for (const theme of themes) {
      const { context, page } = await open(browser, layout, { theme, highlights })
      const inks = await page.evaluate(() => {
        const host = document.querySelector('.lab[data-new-reader="1"]')
        const probe = Object.assign(document.createElement('span'), { style: 'color:var(--nr-accent)' }); host.append(probe)
        const accent = getComputedStyle(probe).color; probe.remove()
        const numbers = [...document.querySelectorAll('[data-testid="nr-text"] .lab-verse-mark:not(.nr-verse-first)')].filter(n => n.getBoundingClientRect().width > 0 && !n.closest('.nr-leaf-layer'))
        // The text's ink: a plain word of the same paragraph, outside any highlight.
        return { accent, night: host.classList.contains('is-night'), numbers: numbers.map(number => {
          const line = number.closest('.lab-hearing-line')
          const plain = [...line.querySelectorAll('[data-testid="lab-word"]')].find(word => !word.dataset.highlightId && !word.querySelector('.lab-verse-mark'))
          return { number: number.textContent, color: getComputedStyle(number).color, text: getComputedStyle(plain ?? line).color, word: getComputedStyle(number.parentElement).color, marked: !!number.parentElement.dataset.highlightId }
        }) }
      })
      const wrong = inks.numbers.filter(n => n.color !== n.text || n.color !== n.word || n.color === inks.accent)
      ok(`${name} ${layout} ${theme} D4: every verse number is the text's own ink, not the accent (${inks.numbers.length} numbers, ${inks.numbers.filter(n => n.marked).length} in a highlight)`,
        inks.numbers.length >= 3 && inks.numbers.some(n => n.marked) && wrong.length === 0 && inks.night === (theme === 'dark'), { accent: inks.accent, wrong: wrong.slice(0, 3), night: inks.night })
      await context.close()
    }
  }

  // D5: e-ink keeps its flat fills.
  {
    const { context, page } = await open(browser, 'spread', { theme: 'light', eink: true, highlights })
    const eink = await page.evaluate(() => ({ on: document.documentElement.getAttribute('data-eink'), strokes: document.querySelectorAll('[data-testid="nr-text"] .lab-highlight-stroke').length, fills: document.querySelectorAll('[data-testid="nr-text"] .lab-highlight-fill').length }))
    ok(`${name} D5: e-ink keeps its flat fills, no stroke is drawn`, eink.on === 'true' && eink.strokes === 0 && eink.fills > 0, eink)
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `check-new-reader-drawn-highlighter: ${failed} failed` : 'check-new-reader-drawn-highlighter: all passed')
process.exit(failed ? 1 : 0)
