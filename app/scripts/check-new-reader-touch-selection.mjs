#!/usr/bin/env node
/**
 * On a touch screen the new reader keeps no browser selection in the book text, as the reader with the switch off
 * (owner, iPhone Safari, 18 Dec 2026: "The iOS blue still comes at highlights - can we fix once and for all?" and "the
 * production version we have right now, I never see anything blue when I use Safari, but in ours I do").
 *
 * The cause: the reader with the switch off owns the selection (LabPassage.tsx: it prevents the native touch and
 * selectstart, drops any range at the long press, and paints the chosen words itself), so the document has no selection
 * and iOS has nothing to draw in its blue. The new reader's bar then made the painted words the document's selection
 * again (marking/nrSelection.ts holdPaintedSelection), and iOS drew that selection in its own colour, with its handles.
 * On a touch screen the bar no longer does; a desktop pointer keeps the selection (Copy, find, a screen reader).
 *
 * For the old and the new reader, on a phone (iPhone 15 profile, touch), at each step the document's selection must be
 * in the same state in both, which is: none in the book text.
 *   T1  long press on a word, drag over a few words, lift: the bar is up, our own selection paint is there (new reader:
 *       the marker's first pass over the chosen words; old reader: its own wash), and there is no browser selection.
 *   T2  while the finger is still down (after the long press, during the drag): no browser selection either.
 *   T3  the passage highlighted from the bar: the mark is drawn, no browser selection.
 *   T4  a tap on the saved highlight opens its bar: no browser selection (16 Dec 2026: "it opens the iOS blue highlight
 *       on top of the existing one").
 *   T5  a selection the system made in the book text (a range set by the page, as assistive technology does) opens the
 *       new reader's bar and is then dropped on a touch screen.
 *   T6  a desktop pointer (Chromium, 1440 × 900): the new reader's bar still keeps the passage as the document's
 *       selection, over exactly the chosen words.
 * Touch is sent as the page's own pointer events (pointerType "touch"), as check-new-reader-cross-page-highlight.mjs
 * does, so it runs the same in WebKit and Chromium. What this cannot show: the system's own paint on a real iPhone
 * (its blue and its handles are drawn by iOS, not by the page); it shows that the page gives iOS no selection to draw.
 * Built dist, every /api/ and every other host stubbed; service workers blocked. Engines: webkit and chromium.
 * Run: npm run build && node scripts/check-new-reader-touch-selection.mjs [--shots <dir>]
 */
import { chromium, devices, webkit } from '@playwright/test'
import path from 'node:path'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const shotsAt = process.argv.indexOf('--shots')
const SHOTS = shotsAt > 0 ? path.resolve(process.argv[shotsAt + 1]) : null
const TAG = process.env.SHOT_TAG || 'after'
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-touch-selection: ${error.message}`); process.exit(2) })
const engines = (process.env.TOUCH_SELECTION_ENGINES || 'webkit,chromium').split(',').map(name => [name, name === 'webkit' ? webkit : chromium])
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

/** In the page: the words on the phone's page, with their places and centres. */
const pageWords = () => [...document.querySelectorAll('.lab-passage [data-testid="lab-word"]')].map(word => {
  const box = word.getBoundingClientRect()
  return { p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex), text: word.textContent, x: box.left + box.width / 2, y: box.top + box.height / 2, h: box.height, top: box.top }
}).filter(word => word.h > 0 && word.top > 120 && word.top < innerHeight - 160)
/** In the page: a pointer event of the reader's finger at (x, y). */
const touch = ([type, x, y]) => {
  const target = type === 'pointerdown' ? document.elementFromPoint(x, y) : (window.__captured ?? document.elementFromPoint(x, y))
  if (type === 'pointerdown') window.__captured = target?.closest('.lab-passage') ?? null
  target?.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))
}
/** In the page: the document's selection, and what the reader itself paints of a selection or a highlight. */
const state = () => {
  const native = getSelection()
  const inText = node => { const el = node instanceof Element ? node : node?.parentElement; return !!el?.closest('.lab-passage, .lab-opening-passage, [data-testid="nr-text"]') }
  const selecting = [...document.querySelectorAll('.lab-passage .lab-hearing-word.is-selecting')].filter(word => word.getBoundingClientRect().width > 0)
  const shown = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
  const washed = selecting.filter(word => { const c = getComputedStyle(word).backgroundColor; return c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent' })
  return {
    collapsed: native ? native.isCollapsed : true, ranges: native ? native.rangeCount : 0, type: native?.type ?? 'None', text: String(native ?? '').slice(0, 60),
    inBookText: !!native && !native.isCollapsed && native.rangeCount > 0 && (inText(native.anchorNode) || inText(native.focusNode)),
    selectingWords: selecting.length, selectingText: selecting.map(word => word.textContent).join(' ').slice(0, 80),
    // Our own paint of the selection: the new reader's first-pass strokes (a selection's layer carries no saved
    // highlight's words), the old reader's wash on the words or its named highlight.
    strokes: [...document.querySelectorAll('.lab-passage .lab-highlight-stroke')].filter(shown).length,
    washedWords: washed.length,
    rangePaint: ['warm', 'rose', 'sage', 'sky', 'lavender'].reduce((n, c) => n + (CSS.highlights?.get(`tinct-mark-sel-${c}`)?.size ?? 0), 0),
    bar: !!document.querySelector('[data-testid="nr-selection-bar"], .selection-popup, [data-testid="lab-phone-bar"], .lab-phone-bar'),
    savedWords: document.querySelectorAll('.lab-passage [data-testid="lab-word"][data-highlight-id]').length,
  }
}
const none = s => !s.inBookText && s.collapsed
const painted = s => s.selectingWords > 0 && (s.strokes > 0 || s.washedWords > 0 || s.rangePaint > 0)
const send = async (page, steps) => { for (const step of steps) { if (typeof step === 'number') await page.waitForTimeout(step); else await page.evaluate(touch, step) } }
const plain = word => /^[a-z]{3,}[,;.]?$/i.test(word.text)

async function openPhone(browser, mode) {
  const { defaultBrowserType: _ignored, ...phone } = devices['iPhone 15']
  const context = await browser.newContext({ ...phone, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(handoff => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)); sessionStorage.setItem('qa:handoff-set', '1') }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, handoffAt('moby-dick', 1, 3, 0))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1${mode === 'new' ? '&newReader=1' : ''}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  if (mode === 'new') await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(2500)
  return { context, page, errors }
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }) }
/** Waits for the page's state to satisfy `test`, at most 6 s; returns the last state. */
async function settle(page, test) {
  let seen = await page.evaluate(state)
  for (let i = 0; i < 30 && !test(seen); i++) { await page.waitForTimeout(200); seen = await page.evaluate(state) }
  return seen
}

for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless: true })
  const seen = {}
  for (const mode of ['old', 'new']) {
    const label = `${name} ${mode} reader`
    const { context, page, errors } = await openPhone(browser, mode)
    const words = await page.evaluate(pageWords)
    // A line in the middle of the page: its second plain word to a word four on.
    const rows = [...new Set(words.map(word => Math.round(word.y)))].sort((a, b) => a - b)
    const line = words.filter(word => Math.abs(word.y - rows[Math.floor(rows.length / 2)]) < 2)
    const start = line.find(plain) ?? line[0], end = line[Math.min(line.length - 1, line.indexOf(start) + 3)]
    ok(`${label}: words to select on the page`, !!start && !!end && start !== end, { words: words.length })

    // T2: the finger down, long press, drag.
    await send(page, [['pointerdown', start.x, start.y], 700, ['pointermove', start.x + 4, start.y], 80, ['pointermove', end.x - 2, end.y], 120, ['pointermove', end.x, end.y], 200])
    const during = await page.evaluate(state)
    ok(`${label} T2: during the drag the reader paints the chosen words and the document has no selection`, during.selectingWords >= 2 && none(during), during)
    await shot(page, `touch-${TAG}-${name}-${mode}-1-dragging`)

    // T1: lift.
    await send(page, [['pointerup', end.x, end.y]])
    const lifted = await settle(page, s => s.bar && painted(s))
    await page.waitForTimeout(500)
    const after = await page.evaluate(state)
    ok(`${label} T1: after the lift the bar is up and the reader's own selection paint is there`, after.bar && painted(after), after)
    ok(`${label} T1: after the lift the document has no selection in the book text`, none(after), { collapsed: after.collapsed, ranges: after.ranges, type: after.type, text: after.text, lifted: { collapsed: lifted.collapsed, text: lifted.text } })
    await shot(page, `touch-${TAG}-${name}-${mode}-2-selected`)
    seen[mode] = { after }

    // T3: highlight it.
    if (mode === 'new') {
      const colour = page.locator('[data-testid^="nr-selection-color-"]').first()
      if (await colour.count()) await colour.click(); else await page.getByTestId('nr-selection-highlight').click()
    } else {
      const button = page.getByRole('button', { name: /^Highlight( in .*| this passage)?$/ }).first()
      await button.click()
    }
    // The old reader keeps its bar and the applied selection's own paint over the new mark; the new reader draws the stroke.
    const inked = s => s.savedWords > 0 && (s.strokes > 0 || (mode === 'old' && s.rangePaint > 0))
    await settle(page, inked)
    await page.waitForTimeout(400)
    const highlighted = await page.evaluate(state)
    ok(`${label} T3: highlighted, the mark is drawn and the document has no selection`, inked(highlighted) && none(highlighted), highlighted)
    await shot(page, `touch-${TAG}-${name}-${mode}-3-highlighted`)
    seen[mode].highlighted = highlighted

    // T4: close the bar (a tap on plain text away from the mark), then tap the saved highlight.
    const away = words.filter(word => Math.abs(word.y - start.y) > 90 && plain(word))[0]
    if (await page.evaluate(() => !!document.querySelector('[data-testid="nr-selection-bar"], .selection-popup'))) {
      await page.keyboard.press('Escape'); await page.waitForTimeout(500)
    }
    const mid = line[line.indexOf(start) + 1] ?? start
    await send(page, [['pointerdown', mid.x, mid.y], 60, ['pointerup', mid.x, mid.y]])
    const tapped = await settle(page, s => s.bar)
    await page.waitForTimeout(500)
    const onMark = await page.evaluate(state)
    ok(`${label} T4: after a tap on the saved highlight${mode === 'new' ? ' its bar is up and' : ''} the document has no selection`, (mode === 'old' || tapped.bar) && none(onMark), { bar: tapped.bar, collapsed: onMark.collapsed, ranges: onMark.ranges, type: onMark.type, text: onMark.text, away: !!away })
    await shot(page, `touch-${TAG}-${name}-${mode}-4-tapped-highlight`)
    seen[mode].onMark = onMark

    // T5 (new reader): a selection the system made opens the bar and is then dropped.
    if (mode === 'new' && away) {
      await page.keyboard.press('Escape'); await page.waitForTimeout(500)
      await page.evaluate(({ p, w }) => {
        const first = document.querySelector(`.lab-passage [data-testid="lab-word"][data-paragraph-index="${p}"][data-word-index="${w}"]`)
        const last = document.querySelector(`.lab-passage [data-testid="lab-word"][data-paragraph-index="${p}"][data-word-index="${w + 2}"]`) ?? first
        const range = document.createRange(); range.setStart(first, 0); range.setEnd(last, last.childNodes.length)
        const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
        first.closest('.lab-passage').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', pointerId: 9 }))
      }, away)
      const system = await settle(page, s => s.bar && s.selectingWords > 0 && none(s))
      ok(`${label} T5: a selection the system made opens the bar over its words and is then dropped`, system.bar && system.selectingWords > 0 && none(system), system)
    }
    ok(`${label}: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // The same state in both readers at the same step.
  const same = (a, b) => a && b && a.collapsed === b.collapsed && a.inBookText === b.inBookText && a.type === b.type
  ok(`${name}: after the lift the document's selection is in the same state in the old and the new reader`, same(seen.old?.after, seen.new?.after), { old: seen.old?.after && { collapsed: seen.old.after.collapsed, type: seen.old.after.type, ranges: seen.old.after.ranges }, new: seen.new?.after && { collapsed: seen.new.after.collapsed, type: seen.new.after.type, ranges: seen.new.after.ranges } })
  ok(`${name}: on a tapped highlight the document's selection is in the same state in the old and the new reader`, same(seen.old?.onMark, seen.new?.onMark), { old: seen.old?.onMark?.type, new: seen.new?.onMark?.type })

  // T6: a desktop pointer keeps the passage as the document's selection.
  if (name === 'chromium') {
    const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 }, init: { handoff: handoffAt('moby-dick', 1, 3, 0) } })
    const page = await context.newPage()
    await page.goto(`${origin}/reader?layout=desktop&view=margin&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
    await page.waitForTimeout(1500)
    const words = (await page.evaluate(pageWords)).filter(word => word.top > 300 && word.top < 600)
    const start = words.find(plain), end = words[words.indexOf(start) + 3]
    await page.mouse.move(start.x, start.y); await page.mouse.down(); await page.mouse.move(end.x, end.y, { steps: 8 }); await page.mouse.up()
    const desk = await settle(page, s => s.bar && !s.collapsed)
    const norm = text => text.replace(/\s+/g, ' ').trim()
    ok(`${name} T6: a desktop pointer keeps the chosen words as the document's selection while the bar is up`, desk.bar && desk.inBookText && norm(desk.text) === norm(desk.selectingText).slice(0, norm(desk.text).length) && norm(desk.text).length > 0, desk)
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `check-new-reader-touch-selection: ${failed} failed` : 'check-new-reader-touch-selection: all passed')
process.exit(failed ? 1 : 0)
