#!/usr/bin/env node
/**
 * The phone's swipe folds the page from the finger; a tap slides it (Anders, 24 Dec 2026), from the screen's very edge too. Checked on a built dist, at
 * 127.0.0.1, other hosts stubbed, headless, in Chromium (real touches) and WebKit (pointer events):
 *   1. a page taken and put back leaves the page, the screen and the saved place exactly as they were;
 *   2. a swipe turns one page, forward and back, to the page a tap turns to; nothing of the picture stays behind;
 *   3. the page uncovered under the fold is the page that stays, to the pixel;
 *   4. into the next chapter too; back into the chapter before, the swipe still turns;
 *   5. quick swipes and quick taps each count, without waiting for the page before to land;
 *   6. a finger that rests on a word selects and does not fold; an up-swipe still turns; reduced motion does not fold.
 *
 *   node scripts/check-new-reader-phone-fold.mjs [--out dir]     (READER_ENGINES=webkit,chromium)
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const outAt = process.argv.indexOf('--out'), OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist')))
const results = []
const W = 393, H = 660, wait = ms => new Promise(done => setTimeout(done, ms))

async function open(engine, theme, extra = {}, place = ['frankenstein', 5, 4]) {
  const browser = await playwright[engine].launch({ headless: true })
  const context = await readerContext(browser, origin, { phone: true, viewport: { width: W, height: H }, ...extra, init: { handoff: handoffAt(...place), local: { 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark' }) } } })
  const page = await context.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.querySelector('.lab[data-nr-settled="true"]'), null, { timeout: 30000 })
  await page.waitForTimeout(2500)
  const cdp = engine === 'chromium' ? await context.newCDPSession(page) : null
  const send = (type, x, y) => cdp
    ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
    : page.evaluate(([type, x, y]) => { const on = window.__on = type === 'down' || !window.__on?.isConnected ? document.elementFromPoint(x, y) : window.__on
      on.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1 })) }, [type, x, y])
  /** A finger from (x, y), over the points given, `gap` ms apart; lifted unless `hold`. */
  const drag = async (x, y, to, { gap = 12, hold = false, rest = 0 } = {}) => {
    await send('down', x, y); if (rest) await wait(rest)
    let at = [x, y]
    for (const [tx, ty, steps = 6] of to) { const from = at; for (let i = 1; i <= steps; i++) { at = [from[0] + (tx - from[0]) * i / steps, from[1] + (ty - from[1]) * i / steps]; await send('move', ...at); await wait(gap) } }
    if (!hold) await send('up', ...at)
    return () => send('up', ...at)
  }
  /** As a hand does it: each move on its own time, not when the page has drawn the last. */
  const flick = async (x, y, dx) => { const going = [send('down', x, y)]; for (let i = 1; i <= 4; i++) { await wait(12); going.push(send('move', x + dx * i / 4, y)) } going.push(send('up', x + dx, y)); await Promise.all(going) }
  const text = () => page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] > .lab-passage [data-testid="lab-word"]')].slice(0, 12).map(word => word.textContent.trim()).join(' '))
  const saved = () => page.evaluate(() => Object.entries(localStorage).filter(([key]) => /place|position/i.test(key)).map(([key, value]) => key + value.replace(/"(at|updatedAt|savedAt|ts|time)":[^,}]+/g, '')).sort().join('|'))
  const state = () => page.evaluate(() => ({ fold: document.querySelectorAll('.nr-fold').length, sheets: document.querySelector('.nr-slide-layer')?.childElementCount ?? 0, hidden: document.querySelectorAll('[data-nr-folding]').length, calm: document.querySelectorAll('[data-nr-calm],[data-nr-sliding]').length }))
  const quiet = () => page.waitForTimeout(150).then(() => page.waitForFunction(() => !document.querySelector('.nr-slide-layer')?.childElementCount && !document.querySelector('[data-nr-calm],[data-nr-sliding]'), null, { timeout: 8000 })).then(() => page.waitForTimeout(250))
  const shot = async name => { const buffer = await page.screenshot(); if (OUT && name) fs.writeFileSync(path.join(OUT, `${engine}-${theme}-${name}.png`), buffer); return buffer.toString('base64') }
  const differ = (a, b, clip) => page.evaluate(async ([a, b, clip]) => {
    const [p, q] = await Promise.all([a, b].map(async data => { const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode(); const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const x = c.getContext('2d'); x.drawImage(image, 0, 0); return x.getImageData(...clip.map(v => v * devicePixelRatio)).data }))
    let off = 0; for (let i = 0; i < p.length; i += 4) { let run = 0; for (let k = -8; k <= 8; k += 4) run += (p[i + k] ?? 0) - (q[i + k] ?? 0); if (Math.abs(run / 5) > 48) off++ }
    return +(off / p.length * 400).toFixed(3)
  }, [a, b, clip])
  return { browser, page, errors, drag, flick, text, saved, state, quiet, shot, differ, tap: async x => { await send('down', x, 300); await wait(30); await send('up', x, 300) } }
}

/** A chapter's opening looks the same in the fold as once it has landed, folding back to it and on into it. */
async function heads(engine) {
  const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${engine}: ${label} ${JSON.stringify(detail).slice(0, 400)}`) }
  const r = await open(engine, 'light', {}, ['moby-dick', 25, 0])
  const head = where => r.page.evaluate(where => { const h = document.querySelector(where + ' .nr-chapter-head'); if (!h) return null
    const name = h.querySelector('.nr-head-name > span, .nr-head-chapter > span'), s = getComputedStyle(name)
    return { ink: h.dataset.openingInk ?? null, scale: h.style.getPropertyValue('--nr-name-scale'), text: name.textContent, transform: s.transform, align: getComputedStyle(name.parentElement).textAlign, wide: name.offsetWidth } }, where)
  const PAGE = '.lab-page-wrap[data-nr-surface] > .lab-passage', FOLD = '.nr-fold .nr-slide-page:not(.is-back)'
  try {
    await r.tap(388); await r.quiet()
    let lift = await r.drag(60, 430, [[330, 430]], { hold: true })
    const back = await head(FOLD); await lift(); await r.quiet()
    ok('folding back to a chapter opening shows its heading as it lands', !!back?.ink && JSON.stringify(back) === JSON.stringify(await head(PAGE)), [back, await head(PAGE)])
    let on = null
    for (let i = 0; i < 8 && !on; i++) { lift = await r.drag(340, 430, [[170, 430]], { hold: true }); await wait(60); on = await head(FOLD + ''); if (i === 0) on = null; await lift(); await r.quiet() }
    ok('folding on into a chapter shows its heading as it lands', !!on?.ink && JSON.stringify(on) === JSON.stringify(await head(PAGE)), [on, await head(PAGE)])
    ok('no page errors', !r.errors.length, r.errors)
  } catch (error) { ok('chapter openings ran', false, String(error).slice(0, 300)) }
  await r.browser.close()
}

async function run(engine, theme) {
  const name = `${engine}, ${theme}`
  const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`) }
  const r = await open(engine, theme)
  try {
    // The pages a tap turns to, for comparison.
    const pages = [await r.text()]
    for (let i = 0; i < 2; i++) { await r.tap(388); await r.quiet(); pages.push(await r.text()) }
    for (let i = 0; i < 2; i++) { await r.tap(5); await r.quiet() }
    ok('taps turn and come back', new Set(pages).size === 3 && await r.text() === pages[0], pages.map(p => p.slice(0, 24)))

    await r.shot('0-before'); const place = await r.saved()
    let lift = await r.drag(340, 430, [[250, 420], [170, 410]], { hold: true })
    await wait(120)
    const held = await r.state(); await r.shot('1-held')
    ok('the page folds under the finger; the reader itself has not moved', held.fold === 1 && await r.text() === pages[0] && await r.saved() === place, held)
    await lift(); await r.quiet()
    ok('let go past the turn, it turns', await r.text() === pages[1], (await r.text()).slice(0, 30))
    await r.drag(60, 430, [[330, 430]]); await r.quiet()
    ok('a swipe to the right turns back', await r.text() === pages[0])
    const again = await r.shot('2-back')
    const placed = await r.saved()
    await r.drag(340, 200, [[250, 210], [338, 210]]); await r.quiet()
    ok('a page put back leaves the screen and the saved place as they were', await r.text() === pages[0] && await r.saved() === placed && await r.differ(again, await r.shot(), [0, 0, W, H]) < .1, { off: await r.differ(again, await r.shot(), [0, 0, W, H]) })

    // Drawn a little and let go at rest, it goes back; a little further, it turns (28 Dec 2026).
    lift = await r.drag(340, 430, [[280, 430]], { hold: true }); await wait(150); await lift(); await r.quiet()
    ok('drawn 60 px and let go at rest, it goes back', await r.text() === pages[0] && await r.saved() === placed)
    lift = await r.drag(340, 430, [[256, 430]], { hold: true }); await wait(150); await lift(); await r.quiet()
    ok('drawn 84 px and let go at rest, it turns', await r.text() === pages[1])
    await r.drag(60, 430, [[330, 430]]); await r.quiet()
    if (engine === 'chromium') {
      await r.flick(340, 430, -40); await r.quiet()
      ok('a short flick turns it', await r.text() === pages[1])
      await r.drag(60, 430, [[330, 430]]); await r.quiet()
    }

    // What the fold uncovers is what stays.
    lift = await r.drag(389, 330, [[200, 330], [8, 330, 14]], { hold: true }); await wait(150)
    const uncovered = await r.shot('3-uncovered'); await lift(); await r.quiet()
    const landed = await r.shot('4-landed')
    ok('the page uncovered is the page that stays', await r.text() === pages[1] && await r.differ(uncovered, landed, [280, 60, W - 310, H - 60]) < .3, { off: await r.differ(uncovered, landed, [280, 60, W - 310, H - 60]) })

    // Quick swipes: each counts.
    await r.drag(60, 430, [[330, 430]]); await r.quiet()
    for (let i = 0; i < 2; i++) await r.drag(330, 430, [[230, 430, 3]], { gap: 8 })
    await r.quiet()
    ok('two quick swipes turn two pages', await r.text() === pages[2], (await r.text()).slice(0, 30))
    await r.drag(60, 430, [[180, 430, 3]], { gap: 8 }); await r.tap(20); await r.quiet()
    ok('a tap on a page still coming down counts', await r.text() === pages[0], (await r.text()).slice(0, 30))
    await r.drag(200, 500, [[200, 300, 4]], { gap: 8 }); await r.quiet()
    ok('an up-swipe still turns', await r.text() === pages[1])
    await r.tap(20); await r.quiet()

    // A resting finger selects.
    const word = await r.page.evaluate(() => { const box = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"], .lab-passage [data-testid="lab-word"]')][30].getBoundingClientRect(); return [box.left + box.width / 2, box.top + box.height / 2] })
    lift = await r.drag(...word, [[word[0] + (word[0] > 200 ? -120 : 120), word[1]]], { rest: 260, hold: true })
    const selecting = await r.state(); await lift(); await wait(500)
    ok('a finger that rests first selects and does not fold', !selecting.fold && await r.text() === pages[0] && await r.page.evaluate(() => !!document.querySelector('[data-testid="nr-selection-bar"]')), selecting)
    ok('nothing is left over the page; no errors', !r.errors.length && (await r.state()).fold === 0 && (await r.state()).hidden === 0, r.errors)
  } catch (error) { ok('ran', false, String(error).slice(0, 300)) }
  await r.browser.close()
}

/** Opened on a chapter's first page: the chapter before has not been on screen, and folds all the same. */
async function cold(engine) {
  const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${engine}, cold: ${label} ${JSON.stringify(detail).slice(0, 500)}`) }
  const r = await open(engine, 'light', {}, ['moby-dick', 26, 0])
  try {
    await wait(2500)
    const look = where => r.page.evaluate(where => { const page = document.querySelector(where); if (!page) return null
      const text = page.querySelector('.lab-passage') ?? page
      return { words: text.textContent.replace(/\s+/g, '').slice(0, 60), end: text.textContent.replace(/\s+/g, '').slice(-60) } }, where)
    const place = await r.saved(), was = await r.text()
    let lift = await r.drag(60, 430, [[330, 430]], { hold: true }); await wait(120)
    const fold = (await r.state()).fold, sheets = await r.page.evaluate(() => document.querySelectorAll('.nr-fold .nr-slide-page:not(.is-back)').length)
    const pictures = await r.page.evaluate(() => [...document.querySelectorAll('.nr-fold .nr-slide-page:not(.is-back)')].map(page => ({ words: page.querySelector('.lab-passage')?.textContent.replace(/\s+/g, '').slice(0, 60), foot: page.querySelector('.nr-foot')?.textContent })))
    ok('back from a chapter opening the page folds under the finger; nothing has moved', fold === 1 && await r.text() === was && await r.saved() === place, { fold, sheets })
    await r.shot('cold-held'); await lift(); await wait(1500); await r.quiet()
    const landed = await look('.lab-page-wrap[data-nr-surface]'), foot = await r.page.evaluate(() => document.querySelector('.nr-foot:not([data-nr-sliding])')?.textContent)
    ok('it lands on the last page of the chapter before, the page and number pictured', pictures.some(p => p.words && p.words === landed?.words && p.foot === foot), { pictures, landed, foot })
    ok('no page errors', !r.errors.length, r.errors)
  } catch (error) { ok('ran', false, String(error).slice(0, 300)) }
  await r.browser.close()
}

/** The Bible, Revelation 6 into 7 (Anders, 26 Dec 2026: "you can't peel the page at chapter end"), from a link at the end too. */
async function bible(engine) {
  const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${engine}, Bible: ${label} ${JSON.stringify(detail).slice(0, 300)}`) }
  const r = await open(engine, 'light', {}, ['bible', 1173, 0, 0, 'bsb-en'])
  try {
    const link = () => r.page.evaluate(() => { const b = [...document.querySelectorAll('[data-testid="nr-chapter-end-next"]')].map(b => b.getBoundingClientRect()).find(b => b.width && b.left >= 0 && b.left < innerWidth && b.top < innerHeight); return b ? [b.left + b.width / 2, b.top + b.height / 2] : null })
    let at = null
    for (let i = 0; i < 12 && !(at = await link()); i++) { await r.tap(388); await r.quiet() }
    await wait(2500)
    const chapter = () => r.page.evaluate(() => document.querySelector('.nr-header .nr-header-pill')?.textContent), from = await chapter()
    for (const [name, x, y] of [['from the text', 340, 200], ['from "Next chapter"', ...at]]) {
      const lift = await r.drag(x, y, [[x - 90, y], [x, y]], { hold: true }); await wait(80)
      const fold = (await r.state()).fold; await lift(); await r.quiet()
      ok(`the chapter's last page folds, taken ${name}, and can be put back`, fold === 1 && await chapter() === from, { fold, from, now: await chapter() })
    }
    await r.drag(340, 200, [[60, 200]]); await r.quiet()
    ok('it folds on into the next chapter', await chapter() !== from && !r.errors.length, { from, to: await chapter(), errors: r.errors })
  } catch (error) { ok('ran', false, String(error).slice(0, 300)) }
  await r.browser.close()
}

async function chapters(engine) {
  const name = `${engine}, chapter turn`
  const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`) }
  const r = await open(engine, 'book', {}, ['the-manual', 13, 1])
  try {
    const chapter = () => r.page.evaluate(() => document.querySelector('.nr-header .nr-header-pill')?.textContent)
    const from = await chapter()
    let guard = 0
    while (guard++ < 6 && await chapter() === from) {
      await wait(1800)
      const lift = await r.drag(360, 430, [[150, 420, 10]], { hold: true }); await wait(100)
      const state = await r.state(); await r.shot(`chapter-${guard}`); await lift(); await r.quiet()
      if (await chapter() !== from) ok('the swipe folds into the next chapter', state.fold === 1, { from, to: await chapter(), state })
    }
    const first = await r.text(); await r.shot('chapter-landed')
    ok('it lands on the next chapter', await chapter() !== from, first.slice(0, 40))
    // Straight back into the chapter just read, and, below, into one this visit has not shown: both fold.
    const back = async label => {
      const was = await chapter(), lift = await r.drag(60, 430, [[330, 430]], { hold: true }); await wait(150)
      const state = await r.state(), shown = await r.shot(`${label}-held`)
      const pictured = await r.page.evaluate(() => [...document.querySelectorAll('.nr-fold .nr-slide-page:not(.is-back)')].map(page => [page.querySelector('.lab-reading-stage, .lab-hearing-stage, .lab-passage')?.textContent.replace(/\s+/g, ' ').trim(), page.querySelector('.nr-foot')?.textContent ?? '']))
      await lift(); await wait(1200); await r.quiet()
      const landed = await r.shot(`${label}-landed`)
      const text = await r.text()
      ok(`${label}: it folds, and lands on the page it showed`, state.fold === 1 && await chapter() !== was && pictured.some(([body]) => body?.replace(/ /g, '').includes(text.replace(/ /g, '').slice(0, 40))), { was, now: await chapter(), fold: state.fold, text: text.slice(0, 50), foot: pictured.map(p => p[1]), at: await r.page.evaluate(() => document.querySelector('.nr-foot')?.textContent) })
      void shown; void landed
    }
    await back('back into the chapter just read')
    ok('it is the chapter before', await chapter() === from, await chapter())
    ok('no errors', !r.errors.length, r.errors)
  } catch (error) { ok('ran', false, String(error).slice(0, 300)) }
  await r.browser.close()
  const still = await open(engine, 'book', { reducedMotion: 'reduce' })
  try {
    const start = await still.text(), lift = await still.drag(340, 430, [[170, 430]], { hold: true }), state = await still.state(); await lift(); await still.quiet()
    ok('reduced motion: no fold, the swipe turns', !state.fold && await still.text() !== start, state)
  } catch (error) { ok('reduced motion ran', false, String(error).slice(0, 300)) }
  await still.browser.close()
}

const engines = (process.env.READER_ENGINES || 'chromium,webkit').split(',')
await Promise.all(engines.flatMap(engine => [run(engine, 'book'), run(engine, 'dark'), chapters(engine), heads(engine), cold(engine), bible(engine)]))
close()
console.log(`${results.filter(Boolean).length} of ${results.length}`)
process.exit(results.every(Boolean) ? 0 : 1)
