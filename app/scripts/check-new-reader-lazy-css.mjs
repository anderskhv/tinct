#!/usr/bin/env node
/**
 * The CSS of surfaces only a lazy module mounts loads with that module (one-shot release, 16 Dec 2026; DECISIONS:
 * "CSS for surfaces mounted only by lazy modules loads with those modules; budget unchanged"). marking/styles.lazy.css
 * arrives with newReader/marking, ai/cards/cards.lazy.css with newReader/ai, so the first page carries less CSS (S1 V2).
 *
 * Holds back the marking and AI chunks (their JS and their CSS) by 3 s, opens the selection bar, a note card and an
 * Explain card as early as the reader lets them open, and asserts:
 *   - each surface, at the moment it is first put in the page, already has the computed style of an undelayed run
 *     (background, border-radius, font family and size, padding, colour, display, margins), on the surface and every
 *     element in it: nothing is ever drawn unstyled;
 *   - the delay really held the chunks back (the surfaces appear only after it);
 *   - the reader page links no lazy CSS before ready (app.html's stylesheets are the eager ones only).
 * Release 2 (16 Dec 2026) moved three more surfaces' rules out of the eager CSS, each checked the same way: type-to-ask's
 * slim field and a note card's drag handle (cursor) with marking; the phone's own title page for a biblical book
 * (NrHalfTitlePage) with editions/later, held back 3 s on the phone at Colossians 1 and turned back to at once.
 * Built dist, every /api/ stubbed (no AI calls), service workers blocked. Desktop, margin reader.
 *   cd app && npm run build && node scripts/check-new-reader-lazy-css.mjs
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(DIST)
const DELAY = 3000
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

// A string each lazy chunk carries in its JS and in its CSS, and nothing loaded before ready does.
const MARKERS = { marking: 'nr-sel-ast', ai: 'nr-card-grab' }
const LATER_MARKER = 'nr-half-page'
const SURFACES = {
  bar: '[data-testid="nr-selection-bar"]',
  note: '[data-testid="nr-card"][data-kind="note"]',
  explain: '[data-testid="nr-card"][data-kind="explain"]',
  slim: '[data-testid="nr-slim-ask"]',
  half: '[data-testid="nr-half-page"]',
}
const PROPS = ['background-color', 'border-top-left-radius', 'border-bottom-right-radius', 'font-family', 'font-size', 'padding-top', 'padding-left', 'padding-bottom', 'padding-right', 'color', 'display', 'margin-left', 'margin-top', 'cursor', 'height', 'z-index', 'justify-content', 'border-top-color']

// app.html links only eager stylesheets.
{
  const html = fs.readFileSync(path.join(DIST, 'app.html'), 'utf8')
  const linked = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map(m => m[1]).filter(href => href.startsWith('/assets/'))
  const lazy = linked.filter(href => { const body = fs.readFileSync(path.join(DIST, href.split('?')[0]), 'utf8'); return Object.values(MARKERS).some(m => body.includes(m)) })
  ok('the reader page links no lazy module\'s CSS', lazy.length === 0, { linked, lazy })
}

/** Records, for each surface, its computed style the moment it is first in the page (before any later paint). */
function watchSurfaces({ SURFACES, PROPS }) {
  window.__firstStyle = {}
  const look = () => {
    for (const [name, selector] of Object.entries(SURFACES)) {
      if (window.__firstStyle[name]) continue
      const el = document.querySelector(selector)
      if (!el) continue
      // The surface and every element in it (the lazy rules style mostly the parts: buttons, fields, labels, tools).
      const parts = [el, ...el.querySelectorAll('*')].slice(0, 80)
      const style = {}
      parts.forEach((part, i) => {
        const cs = getComputedStyle(part)
        const key = `${i}:${part.tagName.toLowerCase()}.${String(part.className?.baseVal ?? part.className ?? '').split(' ')[0]}`
        for (const p of PROPS) style[`${key} ${p}`] = cs.getPropertyValue(p)
      })
      window.__firstStyle[name] = { at: Math.round(performance.now()), style }
    }
  }
  new MutationObserver(look).observe(document, { subtree: true, childList: true })
}

async function run(browser, delayed) {
  const context = await readerContext(browser, origin, {
    viewport: { width: 1440, height: 900 },
    init: { handoff: handoffAt('moby-dick', 23, 1), local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'book', view: 'margin' }) } },
  })
  const held = []
  if (delayed) {
    await context.route(/\/assets\/[^?]+\.(js|css)(\?|$)/, async route => {
      const response = await route.fetch()
      const body = await response.text()
      const chunk = Object.entries(MARKERS).find(([, marker]) => body.includes(marker))?.[0]
      if (chunk) { held.push({ chunk, url: route.request().url().replace(origin, ''), at: Date.now() }); await new Promise(resolve => setTimeout(resolve, DELAY)) }
      await route.fulfill({ response, body })
    })
  }
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: 'data: {"type":"message_stop"}\n\n' }))
  await context.addInitScript(watchSurfaces, { SURFACES, PROPS })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const started = Date.now()
  await page.goto(`${origin}/reader?layout=desktop&view=margin&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  const readyAfter = Date.now() - started

  const words = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
    .map(word => word.getBoundingClientRect()).filter(r => r.width && r.top > 300 && r.bottom < 600).map(r => ({ x: r.left, y: r.top, right: r.right, bottom: r.bottom })))
  const select = async () => {
    const list = await words()
    const a = list[2], b = list[5]
    await page.mouse.move(a.x + 2, (a.y + a.bottom) / 2); await page.mouse.down()
    await page.mouse.move(b.right - 2, (b.y + b.bottom) / 2, { steps: 6 }); await page.mouse.up()
  }
  // As early as the reader lets them: select at once; the bar appears when marking has arrived.
  await select()
  await page.waitForSelector(SURFACES.bar, { timeout: 30000 })
  await page.click('[data-testid="nr-selection-note"]')
  await page.waitForSelector(SURFACES.note, { timeout: 30000 })
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  await select()
  await page.waitForSelector(SURFACES.bar, { timeout: 30000 })
  await page.click('[data-testid="nr-selection-explain"]')
  await page.waitForSelector(SURFACES.explain, { timeout: 30000 })
  await page.waitForTimeout(300)
  // Type-to-ask's slim field (M): the bar, then a letter.
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  await page.mouse.click(5, 300); await page.waitForTimeout(300)
  await select()
  await page.waitForSelector(SURFACES.bar, { timeout: 30000 })
  await page.keyboard.type('w')
  await page.waitForSelector(SURFACES.slim, { timeout: 30000 })
  await page.waitForTimeout(300)
  const first = await page.evaluate(() => window.__firstStyle)
  // Routes still in flight (a held chunk's fetch) end quietly with the context (CI 17 Dec 2026: route.fetch threw TargetClosedError).
  await context.unrouteAll({ behavior: 'ignoreErrors' })
  await context.close()
  return { first, held, errors, readyAfter }
}

const EDITION = 'bsb-en'
const bibleManifest = JSON.parse(fs.readFileSync(path.join(DIST, 'data', 'editions-chapters', `bible-${EDITION}`, 'manifest.json'), 'utf8'))
const COLOSSIANS_1 = bibleManifest.chapters.find(chapter => chapter.title === 'Colossians 1')?.number
/** The phone at Colossians 1's start: turned back from at once, its own title page shows when editions/later is in. */
async function runHalf(browser, delayed) {
  const context = await readerContext(browser, origin, { phone: true, init: { handoff: handoffAt('bible', COLOSSIANS_1, 0, 0, EDITION) } })
  const held = []
  if (delayed) {
    await context.route(/\/assets\/[^?]+\.(js|css)(\?|$)/, async route => {
      const response = await route.fetch()
      const body = await response.text()
      if (body.includes(LATER_MARKER)) { held.push({ url: route.request().url().replace(origin, ''), at: Date.now() }); await new Promise(resolve => setTimeout(resolve, DELAY)) }
      await route.fulfill({ response, body })
    })
  }
  await context.addInitScript(watchSurfaces, { SURFACES: { half: SURFACES.half }, PROPS })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  // Turn back as soon as the title page can be turned to (the page waits for its module), then once more if needed.
  const shown = async () => page.locator(SURFACES.half).count()
  // The turn is pressed only while the title page is not up, checked and pressed in one step in the page, so a press
  // never lands on the title page itself (its own back turn goes on to the chapter before).
  const turnBackUnlessShown = () => page.evaluate(selector => {
    if (document.querySelector(selector)) return
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: 'ArrowLeft', code: 'ArrowLeft', bubbles: true, cancelable: true }))
  }, SURFACES.half)
  for (let i = 0; i < 60 && !await shown(); i++) {
    if (i % 8 === 0) await turnBackUnlessShown()
    await page.waitForTimeout(250)
  }
  const chapter = await page.evaluate(() => document.querySelector('[data-testid="nr-chapter-head"]')?.getAttribute('data-chapter') ?? document.querySelector('.lab')?.getAttribute('data-chapter'))
  await page.waitForTimeout(300)
  const first = await page.evaluate(() => window.__firstStyle)
  // Routes still in flight (a held chunk's fetch) end quietly with the context (CI 17 Dec 2026: route.fetch threw TargetClosedError).
  await context.unrouteAll({ behavior: 'ignoreErrors' })
  await context.close()
  return { first, held, errors, chapter }
}

const browser = await chromium.launch({ headless: true })
try {
  const plain = await run(browser, false)
  const slow = await run(browser, true)
  const halfPlain = await runHalf(browser, false)
  const halfSlow = await runHalf(browser, true)
  plain.first.half = halfPlain.first.half; slow.first.half = halfSlow.first.half
  plain.errors.push(...halfPlain.errors); slow.errors.push(...halfSlow.errors)
  ok('the delay held back editions/later (JS and CSS)', halfSlow.held.length >= 2, halfSlow.held)
  ok('the phone stayed at Colossians 1 while the title page waited for its module (no turn past it)', halfSlow.chapter === String(COLOSSIANS_1), { chapter: halfSlow.chapter, want: COLOSSIANS_1 })
  ok('the delay held back both lazy chunks (JS and CSS)', ['marking', 'ai'].every(chunk => slow.held.filter(h => h.chunk === chunk).length >= 2), slow.held)
  for (const name of Object.keys(SURFACES)) {
    const a = plain.first[name], b = slow.first[name]
    ok(`${name}: drawn in both runs`, !!a && !!b, { plain: !!a, slow: !!b })
    if (!a || !b) continue
    const keys = Object.keys(a.style)
    const differ = keys.filter(k => a.style[k] !== b.style[k]).map(k => ({ prop: k, plain: a.style[k], slow: b.style[k] }))
    ok(`${name}: the same parts in both runs`, keys.length === Object.keys(b.style).length && keys.length > PROPS.length, { plain: keys.length / PROPS.length, slow: Object.keys(b.style).length / PROPS.length })
    ok(`${name}: styled the moment it first appears, with its chunk held back ${DELAY} ms (same computed style as an undelayed run)`, differ.length === 0, differ)
  }
  ok('the selection bar came after the held-back marking chunk', slow.first.bar && slow.first.bar.at >= DELAY, { at: slow.first.bar?.at })
  ok('no page error', plain.errors.length === 0 && slow.errors.length === 0, [...plain.errors, ...slow.errors])
} finally {
  await browser.close(); close()
}
console.log(failed ? `${failed} check(s) failed` : 'all lazy CSS checks passed')
process.exit(failed ? 1 : 0)
