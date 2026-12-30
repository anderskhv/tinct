#!/usr/bin/env node
/**
 * A page turn into another chapter on the two-page spread turns like any other page (owner, 10 Dec 2026: "when you
 * turn the page to a new chapter in 2 page spread it jumps instead of turning the page"; DESIGN-RULES.md 5.3, 5.7;
 * MOTION.md M-06; NrLeafTurn's hold). The Bible from Galatians 1, switch on, built dist served on 127.0.0.1, every
 * other host stubbed, headless. For each case the page is watched on every animation frame from the press:
 *   T1  the turn's motion runs: the leaves (old page folding, new page unfolding) turn for at least 300 ms, with a
 *       frame part-way through (a leaf scaled between 0 and 1)
 *   T2  no cut: from the press until the turn begins the old spread stays over the book; the arriving chapter never
 *       shows bare (no frame with the new chapter on the root and the leaf layer empty before the turn)
 *   T3  it lands at the right place (rule 5.3): read on from a chapter whose last page stands on a left-hand page,
 *       the next chapter goes on from the word after the last one its opening showed on the facing right-hand page;
 *       from a chapter ending on a right-hand page it opens on the left-hand page of a new spread at its first word;
 *       turned back, the chapter before shows its last page
 *   T4  afterwards nothing is left over the book (the leaf layer is empty) and the place on the root is the left-hand
 *       page's first word (a chapter's first word is its initial)
 *   T5  reduced motion: the chapter turn is a cross-fade (no transform animation), still with no cut
 * Forward by the arrow key and by the page button; backward by the arrow key.
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): see the softCheck below; every other check still fails.
import { softCheck } from './lib/reportOnly.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }

const GALATIANS_1 = 1092

async function open(viewport, reducedMotion) {
  const context = await readerContext(browser, origin, { viewport, reducedMotion, init: { handoff: handoffAt('bible', GALATIANS_1, 0, 0, 'bsb-en') } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1500)
  return { context, page, errors }
}

const spread = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const visible = element => { const b = element.getBoundingClientRect(); return b.width > 0 && b.left >= 0 && b.right <= innerWidth }
  const words = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] > .lab-passage [data-testid="lab-word"]')].filter(visible)
  const opening = [...document.querySelectorAll('[data-testid="lab-next-chapter-opening"] [data-word-index]')].filter(visible)
  const left = document.querySelector('.nr-page.is-left')?.getBoundingClientRect()
  const place = word => word && { paragraph: Number(word.dataset.paragraphIndex), word: Number(word.dataset.wordIndex), left: left ? word.getBoundingClientRect().left < left.right : null }
  return {
    chapter: Number(root?.dataset.chapter), place: root?.dataset.place,
    first: place(words[0]), last: place(words[words.length - 1]), openingLast: place(opening[opening.length - 1]),
    layer: document.querySelector('.nr-leaf-layer')?.children.length ?? -1,
  }
})

/** Watch every frame from the press: the chapter on the root, the leaves in the layer, how far a turning leaf is. */
async function watchWhile(page, press) {
  await page.evaluate(() => {
    const frames = window.__turnFrames = []
    const t0 = performance.now()
    const tick = () => {
      const layer = document.querySelector('.nr-leaf-layer')
      const animations = layer ? layer.getAnimations({ subtree: true }) : []
      const scales = animations.filter(a => a.effect?.target?.classList?.contains('nr-leaf')).map(a => {
        // A flat leaf folds by scaleX (matrix(sx, …)); the curled leaf (owner ruling 10 Dec 2026, #1026) turns its strips
        // in perspective (matrix3d(cos θ, …)). Either way the first value is how open the leaf stands, 1 flat to 0 edge-on.
        const m = getComputedStyle(a.effect.target).transform
        return m === 'none' ? 1 : Math.abs(Number(m.match(/matrix(?:3d)?\(([^,]+)/)?.[1] ?? 1))
      })
      frames.push({
        t: performance.now() - t0, chapter: Number(document.querySelector('[data-testid="lab-root"]')?.dataset.chapter),
        leaves: layer ? layer.children.length : 0, running: animations.filter(a => a.playState === 'running').length,
        transform: animations.some(a => a.effect?.getKeyframes().some(k => k.transform)), scales,
      })
      if (performance.now() - t0 < 2400) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await press()
  await page.waitForTimeout(2600)
  return page.evaluate(() => window.__turnFrames)
}

/** Turn forward page by page until the next press crosses into the next chapter (the chapter's last spread). */
async function toLastSpread(page) {
  for (let i = 0; i < 20; i++) {
    const state = await spread(page)
    const hasNext = await page.evaluate(() => !!document.querySelector('[data-testid="nr-chapter-end-block"], [data-testid="lab-next-chapter-opening"]'))
    if (hasNext) {
      // A chapter ending on a left-hand page shows the next chapter's opening facing it once that text is in.
      if (state.last?.left) await page.waitForSelector('[data-testid="lab-next-chapter-opening"] [data-word-index]', { timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(300)
      return spread(page)
    }
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1100)
  }
  return spread(page)
}

function judgeMotion(label, frames, from, to, { fade = false } = {}) {
  const turning = frames.filter(f => f.running > 0)
  const span = turning.length ? turning[turning.length - 1].t - turning[0].t : 0
  const start = turning[0]?.t ?? Infinity
  if (fade) ok(`${label} T5: the chapter turn cross-fades (an animation, no transform)`, turning.length > 0 && !turning.some(f => f.transform), { frames: turning.length, span: Math.round(span) })
  else {
    const midway = frames.some(f => f.scales.some(s => s > 0.05 && s < 0.95))
    softCheck(span >= 300 && midway, `Chapter turn ${label} T1: the turn's motion runs (leaves turning ≥ 300 ms, a leaf part-way)`, { frames: turning.length, span: Math.round(span), midway })
  }
  const bare = frames.filter(f => f.t < start && f.chapter === to && f.leaves === 0)
  ok(`${label} T2: no cut, the old spread stays over the book until the turn (chapter ${from} → ${to})`, turning.length > 0 && bare.length === 0 && frames.some(f => f.chapter === to), { bare: bare.length, firstNew: Math.round(frames.find(f => f.chapter === to)?.t ?? -1), turnStarts: Math.round(start) })
}

async function settled(label, page, to) {
  const after = await spread(page)
  ok(`${label} T4: nothing left over the book; the place is the left-hand page's first word`, after.chapter === to && after.layer === 0 && !!after.first && after.first.left === true
    // A chapter's first word is its initial, drawn rather than set as a word: the first set word is then 0:1.
    && (after.place === `${after.first.paragraph}:${after.first.word}` || (after.place === '0:0' && after.first.paragraph === 0 && after.first.word === 1)), after)
  return after
}

// 1. Read on through a chapter whose last page stands on a left-hand page (1792 x 1120): the next chapter's opening
//    faces it on the right; the turn goes on from the word after the opening's last (rule 5.3, F240). Key, then button.
for (const how of ['key', 'button']) {
  const label = `facing opening, ${how}:`
  const { context, page, errors } = await open({ width: 1792, height: 1120 })
  const before = await toLastSpread(page)
  ok(`${label} the chapter's last spread shows the next chapter's opening on the right-hand page`, !!before.openingLast && before.openingLast.left === false && before.chapter === GALATIANS_1, before)
  const frames = await watchWhile(page, () => how === 'key' ? page.keyboard.press('ArrowRight') : page.click('.lab-page-next', { force: true }))
  judgeMotion(label, frames, GALATIANS_1, GALATIANS_1 + 1)
  const after = await settled(label, page, GALATIANS_1 + 1)
  const o = before.openingLast
  const follows = !!o && !!after.first && ((after.first.paragraph === o.paragraph && after.first.word === o.word + 1) || (after.first.paragraph === o.paragraph + 1 && after.first.word === 0))
  ok(`${label} T3: it goes on from the word after the opening's last`, follows, { openingLast: o, first: after.first })
  ok(`${label} no page errors`, errors.length === 0, errors)
  await context.close()
}

// 2. A chapter ending on a right-hand page (1440 x 900): the next chapter opens on the left-hand page of a new spread
//    at its first word. Then back by the arrow key: the chapter before shows its last page.
{
  const label = 'new spread:'
  const { context, page, errors } = await open({ width: 1440, height: 900 })
  const before = await toLastSpread(page)
  ok(`${label} the chapter's last spread has no facing opening`, !before.openingLast && before.chapter === GALATIANS_1, before)
  let frames = await watchWhile(page, () => page.keyboard.press('ArrowRight'))
  judgeMotion(label, frames, GALATIANS_1, GALATIANS_1 + 1)
  const after = await settled(label, page, GALATIANS_1 + 1)
  const head = await page.evaluate(() => { const h = document.querySelector('[data-testid="nr-chapter-head"]')?.getBoundingClientRect(); const l = document.querySelector('.nr-page.is-left')?.getBoundingClientRect(); return !!h && !!l && h.left >= l.left && h.right <= l.right })
  ok(`${label} T3: it opens on the left-hand page at its first word, its head there`, after.place === '0:0' && head, { place: after.place, head })

  const back = 'back:'
  frames = await watchWhile(page, () => page.keyboard.press('ArrowLeft'))
  judgeMotion(back, frames, GALATIANS_1 + 1, GALATIANS_1)
  const end = await settled(back, page, GALATIANS_1)
  ok(`${back} T3: the chapter before shows its last page (the same last word as before the turn)`, !!end.last && !!before.last && end.last.paragraph === before.last.paragraph && end.last.word === before.last.word, { before: before.last, after: end.last })
  ok(`${label} no page errors`, errors.length === 0, errors)
  await context.close()
}

// 3. Reduced motion (rule 17.3): the chapter turn cross-fades, with no cut.
{
  const label = 'reduced motion:'
  const { context, page, errors } = await open({ width: 1440, height: 900 }, 'reduce')
  await toLastSpread(page)
  const frames = await watchWhile(page, () => page.keyboard.press('ArrowRight'))
  judgeMotion(label, frames, GALATIANS_1, GALATIANS_1 + 1, { fade: true })
  await settled(label, page, GALATIANS_1 + 1)
  ok(`${label} no page errors`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
