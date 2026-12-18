#!/usr/bin/env node
/**
 * The reader never stands empty because its first chapter fetch failed or came late (Anders, 17 Dec 2026, D16: Scroll
 * showed the roller over empty paper, the phone an empty page and an empty Bible chapter picker, until a refresh).
 * The Bible's loader answered a failed fetch with its placeholder Genesis, which the reader rightly never shows in
 * another chapter's place, so it dropped it and waited for nothing. Now the reader's own load is told it failed and
 * tries again (labTextRetry). Built dist served on 127.0.0.1, every other host stubbed, headless, the switch on:
 *   R1  Scroll (desktop margin reader): the Bible's chapter manifest fails twice, then answers: the chapter's text shows
 *   R2  the phone: the chapter's own file fails once, then answers: the text shows
 *   R3  the spread: the chapter's file answers 2.5 s late: the text shows
 * Each: within 20 s, words of the asked chapter on screen and the root on that chapter.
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
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const PROVERBS_29 = 657
const MANIFEST = /\/data\/editions-chapters\/bible-bsb-en\/manifest\.json/
const CHAPTER = /\/data\/(?:editions-chapters\/bible-bsb-en\/(?!manifest)|editions\/bible-bsb-en\.json)/

async function run(label, { phone = false, view, match, fail = 0, delay = 0 }) {
  const context = await readerContext(browser, origin, { phone, init: { handoff: handoffAt('bible', PROVERBS_29, 0, 0, 'bsb-en') } })
  let seen = 0
  await context.route(match, async route => {
    seen += 1
    if (seen <= fail) return route.abort('failed')
    if (delay && seen === 1) await new Promise(resolve => setTimeout(resolve, delay))
    return route.fallback()
  })
  const page = await context.newPage()
  await page.goto(`${origin}/reader?layout=${phone ? 'phone' : 'desktop'}${view ? `&view=${view}` : ''}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  const shown = await page.waitForFunction(chapter => {
    const root = document.querySelector('[data-testid="lab-root"]')
    const words = [...document.querySelectorAll('[data-testid="lab-word"]')].filter(word => { const b = word.getBoundingClientRect(); return b.width > 0 && b.bottom > 0 && b.top < innerHeight })
    return root?.dataset.readerReady === 'true' && Number(root.dataset.chapter) === chapter && words.length > 20
  }, PROVERBS_29, { timeout: 20000 }).then(() => true, () => false)
  const state = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="lab-root"]')
    return { chapter: Number(root?.dataset.chapter), ready: root?.dataset.readerReady, words: document.querySelectorAll('[data-testid="lab-word"]').length, header: document.querySelector('.nr-header-chapter')?.textContent ?? null }
  })
  ok(`${label}: the chapter's text shows (${seen} request(s) to the stubbed file)`, shown && seen > fail, state)
  await context.close()
}

await run('R1 Scroll, manifest fails twice', { view: 'margin', match: MANIFEST, fail: 2 })
await run('R2 phone, chapter file fails once', { phone: true, match: CHAPTER, fail: 1 })
await run('R3 spread, chapter file 2.5 s late', { view: 'two-page', match: CHAPTER, delay: 2500 })

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `${failed} of ${results.length} failed` : `all ${results.length} passed`)
process.exit(failed ? 1 : 0)
