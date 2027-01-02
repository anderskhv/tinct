#!/usr/bin/env node
/**
 * Every arrow key turns one page (owner, 2 Jan 2027: "the first few clicks with arrows doesn't move it"). In the open
 * book (the desktop spread), flat and with `?book3d=1`, keys pressed faster than the book turns were lost: a key let
 * through while the chapter turned into was being laid out turned in a map that was then replaced; a key that waited
 * for its spread was thrown away when a later key went past it, or when the page had been busy for 4 s.
 *
 * Genesis 1, whose pages are numbered through the chapters: one leaf on is two page numbers on. A key pressed alone,
 * and left to land, turns one leaf. Then keys are pressed GAP ms apart in runs of 2, 3, 4, 5 and 6 forward (each run
 * from where the last one landed: 20 leaves, over ten chapter ends) and a run of 3 back; and in two fresh books the
 * first 2 and the first 5 keys are pressed the moment the book is open. Passes when every run lands as many leaves on
 * as keys were pressed (none lost, none too many), the reader's place is the first word of the pages shown, and the
 * reader gave no waiting turn up (`window.__nrTurnKeys`, LabApp `nrTurnsToCome`).
 * The words on the pages are not compared with a slow reader's: a chapter turned into quickly opens at its start when
 * its opening was never shown on the leaf before it, where a slow reader, who saw it there, reads on after it.
 *
 * Headless Chromium draws the 3D book in software. Built dist on 127.0.0.1; every other host stubbed.
 *
 *   npm run build && node scripts/check-new-reader-quick-keys.mjs
 *   READER_ENGINES=chromium,webkit  QUICK_KEYS_MODES=flat,3d  QUICK_KEYS_GAP=80  QUICK_KEYS_REPEAT=1  QUICK_KEYS_DEBUG=1
 */
import * as playwright from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist')))
const ENGINES = (process.env.READER_ENGINES || 'chromium,webkit').split(',')
const MODES = (process.env.QUICK_KEYS_MODES || 'flat,3d').split(',')
const GAP = Number(process.env.QUICK_KEYS_GAP) || 80
const DEBUG = process.env.QUICK_KEYS_DEBUG === '1'
const FRAMES = 20
const RUNS = [2, 3, 4, 5, 6], EARLY = [2, 5], BACK = 3, REPEAT = Number(process.env.QUICK_KEYS_REPEAT) || 1
/** `where` gives "chapter/page numbers/first word-last word place paragraph:word". The leaf: page 1 is leaf 0, pages 2+3 leaf 1. */
const leaf = at => { const folios = at.split('/')[1].split('+').map(Number); return folios.length && folios.every(Number.isInteger) ? Math.floor(Math.max(...folios) / 2) : NaN }
const chapter = at => at.split('/')[0]
/** The reader's place is the first word of the pages shown. */
const placeShown = at => { const [, first, place] = at.match(/\/([\d:]+)-[\d:]+ place ([\d:]+)$/) ?? []; return !!first && first === place }
const givenUp = log => (log ?? []).filter(entry => entry.what === 'given up')
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, DEBUG ? 20000 : 900) : ''}`) }

/** Where the book is open: the chapter, the reader's place in it and the page numbers shown. */
const where = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const folios = [...document.querySelectorAll('.nr-page .nr-folio')].filter(el => !el.closest('.nr-leaf-layer, .lab-page-measure')).map(el => el.textContent.match(/\d+/)?.[0] ?? '').join('+')
  const air = !!window.__book3d?.stage?.airborne || !!document.querySelector('.nr-leaf-layer')?.childElementCount
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(el => !el.closest('.nr-leaf-layer, .lab-page-measure'))
  const word = el => el ? `${el.dataset.paragraphIndex}:${el.dataset.wordIndex}` : ''
  // Turns the reader's own line still holds (LabApp `nrTurnsToCome` notes them; a build without the notes has none to count).
  const waiting = (window.__nrTurnKeys ?? []).reduce((sum, entry) => sum + (entry.what === 'waits' ? 1 : entry.what === 'made' ? -1 : entry.what === 'given up' && entry.why !== 'full' ? -entry.turns : 0), 0)
  return { at: `${root?.dataset.chapter}/${folios}/${word(words[0])}-${word(words.at(-1))} place ${root?.dataset.place}`, still: root?.dataset.readerReady === 'true' && !air && waiting <= 0, frames: window.__frames ?? 0, why: `ready ${root?.dataset.readerReady}, in the air ${air}, waiting ${waiting}` }
})
/**
 * The book lies still, at one place, for `quiet` ms in which the page also drew FRAMES frames: a page too busy to draw
 * (software WebGL on a loaded machine stalls for seconds) has not shown that it lies still.
 */
async function landed(page, quiet) {
  let last = '', since = Date.now(), frames = 0, looks = 0, now = null
  const end = Date.now() + 180000
  while (Date.now() < end) {
    now = await where(page)
    looks += 1
    if (!now.still || now.at !== last) { last = now.at; since = Date.now(); frames = now.frames }
    else if (Date.now() - since >= quiet && now.frames - frames >= FRAMES) return now.at
    await page.waitForTimeout(100)
  }
  return `${last} (never still in 180 s: ${now?.why}, ${now ? now.frames - frames : 0} frames drawn, the page answered ${looks} times)`
}

async function open(browser, mode, settle = true) {
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('bible', 1, 0, 0), local: {} } })
  await context.addInitScript(() => {
    sessionStorage.setItem('tinct:book3d-opened', 'bible')
    window.__nrTurnKeys = []
    window.__frames = 0
    const frame = () => { window.__frames += 1; requestAnimationFrame(frame) }
    requestAnimationFrame(frame)
  })
  const page = await context.newPage()
  page.on('pageerror', error => ok('no page error', false, error.message))
  await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=${mode === '3d' ? 1 : 0}&layout=desktop&view=two-page`)
  await readerReady(page)
  if (mode === '3d' && !await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 60000 }).then(() => true, () => false)) { await context.close(); return null }
  await page.mouse.move(720, 40)
  if (settle) await landed(page, 2500)
  return { context, page }
}
/** Pressed on the clock, whether or not the page has answered the key before. */
const keys = async (page, key, count) => {
  const sent = []
  for (let i = 0; i < count; i++) { if (i) await new Promise(resolve => setTimeout(resolve, GAP)); sent.push(page.keyboard.press(key)) }
  await Promise.all(sent)
}

for (const engine of ENGINES) {
  const browser = await markInternal(await playwright[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [], ...(engine === 'chromium' && process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
  for (const mode of MODES) {
    const label = `${engine} ${mode}`
    /** `count` keys from `from`: as many leaves on (back: off), the place on the page, nothing given up. */
    const run = async (page, name, key, count, from, quiet = 3000) => {
      await page.evaluate(() => { window.__nrTurnKeys = [] })
      await keys(page, key, count)
      const at = await landed(page, quiet)
      const log = await page.evaluate(() => window.__nrTurnKeys)
      const turned = (leaf(at) - leaf(from)) * (key === 'ArrowLeft' ? -1 : 1)
      const pass = turned === count && placeShown(at) && !givenUp(log).length
      ok(`${label}: ${name}`, pass, pass && !DEBUG ? undefined : { from, to: at, turned, log })
      return at
    }
    try {
      for (let round = 0; round < REPEAT; round++) {
        const book = await open(browser, mode)
        if (!book) { ok(`${label}: the 3D book stands`, false); break }
        const first = await landed(book.page, 1200)
        ok(`${label}: the book opens on page 1, the place on it`, leaf(first) === 0 && placeShown(first), first)
        let at = await run(book.page, 'a key alone turns one leaf', 'ArrowRight', 1, first, 1200)
        const chapters = new Set([chapter(at)])
        for (const count of RUNS) { at = await run(book.page, `${count} keys ${GAP} ms apart turn ${count} pages`, 'ArrowRight', count, at); chapters.add(chapter(at)) }
        ok(`${label}: the runs went over chapter ends`, chapters.size >= 4, [...chapters])
        await run(book.page, `${BACK} keys back ${GAP} ms apart turn ${BACK} pages back`, 'ArrowLeft', BACK, at)
        await book.context.close()
        // The first keys, as soon as the book is open.
        for (const count of EARLY) {
          const early = await open(browser, mode, false)
          await run(early.page, `the first ${count} keys after the book opens turn ${count} pages`, 'ArrowRight', count, first)
          await early.context.close()
        }
      }
    } catch (error) {
      ok(`${label}: ran`, false, String(error?.stack ?? error).slice(0, 600))
    }
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
