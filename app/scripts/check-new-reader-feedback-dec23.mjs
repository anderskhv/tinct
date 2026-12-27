#!/usr/bin/env node
/**
 * Anders's points on the live new reader, 23 Dec 2026, on the desktop book in Chromium and WebKit:
 *   N1  a note's mark turns with its page: copies of it on the moving leaf, the marks themselves out of sight, and back
 *       in place after the turn, forward and back
 *   N2  a note put on the fold stands beside it, on its own page, and so does an older note stored there
 *   A1  an AI card and its point are one drawn sheet
 *   C1  Compare's chapter end stands on the right-hand page
 *   C2  Compare's edition panel: the two pages' editions, swapped in place at the same paragraph, and one way out
 *   F1  no full screen: not by F, not in Aa
 *   T1  the title page carries no line of the book's text, and its parts stand apart
 *
 *   node scripts/check-new-reader-feedback-dec23.mjs [--webkit] [--out <dir>]
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const safari = process.argv.includes('--webkit')
const at = process.argv.indexOf('--out'), OUT = at > 0 ? path.resolve(process.argv[at + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || 'dist'))
const browser = await markInternal(await (safari ? webkit : chromium).launch({ headless: true, args: safari ? [] : ['--mute-audio'] }))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }
const shot = (page, name) => OUT ? page.screenshot({ path: path.join(OUT, `${name}${safari ? '-webkit' : ''}.png`) }) : null
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`

// The note and card tools arrive after the page; on a busy machine that takes longer than the pause.
const settled = async page => {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 60000 })
  await page.waitForTimeout(1500)
}
async function open({ handoff, view = 'two-page', local = {} }) {
  const context = await readerContext(browser, origin, { viewport: { width: 1470, height: 816 }, init: { handoff, local: { 'tinct:new-reader': '1', ...local } } })
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse('The sea is an enemy with intent.\n\nNot by chance.') }))
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=${view}&sharedReader=1&newReader=1`)
  await settled(page)
  return { context, page, errors }
}
const attempt = async (name, run) => { try { await run() } catch (error) { ok(name, false, String(error).slice(0, 400)) } }
// WebKit draws without a GPU on CI: five pages at once starve each other there (typing one short note took over 12 s,
// 23 Dec 2026), so it runs them one after another.
let queue = Promise.resolve()
const section = (name, run) => process.argv.includes('--webkit') ? (queue = queue.then(() => attempt(name, run))) : attempt(name, run)
const marks = page => page.evaluate(() => [...document.querySelectorAll('.nr-margin-numbers > .nr-margin-number')].map(el => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, side: el.classList.contains('is-left') ? 'left' : 'right' } }))
const pages = page => page.evaluate(() => Object.fromEntries(['left', 'right'].map(side => { const r = document.querySelector(`.lab-page-wrap > .nr-book .nr-page.is-${side}`).getBoundingClientRect(); return [side, { l: r.left, r: r.right }] })))
const note = async (page, x, y, text) => {
  await page.mouse.click(x, y)
  const card = page.locator('.nr-note-card:visible')
  await card.locator('.nr-note-input').pressSequentially(text)
  await card.locator('[data-testid="nr-card-close"]').click()
  await card.waitFor({ state: 'hidden' })
}

await Promise.all([
  section('N: notes', async () => {
    const { page, errors, context } = await open({ handoff: handoffAt('moby-dick', 23, 0, 0, 'original-en') })
    const at = await pages(page)
    await note(page, at.right.r - 34, 300, 'On the right.')
    await note(page, at.left.r - 3, 420, 'At the fold.')
    const before = await marks(page)
    ok('N2: two notes are drawn', before.length === 2, before)
    ok('N2: each stands wholly on one page, clear of the fold', before.every(m => m.r < at.left.r - 5 || m.l > at.right.l + 5), { before, at })
    await shot(page, 'notes')
    // Every frame of a turn: the marks out of sight while the leaf moves, their copies on it.
    const turn = async (key, name) => {
      await page.evaluate(() => {
        window.__f = []
        window.__fDone = false
        let moved = false, still = 0
        const start = performance.now()
        const tick = () => {
          const layer = document.querySelector('.nr-leaf-layer'), live = document.querySelector('.nr-margin-numbers')
          const copies = layer ? [...layer.querySelectorAll('.nr-margin-number')].filter(el => !el.closest('.is-arriving, .nr-leaf-under')) : []
          const arrived = layer ? layer.querySelectorAll(':is(.is-arriving, .nr-leaf-under) .nr-margin-number').length : 0
          // A mark on the uncovered page must never be painted over the leaf passing it.
          const under = layer?.querySelector('.nr-leaf-under'), strip = layer?.querySelector('.nr-strip')
          const below = !under || !strip || (Number(getComputedStyle(under).zIndex) || 0) <= (Number(getComputedStyle(strip).zIndex) || 0) && getComputedStyle(under).isolation === 'isolate' && !!(under.compareDocumentPosition(strip) & 4)
          window.__f.push({ below, length: layer?.querySelector('.nr-strip')?.getAnimations()[0]?.effect.getTiming().duration ?? 0, moving: !!layer?.querySelector('.nr-strip'), live: live ? getComputedStyle(live).visibility : null, copies: copies.length, arrived })
          // Until the leaf has moved and landed (a slow machine takes longer than the turn's own time), 10 s at most.
          const moving = window.__f.at(-1).moving
          moved ||= moving
          still = moved && !moving ? still + 1 : 0
          if (performance.now() - start < 10000 && still < 6) requestAnimationFrame(tick)
          else window.__fDone = true
        }
        requestAnimationFrame(tick)
      })
      await page.keyboard.press(key)
      if (OUT) { await page.waitForTimeout(260); await shot(page, name) }
      await page.waitForFunction(() => window.__fDone, null, { timeout: 15000 })
      await page.waitForTimeout(300)
      return page.evaluate(() => window.__f)
    }
    for (const [key, name] of [['ArrowRight', 'turn-forward'], ['ArrowLeft', 'turn-back']]) {
      const frames = await turn(key, name), moving = frames.filter(f => f.moving)
      const length = Math.max(...moving.map(f => f.length), 0)
      ok(`N1 ${name}: the leaf moved`, moving.length > 5, { moving: moving.length, frames: frames.length, length })
      ok(`N1 ${name}: no mark hangs still over the moving page`, moving.every(f => f.live !== 'visible'), moving.filter(f => f.live === 'visible').length + ' of ' + moving.length)
      const forward = key === 'ArrowRight'
      ok(`N1 ${name}: the pages with notes carry them through the turn`, moving.filter(f => (forward ? f.copies : f.arrived) > 0).length >= moving.length - 2, moving.slice(0, 6))
      ok(`N1 ${name}: a mark on the uncovered page lies under the leaf`, moving.every(f => f.below))
      ok(`N1 ${name}: the pages without notes show none`, moving.every(f => (forward ? f.arrived : f.copies) === 0), moving.find(f => (forward ? f.arrived : f.copies)))
      ok(`N1 ${name}: the layer is empty afterwards and the marks are shown`, !frames.at(-1).moving && frames.at(-1).live !== 'hidden', frames.at(-1))
    }
    // MEASURE ONLY, to be taken out again: what makes the soft leaf slow in WebKit without a graphics card.
    if (safari) {
      const L = '.nr-soft-leaf .nr-strip'
      const without = { soft: '', curl: '', lights: `${L} > .nr-strip-light{display:none!important}`, pale: `${L} > .nr-leaf-inner + .nr-strip-light{display:none!important}`, gradients: `${L} > .nr-strip-light{background:#000!important}`, facetclip: `${L}{clip-path:none!important}`, groundclip: '.nr-soft-leaf{clip-path:none!important}', shadow: '.nr-cast-shadow{display:none!important}', held: '.nr-soft-leaf .is-held{display:none!important}', words: `${L} [data-testid="nr-text"]{display:none!important}`, copies: `${L} > .nr-leaf-inner{display:none!important}`, backs: `${L}.is-arriving{display:none!important}`, fold: '.nr-still-fold{display:none!important}', 'lights and clips': `${L} > .nr-strip-light{display:none!important} .nr-soft-leaf,${L}{clip-path:none!important}`, again: '' }
      await page.evaluate(() => { const soft = window.nrSoftLeaf; Object.defineProperty(window, 'nrSoftLeaf', { configurable: true, get: () => window.__curl ? undefined : soft }) })
      console.log('MEASURE shadow drawn', await page.waitForFunction(() => window.nrSoftLeaf?.shaded(), null, { timeout: 60000 }).then(() => true, () => false))
      for (const [name, css] of Object.entries(without)) {
        await page.evaluate(([css, curl]) => { window.__curl = curl; let e = document.getElementById('measure'); if (!e) { e = document.createElement('style'); e.id = 'measure'; document.head.append(e) } e.textContent = css }, [css, name === 'curl'])
        const out = []
        for (const key of ['ArrowRight', 'ArrowLeft']) {
          const seen = await page.evaluate(key => new Promise(done => {
            const at = []; let moved = false, still = 0; const from = performance.now()
            const tick = () => { const on = !!document.querySelector('.nr-leaf-layer .nr-strip'); if (on) at.push(Math.round(performance.now() - from)); moved ||= on; still = moved && !on ? still + 1 : 0; if (still < 6 && performance.now() - from < 8000) requestAnimationFrame(tick); else done(at) }
            requestAnimationFrame(tick); window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }))
          }), key)
          out.push(`${seen.length} [${seen.slice(0, 14).join(' ')}]`); await page.waitForTimeout(500)
        }
        console.log('MEASURE without', name, '|', out.join(' | '))
      }
      await page.evaluate(() => document.getElementById('measure')?.remove())
    }
    const after = await marks(page)
    ok('N1: after turning back both marks are where they were', JSON.stringify(after.map(m => [Math.round(m.l), Math.round(m.t)])) === JSON.stringify(before.map(m => [Math.round(m.l), Math.round(m.t)])), { before, after })
    ok('N: no page error', !errors.length, errors)
    // A note stored on the fold before today's rule.
    const stored = await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]'); for (const m of all) if (m.spreadPoint) m.spreadPoint.x = m.spreadPoint.side === 'left' || m.note === 'At the fold.' ? 1 : 0; localStorage.setItem('tinct-lab-highlights', JSON.stringify(all)); return all.map(m => m.spreadPoint) })
    await page.reload(); await settled(page)
    const old = await marks(page)
    ok('N2: older notes stored on the fold are drawn beside it', stored.some(Boolean) && old.length === 2 && old.every(m => m.r < at.left.r - 5 || m.l > at.right.l + 5), { stored, old, at })
    await context.close()
  }),
  section('A1', async () => {
    const { page, context } = await open({ handoff: handoffAt('moby-dick', 23, 1, 0, 'original-en') })
    await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading')
    const word = await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].map(el => ({ r: el.getBoundingClientRect(), t: el.textContent.replace(/[^A-Za-z]/g, '') })).filter(({ r, t }) => r.width && r.top > 300 && r.bottom < 560 && t.length > 6).map(({ r }) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }))[0])
    await page.mouse.click(word.x, word.y)
    const card = page.locator('.nr-card:has(> .nr-card-arrow):visible').first()
    await card.waitFor(); await page.waitForTimeout(500)
    const got = await card.evaluate(el => { const a = el.querySelector(':scope > .nr-card-arrow'), c = el.getBoundingClientRect(), r = a.getBoundingClientRect(), s = getComputedStyle(a); return { card: [c.top, c.bottom, c.width], sheet: [r.top, r.bottom, r.width], clip: s.clipPath.slice(0, 9), own: getComputedStyle(el).backgroundColor, image: getComputedStyle(el).backgroundImage } })
    ok('A1: the card draws one sheet with its point, and no second ground behind it', got.clip.startsWith('polygon') && got.sheet[2] === got.card[2] && (got.sheet[1] - got.sheet[0]) - (got.card[1] - got.card[0]) >= 9 && got.own === 'rgba(0, 0, 0, 0)' && got.image === 'none', got)
    await shot(page, 'card')
    await context.close()
  }),
  section('C', async () => {
    const { page, context, errors } = await open({ handoff: handoffAt('phaedrus', 2, 0, 0, 'modern-en'), view: 'compare' })
    ok('C: Compare is open', await page.locator('[data-testid="lab-root"]').getAttribute('data-nr-layout') === 'compare')
    const place = () => page.evaluate(() => { const root = document.querySelector('[data-testid="lab-root"]'); return { top: [...document.querySelectorAll('.lab-passage.is-compare [data-paragraph-index]')].find(el => el.getBoundingClientRect().bottom > 140)?.dataset.paragraphIndex ?? null, chapter: root.dataset.chapterNumber ?? null } })
    const panel = async () => { await page.mouse.move(735, 18); await page.getByTestId('nr-header-edition').click(); await page.getByTestId('nr-edition-left').waitFor() }
    await panel()
    const names = () => page.evaluate(() => ['left', 'right'].map(side => document.querySelector(`[data-testid="nr-edition-${side}"]`)?.value))
    const first = await names(), was = await place()
    ok('C2: the panel shows the two pages\' editions and no single-edition row', first[0] === 'modern-en' && first[1] && first[1] !== first[0] && !await page.getByTestId('nr-edition-row').count(), first)
    await shot(page, 'compare-menu')
    await page.getByTestId('nr-edition-left').selectOption(first[1])
    await page.waitForTimeout(2500)
    const now = await place()
    if (!await page.getByTestId('nr-edition-left').count()) await panel()
    ok('C2: choosing the other page\'s edition swaps the two', JSON.stringify(await names()) === JSON.stringify([first[1], first[0]]), { first, now: await names() })
    ok('C2: Compare stays open at the same paragraph', JSON.stringify(now) === JSON.stringify(was) && await page.locator('[data-testid="lab-root"]').getAttribute('data-nr-layout') === 'compare', { was, now })
    await page.keyboard.press('Escape')
    const end = page.locator('.is-compare > .lab-chapter-end.nr-end')
    for (let i = 0; i < 60 && !await end.isVisible().catch(() => false); i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150) }
    await page.waitForTimeout(900)
    const box = await end.first().boundingBox()
    ok('C1: the chapter end stands on the right-hand page', !!box && box.x >= 735 && box.width > 200, box)
    await shot(page, 'compare-end')
    await panel(); await page.getByTestId('nr-edition-one').click(); await page.waitForTimeout(1500)
    ok('C2: "Read one edition" leaves Compare', await page.locator('[data-testid="lab-root"]').getAttribute('data-nr-layout') !== 'compare')
    ok('C: no page error', !errors.length, errors)
    await context.close()
  }),
  section('F1', async () => {
    const { page, context } = await open({ handoff: handoffAt('frankenstein', 1, 0, 0, 'original-en') })
    await page.keyboard.press('f'); await page.waitForTimeout(500)
    ok('F1: F does nothing', await page.locator('[data-testid="lab-root"]').getAttribute('data-fullscreen') === 'false' && !await page.evaluate(() => !!document.fullscreenElement))
    await page.mouse.move(735, 18); await page.getByTestId('nr-header-aa').click(); await page.waitForTimeout(600)
    ok('F1: Aa has no full screen row', await page.locator('.nr-s-row').count() > 0 && !await page.getByTestId('nr-aa-fullscreen').count())
    await context.close()
  }),
  ...[['two-page', 'book'], ['margin', 'scroll']].map(([view, name]) => section(`T1 ${name}`, async () => {
    const { page, context } = await open({ handoff: { ...handoffAt('phaedrus', 1), firstOpening: true, resumeLatest: true }, view, local: { 'tinct:reader-desktop-layout': JSON.stringify({ phaedrus: view }) } })
    const title = page.locator('.nr-tp:visible').first()
    await title.waitFor(); await page.waitForTimeout(3500)
    const got = await title.evaluate(el => ({ opening: el.querySelectorAll('.nr-tp-opening').length, rows: [...el.children].filter(c => c.getBoundingClientRect().height && !c.classList.contains('nr-title-engraving')).map(c => { const r = c.getBoundingClientRect(); return [c.className.split(' ')[0], r.top, r.bottom] }) }))
    ok(`T1 ${name}: no line from the book on the title page`, got.opening === 0, got)
    ok(`T1 ${name}: its parts never touch`, got.rows.every((row, i) => !i || row[1] - got.rows[i - 1][2] >= 3) && got.rows.find(r => r[0] === 'nr-tp-pills')[1] - got.rows.find(r => r[0] === 'nr-tp-title')[2] >= 16, got.rows)
    await shot(page, `title-${name}`)
    await context.close()
  })),
])
await browser.close(); await close()
console.log(failed ? `${failed} failed` : 'All passed')
process.exit(failed ? 1 : 0)
