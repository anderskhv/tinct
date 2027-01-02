#!/usr/bin/env node
/**
 * Beside the docked chat each page keeps its words (option D, Anders, 1 Jan 2027; core/chatAside.ts). The Bible,
 * Genesis 1's second spread, desktop Book, 900 px high, in the flat book and the 3D book (?book3d=1), at 1280, 1440
 * and 1920 px wide, in Chromium and WebKit:
 *
 *   D1  chat open: each page has the same first and last word as with chat closed (so the same words and breaks); the
 *       text is at or above the floor (72 % of the size without chat, at least 13 px) and no larger than without chat;
 *       every page's lines end inside its box and nothing scrolls in it; no word is under the chat column; the place is
 *       kept. The 3D book prints each page at most once for the open, and shows no page unprinted.
 *   D2  chat closed again: every column stands exactly where it stood, at the size it had, with the same words, at
 *       the same place. The 3D book prints each page at most once for the close.
 *   D3  a turn with chat open: it goes one spread on; the pages leaving under the leaf keep the size they were set
 *       at while the spread arriving takes its own; its pages fit as in D1; closed, they hold the words they showed
 *       beside chat (the pages of the book without chat) and the place is kept.
 *   D4  (Chromium, flat, 1440) the window narrowed to 1280 while chat is open: the pages fit again, at or above the
 *       floor, beside the column, at the place; closed, they hold the words they showed.
 *   D5  (Chromium, flat, 1440, reduced motion) chat closed: the book has its full width at once.
 *   D1  also: the pagers' measuring boxes docked equal the box without chat, unrounded.
 *   D6  (3D, chat open) a font arriving mid-read: no paper shown; every stale print replaced within 5 frames of its reprint.
 *
 * Built dist served on 127.0.0.1; every other host stubbed; no AI request is made (chat is only opened).
 *
 *   npm run build && node scripts/check-new-reader-chat-aside.mjs [--engines chromium,webkit] [--shots <dir>]
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const ENGINES = option('--engines', 'chromium,webkit').split(',')
const SHOTS = option('--shots', '')
const WIDTHS = option('--widths', '1280,1440,1920').split(',').map(Number)
const MODES = option('--modes', 'flat,3d').split(',')
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
let failed = 0
const lines = []
const ok = (label, pass, detail) => { if (!pass) failed++; lines.push(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }
const FLOOR = base => Math.min(base, Math.max(13, base * 0.72))

/** The pages as they stand: per column its first and last word, box, size and fit; the place; the chat column. */
const state = page => page.evaluate(() => {
  const B = window.__book3d
  const flat = measure => (B?.on && B.flatly ? B.flatly(measure) : measure())
  const root = document.querySelector('[data-testid="lab-root"]')
  const wrap = document.querySelector('.lab-page-wrap[data-nr-surface="spread"]')
  const cols = [...(wrap?.querySelectorAll(':scope > .lab-passage > .lab-book-columns > .lab-book-col') ?? [])].filter(c => c.offsetParent && c.clientHeight > 0)
  const wordOf = w => (w ? `${w.dataset.paragraphIndex}.${w.dataset.wordIndex} ${w.textContent.trim()}` : null)
  const pages = flat(() => cols.map(col => {
    const words = [...col.querySelectorAll('[data-testid="lab-word"]')].filter(w => w.getBoundingClientRect().width > 0)
    const box = col.getBoundingClientRect()
    const bottom = Math.max(box.top, ...[...col.querySelectorAll('.lab-hearing-line, .lab-chapter-end, figure')].map(e => e.getBoundingClientRect()).filter(r => r.height).map(r => r.bottom))
    const line = col.querySelector('.lab-hearing-line')
    return {
      first: wordOf(words[0]), last: wordOf(words[words.length - 1]), n: words.length,
      box: [box.left, box.top, box.width, box.height].map(v => Math.round(v * 10) / 10),
      size: line ? parseFloat(getComputedStyle(line).fontSize) : null,
      over: Math.round((bottom - box.bottom) * 100) / 100, scrolls: col.scrollHeight > col.clientHeight,
    }
  }))
  // Where the words are seen (the 3D book lays each one where its page is seen).
  const rightmost = Math.max(0, ...cols.flatMap(col => [...col.querySelectorAll('[data-testid="lab-word"]')].map(w => w.getBoundingClientRect()).filter(r => r.width > 0).map(r => r.right)))
  const chat = document.querySelector('[data-testid="nr-chat"]')?.closest('.nr-panel')?.getBoundingClientRect() ?? document.querySelector('[data-testid="nr-chat"]')?.getBoundingClientRect()
  const folio = Math.max(0, ...[...document.querySelectorAll('.nr-page .nr-folio')].map(e => Number(e.textContent.match(/\d+/)?.[0] ?? 0)))
  return {
    place: `${root?.dataset.chapter}:${root?.dataset.place}`, pages, rightmost, folio,
    // The pagers' measuring boxes, unrounded: docked, each must stand exactly as without chat, or a page break could move.
    measures: [...document.querySelectorAll('.lab-desktop-measure')].map(m => { const css = getComputedStyle(m); return [parseFloat(css.width), parseFloat(css.height)] }), // layout size, not as a 3D transform shows it
    chat: chat ? { left: chat.left, width: chat.width } : null,
    aside: root?.getAttribute('data-nr-chat-aside') ?? null, dock: root?.getAttribute('data-nr-chat-dock') ?? null,
    counts: B?.counts ? { ...B.counts } : null, faces: B?.faces ? B.faces.length : 0,
  }
})
/**
 * Prints of the pages lying open between two states: not a lifted leaf's (a peel's faces, book3d/attach.ts mountLeaf),
 * nor the pair a font arriving asks for (attach.ts prints both pages again on `loadingdone`; WebKit loads faces when
 * the check takes its pictures).
 */
const pagePrints = (a, b) => (b.counts.prints - a.counts.prints) - (b.counts.leafPrints - a.counts.leafPrints) - 2 * (b.counts.fonts - a.counts.fonts)
const words = s => s.pages.map(p => `${p.first} … ${p.last} (${p.n})`)
const fits = s => s.pages.length > 0 && s.pages.every(p => p.over <= 0.5 && !p.scrolls)
/** Still: the 3D book lies and prints nothing for 700 ms, the flat book's columns keep their boxes. */
async function settle(page, three) {
  if (three) {
    await page.waitForFunction(() => { const B = window.__book3d; if (!B?.stage || B.stage.airborne) return false; const now = `${B.counts.prints}|${B.counts.held}|${B.counts.reused}`; if (window.__still !== now) { window.__still = now; window.__stillAt = performance.now(); return false } return performance.now() - window.__stillAt > 500 }, null, { timeout: 30000, polling: 100 }).catch(() => {})
  }
  let last = ''
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(200)
    const now = JSON.stringify((await state(page)).pages)
    if (now === last) return
    last = now
  }
}
/** A picture for the reader of this check (--shots); what taking it sets off (WebKit resizes the view for it) is let finish. */
const shot = async (page, name, three = false) => {
  if (!SHOTS) return
  await page.screenshot({ path: path.join(SHOTS, name), timeout: 90000 }).catch(error => console.log(`(no picture ${name}: ${error.message.split('\n')[0]})`))
  await settle(page, three)
}
const openChat = async page => { await page.keyboard.press('c'); await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 30000 }) }
const closeChat = async page => { await page.click('[data-testid="nr-chat-close"]'); await page.waitForSelector('[data-testid="nr-chat"]', { state: 'detached', timeout: 30000 }); await page.waitForFunction(() => !document.querySelector('.lab[data-nr-chat-dock]'), null, { timeout: 15000 }) }
/** A turn on: the field has the keys while chat is open, so they go to the book. */
const turn = async page => { await page.evaluate(() => document.activeElement?.blur?.()); await page.mouse.move(40, 450); await page.keyboard.press('ArrowRight') }

async function reader(browser, engine, mode, width, extra = {}) {
  const context = await readerContext(browser, origin, { viewport: { width, height: 900 }, init: { handoff: handoffAt('bible', 2, 0, 0), local: {} }, ...extra })
  if (mode === '3d') await context.addInitScript(() => { sessionStorage.setItem('tinct:book3d-opened', 'bible') })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1${mode === '3d' ? '&book3d=1' : ''}&layout=desktop&view=two-page`)
  await readerReady(page)
  if (mode === '3d') await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 45000 })
  await page.waitForTimeout(1500)
  await turn(page) // Genesis 1's first page stands alone; the next spread is two full pages
  await settle(page, mode === '3d')
  return { context, page, errors }
}

/** A reader of its own for each engine, book and width. */
async function run(engine, mode, width) {
  const started = Date.now()
  const { context, page, errors } = await reader(browsers[engine], engine, mode, width)
  const loaded = Date.now()
  try {
    await atWidth(engine, mode, width, page)
    ok(`${engine} ${mode} ${width}: no page error`, errors.length === 0, errors)
  } finally {
    await context.close()
    if (process.env.CHAT_ASIDE_TIMES) console.log(`${engine} ${mode} ${width}: load ${((loaded - started) / 1000).toFixed(1)} s, checks ${((Date.now() - loaded) / 1000).toFixed(1)} s`)
  }
}

async function atWidth(engine, mode, width, page) {
  const label = `${engine} ${mode} ${width}`
  const three = mode === '3d'
  try {
    const rest = await state(page)
    const base = rest.pages[0]?.size
    await shot(page, `${engine}-${mode}-${width}-1-closed.png`, three)
    ok(`${label}: a spread of two full pages, chat closed`, rest.pages.length === 2 && rest.pages.every(p => p.n > 60) && fits(rest), words(rest))

    // ---- D1
    const openedAt = await page.evaluate(() => performance.now())
    await openChat(page)
    await settle(page, three)
    const open = await state(page)
    await shot(page, `${engine}-${mode}-${width}-2-open.png`, three)
    const size = open.pages[0]?.size
    ok(`${label} D1: each page keeps its first and last word beside chat`, JSON.stringify(words(open)) === JSON.stringify(words(rest)), { open: words(open), closed: words(rest) })
    ok(`${label} D1: the text is at or above the floor and no larger than without chat (${size} px, was ${base})`, open.pages.every(p => p.size === size) && size >= FLOOR(base) - 0.01 && size <= base + 0.01, { size, base, floor: FLOOR(base) })
    ok(`${label} D1: every page's lines end inside its box, nothing scrolls`, fits(open), open.pages.map(p => ({ over: p.over, scrolls: p.scrolls })))
    ok(`${label} D1: no word is under the chat column`, !!open.chat && open.rightmost > 0 && open.rightmost <= open.chat.left, { rightmost: open.rightmost, chat: open.chat })
    ok(`${label} D1: the place is kept`, open.place === rest.place, { open: open.place, closed: rest.place })
    ok(`${label} D1: the pagers measure in exactly the box they have without chat (to the fraction of a pixel)`, open.measures.length > 0 && rest.measures.length > 0 && open.measures.every(m => m[0] === rest.measures[0][0] && m[1] === rest.measures[0][1]), { open: open.measures, closed: rest.measures })
    ok(`${label} D1: docked, pages kept (data-nr-chat-aside="fit")`, open.dock === 'open' && open.aside === 'fit', { dock: open.dock, aside: open.aside })
    if (three) {
      const prints = pagePrints(rest, open)
      ok(`${label} D1: the 3D book prints each page at most once for the open`, prints <= 2, { prints, reused: open.counts.reused - rest.counts.reused, fonts: open.counts.fonts - rest.counts.fonts })
      const faces = await page.evaluate(t => window.__book3d.faces.filter(f => f[0] >= t), openedAt)
      ok(`${label} D1: no page shown unprinted`, faces.every(f => f[3]) && open.counts.shownUnfinished === rest.counts.shownUnfinished, faces)
      // D6: a font arriving mid-read (WebKit loads one as chat opens) never shows paper: each print stays until its new
      // print takes its place, within a few frames of that print (book3d/attach.ts, stale prints).
      const font = await page.evaluate(() => new Promise(done => {
        const B = window.__book3d, at = performance.now(), prints = B.counts.prints, faces = B.faces.length
        const showing = () => [0, 1].map(sd => B.pictures.find(p => p.texture === B.stage.showing(sd)))
        document.fonts.dispatchEvent(new Event('loadingdone'))
        const seen = []
        let frame = 0, printedAt = -1
        const look = () => {
          frame++
          const now = showing()
          seen.push(now.map(p => (p ? (p.print ? (p.stale ? 'stale' : 'print') : 'paper') : 'none')).join('/'))
          if (printedAt < 0 && B.counts.prints > prints) printedAt = frame
          if (printedAt >= 0 && now.every(p => p && p.print && !p.stale)) return done({ frames: frame, printedAt, seen: [...new Set(seen)], faces: B.faces.slice(faces), ms: Math.round(performance.now() - at) })
          if (frame > 240) return done({ frames: frame, printedAt, seen: [...new Set(seen)], faces: B.faces.slice(faces), timedOut: true })
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      }))
      ok(`${label} D6: a font arriving mid-read shows no paper, and each stale print is replaced within 5 frames of the reprint`, !font.timedOut && font.seen.every(v => !/paper|none/.test(v)) && font.faces.every(f => f[3]) && font.frames - font.printedAt <= 5, font)
    }

    // ---- D2
    await closeChat(page)
    await settle(page, three)
    const back = await state(page)
    await shot(page, `${engine}-${mode}-${width}-3-closed-again.png`, three)
    ok(`${label} D2: closed, every column stands where it stood, at its size, with its words, at the place`, JSON.stringify(back.pages) === JSON.stringify(rest.pages) && back.place === rest.place && back.aside === null, { back: back.pages, rest: rest.pages, place: [back.place, rest.place] })
    if (three) ok(`${label} D2: the 3D book prints each page at most once for the close`, pagePrints(open, back) <= 2, { prints: pagePrints(open, back), reused: back.counts.reused - open.counts.reused, fonts: back.counts.fonts - open.counts.fonts })

    // ---- D3
    await openChat(page)
    await settle(page, three)
    const before = await state(page)
    // The pages leaving under the leaf keep the size they were set at (core/NrLeafTurn.tsx copyPage), though the
    // spread arriving may take another: their copies' lines are read as the turn runs. The 3D book turns the faces it
    // has already printed (book3d/attach.ts mountLeaf), so only the flat book lays such copies out.
    if (!three) await page.evaluate(() => {
      const layer = document.querySelector('.nr-leaf-layer'), seen = window.__asideLeaving = []
      const look = () => {
        for (const line of layer?.querySelectorAll('.nr-leaf-inner .lab-hearing-line') ?? []) {
          if (line.closest('.is-arriving, .nr-arriving')) continue
          seen.push(parseFloat(getComputedStyle(line).fontSize))
        }
      }
      new MutationObserver(look).observe(layer, { childList: true, subtree: true })
    })
    await turn(page)
    await settle(page, three)
    const turned = await state(page)
    const leaving = three ? [] : await page.evaluate(() => window.__asideLeaving)
    if (!three) ok(`${label} D3: the pages leaving under the leaf keep their size`, leaving.length > 0 && leaving.every(size => Math.abs(size - before.pages[0].size) < 0.01), { sizes: [...new Set(leaving)].slice(0, 5), open: before.pages[0].size, changed: turned.pages[0].size !== before.pages[0].size })
    await shot(page, `${engine}-${mode}-${width}-4-turned-open.png`, three)
    ok(`${label} D3: a turn with chat open goes one spread on`, turned.folio === rest.folio + 2 && turned.pages.length === 2, { folio: [rest.folio, turned.folio] })
    ok(`${label} D3: its pages fit, at or above the floor, beside the column`, fits(turned) && turned.pages.every(p => p.size >= FLOOR(base) - 0.01 && p.size <= base + 0.01) && turned.rightmost <= turned.chat.left, { pages: turned.pages.map(p => ({ size: p.size, over: p.over })), rightmost: turned.rightmost, chat: turned.chat })
    await closeChat(page)
    await settle(page, three)
    const after = await state(page)
    ok(`${label} D3: closed, the pages hold the words they showed beside chat, at the place`, JSON.stringify(words(after)) === JSON.stringify(words(turned)) && after.place === turned.place && after.pages.every(p => p.size === base), { after: words(after), turned: words(turned), place: [after.place, turned.place] })
  } catch (error) {
    ok(`${label}: ran`, false, String(error?.stack ?? error).slice(0, 2000))
  }
}

async function resize(engine) {
  const label = `${engine} flat 1440 → 1280`
  const { context, page, errors } = await reader(browsers[engine], engine, 'flat', 1440)
  try {
    const base = (await state(page)).pages[0].size
    await openChat(page)
    await settle(page, false)
    const before = await state(page)
    await page.setViewportSize({ width: 1280, height: 900 })
    // The pages follow the window as they do without chat: laid out again once it has kept its size for a frame.
    await page.waitForFunction(was => { const cols = [...document.querySelectorAll('.lab-page-wrap > .lab-passage > .lab-book-columns > .lab-book-col [data-testid="lab-word"]')]; return cols.length && cols[0].textContent.trim() + cols.length !== was }, `${before.pages[0].first.split(' ')[1]}${before.pages.reduce((n, p) => n + p.n, 0)}`, { timeout: 8000 }).catch(() => {})
    await settle(page, false)
    const now = await state(page)
    await shot(page, `${engine}-flat-resize-1280.png`)
    ok(`${label} D4: the pages fit again, at or above the floor, beside the column, at the place`, now.aside === 'fit' && fits(now) && now.pages.every(p => p.size >= FLOOR(base) - 0.01 && p.size <= base + 0.01) && now.rightmost <= now.chat.left && now.place === before.place, { aside: now.aside, pages: now.pages, chat: now.chat, rightmost: now.rightmost, place: [before.place, now.place] })
    await closeChat(page)
    await settle(page, false)
    const after = await state(page)
    ok(`${label} D4: closed, the pages hold the words they showed`, JSON.stringify(words(after)) === JSON.stringify(words(now)) && after.place === now.place, { after: words(after), docked: words(now) })
    ok(`${label}: no page error`, errors.length === 0, errors)
  } catch (error) {
    ok(`${label}: ran`, false, String(error?.stack ?? error).slice(0, 2000))
  } finally { await context.close() }
}

async function reduced(engine) {
  const label = `${engine} flat 1440 reduced motion`
  const { context, page, errors } = await reader(browsers[engine], engine, 'flat', 1440, { reducedMotion: 'reduce' })
  try {
    const rest = await state(page)
    await openChat(page)
    await settle(page, false)
    await page.click('[data-testid="nr-chat-close"]')
    const at = await page.evaluate(() => ({ dock: document.querySelector('.lab')?.getAttribute('data-nr-chat-dock'), aside: document.querySelector('.lab')?.getAttribute('data-nr-chat-aside') }))
    await settle(page, false)
    const back = await state(page)
    ok(`${label} D5: closed, the book has its full width at once, as it was`, at.dock === null && at.aside === null && JSON.stringify(back.pages) === JSON.stringify(rest.pages), { at, back: back.pages, rest: rest.pages })
    ok(`${label}: no page error`, errors.length === 0, errors)
  } catch (error) {
    ok(`${label}: ran`, false, String(error?.stack ?? error).slice(0, 2000))
  } finally { await context.close() }
}

const browsers = {}
for (const engine of ENGINES) {
  const type = engine === 'webkit' ? webkit : chromium
  browsers[engine] = await markInternal(await type.launch({ headless: true, ...(engine === 'chromium' ? { args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) } : {}) }))
}
try {
  // The engines side by side; each one's readers one after the other.
  await Promise.all(ENGINES.map(async engine => {
    for (const mode of MODES) for (const width of WIDTHS) await run(engine, mode, width)
    if (engine === 'chromium' && MODES.includes('flat')) { await resize(engine); await reduced(engine) }
  }))
} finally {
  for (const browser of Object.values(browsers)) await browser.close()
  close()
}
for (const line of lines) console.log(line)
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
